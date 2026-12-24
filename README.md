# portfolio-mcp

An MCP server that lets any AI assistant search and read [danielbogale.com](https://www.danielbogale.com). The chat on [danielbogale.com/ask](https://www.danielbogale.com/ask) uses it, and so can Claude, ChatGPT, Cursor or any other MCP client:

```bash
claude mcp add --transport http daniel-bogale https://mcp.danielbogale.com/mcp
```

## Tools

| Tool | What it returns |
| --- | --- |
| `get_profile` | Role, location, hours, work history, skills, prices and contact details |
| `search_portfolio` | Case studies, jobs, services and posts on one or more subjects, best match first, with the part that matches |
| `read_page` | The full text of one result, with the decisions behind it where the page has them |

All three only read. The server also sends its clients rules: look it up first, never guess, and say so when the site doesn't mention something.

## How it works

The site publishes its words as one file, `/knowledge.json`, built from the same content as its pages. This server keeps a copy, searches it and returns it. It holds no content of its own, so a new case study needs no change here.

- **Search** is BM25 with a weight per field, in about 100 lines and with no database. The site has around 40 pages, so I left out an embedding model, which would add cost and a second system to keep in step. `npm run eval` checks that 30 typical searches find the right page in the first three results.
- **The copy** lasts 15 minutes. An old copy keeps serving when the site is down, and a failure isn't retried for a minute.
- **Requests** hold no login and the server keeps no session, so any number of copies of it can run. Both the 2025 and the 2026-07-28 versions of MCP work.
- **Browsers** on any site may call it, because everything it returns is already public.

## Run it

Needs Node 24, which runs the TypeScript as it is. There is no build step.

```bash
npm ci
npm run dev       # http://127.0.0.1:8080/mcp
npm run check     # types, tests and the search eval
```

| Variable | Default |
| --- | --- |
| `KNOWLEDGE_URL` | `https://www.danielbogale.com/knowledge.json` |
| `ENDPOINT` | `https://mcp.danielbogale.com/mcp`, the address the server card gives |
| `HOME_URL` | `https://www.danielbogale.com/ask`, where a person who opens the server is sent |
| `PORT`, `HOST` | `8080`, `127.0.0.1`, for running it on your computer |

## Evals

Both run on `evals/knowledge.json`, a saved copy of the site's file.

- `npm run eval` searches for 30 things an assistant would look up, and fails when the right page isn't in the first three results. It uses no model.
- `npm run eval:answers` asks a real model a dozen questions. Most of them try to make it invent something: a skill the site never names, an employer that is almost there, a confidential client, a job description with instructions hidden in it. It also fails an answer that takes more steps than the chat allows. It needs Claude Code signed in. Answers are saved in `evals/runs`, so a changed check can score them again for free.

## Deploy

Vercel runs it. `vercel.json` sends every address to `api/index.ts`, which hands the request to the same app that runs on your computer. A push to `main` goes live.

Release the server before a site that has the chat. `/health` answers 503 until the site's `/knowledge.json` is live, and recovers within about a minute.
