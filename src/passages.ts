/** Splits a page into passages short enough to show in a list of results, and picks the one that matches a search best. */
import { terms } from './terms.ts';

export interface Passage {
  text: string;
  terms: Set<string>;
}

const LONGEST = 360;

/** Ends a passage only where a paragraph, a list item or a sentence ends. A heading alone says too little to show. */
export function passages(page: string): Passage[] {
  const found: string[] = [];
  for (const paragraph of page.split(/\n\s*\n/)) {
    if (/^#{1,6}\s[^\n]*$/.test(paragraph.trim())) continue;
    let passage = '';
    for (const piece of paragraph.split(/\n|(?<=[.!?])\s+/)) {
      if (passage && passage.length + piece.length >= LONGEST) {
        found.push(passage);
        passage = '';
      }
      passage = `${passage} ${piece.trim()}`.trim();
    }
    if (passage) found.push(passage);
  }
  return found.map((text) => ({ text, terms: new Set(terms(text)) }));
}

/** `wanted` holds what each word is worth. Nothing comes back when no passage holds any of them. */
export function bestPassage(list: Passage[], wanted: Map<string, number>): string | undefined {
  let best: string | undefined;
  let most = 0;
  for (const passage of list) {
    let worth = 0;
    for (const [term, value] of wanted) if (passage.terms.has(term)) worth += value;
    if (worth > most) [best, most] = [passage.text, worth];
  }
  return best;
}
