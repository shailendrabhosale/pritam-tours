// Enquiry island (§9): trip switching, IST dates, validation with an error summary, prefill from every
// CTA, lazy Turnstile, the synchronous WhatsApp handoff (D1), the immediate status panel (D2) and the outbox.
import { addDays, istNow } from '../lib/dates';
import { MOBILE_RE, normaliseMobile, validate, type Errors, type RawEnquiry } from '../lib/enquiry-rules';
import type { FormConfig } from '../lib/form-config';
import { formUrl, refFromUuid } from '../lib/wa-message';
import * as outbox from './outbox';

declare const turnstile: { render(el: HTMLElement, o: object): string; reset(id: string): void };

const TURNSTILE_SRC = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit&onload=ptTurnstile';
const REENABLE_MS = 2500;
const FIELDS = [
  'pickupLocation', 'destinationId', 'destinationOther', 'placesToVisit', 'pickupDate', 'pickupTime',
  'returnDate', 'passengers', 'vehicle', 'customerName', 'mobile', 'notes',
] as const;
const LABEL: Record<string, string> = {
  tripType: 'a trip type', pickupLocation: 'your pickup location', destinationId: 'a destination',
  destinationOther: 'where you want to go', placesToVisit: 'the places you want to visit',
  pickupDate: 'a pickup date', pickupTime: 'a pickup time', returnDate: 'a return date',
  passengers: 'the number of passengers', customerName: 'your name', mobile: 'your mobile number',
};

const form = document.getElementById('enquiry') as HTMLFormElement | null;
if (form) init(form);

