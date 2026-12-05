import { NextRequest, NextResponse } from 'next/server';
import { readCatalogResponseBody } from '../../../../lib/catalog-response';

export const maxDuration = 30;

const MAX_BODY_BYTES = 64 * 1024;
const UPSTREAM_TIMEOUT_MS = 5_000;
const CATALOG_UPSTREAM_TIMEOUT_MS = 25_000;
const SAFE_RESPONSE_HEADERS = ['content-type', 'x-request-id'] as const;
const UNSAFE_METHODS = new Set(['POST', 'PUT', 'DELETE', 'PATCH']);

type RouteContext = {
  params: Promise<{ path: string[] }>;
};

type AllowedRoute = {
  pattern: RegExp;
  methods: ReadonlySet<string>;
};

const ALLOWED_ROUTES: AllowedRoute[] = [
  { pattern: /^session$/, methods: new Set(['POST']) },
  { pattern: /^session\/reset$/, methods: new Set(['POST']) },
  { pattern: /^restaurants$/, methods: new Set(['GET']) },
  { pattern: /^restaurants\/[A-Za-z0-9._~-]+$/, methods: new Set(['GET']) },
  { pattern: /^cart$/, methods: new Set(['GET', 'PUT', 'DELETE']) },
  { pattern: /^cart\/pricing$/, methods: new Set(['POST']) },
  { pattern: /^checkout\/quote$/, methods: new Set(['POST']) },
  { pattern: /^orders$/, methods: new Set(['GET', 'POST']) },
  { pattern: /^orders\/[A-Za-z0-9._~-]+$/, methods: new Set(['GET']) },
];

// CON-07: each entry binds method, path, credentials, query and command policy.
// Demo-role routes are added only by DS-03/RS-58; provider callbacks are not browser APIs.
type LiveRoute = { pattern: RegExp; method: string; authority: 'staff' | 'guest' | 'token'; query: readonly string[]; command: boolean };
const liveRoutes: LiveRoute[] = [];
const segment = '[A-Za-z0-9._~-]+';
const uuid = '[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}';
const rid = 'restaurants/' + segment;
const staff = 'staff/' + rid;
function live(path: string, methods: string[], authority: LiveRoute['authority'], query: readonly string[] = [], command = false) {
  for (const method of methods) liveRoutes.push({ pattern: new RegExp('^live/' + path + '$'), method, authority, query, command });
}

// Public menu can resolve an isolated demo tenant only with its guest cookie.
live(rid + '/menu', ['GET'], 'guest');
live(rid + '/cart', ['GET', 'PUT', 'DELETE'], 'guest');
live(rid + '/quote', ['POST'], 'guest');
live(rid + '/orders', ['GET'], 'guest', ['limit', 'cursor']);
live(rid + '/orders', ['POST'], 'guest', [], true);
live(rid + '/orders/' + uuid, ['GET'], 'guest');
live(rid + '/consents', ['POST'], 'guest');
live('unsubscribe/[A-Za-z0-9_-]{43}', ['GET', 'POST'], 'token');
live('staff/memberships', ['GET'], 'staff');
live(staff + '/members', ['GET'], 'staff');
live(staff + '/members/' + segment, ['GET', 'PUT'], 'staff');
live(staff + '/settings', ['GET', 'PUT'], 'staff');
live(staff + '/menu', ['GET'], 'staff');
live(staff + '/menu/' + segment, ['PUT'], 'staff');
live(staff + '/menu/' + segment + '/availability', ['PUT'], 'staff');
live(staff + '/tables', ['GET'], 'staff');
live(staff + '/tables/' + uuid, ['GET', 'PUT'], 'staff');
live(staff + '/offers', ['GET'], 'staff', ['limit', 'cursor']);
live(staff + '/offers/' + uuid, ['GET', 'PUT'], 'staff');
live(staff + '/orders', ['GET'], 'staff', ['view', 'limit', 'cursor']);
live(staff + '/orders/' + uuid, ['GET'], 'staff');
for (const suffix of ['transitions', 'payments', 'payment-reversals']) {
  live(staff + '/orders/' + uuid + '/' + suffix, ['POST'], 'staff', [], true);
}
live(staff + '/campaigns', ['GET', 'POST'], 'staff');
live(staff + '/campaigns/' + uuid, ['GET', 'PUT'], 'staff');
live(staff + '/campaigns/' + uuid + '/preview', ['POST'], 'staff');
for (const suffix of ['approve', 'pause', 'resume']) {
  live(staff + '/campaigns/' + uuid + '/' + suffix, ['POST'], 'staff', [], true);
}
live(staff + '/campaigns/' + uuid + '/deliveries', ['GET'], 'staff');
live(staff + '/reconcile', ['POST'], 'staff');
live(staff + '/messaging-setup', ['GET'], 'staff');
live(staff + '/summary', ['GET'], 'staff', ['from', 'to']);

