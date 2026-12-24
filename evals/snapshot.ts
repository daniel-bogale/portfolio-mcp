/** A copy of the site's knowledge.json, so the evals score the search and the rules and not the day's content. */
import { readFileSync } from 'node:fs';
import { knowledgeSchema } from '../src/library.ts';

export const snapshot = knowledgeSchema.parse(JSON.parse(readFileSync(new URL('knowledge.json', import.meta.url), 'utf8')));
