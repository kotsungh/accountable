/**
 * The sections, read from the app's own list in `frontend/src/sections.ts`, so a new section is
 * tested without changing the tests. Only the names and addresses are taken: the end-to-end
 * tests don't load the app's code.
 */
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const source = readFileSync(
  join(dirname(fileURLToPath(import.meta.url)), '..', 'frontend', 'src', 'sections.ts'),
  'utf-8',
);

export const SECTIONS: { name: string; path: string }[] = [
  ...source.matchAll(/\{\s*name:\s*'([^']+)',\s*path:\s*'([^']+)'/g),
].map((m) => ({
  name: m[1],
  path: m[2],
}));

if (SECTIONS.length === 0) throw new Error('No sections found in frontend/src/sections.ts');
