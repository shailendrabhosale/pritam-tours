// Enquiry rules, normalisation, IST dates and the form's WhatsApp message (§7, §13). The golden fixtures in
// tests/fixtures/enquiries/ are shared with Phase 3's PHPUnit suite (§7.4).
import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { catalog } from '../../src/lib/catalog';
import { addDays, formatTime, isDate, istNow } from '../../src/lib/dates';
import { normaliseMobile, normaliseText, validate, MOBILE_RE, type Enquiry, type RawEnquiry } from '../../src/lib/enquiry-rules';
import { formConfig } from '../../src/lib/form-config';
import { formMessage, formUrl, refFromUuid } from '../../src/lib/wa-message';

const cfg = formConfig(catalog);
const DIR = 'tests/fixtures/enquiries';
const fixtures = readdirSync(DIR).map((f) => ({ file: f, ...JSON.parse(readFileSync(`${DIR}/${f}`, 'utf8')) }));

describe('golden fixtures', () => {
  it.each(fixtures)('$file', (fx) => {
    const r = validate(fx.input, cfg, new Date(fx.now));
    if (fx.errors) {
      expect(r.ok).toBe(false);
      if (!r.ok) expect(Object.keys(r.errors).sort()).toEqual(fx.errors);
    } else {
      expect(r).toEqual({ ok: true, value: fx.expected });
      if (r.ok) expect(formMessage(r.value, cfg, refFromUuid(fx.clientUuid))).toBe(fx.message);
    }
  });
});

describe('mobile normalisation (§7.2)', () => {
  it.each(['+91 98765 43210', '098765 43210', '919876543210', '+91-98765-43210', '(98765) 43210'])('accepts %s', (m) => {
    expect(normaliseMobile(m)).toBe('9876543210');
  });
  it.each(['+1 4155550100', '5876543210', '98765432', '98765 432100'])('rejects %s', (m) => {
    expect(MOBILE_RE.test(normaliseMobile(m))).toBe(false);
  });
});

describe('text normalisation (§7.2)', () => {
  it('NFC, controls, bidi, zero-width, spaces', () => {
    expect(normaliseText('  Cafe\u0301\u0007  \u202eabc\u2066\u200b\ufeff  x ')).toBe('Café abc x');
  });
  it('keeps line breaks only in multi-line fields', () => {
    expect(normaliseText('a\r\nb', true)).toBe('a\nb');
    expect(normaliseText('a\nb')).toBe('ab');
  });
  it('keeps emoji', () => expect(normaliseText('Trip 🚗')).toBe('Trip 🚗'));
  it('drops lone surrogates, keeps pairs', () => {
    expect(normaliseText('a\ud83d b\ude97 🚗')).toBe('a b 🚗');
    expect(() => encodeURIComponent(normaliseText('x\ud800'))).not.toThrow();
  });
});

describe('IST dates', () => {
  it('flips the day at IST midnight (18:30Z)', () => {
    expect(istNow(new Date('2026-12-02T18:29:59Z'))).toEqual({ date: '2026-12-02', time: '23:59' });
    expect(istNow(new Date('2026-12-02T18:30:00Z'))).toEqual({ date: '2026-12-03', time: '00:00' });
  });
  it('parses strictly', () => {
    expect(isDate('2026-02-31')).toBe(false);
    expect(isDate('2028-02-29')).toBe(true);
    expect(isDate('2026-2-3')).toBe(false);
  });
  it('adds days across months and years', () => expect(addDays('2026-12-31', 1)).toBe('2027-01-01'));
  it('formats 12-hour time', () => {
    expect(formatTime('00:05')).toBe('12:05 AM');
    expect(formatTime('12:00')).toBe('12:00 PM');
    expect(formatTime('23:59')).toBe('11:59 PM');
  });
});

const good: RawEnquiry = {
  tripType: 'one_way', pickupLocation: 'Pune', destinationId: 'alibaug', destinationOther: '', placesToVisit: '',
  pickupDate: '2026-12-05', pickupTime: '09:00', returnDate: '', passengers: '2', vehicle: 'suggest',
  packageIds: [], cta: 'hero-form', customerName: 'Test', mobile: '9876543210', notes: '',
};
const NOW = new Date('2026-12-02T06:30:00Z');
const ok = (patch: Partial<RawEnquiry>, now = NOW): Enquiry => {
  const r = validate({ ...good, ...patch }, cfg, now);
  if (!r.ok) throw new Error(JSON.stringify(r.errors));
  return r.value;
};
const errs = (patch: Partial<RawEnquiry>, now = NOW) => {
  const r = validate({ ...good, ...patch }, cfg, now);
  return r.ok ? {} : r.errors;
};

