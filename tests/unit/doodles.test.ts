// DECISIONS P24: every destination card tiles its own doodles (Doodles.astro), drawn from lib/doodles.ts.
import { describe, expect, it } from 'vitest';
import { motifs, themeMotifs } from '../../src/lib/doodles';
import { catalog } from '../../src/lib/catalog';

describe('destination doodles', () => {
  it('gives every card theme a set of five known motifs (Doodles.astro has five spots)', () => {
    for (const d of catalog.destinations) {
      const set = themeMotifs[d.theme];
      expect(set, d.slug).toHaveLength(5);
      for (const m of set) expect(motifs[m], `${d.slug}: ${m}`).toBeTruthy();
    }
  });
  it('never repeats a set, so no two cards share their doodles', () => {
    const sets = catalog.destinations.map((d) => themeMotifs[d.theme].join());
    expect(new Set(sets).size).toBe(sets.length);
  });
});
