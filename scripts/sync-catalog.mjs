// Copies src/data/catalog.json to public/api/_lib/catalog.json so the PHP validator reads the same
// whitelist as Astro and the TS rules (§4, §11). Runs in predev and prebuild; the copy is gitignored.
import { copyFileSync, mkdirSync } from 'node:fs';

mkdirSync('public/api/_lib', { recursive: true });
copyFileSync('src/data/catalog.json', 'public/api/_lib/catalog.json');
console.log('sync-catalog: public/api/_lib/catalog.json updated');
