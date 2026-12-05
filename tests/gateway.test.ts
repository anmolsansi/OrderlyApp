import { afterEach, describe, expect, it, vi } from 'vitest';
import liveFixture from './fixtures/restaurant-service/v1.json';
import gatewayFixture from './fixtures/restaurant-service/gateway-v1.json';
import { NextRequest } from 'next/server';
import { MAX_CATALOG_RESPONSE_BYTES } from '../lib/catalog-response';
import { DELETE, GET, POST, PUT, PATCH, OPTIONS, maxDuration } from '../app/api/orderly/[...path]/route';

type Handler = typeof GET | typeof POST | typeof PUT | typeof DELETE;
type GatewayRequestInit = { headers?: HeadersInit; body?: BodyInit };

function context(...path: string[]) {
  return { params: Promise.resolve({ path }) };
}

function request(method: string, path: string, init: GatewayRequestInit = {}): NextRequest {
  return new NextRequest(`https://orderly.test/api/orderly/${path}`, {
    method,
    body: init.body,
    headers: {
      origin: 'https://orderly.test',
      ...(init.headers ?? {}),
    },
  });
}

async function call(handler: Handler, method: string, path: string, init?: GatewayRequestInit) {
  return handler(request(method, path, init), context(...path.split('/')));
}

describe('same-origin Orderly API gateway', () => {
  it('forwards receipt pagination on GET while ignoring caller ownership and unrelated queries', async () => {
    process.env.ORDERLY_API_ORIGIN = 'https://api.orderly.test';
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('[]', { status: 200 }));
    const cursor = '11111111-1111-4111-8111-111111111112';
    await GET(new NextRequest(`https://orderly.test/api/orderly/orders?limit=2&cursor=${cursor}&owner_id=other&debug=1`), context('orders'));
    expect(String(fetchMock.mock.calls[0][0])).toBe(`https://api.orderly.test/v1/orders?limit=2&cursor=${cursor}`);
  });

  it('does not forward list parameters on order submission or individual receipt reads', async () => {
    process.env.ORDERLY_API_ORIGIN = 'https://api.orderly.test';
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async () => new Response('{}', { status: 200 }));
    await POST(new NextRequest('https://orderly.test/api/orderly/orders?limit=2&cursor=ignored', {
      method: 'POST', headers: { origin: 'https://orderly.test' },
    }), context('orders'));
    await GET(new NextRequest('https://orderly.test/api/orderly/orders/order-id?limit=2'), context('orders', 'order-id'));
    expect(String(fetchMock.mock.calls[0][0])).toBe('https://api.orderly.test/v1/orders');
    expect(String(fetchMock.mock.calls[1][0])).toBe('https://api.orderly.test/v1/orders/order-id');
  });
  afterEach(() => {
    vi.restoreAllMocks();
    delete process.env.ORDERLY_API_ORIGIN;
  });

  it('forwards only allowlisted routes to the fixed upstream origin', async () => {
    process.env.ORDERLY_API_ORIGIN = 'https://api.orderly.test';
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('[]', {
      status: 200,
      headers: { 'content-type': 'application/json' },
    }));

    const response = await call(GET, 'GET', 'restaurants');

    expect(response.status).toBe(200);
    expect(String(fetchMock.mock.calls[0][0])).toBe('https://api.orderly.test/v1/restaurants');

    const blocked = await call(GET, 'GET', 'admin/secrets');
    expect(blocked.status).toBe(404);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('forwards C5 checkout quote POSTs through the existing same-origin boundary', async () => {
    process.env.ORDERLY_API_ORIGIN = 'https://api.orderly.test';
    let forwardedBody = '';
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      forwardedBody = typeof init?.body === 'string'
        ? init.body
        : init?.body instanceof ArrayBuffer
          ? new TextDecoder().decode(init.body)
          : '';
      return new Response(JSON.stringify({
        schema_version: 1,
        cart_revision: 7,
        catalog_fingerprint: 'a'.repeat(64),
        totals: {
          subtotal_cents: 1000,
          discount_cents: 500,
          delivery_fee_cents: 199,
          service_fee_cents: 249,
          tax_cents: 44,
          tip_cents: 200,
          total_cents: 1192,
        },
      }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      });
    });

    const response = await call(POST, 'POST', 'checkout/quote', {
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ expected_revision: 7, tip_cents: 200, promotion_code: 'DEMO5' }),
    });

    expect(response.status).toBe(200);
    expect(String(fetchMock.mock.calls[0][0])).toBe('https://api.orderly.test/v1/checkout/quote');
    expect(JSON.parse(forwardedBody)).toEqual({ expected_revision: 7, tip_cents: 200, promotion_code: 'DEMO5' });
  });

  it('rejects unsafe cross-origin requests before contacting the backend', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch');
    const response = await POST(
      new NextRequest('https://orderly.test/api/orderly/session', {
        method: 'POST',
        headers: { origin: 'https://evil.example' },
      }),
      context('session'),
    );

    expect(response.status).toBe(403);
    await expect(response.json()).resolves.toMatchObject({ error: { code: 'origin_forbidden' } });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('accepts an originless browser same-origin POST using Sec-Fetch-Site', async () => {
    process.env.ORDERLY_API_ORIGIN = 'https://api.orderly.test';
    let forwarded: Headers | undefined;
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (_input, init) => {
      forwarded = new Headers(init?.headers);
      return new Response('{}', { status: 200, headers: { 'content-type': 'application/json' } });
    });

    const response = await POST(
      new NextRequest('https://orderly.test/api/orderly/session', {
        method: 'POST',
        headers: { 'sec-fetch-site': 'same-origin' },
      }),
      context('session'),
    );

    expect(response.status).toBe(200);
    expect(forwarded?.get('origin')).toBe('https://orderly.test');
    expect(forwarded?.get('x-forwarded-proto')).toBe('https');
  });

  it('drops spoofable identity headers and non-order idempotency headers', async () => {
    process.env.ORDERLY_API_ORIGIN = 'https://api.orderly.test';
    let forwarded: Headers | undefined;
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (_input, init) => {
      forwarded = new Headers(init?.headers);
      return new Response('{}', { status: 200, headers: { 'content-type': 'application/json' } });
    });

    const response = await call(PUT, 'PUT', 'cart', {
      headers: {
        origin: 'https://orderly.test',
        'content-type': 'application/json',
        cookie: 'orderly_guest=signed-token',
        'x-orderly-owner': 'guest-forged',
        'x-user-id': 'guest-forged',
        'idempotency-key': '11111111-1111-4111-8111-111111111111',
      },
      body: '{"items":[]}',
    });

    expect(response.status).toBe(200);
    expect(forwarded?.get('cookie')).toBe('orderly_guest=signed-token');
    expect(forwarded?.get('origin')).toBe('https://orderly.test');
    expect(forwarded?.get('x-forwarded-proto')).toBe('https');
    expect(forwarded?.has('x-orderly-owner')).toBe(false);
    expect(forwarded?.has('x-user-id')).toBe(false);
    expect(forwarded?.has('idempotency-key')).toBe(false);
  });

  it('forwards the idempotency key only for C6 order submission', async () => {
    process.env.ORDERLY_API_ORIGIN = 'https://api.orderly.test';
    const key = '11111111-1111-4111-8111-111111111111';
    let forwarded: Headers | undefined;
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (_input, init) => {
      forwarded = new Headers(init?.headers);
      return new Response('{}', { status: 200, headers: { 'content-type': 'application/json' } });
    });

    const response = await call(POST, 'POST', 'orders', {
      headers: {
        origin: 'https://orderly.test',
        'content-type': 'application/json',
        'idempotency-key': key,
      },
      body: '{}',
    });

    expect(response.status).toBe(200);
    expect(forwarded?.get('idempotency-key')).toBe(key);
  });

  it('rejects request bodies larger than 64 KiB', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch');
    const response = await call(POST, 'POST', 'orders', {
      headers: { origin: 'https://orderly.test', 'content-type': 'application/json' },
      body: 'x'.repeat(64 * 1024 + 1),
    });

    expect(response.status).toBe(413);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('rewrites guest Set-Cookie to the browser gateway path with secure flags', async () => {
    process.env.ORDERLY_API_ORIGIN = 'https://api.orderly.test';
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(
      JSON.stringify({ schema_version: 1, expires_at: '2030-01-31T00:00:00Z' }),
      {
        status: 200,
        headers: {
          'content-type': 'application/json',
          'set-cookie': 'orderly_guest=v1.token; Path=/v1; HttpOnly; SameSite=lax; Secure',
        },
      },
    ));

    const response = await call(POST, 'POST', 'session');
    const cookie = response.headers.get('set-cookie') ?? '';

    expect(cookie).toContain('orderly_guest=v1.token');
    expect(cookie).toContain('Path=/api/orderly');
    expect(cookie).toContain('HttpOnly');
    expect(cookie).toContain('SameSite=Lax');
    expect(cookie).toContain('Secure');
    expect(cookie).not.toContain('Path=/v1');
  });

  it('rejects upstream redirects instead of exposing a redirect target', async () => {
    process.env.ORDERLY_API_ORIGIN = 'https://api.orderly.test';
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(null, {
      status: 302,
      headers: { location: 'https://evil.example' },
    }));

    const response = await call(GET, 'GET', 'cart');

    expect(response.status).toBe(502);
    await expect(response.json()).resolves.toMatchObject({ error: { code: 'upstream_redirect_rejected' } });
    expect(response.headers.has('location')).toBe(false);
  });
});

