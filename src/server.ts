/** The MCP server: three read-only tools over the site's own words. */
import { McpServer, type CallToolResult } from '@modelcontextprotocol/server';
import * as z from 'zod';
import type { Item, Library } from './library.ts';

export const identity = {
  name: 'com.danielbogale/portfolio',
  title: 'Daniel Bogale',
  version: '1.0.0',
  description: 'The work of Daniel Bogale, AI and full-stack engineer: case studies, jobs, services and posts.',
};

/** Clients run a tool that only reads without asking the person first. */
const readOnly = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false };

const say = (text: string): CallToolResult => ({ content: [{ type: 'text', text }] });
const entry = ({ id, kind, title, url, date, summary }: Item) => ({ id, kind, title, url, date, summary });

function find(library: Library, query: string, limit: number, kind?: string) {
  const results = library.search(query, limit, kind).map(({ item, excerpt }) => ({ ...entry(item), excerpt }));
  if (results.length) return { query, results };
  return { query, results, note: `Nothing matches "${query}"${kind ? ` in any ${kind}` : ''}. Try other words or read get_profile before you say the site doesn't mention it.` };
}

export function createServer(library: Library) {
  const { name, title, version } = identity;
  const server = new McpServer(
    { name, title, version },
    // The list is the same for everyone, so a client doesn't have to ask for it again at every question.
    { instructions: library.instructions, cacheHints: { 'tools/list': { ttlMs: 900_000, cacheScope: 'public' } } },
  );

  server.registerTool(
    'get_profile',
    {
      title: 'Read the profile',
      description:
        "Who Daniel Bogale is right now: role, location, working hours, availability, work history, skills, education, certification, prices, and how to hire or contact Daniel. Start here for questions about Daniel rather than about one piece of work.",
      annotations: readOnly,
    },
    // A model may not know the date, and without it a job that started this month looks like a mistake.
    () => say(`Today is ${new Date().toISOString().slice(0, 10)}.\n\n${library.profile}`),
  );

  server.registerTool(
    'search_portfolio',
    {
      title: 'Search the portfolio',
      description:
        "Finds Daniel's work on one or more subjects, tools or skills, best match first, with the part of each page that matches. Put every subject you need in one call, such as each requirement of a job description. Leave queries out to list everything, or everything of one kind. Read a result in full with read_page before going into detail.",
      // Strict, so a misspelled argument is an error and not a search for nothing.
      inputSchema: z.strictObject({
        queries: z.array(z.string().trim().min(1).max(300)).min(1).max(12).optional().describe('One entry per subject, a few words each, such as ["HubSpot", "payment integration"]'),
        kind: z.enum(library.kinds).optional().describe('Look at one kind only'),
        limit: z.number().int().min(1).max(10).default(4).describe('Most results to return per query'),
      }),
      annotations: readOnly,
    },
    ({ queries, kind, limit }) => {
      if (!queries) return say(JSON.stringify({ results: library.list(kind).map(entry) }));
      return say(JSON.stringify({ searches: queries.map((query) => find(library, query, limit, kind)) }));
    },
  );

  server.registerTool(
    'read_page',
    {
      title: 'Read a page',
      description: 'The full text of one result of search_portfolio: what the problem was, what Daniel built, what came of it, and the decisions behind it where the page has them.',
      inputSchema: z.object({ id: z.string().max(200).describe('The id of a search result, such as "project/gradgallery"') }),
      annotations: readOnly,
    },
    ({ id }) => {
      const page = library.page(id);
      if (!page) return { ...say(`There is no page "${id}". Find its id with search_portfolio.`), isError: true };
      return say(`# ${page.title}\n\n${page.url}${page.date ? ` (${page.date})` : ''}\n\n${page.text}`);
    },
  );

  return server;
}
