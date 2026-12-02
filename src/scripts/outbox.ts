// Outbox (§9.4): a lead waits on this device until the server has answered for it. At most 3 items, each
// dropped after 24 h; the Turnstile token is never stored. Storage can throw (private modes), so every
// call is guarded and a failure only means no retry.
export type Lead = Record<string, unknown> & { clientUuid: string };

const KEY = 'pt_outbox_v1';
const MAX = 3;
const TTL = 24 * 3_600_000;
export const ENDPOINT = '/api/enquiry.php';

type Item = { t: number; lead: Lead };

function read(): Item[] {
  try {
    const stored = JSON.parse(localStorage.getItem(KEY) ?? '[]') as Item[];
    const items = Array.isArray(stored) ? stored.filter((i) => Date.now() - i.t < TTL) : [];
    // Expired leads are deleted, not just skipped: /privacy/ promises removal after 24 h.
    if (items.length !== stored.length) write(items);
    return items;
  } catch {
    return [];
  }
}
function write(items: Item[]) {
  try {
    if (items.length) localStorage.setItem(KEY, JSON.stringify(items));
    else localStorage.removeItem(KEY);
  } catch {
    /* storage unavailable: nothing to retry later */
  }
}

export function put(lead: Lead) {
  write([...read().filter((i) => i.lead.clientUuid !== lead.clientUuid), { t: Date.now(), lead }].slice(-MAX));
}
export function remove(uuid: string) {
  write(read().filter((i) => i.lead.clientUuid !== uuid));
}
/** The most recent pending lead, if any. */
export const latest = (): Lead | undefined => read().at(-1)?.lead;

/**
 * POSTs the lead (fire and forget from the caller's side) and settles to whether the outbox should drop it.
 * Kept: network errors, 429, 5xx, 404 (endpoint not deployed yet), a Turnstile 403 and beacon sends
 * (no status to read). Dropped: 2xx, 400, 405, 413, 415, 422 and any other 403 (DECISIONS P18).
 */
export async function send(lead: Lead, token: string): Promise<boolean> {
  const body = JSON.stringify({ ...lead, 'cf-turnstile-response': token });
  if (typeof fetch !== 'function') {
    navigator.sendBeacon?.(ENDPOINT, new Blob([body], { type: 'application/json' }));
    return false;
  }
  try {
    const res = await fetch(ENDPOINT, {
      method: 'POST',
      keepalive: true,
      headers: { 'Content-Type': 'application/json' },
      body,
    });
    const s = res.status;
    if (s === 403) {
      const b = (await res.json().catch(() => null)) as { errors?: { turnstile?: unknown } } | null;
      return b?.errors?.turnstile === undefined;
    }
    return (s >= 200 && s < 300) || [400, 405, 413, 415, 422].includes(s);
  } catch {
    return false;
  }
}
