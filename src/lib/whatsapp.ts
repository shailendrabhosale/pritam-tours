// WhatsApp links (§7.3a). Pure: no DOM. The form's message and URL live in wa-message.ts (kept catalog-free for the island).
import { catalog } from './catalog';

export const WA_BASE = `https://wa.me/${catalog.business.whatsapp}`;

const placements = new Set(catalog.placements);

export function directLinkText(placement: string): string {
  return `Hello ${catalog.business.name}, I'd like a trip quote. (via website · ${placement})`;
}

/**
 * A placement-tagged "WhatsApp us" link. Throws for a placement that isn't in
 * catalog.placements, so a typo fails the build instead of shipping an untagged link.
 */
export function directLink(placement: string): string {
  if (!placements.has(placement)) {
    throw new Error(`Unknown WhatsApp placement "${placement}": add it to catalog.placements`);
  }
  return `${WA_BASE}?text=${encodeURIComponent(directLinkText(placement))}`;
}
