// §11: the PHP copy of the catalog must be byte-identical to the source after a build (or `npm run dev`).
import { existsSync, readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

it('public/api/_lib/catalog.json matches src/data/catalog.json byte for byte', () => {
  const copy = 'public/api/_lib/catalog.json';
  expect(existsSync(copy), `${copy} is missing: run "npm run build" first`).toBe(true);
  expect(readFileSync(copy).equals(readFileSync('src/data/catalog.json'))).toBe(true);
});