describe('CON-07 live transport', () => {
  const oid = '00000001-1111-4111-8111-111111111111';
  const staff = 'live/staff/restaurants/r-demo';
  const guest = 'live/restaurants/r-demo';
  const headers = {
    authorization: 'Bearer synthetic-token',
    cookie: 'clerk_cookie=private; orderly_guest=signed-token; analytics=private',
    'idempotency-key': oid,
    'x-user-id': 'forged',
  };
  afterEach(() => {
    vi.restoreAllMocks();
    delete process.env.ORDERLY_API_ORIGIN;
  });

  it('accepts exact method/path, rejects wrong method before network', async () => {
    process.env.ORDERLY_API_ORIGIN = 'https://api.orderly.test';
    const spy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('{}'));
    expect((await call(GET, 'GET', staff + '/settings')).status).toBe(200);
    expect((await call(POST, 'POST', staff + '/settings')).status).toBe(404);
    expect(spy).toHaveBeenCalledTimes(1);
    expect(String(spy.mock.calls[0][0])).toBe('https://api.orderly.test/v1/' + staff + '/settings');
  });

  it.each([
    [GET, 'GET', staff + '/settings', 'Bearer synthetic-token', null, null],
    [GET, 'GET', guest + '/menu', null, 'orderly_guest=signed-token', null],
    [POST, 'POST', guest + '/orders', null, 'orderly_guest=signed-token', oid],
    [POST, 'POST', staff + '/orders/' + oid + '/payment-reversals', 'Bearer synthetic-token', null, oid],
    [PUT, 'PUT', staff + '/settings', 'Bearer synthetic-token', null, null],
    [POST, 'POST', staff + '/campaigns/' + oid + '/preview', 'Bearer synthetic-token', null, null],
  ] as const)('isolates credentials for %s %s %s', async (handler, method, path, bearer, cookie, key) => {
    process.env.ORDERLY_API_ORIGIN = 'https://api.orderly.test';
    const spy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('{}'));
    expect((await call(handler, method, path, { headers })).status).toBe(200);
    const sent = new Headers(spy.mock.calls[0][1]?.headers);
    expect(sent.get('authorization')).toBe(bearer);
    expect(sent.get('cookie')).toBe(cookie);
    expect(sent.get('idempotency-key')).toBe(key);
    expect(sent.has('x-user-id')).toBe(false);
  });

  it('forwards only documented query keys and rejects duplicates', async () => {
    process.env.ORDERLY_API_ORIGIN = 'https://api.orderly.test';
    const spy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('{}'));
    const path = staff + '/orders';
    const invoke = (query: string) => GET(request('GET', path + query), context(...path.split('/')));
    expect((await invoke('?view=active&limit=25&cursor=opaque')).status).toBe(200);
    expect(String(spy.mock.calls[0][0])).toBe('https://api.orderly.test/v1/' + path + '?view=active&limit=25&cursor=opaque');
    expect((await invoke('?owner_id=other')).status).toBe(422);
    expect((await invoke('?limit=1&limit=2')).status).toBe(422);
    expect(spy).toHaveBeenCalledTimes(1);
  });

  it.each([
    staff + '/orders/' + oid + '/reversals',
    'live/demo/restaurants/r-demo/orders/' + oid + '/payment-reversals',
    'live/demo/session',
    'live/webhooks/sendgrid/alias',
    staff + '/orders/../payments',
    staff + '/orders/%2f/payments',
    staff + '/orders/not-a-uuid/payments',
  ])('rejects unowned or malformed route %s', async path => {
    const spy = vi.spyOn(globalThis, 'fetch');
    expect((await call(POST, 'POST', path)).status).toBe(404);
    expect(spy).not.toHaveBeenCalled();
  });

  it('rejects foreign origin and oversized live mutation without transport', async () => {
    const spy = vi.spyOn(globalThis, 'fetch');
    expect((await call(PUT, 'PUT', staff + '/settings', { headers: { origin: 'https://evil.example' } })).status).toBe(403);
    expect((await call(PUT, 'PUT', staff + '/settings', { body: 'x'.repeat(65537) })).status).toBe(413);
    expect(spy).not.toHaveBeenCalled();
  });

  it('classifies upstream abort as 504 and preserves no-store', async () => {
    process.env.ORDERLY_API_ORIGIN = 'https://api.orderly.test';
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new DOMException('aborted', 'AbortError'));
    const response = await call(POST, 'POST', guest + '/orders', { headers });
    expect(response.status).toBe(504);
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(await response.json()).toMatchObject({ error: { code: 'upstream_timeout' } });
  });

  it('never forwards staff response cookies or redirects', async () => {
    process.env.ORDERLY_API_ORIGIN = 'https://api.orderly.test';
    const spy = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(new Response('{}', { headers: { 'set-cookie': 'orderly_guest=unexpected' } })).mockResolvedValueOnce(new Response(null, { status: 307, headers: { location: 'https://evil.example' } }));
    expect((await call(GET, 'GET', staff + '/settings')).headers.has('set-cookie')).toBe(false);
    const response = await call(GET, 'GET', guest + '/menu');
    expect(response.status).toBe(502);
    expect(response.headers.has('location')).toBe(false);
    expect(spy.mock.calls[1][1]?.redirect).toBe('manual');
  });
});