function liveRoute(path: string, method: string): LiveRoute | undefined {
  return liveRoutes.find(route => route.method === method && route.pattern.test(path));
}

function errorResponse(status: number, code: string, message: string, fields: string[] = []): NextResponse {
  return NextResponse.json(
    { error: { code, message, request_id: crypto.randomUUID(), fields } },
    { status, headers: { 'cache-control': 'no-store' } },
  );
}

function upstreamOrigin(): string {
  const configured = process.env.ORDERLY_API_ORIGIN?.trim()
    || process.env.NEXT_PUBLIC_API_BASE_URL?.trim()
    || 'http://127.0.0.1:8000';

  const url = new URL(configured);
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password || url.pathname !== '/') {
    throw new Error('ORDERLY_API_ORIGIN must be an http(s) origin without credentials or a path');
  }
  return url.origin;
}

function firstForwardedValue(value: string | null): string | undefined {
  const first = value?.split(',', 1)[0]?.trim();
  return first || undefined;
}

function publicRequestOrigin(request: NextRequest): string {
  const protocol = firstForwardedValue(request.headers.get('x-forwarded-proto'))
    ?? request.nextUrl.protocol.replace(':', '');
  const host = firstForwardedValue(request.headers.get('x-forwarded-host'))
    ?? request.headers.get('host')?.trim()
    ?? request.nextUrl.host;

  if (!['http', 'https'].includes(protocol) || !host) {
    throw new Error('Unable to determine public request origin');
  }
  return `${protocol}://${host}`;
}

function normalizedPath(segments: string[]): string | undefined {
  if (segments.length === 0 || segments.length > 7) return undefined;
  if (segments.some(segment => segment === '.' || segment === '..' || !/^[A-Za-z0-9._~-]+$/.test(segment))) return undefined;
  return segments.join('/');
}

function routeAllowed(path: string, method: string): boolean {
  return ALLOWED_ROUTES.some(route => route.pattern.test(path) && route.methods.has(method));
}

function isGuestCatalogRead(path: string, method: string): boolean {
  return method === 'GET' && (path === 'restaurants' || /^restaurants\/[A-Za-z0-9._~-]+$/.test(path));
}

function sameOriginAllowed(request: NextRequest, publicOrigin: string): boolean {
  if (!UNSAFE_METHODS.has(request.method)) return true;

  const origin = request.headers.get('origin');
  if (origin) return origin === publicOrigin;

  // Some same-origin browser POSTs omit Origin. Sec-Fetch-Site is a forbidden
  // request header for page JavaScript, so it can safely distinguish a real
  // same-origin browser navigation/fetch from a scripted cross-site request.
  return request.headers.get('sec-fetch-site') === 'same-origin';
}

async function boundedBody(request: NextRequest): Promise<ArrayBuffer | undefined> {
  if (!UNSAFE_METHODS.has(request.method)) return undefined;

  const contentLength = request.headers.get('content-length');
  if (contentLength && Number(contentLength) > MAX_BODY_BYTES) {
    throw new RangeError('request_body_too_large');
  }

  if (!request.body) return undefined;
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (size + value.byteLength > MAX_BODY_BYTES) {
        // Stop reading rather than accumulating an unbounded chunked request.
        void reader.cancel().catch(() => undefined);
        throw new RangeError('request_body_too_large');
      }
      chunks.push(value);
      size += value.byteLength;
    }
  } finally {
    reader.releaseLock();
  }
  if (!size) return undefined;
  const data = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    data.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return data.buffer;
}

