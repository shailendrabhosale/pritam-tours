// The slice of the catalog the enquiry rules and message need. EnquiryForm.astro renders it as a JSON
// block, so the browser island never bundles the whole catalog (JS budget, §1).
import type { Catalog } from './catalog';

export interface FormConfig {
  business: string;
  whatsapp: string;
  phoneE164: string;
  phoneDisplay: string;
  trips: Record<string, string>;
  destinations: Record<string, string>;
  vehicles: Record<string, { label: string; seats: number | null }>;
  packages: Record<string, string>;
  placements: string[];
  limits: Record<string, number>;
}

export function formConfig(c: Catalog): FormConfig {
  return {
    business: c.business.name,
    whatsapp: c.business.whatsapp,
    phoneE164: c.business.phoneE164,
    phoneDisplay: c.business.phoneDisplay,
    trips: Object.fromEntries(c.tripTypes.map((t) => [t.id, t.label])),
    destinations: Object.fromEntries(c.destinations.map((d) => [d.slug, d.name])),
    vehicles: Object.fromEntries(c.vehicles.map((v) => [v.id, { label: v.label, seats: v.seats }])),
    packages: Object.fromEntries(c.packages.map((p) => [p.id, p.name])),
    placements: c.placements,
    limits: c.limits,
  };
}
