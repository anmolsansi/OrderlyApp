import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  CHECKOUT_RECOVERY_STORAGE_KEY,
  clearCheckoutRecovery,
  clearRevisionedCart,
  fetchCheckoutQuote,
  fetchOrderReceipt,
  fetchOrderReceipts,
  fetchRestaurant,
  fetchRestaurants,
  fetchRevisionedCart,
  getOrderlyDataMode,
  loadCheckoutRecovery,
  saveCheckoutRecovery,
  saveRevisionedCart,
  resetGuestSession,
  submitCheckoutOrder,
} from '../lib/api';
import { restaurants } from '../lib/mock-data';
import { MAX_CATALOG_RESPONSE_BYTES } from '../lib/catalog-response';
import type { CartItem, CheckoutDetails, CheckoutRecovery, OrderSubmission } from '../lib/types';

const cartItem: CartItem = {
  id: 'cart-test',
  restaurantId: 'fixture-r1',
  menuItemId: 'fixture-i1',
  name: 'Client supplied name must not be trusted',
  quantity: 2,
  basePriceCents: 1,
  modifiers: [{ groupId: 'size', optionIds: ['large'] }],
  specialInstructions: 'Extra napkins',
};

const canonicalCartItem = {
  id: 'cart-test',
  restaurant_id: 'fixture-r1',
  menu_item_id: 'fixture-i1',
  name: 'Fixture meal',
  quantity: 2,
  base_price_cents: 1000,
  modifiers: [{ group_id: 'size', option_ids: ['large'] }],
  special_instructions: 'Extra napkins',
};

const canonicalRestaurant = {
  id: 'fixture-r1',
  name: 'Fixture cafe',
  cuisine: 'Pizza',
  rating: 4.9,
  delivery_minutes: '20–30 min',
  delivery_fee_cents: 199,
  image_emoji: '🍕',
  is_open: true,
  tags: ['Pizza'],
  menu: [{
    id: 'fixture-i1',
    name: 'Fixture meal',
    description: 'Canonical fixture meal',
    price_cents: 1000,
    image_emoji: '🍕',
    popular: true,
    available: true,
    modifier_groups: [{
      id: 'size',
      name: 'Size',
      type: 'single',
      required: true,
      min_selected: 1,
      max_selected: 1,
      default_option_id: 'small',
      options: [
        { id: 'small', name: 'Small', price_delta_cents: 0, available: true },
        { id: 'large', name: 'Large', price_delta_cents: 300, available: true },
        { id: 'sold-out', name: 'Sold out', price_delta_cents: 100, available: false },
      ],
    }],
  }],
};

const checkoutDetails: CheckoutDetails = {
  name: 'Jamie Demo',
  phone: '+1-555-0100',
  email: 'jamie@example.test',
  street: '123 Demo Street',
  apartment: '5A',
  city: 'Demo City',
  state: 'CA',
  postalCode: '94105',
  deliveryInstructions: 'Synthetic fixture only',
  paymentMethod: 'mock',
  tipCents: 500,
};

const orderSubmission: OrderSubmission = {
  expectedRevision: 7,
  catalogFingerprint: 'a'.repeat(64),
  checkout: checkoutDetails,
  promotionCode: 'DEMO5',
};

const canonicalReceipt = {
  schema_version: 1,
  id: '11111111-1111-4111-8111-111111111112',
  status: 'Placed',
  created_at: '2030-01-01T00:00:00Z',
  items: [{
    id: 'line-1',
    restaurant_id: 'fixture-r1',
    menu_item_id: 'fixture-i1',
    name: 'Fixture meal',
    unit_price_cents: 1000,
    quantity: 1,
    line_total_cents: 1300,
    modifiers: [{
      group_id: 'size',
      name: 'Size',
      options: [{ id: 'large', name: 'Large', price_delta_cents: 300 }],
    }],
    special_instructions: 'Synthetic fixture only',
  }],
  checkout: {
    name: checkoutDetails.name,
    phone: checkoutDetails.phone,
    email: checkoutDetails.email,
    street: checkoutDetails.street,
    apartment: checkoutDetails.apartment,
    city: checkoutDetails.city,
    state: checkoutDetails.state,
    postal_code: checkoutDetails.postalCode,
    delivery_instructions: checkoutDetails.deliveryInstructions,
    payment_method: 'mock',
    tip_cents: checkoutDetails.tipCents,
  },
  totals: {
    subtotal_cents: 1300,
    discount_cents: 500,
    delivery_fee_cents: 199,
    service_fee_cents: 249,
    tax_cents: 55,
    tip_cents: 500,
    total_cents: 1803,
  },
  pricing_version: 'mock-v1',
};

function mockJsonResponse(payload: unknown, ok = true, status = ok ? 200 : 500): Response {
  return new Response(JSON.stringify(payload), { status, headers: { 'content-type': 'application/json' } });
}

function gatewayMock(operation: (url: string, init?: RequestInit) => Response | Promise<Response>) {
  return vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
    const url = String(input);
    if (url === '/api/orderly/session') {
      return mockJsonResponse({ schema_version: 1, expires_at: '2030-01-31T00:00:00Z' });
    }
    return operation(url, init);
  });
}

