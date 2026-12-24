/**
 * What the site publishes at /knowledge.json, ready to search. The site decides what is said and which kinds
 * of page exist. This server only finds and returns it, so a new page or kind needs no change here.
 */
import * as z from 'zod';
import { createSearch } from './search.ts';

const itemSchema = z.object({
  /** Kind and name, such as "project/gradgallery". */
  id: z.string().min(1),
  kind: z.string().min(1),
  title: z.string().min(1),
  url: z.url(),
  summary: z.string(),
  keywords: z.array(z.string()),
  date: z.string().optional(),
  text: z.string().min(1),
});

export const knowledgeSchema = z.object({
  /** How an assistant should use the site and speak about it. */
  instructions: z.string().min(1),
  profile: z.string().min(1),
  items: z.array(itemSchema).min(1),
});

export type Item = z.infer<typeof itemSchema>;
export type Knowledge = z.infer<typeof knowledgeSchema>;

export function createLibrary({ instructions, profile, items }: Knowledge) {
  const byId = new Map(items.map((item) => [item.id, item]));
  const search = createSearch(items);
  const ofKind = (kind?: string) => (item: Item) => !kind || item.kind === kind;
  return {
    instructions,
    profile,
    kinds: [...new Set(items.map((item) => item.kind))],
    page: (id: string) => byId.get(id),
    /** In the site's own order. */
    list: (kind?: string) => items.filter(ofKind(kind)),
    search: (question: string, limit: number, kind?: string) => search(question, limit, ofKind(kind)),
  };
}

export type Library = ReturnType<typeof createLibrary>;
