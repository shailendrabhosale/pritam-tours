// Turns cut-out vehicle pictures into the stickers on the vehicle cards (DECISIONS P25): a thin ink contour and
// a cream die-cut border. Run by hand after adding or replacing a picture; the results are committed.
//   node scripts/vehicle-stickers.mjs [folder]     (default .local/vehicles, git-ignored)
// Input: 5.png, 7.png, 12.png, 17.png, 50.png with a transparent background, facing left. Any may be missing;
// 12 and 17 then come from our own drawings in scripts/vehicle-drawings.
// 7H.png (facing right) is the car on the hero's road: only trimmed and resized, no contour or border.
// Every sticker shares one canvas with the wheels on the same line, so the cards need no per-vehicle CSS.
import { existsSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp'; // Astro's image service, already installed with it

const from = process.argv[2] ?? '.local/vehicles';
const to = 'src/assets/vehicles';
const OUT = { left: 50, top: 50, width: 1080, height: 470 }; // the sticker, about 3× its size on a phone
const W = 1180, H = 570; // worked on with 50 px to spare all round, so the border is never cut off by the edge
const INK = 3, BORDER = 17, ROUND = 26; // contour, border and notch rounding, in canvas pixels
const vehicles = { 5: ['seat_5', 800], 7: ['seat_7', 830], 12: ['tt_12', 790], 17: ['tt_17', 850], 50: ['bus_50', 1030] };

/** Distance from every pixel to the nearest one where `on` is set (exact: Felzenszwalb & Huttenlocher). */
function distance(on) {
  const d = Float64Array.from(on, (v) => (v ? 0 : 1e9));
  const line = (start, step, n) => {
    const f = Float64Array.from({ length: n }, (_, i) => d[start + i * step]);
    const v = [0], z = [-Infinity, Infinity];
    const cross = (q, p) => (f[q] + q * q - f[p] - p * p) / (2 * (q - p));
    for (let q = 1; q < n; q++) {
      while (cross(q, v.at(-1)) <= z[v.length - 1]) v.pop();
      z[v.length] = cross(q, v.at(-1));
      v.push(q);
      z[v.length] = Infinity;
    }
    for (let q = 0, k = 0; q < n; q++) {
      while (z[k + 1] < q) k++;
      d[start + q * step] = (q - v[k]) ** 2 + f[v[k]];
    }
  };
  for (let x = 0; x < W; x++) line(x, W, H);
  for (let y = 0; y < H; y++) line(y * W, 1, W);
  return d.map(Math.sqrt);
}

/** A flat colour whose alpha is 1 where edge(i) ≥ 1, fading over one pixel. */
const layer = (rgb, edge) => {
  const px = Buffer.alloc(W * H * 4);
  for (let i = 0; i < W * H; i++) px.set([...rgb, Math.round(255 * Math.min(1, Math.max(0, edge(i))))], i * 4);
  return { input: px, raw: { width: W, height: H, channels: 4 } };
};

mkdirSync(to, { recursive: true });
if (existsSync(join(from, '7H.png'))) {
  await sharp(join(from, '7H.png')).trim({ background: '#0000', threshold: 10 }).resize({ width: 480 }).webp({ quality: 92, alphaQuality: 100 }).toFile(join(to, 'hero.webp'));
  console.log(`7H.png -> ${to}/hero.webp`);
}
for (const [name, [id, width]] of Object.entries(vehicles)) {
  const file = [join(from, `${name}.png`), `scripts/vehicle-drawings/${name}.svg`].find(existsSync);
  if (!file) { console.log(`${name}.png: not in ${from}, skipped`); continue; }
  const { isOpaque } = await sharp(file).stats();
  if (isOpaque) { console.error(`${name}.png: the background isn't transparent, skipped`); process.exitCode = 1; continue; }

  const cut = await sharp(file).trim({ background: '#0000', threshold: 10 }).resize({ width }).png().toBuffer({ resolveWithObject: true });
  const at = { left: Math.round((W - width) / 2), top: OUT.top + OUT.height - cut.info.height - BORDER - 4 };
  const vehicle = await sharp({ create: { width: W, height: H, channels: 4, background: '#0000' } })
    .composite([{ input: cut.data, ...at }]).png().toBuffer();
  const alpha = await sharp(vehicle).extractChannel('alpha').raw().toBuffer();

  // Everything reachable from the corner is outside; see-through windows are not, so they get the cream backing.
  const outside = new Uint8Array(W * H);
  for (const todo = [0]; todo.length; ) {
    const i = todo.pop();
    if (outside[i] || alpha[i] > 128) continue;
    outside[i] = 1;
    if (i % W) todo.push(i - 1);
    if (i % W < W - 1) todo.push(i + 1);
    if (i >= W) todo.push(i - W);
    if (i < W * (H - 1)) todo.push(i + W);
  }
  const toVehicle = distance(outside.map((v) => 1 - v));
  const toOutside = distance(outside);
  // Grow past the border, then shrink back: notches (between the wheels, under a mirror) come out rounded.
  const toFar = distance(Uint8Array.from(toVehicle, (v) => (v > BORDER + ROUND ? 1 : 0)));

  const sticker = await sharp({ create: { width: W, height: H, channels: 4, background: '#0000' } })
    .composite([
      layer([255, 252, 246], (i) => toFar[i] - ROUND + 0.5),
      layer([26, 10, 38], (i) => (toVehicle[i] > 0 ? INK + 0.5 - toVehicle[i] : 3 - toOutside[i])),
      { input: vehicle },
    ])
    .png().toBuffer();
  await sharp(sticker).extract(OUT).webp({ quality: 92, alphaQuality: 100 }).toFile(join(to, `${id}.webp`));
  console.log(`${file} -> ${to}/${id}.webp`);
}