function init(form: HTMLFormElement) {
  const cfg = JSON.parse(document.getElementById('enquiry-config')!.textContent!) as FormConfig;
  const byId = <T extends HTMLElement = HTMLInputElement>(id: string) => document.getElementById(id) as T;
  const f = (name: string) => form.elements.namedItem(name) as HTMLInputElement;
  const button = form.querySelector<HTMLButtonElement>('button[type="submit"]')!;
  const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const loadedAt = Date.now();
  let started = 0;
  let cta = form.dataset.ctaDefault!;
  let uuid = newUuid();
  let busy = false;

  // ---- trip switching (§9.1): conditional fields follow the trip; hidden values are cleared ----
  const trip = () => form.querySelector<HTMLInputElement>('input[name="tripType"]:checked')?.value ?? '';
  function applyTrip(clear: boolean) {
    const t = trip();
    const other = f('destinationId').value === 'other';
    form.querySelectorAll<HTMLElement>('[data-trip]').forEach((w) => {
      const on = w.dataset.trip!.split(' ').includes(t) && (!w.hasAttribute('data-when-other') || other);
      w.querySelectorAll<HTMLInputElement>('input, select, textarea').forEach((c) => {
        c.required = on;
        if (!on && clear) c.value = '';
      });
    });
  }
  form.addEventListener('change', (e) => {
    const name = (e.target as HTMLInputElement).name;
    if (name === 'tripType' || name === 'destinationId') applyTrip(true);
    if (name === 'tripType') byId('trip-note').textContent = ''; // the visitor chose; the CTA note is stale
    if (name === 'pickupDate') setDates();
    if (name === 'vehicle') vehicleHint();
  });

  // ---- dates: min/max from today in IST, refreshed whenever the page comes back ----
  function setDates() {
    const today = istNow(new Date()).date;
    const max = addDays(today, cfg.limits.daysAhead);
    const pd = f('pickupDate');
    const rd = f('returnDate');
    pd.min = today;
    pd.max = rd.max = max;
    rd.min = pd.value > today ? pd.value : today;
  }
  document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && setDates());
  addEventListener('pageshow', (e) => {
    setDates();
    if (e.persisted) reenable(); // back from WhatsApp via bfcache: the status panel is still in place
  });

  f('mobile').addEventListener('blur', (e) => {
    const input = e.target as HTMLInputElement;
    const m = normaliseMobile(input.value);
    if (MOBILE_RE.test(m)) input.value = m;
  });

  // A hint only, never a block (§7.1).
  function vehicleHint() {
    const seats = cfg.vehicles[f('vehicle').value]?.seats;
    byId('vehicle-hint').hidden = !(seats && Number(f('passengers').value) > seats);
  }
  f('passengers').addEventListener('input', vehicleHint);

  // ---- errors: a focused summary, plus a message and aria-invalid on each field ----
  const target = (k: string): HTMLElement =>
    k === 'tripType'
      ? form.querySelector<HTMLElement>('input[name="tripType"]')!
      : k === 'packageIds'
        ? form.querySelector<HTMLElement>('input[name="packageIds"]')!
        : byId(k);
  function message(k: string, code: string): string {
    const L = cfg.limits;
    if (code === 'required') return (/Date|Time|destinationId|tripType/.test(k) ? 'Choose ' : 'Enter ') + LABEL[k];
    if (code === 'too_long') return `Please keep ${LABEL[k] ?? 'this'} to ${L[k]} characters`;
    if (code === 'past') return k === 'pickupTime' ? 'Choose a pickup time later than now' : `Choose ${LABEL[k]} of today or later`;
    if (code === 'too_far') return `Choose ${LABEL[k]} within the next ${L.daysAhead} days`;
    if (code === 'before_pickup') return 'Choose a return date on or after the pickup date';
    if (k === 'mobile') return 'Enter a 10-digit Indian mobile number';
    if (k === 'passengers') return `Enter a whole number from ${L.passengersMin} to ${L.passengersMax}`;
    return `Check ${LABEL[k] ?? 'this field'}`;
  }
  function clearErrors() {
    form.querySelectorAll('.field-error').forEach((p) => p.remove());
    form.querySelectorAll<HTMLElement>('[aria-invalid]').forEach((el) => {
      el.removeAttribute('aria-invalid');
      const d = el.dataset.describedby;
      if (d) el.setAttribute('aria-describedby', d);
      else el.removeAttribute('aria-describedby');
    });
    byId('enquiry-errors').hidden = true;
  }
  function showErrors(errors: Errors) {
    clearErrors();
    const list = document.createElement('ul');
    list.className = 'mt-2 grid gap-1';
    for (const [k, code] of Object.entries(errors)) {
      const el = target(k);
      const msg = message(k, code!);
      const p = document.createElement('p');
      p.id = `${k}-error`;
      p.className = 'field-error';
      p.textContent = msg;
      el.closest('fieldset, div')!.append(p);
      el.dataset.describedby = el.getAttribute('aria-describedby') ?? '';
      el.setAttribute('aria-describedby', `${el.dataset.describedby} ${p.id}`.trim());
      el.setAttribute('aria-invalid', 'true');
      const a = document.createElement('a');
      a.className = 'link';
      a.href = `#${el.id}`;
      a.textContent = msg;
      a.addEventListener('click', (e) => {
        e.preventDefault();
        scrollFocus(el);
      });
      list.append(li(a));
    }
    const n = list.children.length;
    const box = byId('enquiry-errors');
    const h = document.createElement('p');
    h.className = 'font-semibold';
    h.id = 'enquiry-errors-title';
    h.textContent = n === 1 ? 'Please check 1 field:' : `Please check ${n} fields:`;
    box.replaceChildren(h, list);
    box.hidden = false;
    box.focus();
  }
  const li = (child: Node) => {
    const item = document.createElement('li');
    item.append(child);
    return item;
  };

  // ---- prefill (§9.1): each CTA sets only its own fields, then focuses the next thing to fill ----
  function scrollFocus(el: HTMLElement) {
    // WebKit ignores scroll-padding on focus(), so scroll the field's wrapper first (Phase 1 note).
    (el.closest<HTMLElement>('fieldset, div') ?? el).scrollIntoView({
      behavior: reduced() ? 'auto' : 'smooth',
      block: 'center',
    });
    el.focus({ preventScroll: true });
  }
  const firstEmptyRequired = () =>
    [...form.querySelectorAll<HTMLInputElement>('input[required], select[required], textarea[required]')].find(
      (c) => !c.value && c.type !== 'radio' && c.getClientRects().length > 0,
    );
  document.addEventListener('click', (e) => {
    const a = (e.target as Element).closest<HTMLElement>('[data-cta]');
    if (!a || form.contains(a)) return;
    e.preventDefault();
    const d = a.dataset;
    cta = d.cta!;
    let focus: HTMLElement = f('pickupLocation');
    if (d.prefillTrip && d.prefillTrip !== trip()) {
      form.querySelector<HTMLInputElement>(`input[name="tripType"][value="${d.prefillTrip}"]`)!.checked = true;
      const note = byId('trip-note');
      note.textContent = ''; // so a repeat of the same text is announced again
      requestAnimationFrame(() => (note.textContent = `Trip type changed to ${cfg.trips[d.prefillTrip!]}.`));
      applyTrip(true);
    }
    if (d.prefillDestination) {
      f('destinationId').value = d.prefillDestination;
      applyTrip(true);
    }
    if (d.prefillDestinationOther) f('destinationOther').value = d.prefillDestinationOther;
    if (d.prefillPickup) {
      f('pickupLocation').value = d.prefillPickup;
      focus = f('pickupDate');
    }
    if (d.prefillVehicle) {
      f('vehicle').value = d.prefillVehicle;
      vehicleHint();
      focus = f('customerName');
    }
    if (d.prefillPackage) {
      const box = byId(`pkg-${d.prefillPackage}`);
      (box as HTMLInputElement).checked = true;
      focus = box;
    }
    if ('getQuote' in d) focus = firstEmptyRequired() ?? f('pickupLocation');
    scrollFocus(focus);
  });

  // ---- Turnstile (§9.2): loaded on first touch, rendered explicitly, never awaited on submit ----
  let token = '';
  let widget = '';
  let loading: Promise<void> | undefined;
  const waiting: (() => void)[] = [];
  const tsBox = form.querySelector<HTMLElement>('[data-turnstile]')!;
  const loadTurnstile = () =>
    (loading ??= new Promise<void>((resolve) => {
      (window as unknown as Record<string, () => void>).ptTurnstile = () => {
        widget = turnstile.render(tsBox, {
          sitekey: tsBox.dataset.sitekey,
          action: 'enquiry',
          appearance: 'interaction-only',
          'refresh-expired': 'auto',
          callback: (t: string) => {
            token = t;
            waiting.splice(0).forEach((w) => w());
          },
          'expired-callback': () => (token = ''),
          'error-callback': () => {
            token = '';
          },
        });
        resolve();
      };
      const s = document.createElement('script');
      s.src = TURNSTILE_SRC;
      s.async = true;
      document.head.append(s);
    }));
  /** Tokens are single-use: hand the current one over and ask the widget for a fresh one. */
  function takeToken() {
    const t = token;
    token = '';
    try {
      if (t && widget) turnstile.reset(widget);
    } catch {
      /* a broken widget must never stop the handoff */
    }
    return t;
  }
  const nextToken = () =>
    loadTurnstile().then(() => (token ? takeToken() : new Promise<string>((r) => waiting.push(() => r(takeToken())))));

  // First touch of the form only. The §9.2 "within 200 px of the viewport" trigger is dropped: the form is in
  // the hero, so it fired during page load and Cloudflare's script pushed home LCP past budget (P18g).
  const start = () => {
    started ||= Date.now();
    loadTurnstile();
  };
  form.addEventListener('focusin', start);
  form.addEventListener('pointerdown', start);

  // ---- submit: save in the background, open WhatsApp synchronously, show the fallback at once ----
  const raw = (): RawEnquiry => ({
    ...(Object.fromEntries(FIELDS.map((n) => [n, f(n).value])) as Record<(typeof FIELDS)[number], string>),
    tripType: trip(),
    packageIds: [...form.querySelectorAll<HTMLInputElement>('input[name="packageIds"]:checked')].map((c) => c.value),
    cta,
  });
  function utm() {
    const q = new URLSearchParams(location.search);
    const out: Record<string, string> = {};
    for (const k of ['source', 'medium', 'campaign']) {
      const v = q.get(`utm_${k}`);
      if (v && /^[A-Za-z0-9._-]{1,100}$/.test(v)) out[`utm${k[0].toUpperCase()}${k.slice(1)}`] = v;
    }
    return out;
  }
  function reenable() {
    busy = false;
    button.removeAttribute('aria-disabled');
    button.removeAttribute('aria-busy');
  }
  function showStatus(url: string, ref: string) {
    const panel = document.createElement('div');
    panel.className = 'grid gap-1 rounded-xl bg-white/10 p-4';
    const line = (text: string, cls = '') => Object.assign(document.createElement('p'), { textContent: text, className: cls });
    const link = (href: string, text: string, external = false) => {
      const a = Object.assign(document.createElement('a'), { href, textContent: text, className: 'link inline-flex min-h-11 items-center' });
      if (external) Object.assign(a, { target: '_blank', rel: 'noopener noreferrer' });
      return a;
    };
    panel.append(
      line('Opening WhatsApp…', 'font-semibold'),
      link(url, "Tap here if WhatsApp didn't open", true),
      link(`tel:${cfg.phoneE164}`, `Or call us on ${cfg.phoneDisplay}`),
      line(`Your ref: ${ref}`, 'text-muted'),
    );
    byId('enquiry-status').replaceChildren(panel);
  }

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    if (busy) return;
    const result = validate(raw(), cfg, new Date());
    if (!result.ok) return showErrors(result.errors);
    clearErrors();

    const ref = refFromUuid(uuid);
    const lead: outbox.Lead = {
      ...result.value,
      website: f('website').value,
      clientUuid: uuid,
      fillMs: Date.now() - (started || loadedAt),
      ...utm(),
      pagePath: location.pathname,
    };
    // 1–3: queue, then save without waiting; a final answer from the server clears the queue.
    outbox.put(lead);
    outbox.send(lead, takeToken()).then((drop) => drop && outbox.remove(lead.clientUuid));
    // 5: synchronous open. Never after an await, timer or promise (D1). No 'noopener' feature string:
    // it forces a null return, which would hide a blocked popup.
    const url = formUrl(result.value, cfg, ref);
    const w = window.open(url, '_blank');
    if (w) {
      try {
        w.opener = null;
      } catch {
        /* cross-origin already */
      }
    } else location.href = url;
    // 6: the fallback panel, straight away (D2).
    showStatus(url, ref);
    busy = true;
    button.setAttribute('aria-disabled', 'true');
    button.setAttribute('aria-busy', 'true');
    setTimeout(reenable, REENABLE_MS);
    uuid = newUuid();
  });

  applyTrip(false);
  setDates();

  // Outbox retry (§9.4): on the home page, resend the most recent pending lead with a fresh token.
  const pending = location.pathname === '/' ? outbox.latest() : undefined;
  if (pending) {
    nextToken()
      .then((t) => outbox.send(pending, t))
      .then((drop) => drop && outbox.remove(pending.clientUuid));
  }
}

function newUuid(): string {
  if (crypto.randomUUID) return crypto.randomUUID();
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 15) | 64;
  b[8] = (b[8] & 63) | 128;
  const h = [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}
