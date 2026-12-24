/**
 * Keeps a copy of the site's knowledge. The site's host blocks callers that ask too often, so one copy serves
 * every request for a while, an old copy keeps serving when the site is down, and a failure isn't retried at once.
 */
import { createLibrary, knowledgeSchema, type Library } from './library.ts';

export class SiteUnavailable extends Error {
  override name = 'SiteUnavailable';
}

interface Options {
  url: string;
  /** Milliseconds a copy serves before the site is asked for a new one. */
  freshFor?: number;
  /** Milliseconds to leave the site alone after it failed. */
  retryAfter?: number;
  fetch?: typeof fetch;
  now?: () => number;
  report?: (problem: string) => void;
}

const MINUTE = 60_000;

export function createSource({
  url, freshFor = 15 * MINUTE, retryAfter = MINUTE, fetch = globalThis.fetch, now = Date.now, report = console.error,
}: Options): () => Promise<Library> {
  let copy: Library | undefined;
  let askAgainAt = -Infinity;
  let asking: Promise<void> | undefined;

  async function ask() {
    try {
      const response = await fetch(url, { headers: { accept: 'application/json' }, signal: AbortSignal.timeout(10_000) });
      if (!response.ok) throw new Error(`it answered ${response.status}`);
      copy = createLibrary(knowledgeSchema.parse(await response.json()));
      askAgainAt = now() + freshFor;
    } catch (error) {
      askAgainAt = now() + retryAfter;
      report(`Could not read ${url}: ${error instanceof Error ? error.message : error}`);
    } finally {
      asking = undefined;
    }
  }

  return async () => {
    if (now() >= askAgainAt) asking ??= ask();
    // Nobody waits for a new copy while an old one can answer.
    if (!copy) await asking;
    if (!copy) throw new SiteUnavailable(`${url} can't be read right now`);
    return copy;
  };
}
