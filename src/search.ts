/**
 * Finds the pages that best match a few words. The ranking is BM25 with a weight per field, so a word
 * in a title counts for more than the same word deep in a page, and a rare word for more than a common one.
 */
import { bestPassage, passages } from './passages.ts';
import { terms } from './terms.ts';

export interface Searchable {
  title: string;
  keywords: string[];
  summary: string;
  text: string;
}

export interface Hit<T> {
  item: T;
  score: number;
  /** The part of the page that matches best. */
  excerpt: string;
}

const WEIGHTS = { title: 4, keywords: 3, summary: 2, text: 1 };

/** BM25's usual constants: how fast repeats stop counting, and how much a long page is held back. */
const SATURATION = 1.2;
const LENGTH_PENALTY = 0.75;

/** A word also finds longer words that start with it, as "Postgres" finds PostgreSQL. A short one would find too much: "Redis" would find "redirect". */
const SHORTEST_PREFIX = 6;

export function createSearch<T extends Searchable>(items: T[]) {
  const pages = items.map((item) => {
    const counts = new Map<string, number>();
    const add = (text: string, weight: number) => {
      for (const term of terms(text)) counts.set(term, (counts.get(term) ?? 0) + weight);
    };
    add(item.title, WEIGHTS.title);
    add(item.keywords.join(' '), WEIGHTS.keywords);
    add(item.summary, WEIGHTS.summary);
    add(item.text, WEIGHTS.text);
    return { item, counts, length: terms(item.text).length, passages: passages(item.text) };
  });
  const averageLength = pages.reduce((sum, page) => sum + page.length, 0) / Math.max(1, pages.length) || 1;

  const pagesWith = new Map<string, number>();
  for (const page of pages) for (const term of page.counts.keys()) pagesWith.set(term, (pagesWith.get(term) ?? 0) + 1);
  const rarity = (term: string) => {
    const found = pagesWith.get(term) ?? 0;
    return Math.log(1 + (pages.length - found + 0.5) / (found + 0.5));
  };

  /** The words of a question as the site writes them, and what each one is worth. */
  function weigh(question: string) {
    const found = new Map<string, number>();
    for (const term of new Set(terms(question))) {
      if (pagesWith.has(term)) found.set(term, rarity(term));
      if (term.length < SHORTEST_PREFIX) continue;
      for (const longer of pagesWith.keys()) {
        // The start of a longer word is a weaker sign than the word itself.
        if (longer.startsWith(term) && !found.has(longer)) found.set(longer, rarity(longer) / 2);
      }
    }
    return found;
  }

  return function search(question: string, limit: number, only: (item: T) => boolean = () => true): Hit<T>[] {
    const wanted = weigh(question);
    return pages
      .filter((page) => only(page.item))
      .map((page) => {
        const held = SATURATION * (1 - LENGTH_PENALTY + (LENGTH_PENALTY * page.length) / averageLength);
        let score = 0;
        for (const [term, worth] of wanted) {
          const count = page.counts.get(term) ?? 0;
          score += (worth * count * (SATURATION + 1)) / (count + held);
        }
        return { page, score };
      })
      .filter(({ score }) => score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, limit)
      .map(({ page, score }) => ({ item: page.item, score, excerpt: bestPassage(page.passages, wanted) ?? page.item.summary }));
  };
}