describe('CON-07 shared wire fixture transport', () => {
  afterEach(() => { vi.restoreAllMocks(); delete process.env.ORDERLY_API_ORIGIN; });
  const handlers: Record<string, Handler> = { GET, POST, PUT, DELETE };
  it.each(liveFixture.wire_cases.filter(vector => vector.path.startsWith('/v1/live/') && !vector.path.startsWith('/v1/live/demo/')))('maps $id to exact upstream', async vector => {
    process.env.ORDERLY_API_ORIGIN = 'https://api.orderly.test';
    const spy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('{}'));
    const path = vector.path.slice('/v1/'.length);
    const segments = path.split('?')[0].split('/');
    const result = await handlers[vector.method](request(vector.method, path), context(...segments));
    expect(result.status).toBe(200);
    expect(String(spy.mock.calls[0][0])).toBe('https://api.orderly.test' + vector.path);
  });
});


describe('CON-07 unsupported browser methods', () => {
  afterEach(() => vi.restoreAllMocks());
  it('denies live PATCH, OPTIONS and HEAD without network, preserves mock method behavior', async () => {
    const spy = vi.spyOn(globalThis, 'fetch');
    const path = 'live/staff/restaurants/r-demo/settings';
    expect((await call(PATCH, 'PATCH', path)).status).toBe(404);
    expect((await call(OPTIONS, 'OPTIONS', path)).status).toBe(404);
    expect((await call(GET, 'HEAD', path)).status).toBe(404);
    expect((await call(PATCH, 'PATCH', 'cart')).status).toBe(405);
    const options = await call(OPTIONS, 'OPTIONS', 'cart');
    expect(options.status).toBe(204);
    expect(options.headers.get('allow')).toBe('DELETE, GET, HEAD, OPTIONS, POST, PUT');
    expect(spy).not.toHaveBeenCalled();
  });
});


