// Hand-drawn doodle motifs for the craft-paper theme (DECISIONS P24): chalk-line icons in a 32 × 32 box,
// stroked (never filled) with round caps. Generic shapes only: no real landmarks, brands or vehicle models.
// Destination cards tile their own set behind the text (Doodles.astro); the CSS wallpaper tiles in
// src/styles/paper/ are drawn in the same style.
import type { ArtTheme } from './catalog';

/** A circle as path data, so every motif stays a single `d` string. */
const o = (x: number, y: number, r: number) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0`;
/** A dot: a zero-length segment that the round cap draws as a disc. */
const dot = (x: number, y: number) => `M${x} ${y}h.01`;
/** Ruffled flower head (marigold): n scallops around a centre. */
const ruffle = (cx: number, cy: number, r: number, n: number) => {
  const pt = (a: number, rr: number) => `${(cx + rr * Math.cos(a)).toFixed(1)} ${(cy + rr * Math.sin(a)).toFixed(1)}`;
  const step = (2 * Math.PI) / n;
  let d = `M${pt(0, r)}`;
  for (let i = 0; i < n; i++) d += `Q${pt((i + 0.5) * step, r * 1.45)} ${pt((i + 1) * step, r)}`;
  return `${d}Z`;
};

export const motifs = {
  // shared
  star: 'M16 3l3.5 8.6 9.3.6-7.2 6 2.4 9L16 22.2 8 27.2l2.4-9-7.2-6 9.3-.6z',
  sparkle: 'M16 3q1 12 13 13-12 1-13 13-1-12-13-13 12-1 13-13z',
  sun: `${o(16, 16, 6)}M16 3v4m0 18v4M3 16h4m18 0h4M6.8 6.8l2.8 2.8m12.8 12.8 2.8 2.8M6.8 25.2l2.8-2.8M22.4 9.6l2.8-2.8`,
  cloud: 'M8 23h16a5 5 0 0 0 0-10 7 7 0 0 0-13-1 5.5 5.5 0 0 0-3 11z',
  wave: 'M2 13q3.5-5 7 0t7 0 7 0 7 0M2 21q3.5-5 7 0t7 0 7 0 7 0',
  peaks: 'M2 27l9-15 5 7 5-10 9 18zm7-10 2 2 2-2',
  palm: 'M17 29q-2-9 1-18m0 0q-7-4-12 0m12 0q-5-8-10-7m10 7q5-7 10-5m-10 5q8-1 11 5',
  birds: 'M3 14q3-4 6 0 3-4 6 0m4 6q3-4 6 0 3-4 6 0',
  plane: 'M3 15 29 5l-8 22-6-8zm12 4L29 5',
  pin: `M16 29s-9-9.5-9-16a9 9 0 0 1 18 0c0 6.5-9 16-9 16z${o(16, 13, 3)}`,
  camera: `M4 11h5l2-3h10l2 3h5v14H4z${o(16, 18, 4.5)}`,
  suitcase: 'M5 11h22v15H5zm7 0V7h8v4M5 17h22',
  car: `M2 22v-4q0-3 4-3.5l4-4.5q1.5-1.5 4-1.5h6q2.5 0 4 2l3 4q3 .5 3 3.5v4zm10-7.5 2.5-3.5H19v3.5zm9 0v-3.5h1.5l2.5 3.5z${o(9, 22, 3)}${o(23, 22, 3)}`,
  swirl: 'M17 16a1.5 1.5 0 1 0-2.5 1.5 4 4 0 1 0 6-4.5 7 7 0 1 0-10 9.5 10 10 0 0 0 14-1',
  // hills
  strawberry: `M16 28C8 24 5 16 8 12c3-3 13-3 16 0 3 4 0 12-8 16zM11 10l2-4 3 3 3-3 2 4${dot(12, 16)}${dot(16, 15)}${dot(20, 16)}${dot(14, 20)}${dot(18, 20)}${dot(16, 24)}`,
  leaf: 'M6 26C6 12 16 5 27 5c0 12-7 21-21 21zm0 0 13-13',
  mesa: 'M2 27l6-12h16l6 12M9 19h14m-12 4h4',
  river: 'M4 3c10 5 2 11 12 14s4 9 12 12M10 3c10 5 2 11 12 14s4 9 8 10',
  grass: 'M6 27q1-8 4-12m2 12q0-10-2-15m6 15q1-9 5-13m-1 13q0-7 3-10',
  raincloud: 'M8 19h16a5 5 0 0 0 0-10 7 7 0 0 0-13-1 5.5 5.5 0 0 0-3 11zm3 4-2 5m8-5-2 5m8-5-2 5',
  umbrella: 'M3 16a13 13 0 0 1 26 0q-3.2-3-6.5 0-3.2-3-6.5 0-3.2-3-6.5 0-3.2-3-6.5 0zm13 0v10a3 3 0 0 1-6 0',
  drop: 'M16 4s-8 10-8 15a8 8 0 0 0 16 0c0-5-8-15-8-15zm-4 16a4 4 0 0 0 3 3',
  chai: 'M7 12h16l-2 15H9zm16 3h3a3 3 0 0 1 0 6h-4M12 9q-2-3 0-6m5 6q-2-3 0-6',
  waterfall: 'M3 7h8m10 0h8M11 7v16m5-16v20m5-20v16M7 27q3-3 6 0t6 0 6 0',
  ghat: 'M6 29l18-6L8 17l16-6-12-6',
  train: `M4 24V12a4 4 0 0 1 4-4h18v16zm0-6h22M9 12h4v3H9zm8 0h4v3h-4zM2 29h28${o(9, 26, 2)}${o(21, 26, 2)}`,
  tunnel: 'M3 28V16a13 13 0 0 1 26 0v12M9 28V18a7 7 0 0 1 14 0v10',
  // coast
  fort: 'M3 28V14h3v-3h3v3h3v-3h3v3h3v-3h3v3h3v-3h3v3h3v14zm10 0v-6a3 3 0 0 1 6 0v6',
  sailboat: 'M4 22h24l-4 6H8zm12-2V4l10 16zm-3 0V8l-8 12',
  gull: 'M3 15q6-7 13 1 7-8 13-1',
  anchor: `M16 7v21M10 13h12M6 20a10 10 0 0 0 20 0M6 20l-2 3m22-3 2 3${o(16, 4.5, 2.5)}`,
  shrine: 'M8 28V18h16v10zm2-10 6-12 6 12m-6-12V3l5 2-5 2m-2 21v-5a2 2 0 0 1 4 0v5',
  shell: 'M16 28 5 14a12 10 0 0 1 22 0zm0 0-6-17m6 17V9m0 19 6-17',
  coconut: `${o(16, 18, 10)}${dot(13, 15)}${dot(19, 15)}${dot(16, 19)}M16 8q2-5 7-5`,
  lighthouse: 'M12 28l1.5-18h5L20 28zm-1-18h10m-8 0V7h6v3m-3-3V5m-3.4 11h6.8m-7.2 6h7.6M21 7l7-3m-7 5h7M11 7 4 4m7 5H4',
  mango: 'M22 6c7 4 6 16-4 21-5 2.5-10 1-11-2-2-6 2-13 7-17 3-2 5-3 8-2zm0 0c1-3 4-4 7-3-1 3-4 4-7 3z',
  cliff: 'M2 29V12l5-3 4 2 6-4 2 3v19m2-6q2.5-3 5 0t5 0m-10 5q2.5-3 5 0t5 0',
  fish: `M4 16c5-8 15-8 20 0-5 8-15 8-20 0zm20 0 6-6v12z${dot(9, 15)}`,
  mask: `M5 11h22a2 2 0 0 1 2 2v5a5 5 0 0 1-5 5h-3l-3-3-3 3H8a5 5 0 0 1-5-5v-5a2 2 0 0 1 2-2zm22 0V5a2 2 0 0 1 4 0`,
  bubbles: `${o(10, 23, 4)}${o(19, 15, 3)}${o(14, 7, 2)}${o(24, 25, 2)}`,
  // heritage, vineyard, pilgrim
  dome: 'M6 28V17h20v11M9 17a7 7 0 0 1 14 0m-7-7V6m-2 22v-6a2 2 0 0 1 4 0v6M3 28h26',
  ripples: 'M4 22q4-3 8 0t8 0 8 0M8 27q4-3 8 0t8 0M10 17q3-2 6 0t6 0',
  chappal: 'M11 4c6-1 10 3 10 9s-2 9-2 13-6 4-7 1-2-9-3-14-1-9 2-9zm-1 9q5-3 10 0m-5-1V6',
  sugarcane: 'M12 29 20 3m-8.5 20 2.5 1m-1-6 2.5 1m-1-6 2.5 1m-1-6 2.5 1M20 3q5 1 7 5m-8-2q-5-1-8 2',
  grapes: `${o(12, 12, 3)}${o(18, 12, 3)}${o(9, 17, 3)}${o(15, 17, 3)}${o(21, 17, 3)}${o(12, 22, 3)}${o(18, 22, 3)}${o(15, 27, 2.5)}M15 9V4q4-3 9-1`,
  vineleaf: 'M16 28V14m0 14C6 26 3 18 5 12c3 1 5-1 4-5 3 1 5-1 7-4 2 3 4 5 7 4-1 4 1 6 4 5 2 6-1 14-11 16z',
  rows: 'M3 26q13-6 26 0M3 20q13-6 26 0M3 14q13-6 26 0',
  diya: 'M4 20c2 7 22 7 24 0zm12-2c-4-5 0-9 0-13 1 4 4 8 0 13z',
  marigold: `${ruffle(16, 16, 9, 12)}${o(16, 16, 3.5)}`,
  garland: `M2 6q14 20 28 0${o(6, 11.5, 2)}${o(10.5, 15, 2)}${o(16, 16.5, 2)}${o(21.5, 15, 2)}${o(26, 11.5, 2)}`,
  bell: `M10 24v-9a6 6 0 0 1 12 0v9zm-2 0h16M16 9V5${dot(16, 27)}`,
  // goa
  hammock: 'M4 28V8m24 20V8M4 12q12 14 24 0M4 12q12 8 24 0',
  canoe: 'M2 18q14 10 28 0zm7 0v3m14-3v3M24 5l-8 16m-1 1-2 5 2.5 1 2-5z',
  parasol: 'M3 14a13 9 0 0 1 26 0zm13-9v24m-6.5-15L16 5l6.5 9M12 29h8',
  surfboard: 'M16 2c7 7 7 21 0 28-7-7-7-21 0-28zm0 2v24',
  parasail: `M3 12a13 8 0 0 1 26 0q-6.5-3-13 0-6.5-3-13 0zm0 0 13 14m13-14L16 26m0-17v17${o(16, 28, 1.5)}`,
  flipflop: 'M10 4c5 0 6 6 5 12s1 13-4 13-4-7-4-13-1-12 3-12zm-3 10 4-5 4 5',
  lights: `M1 6q15 10 30 0${o(5, 11, 2)}${o(11, 14, 2)}${o(17, 15, 2)}${o(23, 13.5, 2)}${o(28.5, 10.5, 2)}`,
  notes: `M10 24V8l14-3v16M10 12l14-3${o(7.5, 24, 2.5)}${o(21.5, 21, 2.5)}`,
  lantern: 'M11 8h10l2 4v10l-2 4H11l-2-4V12zm-2 4h14M9 22h14M16 8V4m-2 0h4m-3 22v3',
  drink: `${o(16, 20, 9)}M8 16q8 4 16 0m-6-3 5-10h4`,
  house: 'M5 28V14l11-8 11 8v14zM3 15 16 5l13 10M13 28v-7h6v7M8 17h4v4H8zm12 0h4v4h-4z',
  lamp: 'M16 29V10m-4 19h8m-4-19q0-5 5-5m-3 0h6l-1 4h-4z',
  bridge: 'M2 14h28M4 14v14m24-14v14M4 28a6 6 0 0 1 12 0m0 0a6 6 0 0 1 12 0',
  ferry: 'M3 18h26l-4 7H7zm6 0v-5h14v5',
  moon: 'M20 4a12 12 0 1 0 8 20 9.5 9.5 0 1 1-8-20z',
  hut: 'M4 16 16 6l12 10M7 15v13h18V15m-12 13v-7h6v7M8 12l-3 4m19-4 3 4',
} as const;

export type Motif = keyof typeof motifs;

/** Each destination's own doodles (no two cards share a set), drawn from its place and region. */
export const themeMotifs: Record<ArtTheme, Motif[]> = {
  hill: ['strawberry', 'peaks', 'cloud', 'leaf', 'sparkle'],
  plateau: ['mesa', 'river', 'grass', 'birds', 'sun'],
  monsoon: ['raincloud', 'umbrella', 'waterfall', 'chai', 'drop'],
  ridge: ['ghat', 'train', 'tunnel', 'peaks', 'cloud'],
  coast: ['fort', 'sailboat', 'gull', 'anchor', 'wave'],
  konkan: ['shrine', 'palm', 'shell', 'coconut', 'wave'],
  cliff: ['lighthouse', 'mango', 'cliff', 'gull', 'wave'],
  sea: ['fish', 'mask', 'bubbles', 'star', 'wave'],
  heritage: ['dome', 'ripples', 'chappal', 'sugarcane', 'sun'],
  vineyard: ['grapes', 'vineleaf', 'rows', 'peaks', 'sun'],
  pilgrim: ['diya', 'marigold', 'garland', 'bell', 'sparkle'],
  goa: ['fort', 'palm', 'sun', 'wave', 'sparkle'],
  cove: ['hammock', 'canoe', 'shell', 'palm', 'wave'],
  surf: ['parasol', 'surfboard', 'parasail', 'flipflop', 'wave'],
  shack: ['lights', 'notes', 'lantern', 'drink', 'star'],
  city: ['house', 'lamp', 'bridge', 'ferry', 'star'],
  crescent: ['moon', 'canoe', 'palm', 'hut', 'star'],
};
