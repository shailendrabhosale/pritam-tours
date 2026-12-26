// Typed view of src/data/catalog.json (or the test catalog set by PT_CATALOG, see astro.config.mjs).
// Pure: no DOM, safe to import from build code, browser code and tests.
import raw from '@catalog';

export type TripTypeId = 'round_trip' | 'one_way' | 'sightseeing';
export type ArtTheme =
  | 'hill' | 'plateau' | 'monsoon' | 'ridge' | 'coast' | 'konkan'
  | 'sea' | 'heritage' | 'vineyard' | 'pilgrim' | 'goa' | 'city'
  | 'cove' | 'surf' | 'shack' | 'crescent' | 'cliff';
export type VehicleArtKind = 'car' | 'suv' | 'van' | 'van-long' | 'bus';
export type TrustIcon = 'chat' | 'seats' | 'route' | 'clock' | 'shield' | 'sparkle';

export interface Business {
  name: string;
  /** Other names customers search for (DECISIONS P27). */
  alternateNames: string[];
  origin: string;
  /** Calls only. WhatsApp enquiries go to `whatsapp`, a separate number (DECISIONS P26). */
  phoneDisplay: string;
  phoneE164: string;
  phoneJsonLd: string;
  whatsapp: string;
  gbpUrl: string | null;
  mapsUrl: string | null;
  address: { street: string; city: string; postalCode: string } | null;
  email: string | null;
  social: { label: string; url: string }[];
  /** Named in the contact band and the JSON-LD (P29), and beside the hero headline once src/assets/owner.* exists. */
  owner?: { name: string; role: string };
}
export interface TripType { id: TripTypeId; label: string; title: string; blurb: string; cta: string }
export interface Vehicle { id: string; label: string; seats: number | null; seatsLabel?: string; art?: VehicleArtKind }
export interface Destination {
  slug: string;
  name: string;
  region: string;
  theme: ArtTheme;
  blurb: string;
  /** true only with owner-approved unique copy of at least 150 words (§6.1). */
  page: boolean;
  longCopy?: string[];
}
export interface Package { id: string; name: string; summary?: string; duration?: string }
export interface QA { q: string; a: string }
export interface Route {
  id: string;
  from: string;
  to: string;
  /** Catalog slug of the drop, or null when the drop isn't one of the destinations. */
  destinationId: string | null;
  /** true only for an owner-confirmed pickup city and route (§6.1, D12). */
  page: boolean;
  distanceKm?: number;
  driveTime?: string;
  /** Who gave the distance and drive time: the owner, or a cited source. */
  factsSource?: string;
  copy?: string[];
  faqs?: QA[];
}
export interface Faq { id: string; q: string; a: string; link?: { href: string; text: string }; ownerApproved: boolean }
export interface TrustClaim { id: string; text: string; icon: TrustIcon; confirmed: boolean }
export interface Catalog {
  business: Business;
  tripTypes: TripType[];
  defaultTripType: TripTypeId;
  vehicles: Vehicle[];
  destinations: Destination[];
  packages: Package[];
  routes: Route[];
  faqs: Faq[];
  trustClaims: TrustClaim[];
  placements: string[];
  limits: Record<string, number>;
}

export const catalog = raw as unknown as Catalog;
export const business = catalog.business;

/** Render nothing that the owner hasn't approved or confirmed (§2 placeholder slots). */
export const approvedFaqs = catalog.faqs.filter((f) => f.ownerApproved);
export const confirmedTrustClaims = catalog.trustClaims.filter((c) => c.confirmed);
export const vehicleCategories = catalog.vehicles.filter((v) => v.id !== 'suggest');
export const destinationPages = catalog.destinations.filter((d) => d.page);
export const routePages = catalog.routes.filter((r) => r.page);
export const regions = [...new Set(catalog.destinations.map((d) => d.region))];

export const addressLine = business.address && `${business.address.street}, ${business.address.city} – ${business.address.postalCode}`;
export const telHref = `tel:${business.phoneE164}`;

/** Slug rule from §2: lowercase, non-alphanumerics → "-". */
export function slugify(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}

/** Destination moods for the explorer chips (P17), derived from each card's art theme. */
export const moods = [
  { id: 'all', label: 'All getaways' },
  { id: 'hills', label: 'Hills & ghats' },
  { id: 'beaches', label: 'Beaches & coast' },
  { id: 'temples', label: 'Temples & heritage' },
  { id: 'cities', label: 'Cities & vineyards' },
] as const;
export type MoodId = (typeof moods)[number]['id'];
const MOOD: Record<ArtTheme, Exclude<MoodId, 'all'>> = {
  hill: 'hills', plateau: 'hills', ridge: 'hills', monsoon: 'hills',
  coast: 'beaches', sea: 'beaches', konkan: 'beaches', goa: 'beaches',
  cove: 'beaches', surf: 'beaches', shack: 'beaches', crescent: 'beaches', cliff: 'beaches',
  pilgrim: 'temples', heritage: 'temples',
  city: 'cities', vineyard: 'cities',
};
export const moodOf = (t: ArtTheme) => MOOD[t];