function upstreamHeaders(request: NextRequest, publicOrigin: string, path: string, live?: LiveRoute): Headers {
  const headers = new Headers();
  const accept = request.headers.get('accept');
  const contentType = request.headers.get('content-type');
  const cookie = request.headers.get('cookie');
  const idempotencyKey = request.headers.get('idempotency-key');

  if (accept) headers.set('accept', accept);
  if (contentType) headers.set('content-type', contentType);
  if (!live && cookie) headers.set('cookie', cookie);
  if (live?.authority === 'guest' && cookie) {
    const guests = cookie.split(';').map(part => part.trim()).filter(part => part.startsWith('orderly_guest='));
    if (guests.length === 1) headers.set('cookie', guests[0]);
  }
  const authorization = request.headers.get('authorization');
  if (live?.authority === 'staff' && authorization) headers.set('authorization', authorization);
  if ((live?.command || (!live && path === 'orders' && request.method === 'POST')) && idempotencyKey) {
    headers.set('idempotency-key', idempotencyKey);
  }

  headers.set('origin', publicOrigin);
  headers.set('x-forwarded-proto', new URL(publicOrigin).protocol.replace(':', ''));
  return headers;
}

function rewriteGuestCookie(rawCookie: string, secureRequest: boolean): string {
  const parts = rawCookie
    .split(';')
    .map(part => part.trim())
    .filter(part => part.length > 0)
    .filter(part => !/^domain=/i.test(part))
    .filter(part => !/^path=/i.test(part))
    .filter(part => !/^samesite=/i.test(part))
    .filter(part => !/^secure$/i.test(part));

  parts.push('Path=/api/orderly', 'HttpOnly', 'SameSite=Lax');
  if (secureRequest) parts.push('Secure');
  return [...new Set(parts)].join('; ');
}

