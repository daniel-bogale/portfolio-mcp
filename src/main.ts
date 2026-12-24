/** Runs the server on this computer. */
import { createServer } from 'node:http';
import { toNodeHandler } from '@modelcontextprotocol/node';
import { app } from './setup.ts';

const { PORT = '8080', HOST = '127.0.0.1' } = process.env;
const answer = toNodeHandler({ fetch: app });
createServer((request, response) => void answer(request, response)).listen(Number(PORT), HOST, () => console.log(`Listening on http://${HOST}:${PORT}/mcp`));
