import assert from 'node:assert/strict';
import { test } from 'node:test';
import { knowledge } from './fixture.ts';
import { createLibrary } from './library.ts';
import { bestPassage, passages } from './passages.ts';
import { terms } from './terms.ts';

const library = createLibrary(knowledge);
const found = (query: string, kind?: string) => library.search(query, 5, kind).map((hit) => hit.item.id);

test('the ways people write one tool meet', () => {
  assert.equal(found('nextjs')[0], 'project/yearbook');
  assert.equal(found('Next.js')[0], 'project/yearbook');
  assert.equal(found('next js')[0], 'project/yearbook');
  // One page says Postgres and the other PostgreSQL.
  assert.deepEqual(found('Postgres').sort(), ['post/retries', 'project/yearbook']);
});

test('forms of one word meet', () => {
  const forms = ['automate', 'automated', 'automation', 'automations', 'automating'];
  assert.equal(new Set(forms.flatMap(terms)).size, 1);
  assert.deepEqual(terms('pricing'), terms('prices'));
  assert.deepEqual(terms('Café'), terms('cafe'));
});

test('a word in a title beats the same word deep in a page', () => {
  assert.deepEqual(found('yearbook'), ['project/yearbook', 'post/retries']);
});

test('a search can stay within one kind', () => {
  assert.deepEqual(found('yearbook', 'post'), ['post/retries']);
  assert.deepEqual(library.list('post').map((item) => item.id), ['post/retries']);
  assert.deepEqual(library.kinds, ['project', 'post']);
});

test('words the site never uses find nothing', () => {
  assert.deepEqual(found('kubernetes'), []);
  assert.deepEqual(found('Redis'), [], 'not "redirect"');
  assert.deepEqual(found('what did he do with it'), []);
  assert.deepEqual(found('   '), []);
});

test('the excerpt is the passage that matches, without bare headings', () => {
  assert.match(library.search('HubSpot approval', 1)[0]!.excerpt, /^An automation now copies/);
  assert.equal(bestPassage(passages('## HubSpot\n\nNothing else.'), new Map([['hubspot', 1]])), undefined);
});

test('a long paragraph is cut at sentence ends, so the match is never cut off', () => {
  const page = `${'This sentence says nothing. '.repeat(40)}Vitest is named last.`;
  const excerpt = bestPassage(passages(page), new Map([['vitest', 1]]))!;
  assert.match(excerpt, /^This sentence .* Vitest is named last\.$/);
  assert.ok(excerpt.length <= 360, `${excerpt.length} characters`);
});