describe('CON-07 approved complete W6 route matrix', () => {
  const handlers: Record<string, Handler> = { GET, POST, PUT, DELETE };
  const key = '11111111-1111-4111-8111-111111111111';
  const queryValues: Record<string, string> = { limit: '25', cursor: 'opaque', view: 'active', from: '2026-11-01', to: '2026-11-02' };
  const supplied = { origin: 'https://orderly.test', authorization: 'Bearer fixture', cookie: 'other=private; orderly_guest=fixture', 'idempotency-key': key };
  afterEach(() => { vi.restoreAllMocks(); delete process.env.ORDERLY_API_ORIGIN; });

  it.each(gatewayFixture.routes)('allows $method $path with exact credential/query policy', async vector => {
    process.env.ORDERLY_API_ORIGIN = 'https://api.orderly.test';
    const spy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('{}'));
    const query = new URLSearchParams(vector.query.map(name => [name, queryValues[name]]));
    const suffix = query.size ? '?' + query : '';
    const response = await handlers[vector.method](request(vector.method, vector.path + suffix, { headers: supplied }), context(...vector.path.split('/')));
    expect(response.status).toBe(200);
    expect(spy).toHaveBeenCalledTimes(1);
    expect(String(spy.mock.calls[0][0])).toBe('https://api.orderly.test/v1/' + vector.path + suffix);
    const sent = new Headers(spy.mock.calls[0][1]?.headers);
    expect(sent.get('authorization')).toBe(vector.authority === 'staff' ? supplied.authorization : null);
    expect(sent.get('cookie')).toBe(vector.authority === 'guest' ? 'orderly_guest=fixture' : null);
    expect(sent.get('idempotency-key')).toBe(vector.command ? key : null);
  });

  const allowedPaths = [...new Set(gatewayFixture.routes.map(vector => vector.path))];
  const deniedMethods = allowedPaths.flatMap(path => Object.keys(handlers)
    .filter(method => !gatewayFixture.routes.some(vector => vector.path === path && vector.method === method))
    .map(method => ({ path, method })));
  it.each([...deniedMethods, ...gatewayFixture.denied])('denies $method $path without upstream access', async vector => {
    const spy = vi.spyOn(globalThis, 'fetch');
    const response = await call(handlers[vector.method], vector.method, vector.path, { headers: supplied });
    expect(response.status).toBe(404);
    expect(spy).not.toHaveBeenCalled();
  });
});


