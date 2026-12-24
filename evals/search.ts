/**
 * Does a search bring back the right page? Each case is something an assistant would search for, and a page
 * that has to be in the first three results. No model runs, so this is free and part of every check.
 */
import { createLibrary } from '../src/library.ts';
import { snapshot } from './snapshot.ts';

const cases: [query: string, page: string][] = [
  ['HubSpot', 'project/sales-ai-workflows'],
  ['AI agents for sales teams', 'project/sales-ai-workflows'],
  ['human approval of what an AI writes', 'post/rules-vs-agents-automation-boundary'],
  ['Next.js and PostgreSQL product', 'project/gradgallery'],
  ['3D yearbook', 'project/gradgallery'],
  ['hard technical decision direct photo uploads', 'project/gradgallery'],
  ['survey platform for researchers', 'project/dasesa'],
  ['research papers published', 'project/dasesa'],
  ['donation payments charity', 'project/ruthful-hearts'],
  ['music education', 'project/heavens-echo'],
  ['freelancer marketplace', 'project/arifget'],
  ['disaster early warning architecture', 'job/international-association-of-disaster-management'],
  ['cut downtime legacy systems', 'job/triple-bottom-line-3bl'],
  ['LLM training data and code evaluation', 'job/revelo'],
  ['team lead component library Storybook', 'job/arifget'],
  ['migrate from Zapier to n8n', 'post/zapier-to-n8n-migration'],
  ['when to use rules instead of an agent', 'post/rules-vs-agents-automation-boundary'],
  ['running cost of an AI workflow', 'post/ai-workflow-cost-per-month'],
  ['taking a prototype to production', 'post/ai-prototype-to-production'],
  ['React security vulnerability', 'post/react-december-security-crisis'],
  ['forward deployed engineer', 'job/ayautomate'],
  ['REST API and backend integrations', 'service/api-backend'],
  ['maintain an existing app', 'service/maintenance-support'],
  ['hourly rate or price', 'page/hire'],
  ['client reviews and references', 'page/recommendations'],
  ['Postgres', 'project/dasesa'],
  ['Django', 'page/resume'],
  ['machine learning coursework', 'page/resume'],
  ['has written an MCP server', 'page/ask'],
  ['prompt injection evaluation', 'page/ask'],
];

const library = createLibrary(snapshot);
let first = 0;
const missed: string[] = [];
for (const [query, page] of cases) {
  if (!library.page(page)) throw new Error(`The snapshot has no ${page}`);
  const found = library.search(query, 3).map((hit) => hit.item.id);
  if (found[0] === page) first += 1;
  if (!found.includes(page)) missed.push(`  "${query}" should find ${page}, found ${found.join(', ') || 'nothing'}`);
}

console.log(`${cases.length - missed.length} of ${cases.length} in the first three, ${first} first`);
missed.forEach((line) => console.log(line));
process.exit(missed.length ? 1 : 0);