function memoryStorage(initial: Record<string, string> = {}): Storage {
  const values = new Map(Object.entries(initial));
  return {
    get length() { return values.size; },
    clear: () => values.clear(),
    getItem: key => values.get(key) ?? null,
    key: index => Array.from(values.keys())[index] ?? null,
    removeItem: key => { values.delete(key); },
    setItem: (key, value) => { values.set(key, value); },
  };
}

describe('C7 web API adapter', () => {
  it('passes bounded receipt pagination and cancellation through the same-origin adapter', async () => {
    const signal = new AbortController().signal;
    const cursor = '11111111-1111-4111-8111-111111111112';
    const fetchMock = gatewayMock((url, init) => {
      expect(url).toBe(`/api/orderly/orders?limit=2&cursor=${cursor}`);
      expect(init?.signal).toBeInstanceOf(AbortSignal);
      return mockJsonResponse([canonicalReceipt]);
    });
    const result = await fetchOrderReceipts({ limit: 2, cursor, signal });
    expect(result).toMatchObject({ ok: true, data: [{ id: canonicalReceipt.id }] });
    expect(fetchMock.mock.calls.every(([, init]) => init?.credentials === 'same-origin')).toBe(true);
  });
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
  });

  it('guest reset aborts active requests and prevents queued old-scope cart writes', async () => {
    let started!: () => void;
    const activeStarted = new Promise<void>(resolve => { started = resolve; });
    let writes = 0;
    gatewayMock((url, init) => {
      if (url.endsWith('/session/reset')) return mockJsonResponse({ schema_version: 1 });
      if (init?.method === 'PUT') {
        writes += 1;
        started();
        return new Promise<Response>((_resolve, reject) => {
          init.signal!.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')), { once: true });
        });
      }
      return mockJsonResponse({ schema_version: 1, revision: 0, items: [] });
    });
    const active = saveRevisionedCart(0, [cartItem]);
    await activeStarted;
    const queued = saveRevisionedCart(1, [cartItem]);
    expect(await resetGuestSession()).toBe(true);
    expect(await active).toMatchObject({ ok: false, error: { code: 'request_aborted' } });
    expect(await queued).toMatchObject({ ok: false, error: { code: 'request_aborted' } });
    expect(writes).toBe(1);
    expect(await fetchRevisionedCart()).toMatchObject({ ok: true, data: { revision: 0, items: [] } });
  });

  it('uses API by default and requires explicit local_demo selection', () => {
    expect(getOrderlyDataMode(undefined)).toBe('api');
    expect(getOrderlyDataMode('api')).toBe('api');
    expect(getOrderlyDataMode('local_demo')).toBe('local_demo');
    expect(() => getOrderlyDataMode('fallback')).toThrow(/api or local_demo/);
  });

  it('normalizes canonical snake_case catalog prices, defaults, and availability', async () => {
    gatewayMock(url => {
      expect(url).toBe('/api/orderly/restaurants');
      return mockJsonResponse([canonicalRestaurant]);
    });

    const result = await fetchRestaurants();
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.data[0]).toMatchObject({
      id: 'fixture-r1',
      deliveryFeeCents: 199,
      isOpen: true,
      menu: [{ priceCents: 1000, modifierGroups: [{ defaultOptionId: 'small' }] }],
    });
    expect(result.data[0].menu[0].modifierGroups[0].options[2].available).toBe(false);
  });

  it('does not turn an API error into fixture restaurant success', async () => {
    gatewayMock(() => mockJsonResponse({ error: { code: 'storage_unavailable', message: 'Catalog unavailable', fields: [] } }, false, 503));

    const result = await fetchRestaurants();
    expect(result).toMatchObject({ ok: false, kind: 'server', error: { code: 'storage_unavailable' } });
  });

  it('rejects malformed successful catalog payloads', async () => {
    gatewayMock(() => mockJsonResponse([{ ...canonicalRestaurant, delivery_fee_cents: 'free' }]));

    const result = await fetchRestaurants();
    expect(result).toMatchObject({ ok: false, kind: 'server', error: { code: 'invalid_response' } });
  });

  it('serves explicit local_demo catalog without any API request', async () => {
    vi.stubEnv('NEXT_PUBLIC_ORDERLY_DATA_MODE', 'local_demo');
    const fetchMock = vi.spyOn(globalThis, 'fetch');

    const result = await fetchRestaurants();

    expect(result.ok).toBe(true);
    if (result.ok) expect(result.data).toEqual(restaurants);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('loads revisioned cookie-owned backend carts', async () => {
    const fetchMock = gatewayMock(url => {
      expect(url).toBe('/api/orderly/cart');
      return mockJsonResponse({ schema_version: 1, revision: 7, items: [canonicalCartItem] });
    });

    const result = await fetchRevisionedCart();
    expect(result).toMatchObject({
      ok: true,
      data: { schemaVersion: 1, revision: 7, items: [{ name: 'Fixture meal', basePriceCents: 1000 }] },
    });
    expect(fetchMock.mock.calls.some(([input]) => String(input).includes('session-test'))).toBe(false);
  });

  it('saves only C4-authorized client fields with expected_revision', async () => {
    let operationInit: RequestInit | undefined;
    gatewayMock((url, init) => {
      expect(url).toBe('/api/orderly/cart');
      operationInit = init;
      return mockJsonResponse({ schema_version: 1, revision: 8, items: [canonicalCartItem] });
    });

    const result = await saveRevisionedCart(7, [cartItem]);
    expect(result.ok).toBe(true);
    const body = JSON.parse(operationInit?.body as string);
    expect(body).toEqual({
      expected_revision: 7,
      items: [{
        id: 'cart-test',
        restaurant_id: 'fixture-r1',
        menu_item_id: 'fixture-i1',
        quantity: 2,
        modifiers: [{ group_id: 'size', option_ids: ['large'] }],
        special_instructions: 'Extra napkins',
      }],
    });
    expect(body.items[0]).not.toHaveProperty('name');
    expect(body.items[0]).not.toHaveProperty('base_price_cents');
  });

  it('maps C4 conflict current_cart into the typed C7 recovery envelope', async () => {
    gatewayMock(() => mockJsonResponse({
      error: {
        code: 'cart_conflict',
        message: 'Basket changed in another tab',
        request_id: 'request-conflict',
        fields: [],
      },
      current_cart: { schema_version: 1, revision: 9, items: [] },
    }, false, 409));

    const result = await saveRevisionedCart(7, [cartItem]);
    expect(result).toMatchObject({
      ok: false,
      kind: 'conflict',
      error: {
        code: 'cart_conflict',
        requestId: 'request-conflict',
        currentCart: { schemaVersion: 1, revision: 9, items: [] },
      },
    });
  });

  it('deletes a cart with the accepted revision', async () => {
    let operationInit: RequestInit | undefined;
    gatewayMock((url, init) => {
      expect(url).toBe('/api/orderly/cart');
      operationInit = init;
      return mockJsonResponse({ schema_version: 1, revision: 10, items: [] });
    });

    await expect(clearRevisionedCart(9)).resolves.toMatchObject({ ok: true, data: { revision: 10, items: [] } });
    expect(JSON.parse(operationInit?.body as string)).toEqual({ expected_revision: 9 });
  });

  it('classifies an obsolete aborted read without returning stale data', async () => {
    const controller = new AbortController();
    controller.abort();
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (_input, init) => {
      if (init?.signal?.aborted) throw new DOMException('Aborted', 'AbortError');
      return mockJsonResponse([canonicalRestaurant]);
    });

    const result = await fetchRestaurants({ signal: controller.signal });
    expect(result).toMatchObject({ ok: false, kind: 'network', error: { code: 'request_aborted' } });
  });

  it('serializes cart mutations instead of racing writes in one tab', async () => {
    let resolveFirst: ((response: Response) => void) | undefined;
    let putCalls = 0;
    gatewayMock((_url, init) => {
      if (init?.method !== 'PUT') return mockJsonResponse({});
      putCalls += 1;
      if (putCalls === 1) {
        return new Promise<Response>(resolve => {
          resolveFirst = resolve;
        });
      }
      return mockJsonResponse({ schema_version: 1, revision: 3, items: [canonicalCartItem] });
    });

    const first = saveRevisionedCart(1, [cartItem]);
    const second = saveRevisionedCart(2, [cartItem]);
    await vi.waitFor(() => expect(putCalls).toBe(1));
    resolveFirst?.(mockJsonResponse({ schema_version: 1, revision: 2, items: [canonicalCartItem] }));
    await expect(first).resolves.toMatchObject({ ok: true, data: { revision: 2 } });
    await expect(second).resolves.toMatchObject({ ok: true, data: { revision: 3 } });
    expect(putCalls).toBe(2);
  });
});

