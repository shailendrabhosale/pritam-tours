// Placement-tagged direct links (§7.3a, D4).
import { describe, expect, it } from 'vitest';
import { catalog } from '../../src/lib/catalog';
import { directLink, directLinkText, WA_BASE } from '../../src/lib/whatsapp';

describe('directLink', () => {
  it.each(catalog.placements)('tags %s', (placement) => {
    const url = new URL(directLink(placement));
    expect(`${url.origin}${url.pathname}`).toBe('https://wa.me/917083184709');
    const text = url.searchParams.get('text');
    expect(text).toBe(`Hello Pritam Tours and Travels, I'd like a trip quote. (via website · ${placement})`);
    expect(text).not.toMatch(/\bbook|booking|confirm/i);
  });

  it('throws on an unknown placement so a typo fails the build', () => {
    expect(() => directLink('heder')).toThrow(/Unknown WhatsApp placement/);
  });

  it('uses encodeURIComponent on the greeting', () => {
    expect(directLink('faq')).toBe(`${WA_BASE}?text=${encodeURIComponent(directLinkText('faq'))}`);
  });
});
