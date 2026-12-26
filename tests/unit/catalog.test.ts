// Catalog rules from §2, §6.1, §7.1 and D12, checked for the real catalog and the e2e fixture catalog.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { slugify, type Catalog } from '../../src/lib/catalog';

const load = (p: string) => JSON.parse(readFileSync(p, 'utf8')) as Catalog;
const real = load('src/data/catalog.json');
const fixture = load('tests/fixtures/catalog.fixture.json');
const wordCount = (paras: string[] = []) => paras.join(' ').split(/\s+/).filter(Boolean).length;

/** Every placement the site can render or store (§7.1, §7.3a). */
function derivedPlacements(c: Catalog): string[] {
  return [
    'header', 'hero', 'hero-form', 'footer', 'noscript', 'mobile-bar', 'faq', 'contact',
    ...c.tripTypes.map((t) => `service-${t.id}`),
    ...c.destinations.map((d) => `destination-${d.slug}`),
    ...c.vehicles.filter((v) => v.id !== 'suggest').map((v) => `vehicle-${v.id}`),
    ...c.routes.map((r) => `route-${r.id}`),
    ...c.packages.map((p) => `package-${p.id}`),
  ];
}

describe.each([
  ['real', real],
  ['fixture', fixture],
])('%s catalog', (_name, c) => {
  it('has the §2 business facts', () => {
    expect(c.business).toMatchObject({
      name: 'Pritam Tours and Travels',
      alternateNames: ['Pritam Tours & Travels', 'Pritam Tours', 'Pritam Cabs'],
      owner: { name: 'Pritam Nikam', role: 'Owner' },
      origin: 'https://pritamtours.in',
      phoneE164: '+919022009191',
      whatsapp: '917083184709',
      address: { street: 'Kolhapur Central Bus Stand (KBS), Station Road, Shahupuri', city: 'Kolhapur', postalCode: '416003' },
    });
  });

  it('has the 3 trip types with Round Trip as default', () => {
    expect(c.tripTypes.map((t) => t.id)).toEqual(['round_trip', 'one_way', 'sightseeing']);
    expect(c.defaultTripType).toBe('round_trip');
  });

  it('has the §7.1 vehicle whitelist', () => {
    expect(c.vehicles.map((v) => v.id)).toEqual(['suggest', 'seat_5', 'seat_7', 'tt_12', 'tt_17', 'bus_50']);
  });

  it('has 17 destinations with slugs from the §2 rule', () => {
    expect(c.destinations).toHaveLength(17);
    for (const d of c.destinations) expect(d.slug).toBe(slugify(d.name));
    expect(new Set(c.destinations.map((d) => d.slug)).size).toBe(17);
  });

  it('gives every destination card its own art scene', () => {
    expect(new Set(c.destinations.map((d) => d.theme)).size).toBe(c.destinations.length);
  });

  it('lists exactly the placements the site can produce', () => {
    expect([...c.placements].sort()).toEqual(derivedPlacements(c).sort());
  });

  it('keeps every placement within the enquiries.cta column (VARCHAR(32))', () => {
    expect(c.placements.filter((p) => p.length > 32)).toEqual([]);
  });

  it('builds a destination page only with at least 150 words of copy', () => {
    for (const d of c.destinations.filter((x) => x.page)) expect(wordCount(d.longCopy)).toBeGreaterThanOrEqual(150);
  });

  it('builds a route page only with 300+ words, 4–6 FAQs and a source for its facts', () => {
    for (const r of c.routes.filter((x) => x.page)) {
      expect(wordCount(r.copy)).toBeGreaterThanOrEqual(300);
      expect(r.faqs?.length ?? 0).toBeGreaterThanOrEqual(4);
      expect(r.faqs?.length ?? 0).toBeLessThanOrEqual(6);
      if (r.distanceKm || r.driveTime) expect(r.factsSource).toBeTruthy();
    }
  });

  it('keeps ids unique', () => {
    for (const list of [c.faqs, c.trustClaims, c.packages, c.routes]) {
      const ids = list.map((x) => x.id);
      expect(new Set(ids).size).toBe(ids.length);
    }
  });
});

describe('real catalog launch defaults (§2, §16)', () => {
  it('keeps owner slots empty', () => {
    expect(real.business.gbpUrl).toBeNull();
    expect(real.business.mapsUrl).toBeNull();
    expect(real.business.email).toBeNull();
    expect(real.business.social).toEqual([]);
    expect(real.packages).toEqual([]);
    expect(real.routes).toEqual([]);
    expect(real.destinations.filter((d) => d.page)).toEqual([]);
  });

  it('confirms only the 3 launch trust claims', () => {
    expect(real.trustClaims.filter((t) => t.confirmed).map((t) => t.text)).toEqual([
      'Personal quote on WhatsApp',
      'Vehicles from 5 to 50 seats',
      'One-way, round trip & sightseeing',
    ]);
  });

  it('has no owner-approved FAQ yet, and the reply-time FAQ is still a placeholder', () => {
    expect(real.faqs.filter((f) => f.ownerApproved)).toEqual([]);
    expect(real.faqs.find((f) => f.id === 'reply-time')?.a).toMatch(/^TODO\(owner\)/);
  });

  it('has no fare or price wording anywhere', () => {
    const text = JSON.stringify(real);
    expect(text).not.toMatch(/₹|\/km\b|\bfare from|\bstarting at|\bcheapest|\blowest/i);
  });
});