describe('CON-07 bounded transport regression', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    delete process.env.ORDERLY_API_ORIGIN;
  });

  it('cancels a chunked request as soon as the 64 KiB cap is exceeded', async () => {
    let cancelled = false;
    let chunks = 0;
    const body = new ReadableStream<Uint8Array>({
      pull(controller) {
        chunks++;
        if (chunks > 5) controller.close();
        else controller.enqueue(new Uint8Array(40 * 1024));
      },
      cancel() { cancelled = true; },
    });
    const spy = vi.spyOn(globalThis, 'fetch');
    const response = await call(PUT, 'PUT', 'live/staff/restaurants/r-demo/settings', { body });
    expect(response.status).toBe(413);
    expect(cancelled).toBe(true);
    expect(chunks).toBeLessThan(5);
    expect(spy).not.toHaveBeenCalled();
  });

  it('returns uncertain 504 when upstream sends headers but the live response body stalls', async () => {
    vi.useFakeTimers();
    process.env.ORDERLY_API_ORIGIN = 'https://api.orderly.test';
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (_input, init) => new Response(
      new ReadableStream<Uint8Array>({
        start(controller) {
          init?.signal?.addEventListener('abort', () => controller.error(new DOMException('aborted', 'AbortError')), { once: true });
        },
      }),
      { status: 200 },
    ));
    const pending = call(POST, 'POST', 'live/restaurants/r-demo/orders');
    await vi.advanceTimersByTimeAsync(5001);
    const response = await pending;
    expect(response.status).toBe(504);
    expect(await response.json()).toMatchObject({ error: { code: 'upstream_timeout' } });
  });

  it('ensures route and shared wire fixtures cannot silently become empty', () => {
    expect(gatewayFixture.routes).toHaveLength(43);
    expect(liveFixture.wire_cases.filter(vector => vector.path.startsWith('/v1/live/') && !vector.path.startsWith('/v1/live/demo/')).length).toBeGreaterThanOrEqual(25);
  });
});

