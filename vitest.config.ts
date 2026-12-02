import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: {
    alias: { '@catalog': fileURLToPath(new URL('./src/data/catalog.json', import.meta.url)) },
  },
  test: { include: ['tests/unit/**/*.test.ts'] },
});
