/** The server as danielbogale.com runs it. The environment can point it at another copy of the site. */
import { createApp } from './app.ts';
import { createSource } from './source.ts';

const {
  KNOWLEDGE_URL = 'https://www.danielbogale.com/knowledge.json',
  ENDPOINT = 'https://mcp.danielbogale.com/mcp',
  HOME_URL = 'https://www.danielbogale.com/ask',
} = process.env;

const library = createSource({ url: KNOWLEDGE_URL });
// The first visitor shouldn't wait for the first copy. A failure is reported by the source and tried again later.
library().catch(() => {});

export const app = createApp({ library, endpoint: ENDPOINT, home: HOME_URL });
