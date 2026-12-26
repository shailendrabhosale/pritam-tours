// §6.2: re-measure every text/background pair the design uses. AA: ≥ 4.5:1 text, ≥ 3:1 UI boundaries and focus.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const css = readFileSync('src/styles/global.css', 'utf8');
const token = (name: string) => {
  const m = css.match(new RegExp(String.raw`--color-${name}:\s*(#[0-9a-f]{6})`, 'i'));
  if (!m) throw new Error(`no --color-${name} in global.css`);
  return m[1];
};
const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const lum = (hex: string) => {
  const [r, g, b] = rgb(hex).map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const ratio = (a: string, b: string) => {
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};
/** Colour of `top` at `alpha` over `base` (Tailwind's bg-x/50 etc.). */
const blend = (top: string, alpha: number, base: string) =>
  `#${rgb(top).map((v, i) => Math.round(v * alpha + rgb(base)[i] * (1 - alpha)).toString(16).padStart(2, '0')).join('')}`;

const c = Object.fromEntries(
  ['cream', 'paper', 'ink', 'muted', 'plum', 'action', 'green', 'sun', 'sea', 'sky-top', 'sand', 'foam', 'night', 'deep', 'mango', 'sunset', 'field'].map((n) => [n, token(n)]),
) as Record<string, string>;
const white = '#ffffff';
const mango = c.mango;
/** The hero form is frosted glass (vellum): plum at 62 % over the scene; the lightest paper strip behind it is mango. */
const glassWorst = blend(c.plum, 0.62, mango);
// DECISIONS P24: text sits on doodled paper. Worst case: right on a doodle line in the brightest ink (sun).
const wallpaperOpacity = Number(readFileSync('src/styles/paper/wallpaper.svg', 'utf8').match(/<g [^>]*opacity="([\d.]+)"/)![1]);
const pageWorst = blend(c.sun, wallpaperOpacity, c.cream);
const doodleOpacity = Number(css.match(/\.doodles \{[^}]*opacity:\s*([\d.]+)/)![1]);
const doodleWorst = blend(c.sun, doodleOpacity, c.paper);
const inkOpacity = Number(readFileSync('src/styles/paper/plain-ink.svg', 'utf8').match(/<g [^>]*opacity="([\d.]+)"/)![1]);
/** Hero clouds are chalk outlines drifting behind the kicker, H1 and lead: sky-top at .cloud's opacity, over a doodle. */
const cloudOpacity = Number(css.match(/\.cloud \{[^}]*opacity:\s*([\d.]+)/)![1]);
const cloudWorst = blend(c['sky-top'], cloudOpacity, pageWorst);
/** Tape labels on card art: sand at 92 % over whatever the photo has there, black at worst. */
const tapeWorst = blend(c.sand, 0.92, '#000000');

// DECISIONS P17 colours, P24 paper. AA: ≥ 4.5:1 text.
const text: [string, string, string][] = [
  ['ink on cream (page)', c.ink, c.cream],
  ['ink on paper (cards)', c.ink, c.paper],
  ['muted on cream', c.muted, c.cream],
  ['muted on paper', c.muted, c.paper],
  ['ink on a page doodle (section text)', c.ink, pageWorst],
  ['muted on a page doodle (section intros)', c.muted, pageWorst],
  ['white on a page doodle (hero H1, vehicles title)', white, pageWorst],
  ['sun on a page doodle (hero H1 accent)', c.sun, pageWorst],
  ['foam on a page doodle (hero lead, vehicles intro)', c.foam, pageWorst],
  ['ink on a doodle over paper (destination cards)', c.ink, doodleWorst],
  ['muted on a doodle over paper (destination cards)', c.muted, doodleWorst],
  ['ink on white/10 over a doodle over paper (card buttons)', c.ink, blend(white, 0.1, doodleWorst)],
  ['ink on night (trust strip)', c.ink, c.night],
  ['ink on deep (paper sheets: destinations, How it works, footer)', c.ink, c.deep],
  ['muted on deep (paper sheets)', c.muted, c.deep],
  ['sun links on deep (footer)', c.sun, c.deep],
  ['ink on glass over mango (form labels, worst case)', c.ink, glassWorst],
  ['muted on glass over mango (form hints, worst case)', c.muted, glassWorst],
  ['sun links on glass over mango (form privacy links)', c.sun, glassWorst],
  ['plum on field (mono form fields)', c.plum, c.field],
  ['white on sea (selected trip pill)', white, c.sea],
  ['white on action (magenta buttons, bar)', white, c.action],
  ['white on green (WhatsApp buttons)', white, c.green],
  ['ink on white/10 over paper (glass buttons, chips)', c.ink, blend(white, 0.1, c.paper)],
  ['ink on white/20 over deep (chip hover)', c.ink, blend(white, 0.2, c.deep)],
  ['plum on sun (kicker tape, selected mood chip, step numbers)', c.plum, c.sun],
  ['plum on mango (ribbon, service tile)', c.plum, c.mango],
  ['plum on sunset (service tile)', c.plum, c.sunset],
  ['plum on a plum doodle over sunset (contact band)', c.plum, blend(c.plum, inkOpacity, c.sunset)],
  ['plum on sky-top (service tile)', c.plum, c['sky-top']],
  ['plum on sand tape over a dark photo (media tag)', c.plum, tapeWorst],
  ['sun links on paper', c.sun, c.paper],
  ['sun links on cream', c.sun, c.cream],
  ['plum count on plum/40 over sun (checked mood chip badge)', c.plum, blend(c.plum, 0.4, c.sun)],
  ['ink on plum/50 over glass (unchecked trip tab)', c.ink, blend(c.plum, 0.5, glassWorst)],
  ['white on a cloud over a doodle (hero H1)', white, cloudWorst],
  ['foam on a cloud over a doodle (hero lead)', c.foam, cloudWorst],
];
const ui: [string, string, string][] = [
  ['ink focus ring on cream', c.ink, c.cream],
  ['ink focus ring on paper', c.ink, c.paper],
  ['sun focus ring on glass (form sits in the .on-dark hero)', c.sun, glassWorst],
  ['sun focus ring on a page doodle (hero, vehicles)', c.sun, pageWorst],
  ['ink focus ring on deep (paper sheets)', c.ink, c.deep],
  ['plum focus ring on a doodle over sunset (contact band)', c.plum, blend(c.plum, inkOpacity, c.sunset)],
  ['sea valid-field border on field', c.sea, c.field],
  ['field fill against glass (field edge)', c.field, glassWorst],
];

describe('contrast', () => {
  it.each(text)('%s ≥ 4.5:1', (_n, fg, bg) => expect(ratio(fg, bg)).toBeGreaterThanOrEqual(4.5));
  it.each(ui)('%s ≥ 3:1', (_n, fg, bg) => expect(ratio(fg, bg)).toBeGreaterThanOrEqual(3));
  it('pins the measured button ratios', () => {
    expect(ratio(white, c.action)).toBeCloseTo(5.87, 1);
    // §6.2 says 5.73:1; the WCAG formula gives 4.51:1. Still AA, with almost no margin (DECISIONS P12).
    expect(ratio(white, c.green)).toBeCloseTo(4.51, 1);
  });
});
