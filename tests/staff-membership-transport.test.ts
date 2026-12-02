import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  applyStaffSelectionLoad, chooseStaffRestaurant, initialStaffSelection,
  loadStaffSelection, resetStaffSelection, staffSelectionView,
} from '../lib/staff-session';

const token = 'synthetic-token-not-valid-for-auth';
const row = { restaurant_id: 'r-one', role: 'owner', version: 1 };
const payload = { memberships: [row, { restaurant_id: 'r-two', role: 'cashier', version: 2 }] };
const load = () => resetStaffSelection(initialStaffSelection(), 'loading');
const json = (value: unknown, status = 200) => new Response(JSON.stringify(value), {
  status, headers: { 'Content-Type': 'application/json; charset=utf-8' },
});

afterEach(() => vi.unstubAllGlobals());

describe('RS-08 membership transport (test-only fetch stub)', () => {
  it('reads the exact same-origin route with bearer only and rejects unknown selections', async () => {
    const fetchSpy = vi.fn().mockResolvedValue(json(payload));
    vi.stubGlobal('fetch', fetchSpy);
    const controller = new AbortController();
    const loading = load();
    const result = await loadStaffSelection(loading, async () => token, controller.signal);
    expect(fetchSpy).toHaveBeenCalledExactlyOnceWith('/api/orderly/live/staff/memberships', {
      method: 'GET', headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' },
      credentials: 'omit', mode: 'same-origin', redirect: 'error',
      cache: 'no-store', signal: controller.signal,
    });
    const choosing = applyStaffSelectionLoad(loading, result);
    expect(choosing.view).toBe('choose');
    expect(chooseStaffRestaurant(choosing, 'foreign')).toBe(choosing);
    expect(staffSelectionView(chooseStaffRestaurant(choosing, 'r-two')).activeRole).toBe('cashier');
    expect(JSON.stringify(staffSelectionView(choosing))).not.toContain(token);
  });

  it.each([401, 403, 404, 429, 500, 502, 503, 504])('fails closed on HTTP %s', async (status) => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(json(payload, status)));
    const result = await loadStaffSelection(load(), async () => token, new AbortController().signal);
    expect(result?.view).toBe(status === 401 || status === 403 ? 'denied' : 'unavailable');
    expect(result?.token).toBeNull();
    expect(result?.memberships).toEqual([]);
  });

  it.each([null, '', 'invalid token', 'x'.repeat(16385)])('does not send invalid or missing bearer credentials', async (value) => {
    const fetchSpy = vi.fn();
    vi.stubGlobal('fetch', fetchSpy);
    const result = await loadStaffSelection(load(), async () => value, new AbortController().signal);
    expect(result?.view).toBe('unavailable');
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('distinguishes an empty verified response from malformed success', async () => {
    const fetchSpy = vi.fn().mockResolvedValueOnce(json({ memberships: [] }))
      .mockResolvedValueOnce(json({ memberships: [row, row] }))
      .mockResolvedValueOnce(new Response('<html>unexpected</html>', { status: 200 }))
      .mockResolvedValueOnce(new Response('{', { headers: { 'Content-Type': 'application/json' } }));
    vi.stubGlobal('fetch', fetchSpy);
    for (const view of ['empty', 'unavailable', 'unavailable', 'unavailable']) {
      const result = await loadStaffSelection(load(), async () => token, new AbortController().signal);
      expect(result?.view).toBe(view);
      expect(result?.token).toBeNull();
    }
  });

  it('does not leak SDK or network errors into state', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error(token)));
    const signal = new AbortController().signal;
    const unavailable = await loadStaffSelection(load(), async () => token, signal);
    const sdkUnavailable = await loadStaffSelection(load(), async () => { throw new Error(token); }, signal);
    for (const state of [unavailable, sdkUnavailable]) {
      expect(state?.view).toBe('unavailable');
      expect(JSON.stringify(state)).not.toContain(token);
    }
  });

  it('does not request memberships after cancellation during token acquisition', async () => {
    const fetchSpy = vi.fn();
    vi.stubGlobal('fetch', fetchSpy);
    const controller = new AbortController();
    const pending = loadStaffSelection(load(), async () => {
      controller.abort();
      return token;
    }, controller.signal);
    expect(await pending).toBeNull();
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('discards a response after cancellation even if transport ignores abort', async () => {
    const controller = new AbortController();
    vi.stubGlobal('fetch', vi.fn().mockImplementation(async () => {
      controller.abort();
      return json(payload);
    }));
    expect(await loadStaffSelection(load(), async () => token, controller.signal)).toBeNull();
  });

  it('never applies an older completed load after identity reset or sign-out', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(json(payload)));
    const old = load();
    const result = await loadStaffSelection(old, async () => token, new AbortController().signal);
    const signedOut = resetStaffSelection(old, 'signed_out');
    const newIdentity = resetStaffSelection(signedOut, 'loading');
    expect(applyStaffSelectionLoad(signedOut, result)).toBe(signedOut);
    expect(applyStaffSelectionLoad(newIdentity, result)).toBe(newIdentity);
    const selected = chooseStaffRestaurant(applyStaffSelectionLoad(old, result), 'r-one');
    expect(applyStaffSelectionLoad(selected, result)).toBe(selected);
  });
});