async function proxy(request: NextRequest, context: RouteContext): Promise<NextResponse> {
  const { path: segments } = await context.params;
  const path = normalizedPath(segments);
  const matchedLive = path ? liveRoute(path, request.method) : undefined;
  if (!path || (!matchedLive && !routeAllowed(path, request.method))) {
    return errorResponse(404, 'not_found', 'API route not found');
  }

  let publicOrigin: string;
  try {
    publicOrigin = publicRequestOrigin(request);
  } catch {
    return errorResponse(400, 'invalid_request_origin', 'Unable to determine request origin');
  }

  if (!sameOriginAllowed(request, publicOrigin)) {
    return errorResponse(403, 'origin_forbidden', 'Request origin is not allowed');
  }

  let body: ArrayBuffer | undefined;
  try {
    body = await boundedBody(request);
  } catch (error) {
    if (error instanceof RangeError) {
      return errorResponse(413, 'request_too_large', 'Request body exceeds 64 KiB');
    }
    throw error;
  }

  let target: URL;
  try {
    target = new URL(`/v1/${path}`, upstreamOrigin());
  } catch {
    return errorResponse(503, 'invalid_config', 'API gateway is not configured');
  }

  if (matchedLive) {
    const seen = new Set<string>();
    for (const [name, value] of request.nextUrl.searchParams) {
      if (!matchedLive.query.includes(name) || seen.has(name)) {
        return errorResponse(422, 'invalid_input', 'Check highlighted fields', [name]);
      }
      seen.add(name);
      target.searchParams.set(name, value);
    }
  } else if (path === 'restaurants' || path.startsWith('restaurants/')) {
    target.search = request.nextUrl.search;
  } else if (path === 'orders' && request.method === 'GET') {
    for (const name of ['limit', 'cursor']) {
      const value = request.nextUrl.searchParams.get(name);
      if (value !== null) target.searchParams.set(name, value);
    }
  }

  const catalogRead = isGuestCatalogRead(path, request.method);
  const timeoutMs = catalogRead ? CATALOG_UPSTREAM_TIMEOUT_MS : UPSTREAM_TIMEOUT_MS;
  const controller = new AbortController();
  const abortFromCaller = () => controller.abort();
  if (request.signal?.aborted) {
    controller.abort();
  } else {
    request.signal?.addEventListener('abort', abortFromCaller, { once: true });
  }
  const deadlineAt = Date.now() + timeoutMs;
  const timeout = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const upstream = await fetch(target, {
      method: request.method,
      headers: upstreamHeaders(request, publicOrigin, path, matchedLive),
      body,
      cache: 'no-store',
      redirect: 'manual',
      signal: controller.signal,
    });

    if (upstream.status >= 300 && upstream.status < 400) {
      return errorResponse(502, 'upstream_redirect_rejected', 'API returned an unexpected redirect');
    }

    const responseHeaders = new Headers({ 'cache-control': 'no-store' });
    for (const headerName of SAFE_RESPONSE_HEADERS) {
      const value = upstream.headers.get(headerName);
      if (value) responseHeaders.set(headerName, value);
    }

    const setCookie = upstream.headers.get('set-cookie');
    const liveCookies = matchedLive?.authority === 'guest'
      ? upstream.headers.getSetCookie().filter(value => value.startsWith('orderly_guest=')) : [];
    const permittedCookie = matchedLive ? (liveCookies.length === 1 ? liveCookies[0] : null) : setCookie;
    if (permittedCookie) {
      responseHeaders.append(
        'set-cookie',
        rewriteGuestCookie(permittedCookie, new URL(publicOrigin).protocol === 'https:'),
      );
    }

    // Live APIs return bounded JSON DTOs. Read them while the abort timer is
    // still active so a stalled body yields 504, not a partial success.
    const responseBody = catalogRead
      ? await readCatalogResponseBody(upstream, controller.signal)
      : matchedLive && upstream.body !== null
        ? await upstream.arrayBuffer()
        : upstream.body;
    if (catalogRead) {
      if (Date.now() >= deadlineAt) controller.abort();
      controller.signal.throwIfAborted();
    }
    return new NextResponse(responseBody, {
      status: upstream.status,
      headers: responseHeaders,
    });
  } catch (error) {
    if ((catalogRead && controller.signal.aborted) || (error instanceof Error && error.name === 'AbortError')) {
      return errorResponse(504, 'upstream_timeout', 'API request timed out');
    }
    return errorResponse(502, 'upstream_unavailable', 'API is unavailable');
  } finally {
    clearTimeout(timeout);
    request.signal?.removeEventListener('abort', abortFromCaller);
  }
}

export async function GET(request: NextRequest, context: RouteContext): Promise<NextResponse> {
  return proxy(request, context);
}

export async function POST(request: NextRequest, context: RouteContext): Promise<NextResponse> {
  return proxy(request, context);
}

export async function PUT(request: NextRequest, context: RouteContext): Promise<NextResponse> {
  return proxy(request, context);
}

export async function DELETE(request: NextRequest, context: RouteContext): Promise<NextResponse> {
  return proxy(request, context);
}


// Next automatically handles OPTIONS and rejects unexported PATCH with 405.
// Live-v1 requires an explicit 404 for every unsupported browser method.
export async function PATCH(_request: NextRequest, context: RouteContext): Promise<NextResponse> {
  const { path } = await context.params;
  if (path[0] === 'live') return errorResponse(404, 'not_found', 'API route not found');
  return new NextResponse(null, { status: 405 });
}

export async function OPTIONS(_request: NextRequest, context: RouteContext): Promise<NextResponse> {
  const { path } = await context.params;
  if (path[0] === 'live') return errorResponse(404, 'not_found', 'API route not found');
  // Preserve the framework-generated mock Allow response, without advertising PATCH.
  return new NextResponse(null, { status: 204, headers: { Allow: 'DELETE, GET, HEAD, OPTIONS, POST, PUT' } });
}