describe('guest catalog cold-start deadline policy', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    delete process.env.ORDERLY_API_ORIGIN;
  });

  function mockDelayedUpstream(delayMs: number, body = '[]') {
    return vi.spyOn(globalThis, 'fetch').mockImplementation((_input, init) => new Promise<Response>((resolve, reject) => {
      const timer = setTimeout(() => {
        resolve(new Response(body, { status: 200, headers: { 'content-type': 'application/json' } }));
      }, delayMs);
      init?.signal?.addEventListener('abort', () => {
        clearTimeout(timer);
        reject(new DOMException('aborted', 'AbortError'));
      }, { once: true });
    }));
  }

  it('configures explicit 30s route segment headroom above the 25s catalog deadline', () => {
    expect(maxDuration).toBe(30);
  });

  it.each([
    'restaurants',
    'restaurants/marios-pizza',
  ])('allows read-only guest catalog GET %s arriving after 5s within the 25s gateway deadline', async path => {
    vi.useFakeTimers();
    process.env.ORDERLY_API_ORIGIN = 'https://api.orderly.test';
    const spy = mockDelayedUpstream(12_000, path === 'restaurants' ? '[]' : '{}');

    const pending = call(GET, 'GET', path);
    await vi.advanceTimersByTimeAsync(12_000);
    const response = await pending;

    expect(response.status).toBe(200);
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(spy).toHaveBeenCalledTimes(1);
  });

  it('returns 504 upstream_timeout when guest catalog exceeds the 25s gateway deadline', async () => {
    vi.useFakeTimers();
    process.env.ORDERLY_API_ORIGIN = 'https://api.orderly.test';
    const spy = mockDelayedUpstream(30_000);

    const pending = call(GET, 'GET', 'restaurants');
    await vi.advanceTimersByTimeAsync(24_999);
    await vi.advanceTimersByTimeAsync(2);
    const response = await pending;

    expect(response.status).toBe(504);
    expect(response.headers.get('cache-control')).toBe('no-store');
    await expect(response.json()).resolves.toMatchObject({ error: { code: 'upstream_timeout' } });
    expect(spy).toHaveBeenCalledTimes(1);
  });

  it.each([
    [GET, 'GET', 'cart'],
    [GET, 'GET', 'orders'],
    [GET, 'GET', 'live/staff/memberships'],
    [GET, 'GET', 'live/restaurants/r-demo/menu'],
    [POST, 'POST', 'session'],
    [PUT, 'PUT', 'cart'],
    [POST, 'POST', 'orders'],
  ] as const)('preserves the 5s upstream timeout for %s %s %s', async (handler, method, path) => {
    vi.useFakeTimers();
    process.env.ORDERLY_API_ORIGIN = 'https://api.orderly.test';
    const spy = mockDelayedUpstream(10_000, '{}');

    const pending = call(handler, method, path, method === 'PUT' ? { body: '{"expected_revision":0,"items":[]}' } : undefined);
    await vi.advanceTimersByTimeAsync(5_001);
    const response = await pending;

    expect(response.status).toBe(504);
    expect(response.headers.get('cache-control')).toBe('no-store');
    await expect(response.json()).resolves.toMatchObject({ error: { code: 'upstream_timeout' } });
    expect(spy).toHaveBeenCalledTimes(1);
  });
});