describe('ST-09 C5/C6 checkout adapters', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
  });

  it('requests the server quote with revision, tip, and server-owned promotion policy', async () => {
    let operationInit: RequestInit | undefined;
    gatewayMock((url, init) => {
      expect(url).toBe('/api/orderly/checkout/quote');
      operationInit = init;
      return mockJsonResponse({
        schema_version: 1,
        cart_revision: 7,
        catalog_fingerprint: 'a'.repeat(64),
        totals: canonicalReceipt.totals,
      });
    });

    const result = await fetchCheckoutQuote(7, 500, 'DEMO5');

    expect(result).toMatchObject({
      ok: true,
      data: {
        schemaVersion: 1,
        cartRevision: 7,
        catalogFingerprint: 'a'.repeat(64),
        totals: { totalCents: 1803, tipCents: 500 },
      },
    });
    expect(JSON.parse(operationInit?.body as string)).toEqual({
      expected_revision: 7,
      tip_cents: 500,
      promotion_code: 'DEMO5',
    });
  });

  it('rejects a malformed successful quote instead of calculating a local replacement', async () => {
    gatewayMock(() => mockJsonResponse({
      schema_version: 1,
      cart_revision: 7,
      catalog_fingerprint: 'a'.repeat(64),
      totals: { ...canonicalReceipt.totals, total_cents: '1803' },
    }));

    await expect(fetchCheckoutQuote(7, 500, 'DEMO5')).resolves.toMatchObject({
      ok: false,
      kind: 'server',
      error: { code: 'invalid_response' },
    });
  });

  it('submits the immutable C6 body with the caller-owned UUID idempotency key', async () => {
    let operationInit: RequestInit | undefined;
    gatewayMock((url, init) => {
      expect(url).toBe('/api/orderly/orders');
      operationInit = init;
      return mockJsonResponse(canonicalReceipt, true, 201);
    });

    const key = '11111111-1111-4111-8111-111111111111';
    const result = await submitCheckoutOrder(key, orderSubmission);

    expect(result).toMatchObject({
      ok: true,
      data: {
        id: canonicalReceipt.id,
        status: 'Placed',
        checkout: { street: checkoutDetails.street, tipCents: 500 },
        totals: { totalCents: 1803 },
        pricingVersion: 'mock-v1',
      },
    });
    expect(new Headers(operationInit?.headers).get('Idempotency-Key')).toBe(key);
    expect(JSON.parse(operationInit?.body as string)).toEqual({
      expected_revision: 7,
      catalog_fingerprint: 'a'.repeat(64),
      checkout: {
        name: checkoutDetails.name,
        phone: checkoutDetails.phone,
        email: checkoutDetails.email,
        street: checkoutDetails.street,
        apartment: checkoutDetails.apartment,
        city: checkoutDetails.city,
        state: checkoutDetails.state,
        postal_code: checkoutDetails.postalCode,
        delivery_instructions: checkoutDetails.deliveryInstructions,
        payment_method: 'mock',
        tip_cents: 500,
      },
      promotion_code: 'DEMO5',
    });
  });

  it('treats a 200 idempotent replay as the same accepted immutable receipt', async () => {
    gatewayMock(() => mockJsonResponse(canonicalReceipt, true, 200));

    await expect(submitCheckoutOrder('11111111-1111-4111-8111-111111111111', orderSubmission)).resolves.toMatchObject({
      ok: true,
      data: { id: canonicalReceipt.id, totals: { totalCents: 1803 } },
    });
  });

  it('keeps a lost POST response as a network failure instead of inventing an order', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new TypeError('connection reset'));

    await expect(submitCheckoutOrder('11111111-1111-4111-8111-111111111111', orderSubmission)).resolves.toMatchObject({
      ok: false,
      kind: 'network',
      error: { code: 'network_error' },
    });
  });

  it('normalizes exact receipt reads and preserves immutable address, modifier, and totals snapshots', async () => {
    gatewayMock(url => {
      expect(url).toBe(`/api/orderly/orders/${canonicalReceipt.id}`);
      return mockJsonResponse(canonicalReceipt);
    });

    const result = await fetchOrderReceipt(canonicalReceipt.id);
    expect(result).toMatchObject({
      ok: true,
      data: {
        id: canonicalReceipt.id,
        checkout: { apartment: '5A', street: '123 Demo Street' },
        items: [{ modifiers: [{ name: 'Size', options: [{ name: 'Large', priceDeltaCents: 300 }] }] }],
        totals: { subtotalCents: 1300, totalCents: 1803 },
      },
    });
  });

  it('returns the server 404 for an unknown exact order instead of another receipt', async () => {
    gatewayMock(() => mockJsonResponse({
      error: { code: 'order_not_found', message: 'Order not found', request_id: 'missing-order', fields: [] },
    }, false, 404));

    await expect(fetchOrderReceipt('missing')).resolves.toMatchObject({
      ok: false,
      kind: 'validation',
      error: { code: 'order_not_found', requestId: 'missing-order' },
    });
  });

  it('normalizes only the current guest scoped receipt list returned by C5', async () => {
    gatewayMock(url => {
      expect(url).toBe('/api/orderly/orders');
      return mockJsonResponse([canonicalReceipt]);
    });

    await expect(fetchOrderReceipts()).resolves.toMatchObject({
      ok: true,
      data: [{ id: canonicalReceipt.id, totals: { totalCents: 1803 } }],
    });
  });

  it('rejects malformed receipt snapshots rather than reconstructing them from fixtures', async () => {
    gatewayMock(() => mockJsonResponse({ ...canonicalReceipt, totals: { ...canonicalReceipt.totals, tip_cents: -1 } }));

    await expect(fetchOrderReceipt(canonicalReceipt.id)).resolves.toMatchObject({
      ok: false,
      kind: 'server',
      error: { code: 'invalid_response' },
    });
  });

  it('makes checkout and receipt APIs explicitly unavailable in local_demo without network calls', async () => {
    vi.stubEnv('NEXT_PUBLIC_ORDERLY_DATA_MODE', 'local_demo');
    const fetchMock = vi.spyOn(globalThis, 'fetch');

    await expect(fetchCheckoutQuote(1, 0)).resolves.toMatchObject({ ok: false, error: { code: 'local_demo_checkout_unavailable' } });
    await expect(submitCheckoutOrder('11111111-1111-4111-8111-111111111111', orderSubmission)).resolves.toMatchObject({ ok: false, error: { code: 'local_demo_checkout_unavailable' } });
    await expect(fetchOrderReceipt('receipt')).resolves.toMatchObject({ ok: false, error: { code: 'local_demo_orders_unavailable' } });
    await expect(fetchOrderReceipts()).resolves.toMatchObject({ ok: false, error: { code: 'local_demo_orders_unavailable' } });
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe('ST-09 checkout recovery storage', () => {
  it('roundtrips one immutable key/body recovery record', () => {
    const storage = memoryStorage();
    const recovery: CheckoutRecovery = {
      schemaVersion: 1,
      idempotencyKey: '11111111-1111-4111-8111-111111111111',
      submission: orderSubmission,
    };

    expect(saveCheckoutRecovery(storage, recovery)).toBe(true);
    expect(loadCheckoutRecovery(storage)).toEqual(recovery);
    expect(clearCheckoutRecovery(storage)).toBe(true);
    expect(storage.getItem(CHECKOUT_RECOVERY_STORAGE_KEY)).toBeNull();
  });

  it('rejects malformed persisted recovery data instead of repairing or retrying it', () => {
    const storage = memoryStorage({
      [CHECKOUT_RECOVERY_STORAGE_KEY]: JSON.stringify({
        schemaVersion: 1,
        idempotencyKey: 'not-a-key',
        submission: orderSubmission,
      }),
    });

    expect(loadCheckoutRecovery(storage)).toBeNull();
  });

  it('fails closed when required recovery storage cannot be written', () => {
    const brokenStorage = memoryStorage();
    brokenStorage.setItem = () => { throw new Error('quota'); };

    expect(saveCheckoutRecovery(brokenStorage, {
      schemaVersion: 1,
      idempotencyKey: '11111111-1111-4111-8111-111111111111',
      submission: orderSubmission,
    })).toBe(false);
  });
});

describe('ST-09 uncertain outcomes and exact receipt identity', () => {
  afterEach(() => { vi.restoreAllMocks(); vi.unstubAllEnvs(); });

  it.each([500, 502, 503, 504])('keeps HTTP %s order failures recoverable using the same key', async status => {
    gatewayMock(() => mockJsonResponse({ error: { code: 'storage_unavailable', message: 'Order result unavailable', fields: [] } }, false, status));
    await expect(submitCheckoutOrder('11111111-1111-4111-8111-111111111111', orderSubmission)).resolves.toMatchObject({ ok: false, kind: 'network' });
  });

  it('keeps malformed accepted responses uncertain rather than allowing a new key', async () => {
    gatewayMock(() => mockJsonResponse({ schema_version: 1 }, true, 201));
    await expect(submitCheckoutOrder('11111111-1111-4111-8111-111111111111', orderSubmission)).resolves.toMatchObject({ ok: false, kind: 'network', error: { code: 'invalid_response' } });
  });

  it.each([401, 409, 422, 429])('keeps HTTP %s definitive rejections distinct from uncertainty', async status => {
    gatewayMock(() => mockJsonResponse({ error: { code: 'synthetic_rejection', message: 'Rejected', fields: [] } }, false, status));
    const result = await submitCheckoutOrder('11111111-1111-4111-8111-111111111111', orderSubmission);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.kind).not.toBe('network');
  });

  it('rejects a successful exact receipt response containing a different ID', async () => {
    gatewayMock(() => mockJsonResponse(canonicalReceipt));
    await expect(fetchOrderReceipt('00000000-0000-4000-8000-000000000000')).resolves.toMatchObject({ ok: false, error: { code: 'invalid_response' } });
  });
});

describe('ST-09 recovery corruption', () => {
  const valid: CheckoutRecovery = { schemaVersion: 1, idempotencyKey: '11111111-1111-4111-8111-111111111111', submission: orderSubmission };
  it('distinguishes a damaged unresolved record from an empty recovery store', () => {
    const storage = { getItem: () => '{broken' } as unknown as Storage;
    expect(loadCheckoutRecovery(storage)).toBeNull();
    expect(loadCheckoutRecovery({ getItem: () => '' } as unknown as Storage)).toBeNull();
    expect(loadCheckoutRecovery({ getItem: () => null } as unknown as Storage)).toBeUndefined();
  });
  it('rejects a 36-character non-UUID recovery key', () => {
    expect(saveCheckoutRecovery({ setItem: vi.fn() } as unknown as Storage, { ...valid, idempotencyKey: '-'.repeat(36) })).toBe(false);
  });
});

describe('guest catalog cold-start recovery', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
  });

  function delayedFetch(
    handler: (
      attempt: number,
      url: string,
      init: RequestInit | undefined,
      resolve: (value: Response) => void,
      reject: (reason?: unknown) => void,
    ) => void,
  ) {
    let attempt = 0;
    return vi.spyOn(globalThis, 'fetch').mockImplementation((input, init) => {
      const url = String(input);
      if (url === '/api/orderly/session') {
        return Promise.resolve(mockJsonResponse({ schema_version: 1, expires_at: '2030-01-31T00:00:00Z' }));
      }
      attempt += 1;
      const currentAttempt = attempt;
      return new Promise<Response>((resolve, reject) => {
        handler(currentAttempt, url, init, resolve, reject);
      });
    });
  }

  function scheduleAbortableResponse(
    delayMs: number,
    init: RequestInit | undefined,
    resolve: (value: Response) => void,
    reject: (reason?: unknown) => void,
    build: () => Response,
  ) {
    const timer = setTimeout(() => resolve(build()), delayMs);
    init?.signal?.addEventListener('abort', () => {
      clearTimeout(timer);
      reject(new DOMException('Aborted', 'AbortError'));
    }, { once: true });
  }

  it('retrieves warm guest catalog responses within normal budget in a single request', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async input => {
      const url = String(input);
      if (url === '/api/orderly/restaurants') return mockJsonResponse([canonicalRestaurant]);
      if (url === '/api/orderly/restaurants/fixture-r1') return mockJsonResponse(canonicalRestaurant);
      throw new Error(`Unexpected URL ${url}`);
    });

    await expect(fetchRestaurants()).resolves.toMatchObject({ ok: true, data: [{ id: 'fixture-r1' }] });
    await expect(fetchRestaurant('fixture-r1')).resolves.toMatchObject({ ok: true, data: { id: 'fixture-r1' } });
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock.mock.calls.every(([, init]) => init?.credentials === 'same-origin')).toBe(true);
  });

  it('allows guest catalog responses arriving after 5s within the 30s deadline without duplicating requests', async () => {
    vi.useFakeTimers();
    const fetchMock = delayedFetch((_attempt, url, init, resolve, reject) => {
      expect(url).toBe('/api/orderly/restaurants');
      scheduleAbortableResponse(12_000, init, resolve, reject, () => mockJsonResponse([canonicalRestaurant]));
    });

    const pending = fetchRestaurants();
    await vi.advanceTimersByTimeAsync(12_000);
    await expect(pending).resolves.toMatchObject({ ok: true, data: [{ id: 'fixture-r1' }] });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it.each([
    { label: '502 bad gateway', first: () => mockJsonResponse({ error: { code: 'bad_gateway', message: 'Starting' } }, false, 502) },
    { label: 'short 504 timeout', first: () => mockJsonResponse({ error: { code: 'upstream_timeout', message: 'Cold start' } }, false, 504) },
  ])('recovers after one bounded retry on transient $label with 1s backoff', async ({ first }) => {
    vi.useFakeTimers();
    const fetchMock = delayedFetch((attempt, url, init, resolve, reject) => {
      expect(url).toBe('/api/orderly/restaurants');
      if (attempt === 1) {
        scheduleAbortableResponse(2_000, init, resolve, reject, first);
        return;
      }
      scheduleAbortableResponse(500, init, resolve, reject, () => mockJsonResponse([canonicalRestaurant]));
    });

    const pending = fetchRestaurants();
    await vi.advanceTimersByTimeAsync(2_500);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    await vi.advanceTimersByTimeAsync(1_000);
    expect(fetchMock).toHaveBeenCalledTimes(2);

    await expect(pending).resolves.toMatchObject({ ok: true, data: [{ id: 'fixture-r1' }] });
  });

  it('recovers after a transient network_error using the single bounded retry', async () => {
    vi.useFakeTimers();
    let attempt = 0;
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation((input, init) => {
      expect(String(input)).toBe('/api/orderly/restaurants/fixture-r1');
      attempt += 1;
      if (attempt === 1) return Promise.reject(new TypeError('socket hang up'));
      return new Promise<Response>((resolve, reject) => {
        scheduleAbortableResponse(200, init, resolve, reject, () => mockJsonResponse(canonicalRestaurant));
      });
    });

    const pending = fetchRestaurant('fixture-r1');
    await vi.advanceTimersByTimeAsync(1_250);
    await expect(pending).resolves.toMatchObject({ ok: true, data: { id: 'fixture-r1' } });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('enforces the 30s genuine client deadline without issuing extra attempts', async () => {
    vi.useFakeTimers();
    const fetchMock = delayedFetch((_attempt, _url, init, resolve, reject) => {
      scheduleAbortableResponse(40_000, init, resolve, reject, () => mockJsonResponse([canonicalRestaurant]));
    });

    const pending = fetchRestaurants();
    await vi.advanceTimersByTimeAsync(30_000);
    await expect(pending).resolves.toMatchObject({ ok: false, kind: 'network', error: { code: 'network_timeout' } });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('does not retry a 25s gateway 504 when less than 5s browser budget remains', async () => {
    vi.useFakeTimers();
    const fetchMock = delayedFetch((_attempt, _url, init, resolve, reject) => {
      scheduleAbortableResponse(25_100, init, resolve, reject, () => (
        mockJsonResponse({ error: { code: 'upstream_timeout', message: 'API request timed out' } }, false, 504)
      ));
    });

    const pending = fetchRestaurants();
    await vi.advanceTimersByTimeAsync(25_100);
    await vi.advanceTimersByTimeAsync(2_000);
    await expect(pending).resolves.toMatchObject({ ok: false, kind: 'server', error: { code: 'upstream_timeout', status: 504 } });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('cancels in-flight catalog loading immediately on caller abort without retrying', async () => {
    vi.useFakeTimers();
    let observedSignal: AbortSignal | undefined;
    const fetchMock = delayedFetch((_attempt, _url, init, resolve, reject) => {
      observedSignal = init?.signal ?? undefined;
      scheduleAbortableResponse(15_000, init, resolve, reject, () => mockJsonResponse([canonicalRestaurant]));
    });

    const controller = new AbortController();
    const pending = fetchRestaurants({ signal: controller.signal });
    await vi.advanceTimersByTimeAsync(2_000);
    controller.abort();

    await expect(pending).resolves.toMatchObject({ ok: false, kind: 'network', error: { code: 'request_aborted' } });
    expect(observedSignal?.aborted).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('cancels pending retry backoff immediately when caller aborts', async () => {
    vi.useFakeTimers();
    const fetchMock = delayedFetch((_attempt, _url, init, resolve, reject) => {
      scheduleAbortableResponse(100, init, resolve, reject, () => (
        mockJsonResponse({ error: { code: 'bad_gateway', message: 'Starting' } }, false, 502)
      ));
    });

    const controller = new AbortController();
    const pending = fetchRestaurants({ signal: controller.signal });
    await vi.advanceTimersByTimeAsync(300);
    controller.abort();
    await vi.advanceTimersByTimeAsync(2_000);

    await expect(pending).resolves.toMatchObject({ ok: false, kind: 'network', error: { code: 'request_aborted' } });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('coalesces concurrent guest catalog reads and keeps shared load alive until the last subscriber aborts', async () => {
    vi.useFakeTimers();
    let observedSignal: AbortSignal | undefined;
    const fetchMock = delayedFetch((_attempt, url, init, resolve, reject) => {
      if (url === '/api/orderly/restaurants') {
        observedSignal = init?.signal ?? undefined;
        scheduleAbortableResponse(6_000, init, resolve, reject, () => mockJsonResponse([canonicalRestaurant]));
        return;
      }
      scheduleAbortableResponse(2_000, init, resolve, reject, () => mockJsonResponse(canonicalRestaurant));
    });

    const firstController = new AbortController();
    const secondController = new AbortController();
    const first = fetchRestaurants({ signal: firstController.signal });
    const second = fetchRestaurants({ signal: secondController.signal });
    const detailA = fetchRestaurant('fixture-r1');
    const detailB = fetchRestaurant('fixture-r1');

    await vi.advanceTimersByTimeAsync(1_000);
    firstController.abort();
    await expect(first).resolves.toMatchObject({ ok: false, error: { code: 'request_aborted' } });
    expect(observedSignal?.aborted).toBe(false);

    await vi.advanceTimersByTimeAsync(5_000);
    await expect(second).resolves.toMatchObject({ ok: true, data: [{ id: 'fixture-r1' }] });
    await expect(detailA).resolves.toMatchObject({ ok: true, data: { id: 'fixture-r1' } });
    await expect(detailB).resolves.toMatchObject({ ok: true, data: { id: 'fixture-r1' } });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('fails closed without fake fallbacks or retries on 503 unavailable backend and caps 502 retries to 1', async () => {
    vi.useFakeTimers();
    const unavailableFetch = delayedFetch((_attempt, _url, init, resolve, reject) => {
      scheduleAbortableResponse(50, init, resolve, reject, () => (
        mockJsonResponse({ error: { code: 'storage_unavailable', message: 'Try later' } }, false, 503)
      ));
    });

    const unavailablePending = fetchRestaurants();
    await vi.advanceTimersByTimeAsync(5_000);
    await expect(unavailablePending).resolves.toMatchObject({ ok: false, kind: 'server', error: { code: 'storage_unavailable', status: 503 } });
    expect(unavailableFetch).toHaveBeenCalledTimes(1);
    unavailableFetch.mockRestore();

    const cappedFetch = delayedFetch((_attempt, _url, init, resolve, reject) => {
      scheduleAbortableResponse(100, init, resolve, reject, () => (
        mockJsonResponse({ error: { code: 'bad_gateway', message: 'Still booting' } }, false, 502)
      ));
    });

    const cappedPending = fetchRestaurants();
    await vi.advanceTimersByTimeAsync(5_000);
    await expect(cappedPending).resolves.toMatchObject({ ok: false, kind: 'server', error: { code: 'bad_gateway', status: 502 } });
    expect(cappedFetch).toHaveBeenCalledTimes(2);
    expect(restaurants.length).toBeGreaterThan(0);
  });

  it('preserves 5s timeouts on protected reads and mutations', async () => {
    vi.useFakeTimers();
    delayedFetch((_attempt, _url, init, resolve, reject) => {
      scheduleAbortableResponse(10_000, init, resolve, reject, () => mockJsonResponse({}));
    });

    const protectedCart = fetchRevisionedCart();
    await vi.advanceTimersByTimeAsync(5_001);
    await expect(protectedCart).resolves.toMatchObject({ ok: false, kind: 'network', error: { code: 'network_timeout' } });

    const protectedReceipts = fetchOrderReceipts();
    await vi.advanceTimersByTimeAsync(5_001);
    await expect(protectedReceipts).resolves.toMatchObject({ ok: false, kind: 'network', error: { code: 'network_timeout' } });

    const savedCart = saveRevisionedCart(0, [cartItem]);
    await vi.advanceTimersByTimeAsync(5_001);
    await expect(savedCart).resolves.toMatchObject({ ok: false, kind: 'network', error: { code: 'network_timeout' } });

    const quote = fetchCheckoutQuote(0, 500);
    await vi.advanceTimersByTimeAsync(5_001);
    await expect(quote).resolves.toMatchObject({ ok: false, kind: 'network', error: { code: 'network_timeout' } });

    const order = submitCheckoutOrder('11111111-1111-4111-8111-111111111111', orderSubmission);
    await vi.advanceTimersByTimeAsync(5_001);
    await expect(order).resolves.toMatchObject({ ok: false, kind: 'network', error: { code: 'network_timeout' } });

    const reset = resetGuestSession();
    await vi.advanceTimersByTimeAsync(5_001);
    await expect(reset).resolves.toBe(false);
  });
});

describe('guest catalog response body budget', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
  });

  it('times out a stalled body at 30s without retrying', async () => {
    vi.useFakeTimers();
    const cancel = vi.fn();
    const stream = new ReadableStream<Uint8Array>({ cancel });
    const spy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(stream));
    const pending = fetchRestaurants();
    await vi.advanceTimersByTimeAsync(30_001);
    await expect(pending).resolves.toMatchObject({ ok: false, error: { code: 'network_timeout' } });
    expect(spy).toHaveBeenCalledTimes(1);
    expect(cancel).toHaveBeenCalledTimes(1);
  });

  it('reads and validates a complete delayed catalog body within 30s', async () => {
    vi.useFakeTimers();
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        setTimeout(() => {
          controller.enqueue(new TextEncoder().encode(JSON.stringify([canonicalRestaurant])));
          controller.close();
        }, 29_000);
      },
    });
    const spy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(stream));
    const pending = fetchRestaurants();
    await vi.advanceTimersByTimeAsync(29_000);
    await expect(pending).resolves.toMatchObject({ ok: true, data: [{ id: 'fixture-r1' }] });
    expect(spy).toHaveBeenCalledTimes(1);
  });

  it('cancels a stalled shared body only when the final caller aborts', async () => {
    const first = new AbortController();
    const second = new AbortController();
    const cancel = vi.fn();
    let started!: () => void;
    const reading = new Promise<void>(resolve => { started = resolve; });
    const stream = new ReadableStream<Uint8Array>({ pull() { started(); }, cancel }, { highWaterMark: 0 });
    const spy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(stream));
    const a = fetchRestaurants({ signal: first.signal });
    const b = fetchRestaurants({ signal: second.signal });
    await reading;
    first.abort();
    await expect(a).resolves.toMatchObject({ ok: false, error: { code: 'request_aborted' } });
    expect(cancel).not.toHaveBeenCalled();
    second.abort();
    await expect(b).resolves.toMatchObject({ ok: false, error: { code: 'request_aborted' } });
    expect(cancel).toHaveBeenCalledTimes(1);
    expect(spy).toHaveBeenCalledTimes(1);
  });

  it('rejects an oversized body without retry or mock fallback', async () => {
    const cancel = vi.fn();
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(new Uint8Array(MAX_CATALOG_RESPONSE_BYTES));
        controller.enqueue(new Uint8Array(1));
      },
      cancel,
    });
    const spy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(stream));
    await expect(fetchRestaurants()).resolves.toMatchObject({ ok: false, error: { code: 'invalid_response' } });
    expect(cancel).toHaveBeenCalledTimes(1);
    expect(spy).toHaveBeenCalledTimes(1);
  });

  it('does not retry when a delayed error body exhausts the shared retry budget', async () => {
    vi.useFakeTimers();
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        setTimeout(() => {
          controller.enqueue(new TextEncoder().encode(JSON.stringify({ error: { code: 'upstream_timeout', message: 'API request timed out' } })));
          controller.close();
        }, 25_000);
      },
    });
    const spy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(stream, { status: 504 }));
    const pending = fetchRestaurants();
    await vi.advanceTimersByTimeAsync(29_000);
    await expect(pending).resolves.toMatchObject({ ok: false, error: { status: 504, code: 'upstream_timeout' } });
    expect(spy).toHaveBeenCalledTimes(1);
  });
});
