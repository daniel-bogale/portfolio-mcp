/** Vercel runs this file, and vercel.json sends every address to it. */
import { app } from '../src/setup.ts';

export default { fetch: app };