describe('guest catalog complete body deadline', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    delete process.env.ORDERLY_API_ORIGIN;
  });

  it('returns 504 when headers arrive but body stalls beyond 25s', async () => {
    vi.useFakeTimers();
    const cancel = vi.fn();
    const stream = new ReadableStream<Uint8Array>({ cancel });
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(stream));
    const pending = call(GET, 'GET', 'restaurants');
    await vi.advanceTimersByTimeAsync(25_001);
    const response = await pending;
    expect(response.status).toBe(504);
    expect(response.headers.get('cache-control')).toBe('no-store');
    await expect(response.json()).resolves.toMatchObject({ error: { code: 'upstream_timeout' } });
    expect(cancel).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('returns the complete catalog body and safe headers within 25s', async () => {
    vi.useFakeTimers();
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        setTimeout(() => {
          controller.enqueue(new TextEncoder().encode('[]'));
          controller.close();
        }, 24_000);
      },
    });
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(stream, {
      headers: { 'content-type': 'application/json', 'x-request-id': 'catalog-test', 'x-private-header': 'not-forwarded' },
    }));
    const pending = call(GET, 'GET', 'restaurants');
    await vi.advanceTimersByTimeAsync(24_000);
    const response = await pending;
    expect(response.status).toBe(200);
    expect(response.headers.get('x-request-id')).toBe('catalog-test');
    expect(response.headers.get('x-private-header')).toBeNull();
    expect(response.headers.get('cache-control')).toBe('no-store');
    await expect(response.json()).resolves.toEqual([]);
  });

  it('cancels upstream body consumption on caller abort', async () => {
    const caller = new AbortController();
    const cancel = vi.fn();
    let started!: () => void;
    const reading = new Promise<void>(resolve => { started = resolve; });
    const stream = new ReadableStream<Uint8Array>({ pull() { started(); }, cancel }, { highWaterMark: 0 });
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(stream));
    const pending = GET(new NextRequest('https://orderly.test/api/orderly/restaurants', { signal: caller.signal }), context('restaurants'));
    await reading;
    caller.abort();
    const response = await pending;
    expect(response.status).toBe(504);
    expect(fetchMock.mock.calls[0][1]?.signal?.aborted).toBe(true);
    expect(cancel).toHaveBeenCalledTimes(1);
  });

  it('rejects an oversized chunked body even with a misleading Content-Length', async () => {
    const cancel = vi.fn();
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(new Uint8Array(MAX_CATALOG_RESPONSE_BYTES));
        controller.enqueue(new Uint8Array(1));
      },
      cancel,
    });
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(stream, { headers: { 'content-length': '1' } }));
    const response = await call(GET, 'GET', 'restaurants');
    expect(response.status).toBe(502);
    expect(response.headers.get('cache-control')).toBe('no-store');
    await expect(response.json()).resolves.toMatchObject({ error: { code: 'upstream_unavailable' } });
    expect(cancel).toHaveBeenCalledTimes(1);
  });
});