describe('rules (§7.1)', () => {
  it.each([
    ['0', false], ['1', true], ['50', true], ['51', false], ['3.5', false], ['+3', false], ['1e1', false], ['03', false],
  ])('passengers %s → valid %s', (p, valid) => expect('passengers' in errs({ passengers: p })).toBe(!valid));

  it('the IST day boundary decides "today"', () => {
    // 18:29:59Z is 23:59:59 IST on 2 Dec: 2 Dec is still allowed (any later time is not), 1 Dec is past.
    expect(errs({ pickupDate: '2026-12-01' }, new Date('2026-12-02T18:29:59Z')).pickupDate).toBe('past');
    expect(errs({ pickupDate: '2026-12-02', pickupTime: '23:59' }, new Date('2026-12-02T18:29:59Z')).pickupTime).toBe('past');
    // 18:30:00Z is midnight IST on 3 Dec: 2 Dec is now past, 3 Dec 00:01 is fine.
    expect(errs({ pickupDate: '2026-12-02' }, new Date('2026-12-02T18:30:00Z')).pickupDate).toBe('past');
    expect(ok({ pickupDate: '2026-12-03', pickupTime: '00:01' }, new Date('2026-12-02T18:30:00Z')).pickupDate).toBe('2026-12-03');
  });

  it('accepts exactly today + 365 days', () => expect(ok({ pickupDate: '2027-12-02' }).pickupDate).toBe('2027-12-02'));

  it('round trip return must not be before pickup', () => {
    expect(errs({ tripType: 'round_trip', returnDate: '2026-12-04' }).returnDate).toBe('before_pickup');
    expect(ok({ tripType: 'round_trip', returnDate: '2026-12-05' }).returnDate).toBe('2026-12-05');
  });

  it('counts code points, not UTF-16 units', () => {
    expect(ok({ customerName: '😀'.repeat(100) }).customerName).toHaveLength(200);
    expect(errs({ customerName: '😀'.repeat(101) }).customerName).toBe('too_long');
  });

  it('whitelists use own keys only: toString is not a destination, trip or vehicle', () => {
    expect(errs({ destinationId: 'toString', tripType: 'one_way' })).toHaveProperty('destinationId');
    expect(errs({ tripType: 'constructor' })).toHaveProperty('tripType');
    expect(errs({ vehicle: '__proto__' })).toHaveProperty('vehicle');
  });

  it('cta: whitelisted placements kept, anything else null (never an error)', () => {
    expect(ok({ cta: 'vehicle-tt_12' }).cta).toBe('vehicle-tt_12');
    expect(ok({ cta: '<script>' }).cta).toBeNull();
  });
});

describe('message (§7.3)', () => {
  const ref = refFromUuid('1a2b3c4d-0000-4000-8000-000000000001');
  const withPackages = { ...cfg, packages: { weekend: 'Weekend hills', konkan: 'Konkan coast' } };

  it('ref is PT- + the first 8 hex characters, uppercased', () => expect(ref).toBe('PT-1A2B3C4D'));

  it.each(['round_trip', 'one_way', 'sightseeing'])('%s never says book, booking or confirm', (t) => {
    const e = ok({ tripType: t, returnDate: '2026-12-06', placesToVisit: 'Fort', notes: 'Kids' });
    expect(formMessage(e, cfg, ref)).not.toMatch(/\bbook|booking|confirm/i);
  });

  it('lists packages, in order, only when chosen', () => {
    const r = validate({ ...good, packageIds: ['konkan', 'weekend'] }, withPackages, NOW);
    expect(r.ok && formMessage(r.value, withPackages, ref)).toContain('\nPackages: Konkan coast, Weekend hills');
    expect(formMessage(ok({}), cfg, ref)).not.toContain('Packages:');
    expect(errs({ packageIds: ['konkan', 'konkan'] })).toHaveProperty('packageIds');
  });

  it('omits the vehicle line for "suggest" and the notes line when empty', () => {
    const m = formMessage(ok({}), cfg, ref);
    expect(m).not.toContain('Vehicle:');
    expect(m).not.toContain('Notes:');
  });

  it('encodes & ? # + % and line breaks', () => {
    const e = ok({ notes: 'A & B? #1 + 50%\nnext' });
    const u = new URL(formUrl(e, cfg, ref));
    expect(`${u.origin}${u.pathname}`).toBe('https://wa.me/917083184709');
    expect(u.search.slice('?text='.length)).not.toMatch(/[&#+?\s]/);
    expect(u.searchParams.get('text')).toBe(formMessage(e, cfg, ref));
    expect(u.searchParams.get('text')).toContain('Notes: A & B? #1 + 50%\n  next');
  });

  it('caps the URL by trimming notes, then places, with Devanagari input', () => {
    const marathi = 'महाबळेश्वर '.repeat(46).trim().slice(0, 500);
    const e = ok({ tripType: 'sightseeing', placesToVisit: marathi, notes: marathi });
    // Each field is ~4,500 URL characters (9 per Devanagari code point), so together they pass 6,000.
    const u = formUrl(e, cfg, ref);
    expect(u.length).toBeLessThanOrEqual(cfg.limits.maxWaUrl);
    const text = new URL(u).searchParams.get('text')!;
    expect(text).toContain(`… (full details saved — Ref ${ref})`);
    expect(text).toContain(`Places: ${marathi}`); // notes alone were enough
    const tiny = { ...cfg, limits: { ...cfg.limits, maxWaUrl: 3000 } };
    const t = new URL(formUrl(e, tiny, ref)).searchParams.get('text')!;
    expect(formUrl(e, tiny, ref).length).toBeLessThanOrEqual(3000);
    expect(t).not.toContain(`Places: ${marathi}`);
    expect(t.match(/full details saved/g)).toHaveLength(2);
  });

  it('leaves a URL under the cap untouched', () => {
    const e = ok({ notes: 'short' });
    expect(formUrl(e, cfg, ref)).toBe(`https://wa.me/917083184709?text=${encodeURIComponent(formMessage(e, cfg, ref))}`);
  });
});
