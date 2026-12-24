import assert from 'node:assert/strict';
import { test } from 'node:test';
import { knowledge } from './fixture.ts';
import { createSource, SiteUnavailable } from './source.ts';

/** A site whose answers the test sets, and a clock it moves. */
function setUp() {
  const site = { calls: 0, time: 0, problems: [] as string[], answer: async (): Promise<Response> => Response.json(knowledge) };
  const library = createSource({
    url: 'https://example.com/knowledge.json', freshFor: 100, retryAfter: 10,
    fetch: () => { site.calls += 1; return site.answer(); },
    now: () => site.time,
    report: (problem) => site.problems.push(problem),
  });
  return { site, library };
}
const settle = () => new Promise((resolve) => setImmediate(resolve));

test('one copy serves everybody until it is old', async () => {
  const { site, library } = setUp();
  const copies = await Promise.all([library(), library(), library()]);
  assert.equal(site.calls, 1);
  assert.equal(new Set(copies).size, 1);
  site.time = 99;
  await library();
  assert.equal(site.calls, 1);
});

test('an old copy answers while a new one is on its way', async () => {
  const { site, library } = setUp();
  const old = await library();
  site.time = 100;
  site.answer = async () => Response.json({ ...knowledge, profile: 'New.' });
  assert.equal(await library(), old);
  await settle();
  assert.equal((await library()).profile, 'New.');
  assert.equal(site.calls, 2);
});

test('an old copy outlives a site that is down or publishes something broken', async () => {
  const { site, library } = setUp();
  const old = await library();
  for (const broken of [new Response('', { status: 503 }), Response.json({ items: [] }), new Response('<html>')]) {
    site.time += 100;
    site.answer = async () => broken;
    await library();
    await settle();
    assert.equal(await library(), old);
  }
  assert.equal(site.problems.length, 3);
});

test('a site that is down from the start is left alone for a while', async () => {
  const { site, library } = setUp();
  site.answer = async () => { throw new TypeError('fetch failed'); };
  await assert.rejects(library(), SiteUnavailable);
  await assert.rejects(library(), SiteUnavailable);
  assert.equal(site.calls, 1);
  site.time = 10;
  site.answer = async () => Response.json(knowledge);
  assert.equal((await library()).profile, knowledge.profile);
});
