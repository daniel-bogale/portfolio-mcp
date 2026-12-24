/**
 * The addresses this server answers, as one fetch handler that runs on any host.
 *
 * Everything here is public and read-only, and no request carries a login, so every origin may call it. That is
 * what lets the chat on danielbogale.com, and any other browser client, use the server directly.
 */
import { createMcpHandler, readRequestBody } from '@modelcontextprotocol/server';
import type { Library } from './library.ts';
import { createServer, identity } from './server.ts';
import { SiteUnavailable } from './source.ts';

interface Options {
  library: () => Promise<Library>;
  /** The full address of the MCP endpoint, as clients reach it. */
  endpoint: string;
  /** Where a person who opens this server in a browser is sent. */
  home: string;
  report?: (error: Error) => void;
}

/** The largest search is 12 queries of 300 characters, about 22 KB when a client escapes every character. */
export const LARGEST_BODY = 64 * 1024;

const anyOrigin = { 'access-control-allow-origin': '*' };

/** The preflight names the headers the client is about to send. New MCP versions add some, so none are listed here. */
const preflight = (request: Request) =>
  new Response(null, {
    status: 204,
    headers: {
      ...anyOrigin,
      'access-control-allow-methods': 'POST',
      'access-control-allow-headers': request.headers.get('access-control-request-headers') ?? 'content-type',
      'access-control-max-age': '86400',
      vary: 'access-control-request-headers',
    },
  });

/** MCP dropped batches in June 2025, and a single one could ask for a thousand searches. */
async function isBatch(request: Request) {
  if (request.method !== 'POST') return false;
  const body = await readRequestBody(request.clone(), LARGEST_BODY);
  return !body.tooLarge && body.text.trimStart().startsWith('[');
}

export function createApp({ library, endpoint, home, report = console.error }: Options) {
  const mcp = createMcpHandler(async () => createServer(await library()), { maxRequestBodySize: LARGEST_BODY, onerror: report });

  /** Lets a client find this server from the site alone (SEP-2127, MCP Server Cards). */
  const card = {
    $schema: 'https://static.modelcontextprotocol.io/schemas/v1/server-card.schema.json',
    ...identity,
    websiteUrl: home,
    remotes: [{ type: 'streamable-http', url: endpoint }],
  };

  async function health() {
    try {
      await library();
      return new Response('ok\n');
    } catch {
      return new Response("The site's knowledge can't be read.\n", { status: 503 });
    }
  }

  async function answerMcp(request: Request) {
    // Asked for here as well, so a site that is down reads as "try again later" and not as a broken server.
    try {
      await library();
    } catch (error) {
      if (!(error instanceof SiteUnavailable)) throw error;
      return new Response(`${error.message}\n`, { status: 503, headers: { ...anyOrigin, 'retry-after': '60' } });
    }
    if (await isBatch(request)) {
      const error = { code: -32600, message: 'Send one message per request' };
      return Response.json({ jsonrpc: '2.0', id: null, error }, { status: 400, headers: anyOrigin });
    }
    const answer = await mcp.fetch(request);
    const headers = new Headers(answer.headers);
    for (const [name, value] of Object.entries(anyOrigin)) headers.set(name, value);
    return new Response(answer.body, { status: answer.status, statusText: answer.statusText, headers });
  }

  return async function answer(request: Request): Promise<Response> {
    const { pathname } = new URL(request.url);
    if (pathname === '/mcp') return request.method === 'OPTIONS' ? preflight(request) : answerMcp(request);
    if (request.method !== 'GET' && request.method !== 'HEAD') return new Response(null, { status: 405, headers: { allow: 'GET, HEAD' } });
    if (pathname === '/mcp/server-card') {
      return Response.json(card, { headers: { ...anyOrigin, 'content-type': 'application/mcp-server-card+json', 'cache-control': 'public, max-age=3600' } });
    }
    if (pathname === '/health') return health();
    if (pathname === '/') return Response.redirect(home, 302);
    return new Response('Not found\n', { status: 404 });
  };
}
