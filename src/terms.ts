/**
 * Turns text into the words the search compares. "Next.js", "NextJS" and "next js" have to meet, and so do
 * "automate", "automated" and "automations".
 */

/** Words that say nothing about a page. */
const COMMON = new Set(
  ('a about all also an and any are as at be been but by can could daniel bogale did do does doing done for from get had has have he her his how i in into is it its ' +
    'me more most my of on or our out she so some than that the their them then there these they this to too up us was we were what when where which who why will with would you your')
    .split(' '),
);

const ENDINGS = /(?:ations?|ators?|ating|ated|ates?|ings?|als?|ed|es|s|e)$/;

/** The part a word shares with its other forms. Never shorter than three letters, so "pricing" and "price" meet. */
function stem(word: string) {
  if (/\d|ss$/.test(word)) return word;
  const root = word.replace(ENDINGS, '');
  return root.length >= 3 ? root : word;
}

export function terms(text: string): string[] {
  const plain = text.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase();
  const found: string[] = [];
  for (const [word] of plain.matchAll(/[\p{L}\p{N}]+(?:[.'\u2019-][\p{L}\p{N}]+)*/gu)) {
    const parts = word.split(/[.'\u2019-]/);
    // "next.js" is kept whole and in parts, because people write it both ways.
    const forms = parts.length > 1 ? [parts.join(''), ...parts] : parts;
    for (const form of forms) if (form.length > 1 && !COMMON.has(form)) found.push(stem(form));
  }
  return found;
}
