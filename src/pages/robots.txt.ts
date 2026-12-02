// robots.txt (§10): production allows all and lists the sitemap; staging (SITE_ENV=staging) disallows all.
// Staging also gets an X-Robots-Tag: noindex header from its .htaccess (Phase 5).
import type { APIRoute } from 'astro';

export const GET: APIRoute = ({ site }) => {
  const staging = process.env.SITE_ENV === 'staging';
  const body = staging
    ? 'User-agent: *\nDisallow: /\n'
    : `User-agent: *\nAllow: /\n\nSitemap: ${new URL('sitemap-index.xml', site).href}\n`;
  return new Response(body, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
};
