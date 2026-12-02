// Outbox (§9.4) and its keep/drop contract with Phase 3's enquiry.php (DECISIONS P18c).
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { latest, put, remove, send, type Lead } from '../../src/scripts/outbox';

const KEY = 'pt_outbox_v1';
let store: Map<string, string>;
const lead = (n: number): Lead => ({ clientUuid: `uuid-${n}`, customerName: 'Test' });
const stored = () => JSON.parse(store.get(KEY) ?? '[]') as { t: number; lead: Lead }[];

beforeEach(() => {
  store = new Map();
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
    removeItem: (k: string) => void store.delete(k),
  });
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe('storage', () => {
  it('keeps at most 3, newest last, and replaces a lead with the same uuid', () => {
    [1, 2, 3, 4].forEach((n) => put(lead(n)));
    put(lead(3));
    expect(stored().map((i) => i.lead.clientUuid)).toEqual(['uuid-2', 'uuid-4', 'uuid-3']);
    expect(latest()?.clientUuid).toBe('uuid-3');
    remove('uuid-3');
    expect(latest()?.clientUuid).toBe('uuid-4');
  });

  it('deletes leads older than 24 h from storage, not just from the result', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-02T00:00:00Z'));
    put(lead(1));
    vi.setSystemTime(new Date('2026-12-03T00:00:01Z'));
    expect(latest()).toBeUndefined();
    expect(store.has(KEY)).toBe(false);
  });

  it('survives storage that throws (private modes)', () => {
    vi.stubGlobal('localStorage', {
      getItem: () => {
        throw new Error('denied');
      },
      setItem: () => {
        throw new Error('denied');
      },
      removeItem: () => {},
    });
    expect(() => put(lead(1))).not.toThrow();
    expect(latest()).toBeUndefined();
  });
});

describe('send: drop the lead only on a final answer', () => {
  const respond = (status: number, body = '') =>
    vi.stubGlobal('fetch', vi.fn(async () => new Response(status === 204 ? null : body, { status })));

  it.each([201, 200, 202, 204, 400, 405, 413, 415, 422])('%i → drop', async (s) => {
    respond(s);
    expect(await send(lead(1), 't')).toBe(true);
  });
  it.each([404, 429, 500, 503])('%i → keep', async (s) => {
    respond(s);
    expect(await send(lead(1), 't')).toBe(false);
  });
  it('403 turnstile → keep; any other 403 → drop', async () => {
    respond(403, '{"ok":false,"errors":{"turnstile":"failed"}}');
    expect(await send(lead(1), 't')).toBe(false);
    respond(403, '{"ok":false,"errors":{"origin":"forbidden"}}');
    expect(await send(lead(1), 't')).toBe(true);
    respond(403, 'null');
    expect(await send(lead(1), 't')).toBe(true);
    respond(403, '<html>blocked</html>');
    expect(await send(lead(1), 't')).toBe(true);
  });
  it('network error → keep', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => Promise.reject(new TypeError('offline'))));
    expect(await send(lead(1), 't')).toBe(false);
  });

  it('posts JSON with the token, and never stores the token', async () => {
    const f = vi.fn(async (_url: string, _init: RequestInit) => new Response(null, { status: 201 }));
    vi.stubGlobal('fetch', f);
    put(lead(1));
    await send(lead(1), 'secret-token');
    const [url, init] = f.mock.calls[0];
    expect(url).toBe('/api/enquiry.php');
    expect(init).toMatchObject({ method: 'POST', keepalive: true, headers: { 'Content-Type': 'application/json' } });
    expect(JSON.parse(init.body as string)['cf-turnstile-response']).toBe('secret-token');
    expect(store.get(KEY)).not.toContain('secret-token');
  });
});
