/** Uses the server the way clients do: over HTTP requests, with the official MCP client. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client';
import { createApp, LARGEST_BODY } from './app.ts';
import { knowledge } from './fixture.ts';
import { createLibrary } from './library.ts';
import { SiteUnavailable } from './source.ts';

const endpoint = 'https://mcp.example.com/mcp';
const home = 'https://example.com/ask';
const app = createApp({ library: async () => createLibrary(knowledge), endpoint, home, report: () => {} });
const down = createApp({ library: async () => { throw new SiteUnavailable('down'); }, endpoint, home, report: () => {} });
const ask = (path: string, init?: RequestInit, to = app) => to(new Request(`https://mcp.example.com${path}`, init));

async function connect() {
  const client = new Client({ name: 'test', version: '1.0.0' });
  await client.connect(new StreamableHTTPClientTransport(new URL(endpoint), { fetch: (url, init) => app(new Request(url, init)) }));
  return client;
}
const call = async (name: string, args: Record<string, unknown> = {}) => {
  const client = await connect();
  const { content, isError } = await client.callTool({ name, arguments: args });
  await client.close();
  const [block] = content as { type: string; text: string }[];
  return { text: block!.text, isError: Boolean(isError) };
};

test('a client gets the instructions and three tools that only read', async () => {
  const client = await connect();
  assert.equal(client.getInstructions(), knowledge.instructions);
  const { tools } = await client.listTools();
  assert.deepEqual(tools.map((tool) => tool.name), ['get_profile', 'search_portfolio', 'read_page']);
  for (const tool of tools) {
    assert.equal(tool.annotations?.readOnlyHint, true);
    assert.ok(tool.title && tool.description);
  }
  await client.close();
});

test('search, then read', async () => {
  const { results } = JSON.parse((await call('search_portfolio', { queries: ['HubSpot'] })).text).searches[0];
  assert.equal(results[0].id, 'project/orders');
  assert.match(results[0].excerpt, /HubSpot/);
  assert.match((await call('read_page', { id: results[0].id })).text, /^# Orders\n\nhttps:\/\/example\.com\/project\/orders\n\n## Problem/);
  assert.match((await call('get_profile')).text, /^Today is \d{4}-\d\d-\d\d\.\n\nDaniel is an engineer in Addis Ababa\.$/);
});

test('one call answers several searches, each with its own results', async () => {
  const { searches } = JSON.parse((await call('search_portfolio', { queries: ['yearbook', 'Kubernetes', 'retry'], limit: 1 })).text);
  assert.deepEqual(searches.map((search: any) => [search.query, search.results.map((hit: any) => hit.id)]), [['yearbook', ['project/yearbook']], ['Kubernetes', []], ['retry', ['post/retries']]]);
});

test('without a query, search lists the site', async () => {
  const all = JSON.parse((await call('search_portfolio')).text).results;
  assert.equal(all.length, 3);
  assert.equal(JSON.parse((await call('search_portfolio', { kind: 'post' })).text).results.length, 1);
});

test('a search that finds nothing says so in words a model can repeat', async () => {
  const { results, note } = JSON.parse((await call('search_portfolio', { queries: ['Kubernetes'] })).text).searches[0];
  assert.deepEqual(results, []);
  assert.match(note, /^Nothing matches "Kubernetes".*get_profile/);
});

test('bad arguments come back as errors the model reads', async () => {
  assert.equal((await call('read_page', { id: 'project/none' })).isError, true);
  assert.equal((await call('search_portfolio', { kind: 'recipe' })).isError, true);
  assert.equal((await call('search_portfolio', { query: 'HubSpot' })).isError, true);
  assert.equal((await call('search_portfolio', { queries: ['x'.repeat(301)] })).isError, true);
});

test('a browser on any site may call it, with whatever headers the client sends', async () => {
  const preflight = await ask('/mcp', { method: 'OPTIONS', headers: { origin: 'https://example.com', 'access-control-request-headers': 'content-type,mcp-method,mcp-name' } });
  assert.equal(preflight.status, 204);
  assert.equal(preflight.headers.get('access-control-allow-headers'), 'content-type,mcp-method,mcp-name');
  for (const to of [app, down]) assert.equal((await ask('/mcp', { method: 'POST', body: '{}' }, to)).headers.get('access-control-allow-origin'), '*');
});

test('it refuses what it does not serve', async () => {
  const headers = { 'content-type': 'application/json', accept: 'application/json, text/event-stream' };
  assert.equal((await ask('/mcp', { method: 'POST', headers, body: `"${'x'.repeat(LARGEST_BODY)}"` })).status, 413);
  const batch = JSON.stringify(Array(100).fill({ jsonrpc: '2.0', id: 1, method: 'tools/list' }));
  assert.equal((await ask('/mcp', { method: 'POST', headers, body: batch })).status, 400);
  assert.equal((await ask('/mcp')).status, 405);
  assert.equal((await ask('/health', { method: 'POST' })).status, 405);
  assert.equal((await ask('/nothing')).status, 404);
});

test('a site that is down reads as "try again later"', async () => {
  const answer = await ask('/mcp', { method: 'POST', body: '{}' }, down);
  assert.equal(answer.status, 503);
  assert.equal(answer.headers.get('retry-after'), '60');
  assert.equal((await ask('/health', undefined, down)).status, 503);
  assert.equal((await ask('/health')).status, 200);
});

test('people and clients can find it', async () => {
  assert.equal((await ask('/')).headers.get('location'), home);
  const card = await ask('/mcp/server-card');
  assert.equal(card.headers.get('content-type'), 'application/mcp-server-card+json');
  const { name, description, remotes } = (await card.json()) as Record<string, any>;
  assert.ok(name && description);
  assert.deepEqual(remotes, [{ type: 'streamable-http', url: endpoint }]);
});
