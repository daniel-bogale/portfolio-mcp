/** A small made-up site for the tests. */
import type { Knowledge } from './library.ts';

const page = (id: string, title: string, summary: string, keywords: string[], text: string) => ({
  id, kind: id.split('/')[0]!, title, url: `https://example.com/${id}`, summary, keywords, text,
});

export const knowledge: Knowledge = {
  instructions: 'Say only what the tools return.',
  profile: 'Daniel is an engineer in Addis Ababa.',
  items: [
    page('project/orders', 'Orders', 'Copies orders into the CRM.', ['HubSpot', 'n8n'], '## Problem\n\nPeople retyped every order.\n\nAn automation now copies each order into HubSpot, and a person approves it.'),
    page('project/yearbook', 'Yearbook', 'A digital keepsake.', ['Next.js', 'PostgreSQL'], 'Classmates vouch for each other, so nobody has to check by hand who belongs to the class and who does not.\n\nPhotos upload straight to storage.'),
    page('post/retries', 'When to retry', 'How often to ask a model again.', ['LLM'], 'Ask twice, then stop and tell a person. A yearbook is mentioned here once, next to Postgres and a redirect.'),
  ],
};
