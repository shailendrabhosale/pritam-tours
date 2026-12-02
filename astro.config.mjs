// @ts-check
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig, fontProviders } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import tailwindcss from '@tailwindcss/vite';

// SITE_URL differs per environment (prod / staging, §14). PT_CATALOG and PT_OUT_DIR are only
// set by scripts/build-fixture.mjs, which builds the gated pages against a test catalog.
const site = process.env.SITE_URL ?? 'https://pritamtours.in';
const catalogPath = process.env.PT_CATALOG
  ? path.resolve(process.env.PT_CATALOG)
  : fileURLToPath(new URL('./src/data/catalog.json', import.meta.url));

export default defineConfig({
  site,
  outDir: process.env.PT_OUT_DIR ?? 'dist',
  trailingSlash: 'always',
  build: { format: 'directory' },
  // No Markdown code blocks here; Shiki's inline styles would conflict with the CSP.
  markdown: { syntaxHighlight: false },
  integrations: [sitemap({ filter: (page) => !/\/404\/?$/.test(page) })],
  fonts: [
    {
      provider: fontProviders.google(),
      name: 'Baloo 2',
      cssVariable: '--font-baloo',
      weights: [800],
      styles: ['normal'],
      subsets: ['latin'],
      display: 'swap',
      fallbacks: ['sans-serif'],
    },
    {
      provider: fontProviders.google(),
      name: 'Mukta',
      cssVariable: '--font-mukta',
      weights: [400, 600],
      styles: ['normal'],
      subsets: ['latin'],
      display: 'swap',
      fallbacks: ['sans-serif'],
    },
  ],
  security: {
    csp: {
      directives: [
        "default-src 'self'",
        "img-src 'self' data:",
        "font-src 'self'",
        "connect-src 'self'",
        'frame-src https://challenges.cloudflare.com',
        "form-action 'self'",
        "base-uri 'self'",
        "object-src 'none'",
        'upgrade-insecure-requests',
      ],
      scriptDirective: { resources: ["'self'", 'https://challenges.cloudflare.com'] },
    },
  },
  vite: {
    plugins: [tailwindcss()],
    resolve: { alias: { '@catalog': catalogPath } },
    // Dev loop (§12): `php -S 127.0.0.1:8081 -t public` answers the island's POSTs.
    server: { proxy: { '/api': 'http://127.0.0.1:8081' } },
  },
});
