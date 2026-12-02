// The form's WhatsApp message and URL (§7.3, D3). Pure. Kept apart from whatsapp.ts, which imports the
// whole catalog for build-time links, so the browser island stays small (DECISIONS P18).
import { formatDate, formatTime } from './dates';
import type { Enquiry } from './enquiry-rules';
import type { FormConfig } from './form-config';

/** "PT-" + the first 8 hex characters of the client UUID, uppercased. The server recomputes it. */
export const refFromUuid = (uuid: string) => `PT-${uuid.replace(/-/g, '').slice(0, 8).toUpperCase()}`;

/** Keeps the user's line breaks and indents continuation lines by two spaces. */
const field = (label: string, v: string) => `${label}: ${v.replace(/\n/g, '\n  ')}`;

const cut = (s: string, n: number, suffix: string) => [...s].slice(0, n).join('') + suffix;

export function formMessage(e: Enquiry, cfg: FormConfig, ref: string, notes = e.notes, places = e.placesToVisit) {
  const lines = [
    `Hello ${cfg.business}, I'd like a quote for this trip.`,
    `Ref: ${ref}`,
    `Trip: ${cfg.trips[e.tripType]}`,
    field('Name', e.customerName),
    `Mobile: ${e.mobile}`,
    field('Pickup', e.pickupLocation),
    e.tripType === 'sightseeing'
      ? field('Places', places ?? '')
      : field('Drop', e.destinationId === 'other' ? (e.destinationOther ?? '') : cfg.destinations[e.destinationId!]),
    `Date: ${formatDate(e.pickupDate)}, ${formatTime(e.pickupTime)}`,
  ];
  if (e.returnDate) lines.push(`Return: ${formatDate(e.returnDate)}`);
  lines.push(`Passengers: ${e.passengers}`);
  if (e.vehicle !== 'suggest') lines.push(`Vehicle: ${cfg.vehicles[e.vehicle].label}`);
  if (e.packageIds.length) lines.push(`Packages: ${e.packageIds.map((id) => cfg.packages[id]).join(', ')}`);
  if (notes) lines.push(field('Notes', notes));
  return lines.join('\n');
}

const url = (cfg: FormConfig, text: string) => `https://wa.me/${cfg.whatsapp}?text=${encodeURIComponent(text)}`;

/**
 * The wa.me URL for a valid enquiry. Past limits.maxWaUrl characters it trims the notes, then the places,
 * marking the cut with "… (full details saved — Ref PT-…)"; the server keeps the full text (§7.3).
 */
export function formUrl(e: Enquiry, cfg: FormConfig, ref: string): string {
  const max = cfg.limits.maxWaUrl;
  const full = url(cfg, formMessage(e, cfg, ref));
  if (full.length <= max) return full;
  const mark = `… (full details saved — Ref ${ref})`;
  const fits = (notes: string, places: string | null) => url(cfg, formMessage(e, cfg, ref, notes, places)).length <= max;

  // Longest prefix of `s` (in code points) for which `ok` holds; binary search, since each probe re-encodes.
  const longest = (s: string, ok: (t: string) => boolean) => {
    let lo = 0;
    let hi = [...s].length;
    while (lo < hi) {
      const mid = Math.ceil((lo + hi) / 2);
      if (ok(cut(s, mid, mark))) lo = mid;
      else hi = mid - 1;
    }
    return cut(s, lo, mark);
  };

  let notes = e.notes;
  let places = e.placesToVisit;
  if (notes) {
    notes = longest(notes, (n) => fits(n, places));
    if (fits(notes, places)) return url(cfg, formMessage(e, cfg, ref, notes, places));
  }
  if (places) places = longest(places, (p) => fits(notes, p));
  return url(cfg, formMessage(e, cfg, ref, notes, places));
}
