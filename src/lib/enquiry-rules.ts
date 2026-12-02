// Enquiry normalisation (§7.2) and rules (§7.1). Pure: the browser island, Vitest and the golden fixtures
// in tests/fixtures/enquiries/ all run this; Phase 3's Validator.php must give the same results (§7.4).
import { addDays, isDate, istNow, isTime } from './dates';
import type { FormConfig } from './form-config';

export type TripId = 'round_trip' | 'one_way' | 'sightseeing';

/** What the form hands over: every value a string, as read from the inputs. */
export interface RawEnquiry {
  tripType: string;
  pickupLocation: string;
  destinationId: string;
  destinationOther: string;
  placesToVisit: string;
  pickupDate: string;
  pickupTime: string;
  returnDate: string;
  passengers: string;
  vehicle: string;
  packageIds: string[];
  cta: string;
  customerName: string;
  mobile: string;
  notes: string;
}

/** Normalised and valid. Fields that don't apply to the trip type are null, never stale. */
export interface Enquiry {
  tripType: TripId;
  pickupLocation: string;
  destinationId: string | null;
  destinationOther: string | null;
  placesToVisit: string | null;
  pickupDate: string;
  pickupTime: string;
  returnDate: string | null;
  passengers: number;
  vehicle: string;
  packageIds: string[];
  cta: string | null;
  customerName: string;
  mobile: string;
  notes: string;
}

export type ErrorCode = 'required' | 'too_long' | 'invalid' | 'past' | 'too_far' | 'before_pickup';
export type Errors = Partial<Record<keyof RawEnquiry, ErrorCode>>;

// C0/C1 controls (and DEL), bidi overrides and isolates, zero-width characters and the BOM.
const CONTROL = /[\u0000-\u001f\u007f-\u009f]/g;
const CONTROL_KEEP_NL = /[\u0000-\u0009\u000b-\u001f\u007f-\u009f]/g;
const INVISIBLE = /[\u202a-\u202e\u2066-\u2069\u200b-\u200d\ufeff]/g;
// Unpaired UTF-16 surrogates (pasted junk): encodeURIComponent would throw on them and PHP can't store them.
const LONE_SURROGATE = /[\ud800-\udbff](?![\udc00-\udfff])|(?<![\ud800-\udbff])[\udc00-\udfff]/g;

/** §7.2 text: drop lone surrogates (P18), NFC, strip controls (keeping \n in multi-line fields), bidi and zero-width, collapse spaces, trim. */
export function normaliseText(s: string, multiline = false): string {
  return s
    .replace(LONE_SURROGATE, '')
    .normalize('NFC')
    .replace(multiline ? CONTROL_KEEP_NL : CONTROL, '')
    .replace(INVISIBLE, '')
    .replace(/ {2,}/g, ' ')
    .trim();
}

/** §7.2 mobile: the bare 10 digits when the input is an Indian mobile number, otherwise the cleaned input. */
export function normaliseMobile(s: string): string {
  let m = normaliseText(s).replace(/[\s()-]/g, '');
  if (m.startsWith('+91')) m = m.slice(3);
  else if (m.length === 12 && m.startsWith('91')) m = m.slice(2);
  else if (m.length === 11 && m.startsWith('0')) m = m.slice(1);
  return m;
}

export const MOBILE_RE = /^[6-9]\d{9}$/;

/** Length in Unicode code points, as PHP's mb_strlen counts (§7.1). */
const len = (s: string) => [...s].length;

export function validate(
  raw: RawEnquiry,
  cfg: FormConfig,
  now: Date,
): { ok: true; value: Enquiry } | { ok: false; errors: Errors } {
  const L = cfg.limits;
  const errors: Errors = {};
  const text = (k: keyof RawEnquiry, max: number, required: boolean, multiline = false) => {
    const v = normaliseText(raw[k] as string, multiline);
    if (!v) {
      if (required) errors[k] = 'required';
    } else if (len(v) > max) errors[k] = 'too_long';
    return v;
  };

  const trip = raw.tripType as TripId;
  if (!Object.hasOwn(cfg.trips, trip)) errors.tripType = 'invalid';
  const needsDrop = trip === 'one_way' || trip === 'round_trip';

  const pickupLocation = text('pickupLocation', L.pickupLocation, true);

  let destinationId: string | null = null;
  let destinationOther: string | null = null;
  if (needsDrop) {
    destinationId = raw.destinationId;
    if (!destinationId) errors.destinationId = 'required';
    else if (destinationId !== 'other' && !Object.hasOwn(cfg.destinations, destinationId)) errors.destinationId = 'invalid';
    if (destinationId === 'other') destinationOther = text('destinationOther', L.destinationOther, true);
  }
  const placesToVisit = trip === 'sightseeing' ? text('placesToVisit', L.placesToVisit, true, true) : null;

  const today = istNow(now);
  const last = addDays(today.date, L.daysAhead);
  const date = (k: 'pickupDate' | 'returnDate', min: string) => {
    const v = raw[k].trim();
    if (!v) errors[k] = 'required';
    else if (!isDate(v)) errors[k] = 'invalid';
    else if (v < min) errors[k] = k === 'returnDate' && v >= today.date ? 'before_pickup' : 'past';
    else if (v > last) errors[k] = 'too_far';
    return v;
  };
  const pickupDate = date('pickupDate', today.date);

  const pickupTime = raw.pickupTime.trim();
  if (!pickupTime) errors.pickupTime = 'required';
  else if (!isTime(pickupTime)) errors.pickupTime = 'invalid';
  else if (pickupDate === today.date && pickupTime <= today.time) errors.pickupTime = 'past';

  let returnDate: string | null = null;
  if (trip === 'round_trip') {
    returnDate = date('returnDate', !errors.pickupDate ? pickupDate : today.date);
  }

  // Digits only, no leading zero, sign, decimal point or exponent: what PHP's FILTER_VALIDATE_INT accepts
  // once a leading "+" is ruled out (§7.1).
  const p = raw.passengers.trim();
  const passengers = Number(p);
  if (!p) errors.passengers = 'required';
  else if (!/^[1-9]\d*$/.test(p) || passengers < L.passengersMin || passengers > L.passengersMax) {
    errors.passengers = 'invalid';
  }

  const vehicle = raw.vehicle || 'suggest';
  if (!Object.hasOwn(cfg.vehicles, vehicle)) errors.vehicle = 'invalid';

  const packageIds = raw.packageIds;
  if (
    packageIds.length > L.packageIdsMax ||
    new Set(packageIds).size !== packageIds.length ||
    packageIds.some((id) => !Object.hasOwn(cfg.packages, id))
  ) {
    errors.packageIds = 'invalid';
  }

  const customerName = text('customerName', L.customerName, true);
  const mobile = normaliseMobile(raw.mobile);
  if (!mobile) errors.mobile = 'required';
  else if (!MOBILE_RE.test(mobile)) errors.mobile = 'invalid';
  const notes = text('notes', L.notes, false, true);

  if (Object.keys(errors).length) return { ok: false, errors };
  return {
    ok: true,
    value: {
      tripType: trip,
      pickupLocation,
      destinationId,
      destinationOther,
      placesToVisit,
      pickupDate,
      pickupTime,
      returnDate,
      passengers,
      vehicle,
      packageIds,
      // Unknown placements are stored as null, never rejected (§7.1).
      cta: cfg.placements.includes(raw.cta) ? raw.cta : null,
      customerName,
      mobile,
      notes,
    },
  };
}
