#!/usr/bin/env node
/**
 * RS-08 hosted closeout verification runner.
 *
 * Safety rules:
 * - Does NOT perform health checks before a cold probe.
 * - Requires explicit calibrated ingress evidence before executing a cold probe.
 * - Requires a separate idle window for gateway and browser cold probes.
 * - Never prints secrets/cookies/tokens; records sanitized request IDs only.
 * - Emits PASS/FAIL/BLOCKED/INVALID/NOT_EXECUTED per check.
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import process from 'node:process';
import console from 'node:console';
import { pathToFileURL } from 'node:url';
import { performance } from 'node:perf_hooks';

const DEFAULTS = {
  frontendUrl: 'https://orderly-app-eight.vercel.app',
  backendUrl: 'https://orderlyapp.onrender.com',
  idleMinutes: 20,
  gatewayTimeoutMs: 30_000,
  browserTimeoutMs: 30_000,
  slowNoticeMs: 3_000,
};

const MAX_RESPONSE_BYTES = 2 * 1024 * 1024;
const ALLOWED_EVIDENCE_KINDS = new Set([
  'platform-metrics',
  'calibrated-app-logs',
  'count-only-support',
]);

export const CANONICAL_RESTAURANT_NAMES = [
  "Mario's Pizza Lab",
  'Slice Station',
  'Dough & Co.',
  'Neapolitan Nova',
  'Detroit Depth',
  'Vegan Vinyl Pizza',
  'Chicago Square Cut',
  'California Crust Co.',
  'Midnight Marinara',
  'Brooklyn Basil Works',
  'Mountain Pie Lodge',
  'Spice Route Pizza',
];

export function parseArgs(argv) {
  const args = { ...DEFAULTS, checks: [] };
  for (let i = 2; i < argv.length; i += 1) {
    const a = argv[i];
    const next = () => argv[++i];
    if (a === '--frontend-url') args.frontendUrl = next();
    else if (a === '--backend-url') args.backendUrl = next();
    else if (a === '--expected-frontend-sha') args.expectedFrontendSha = next();
    else if (a === '--expected-backend-sha') args.expectedBackendSha = next();
    else if (a === '--environment') args.environment = next();
    else if (a === '--idle-minutes') args.idleMinutes = Number(next());
    else if (a === '--ingress-evidence') args.ingressEvidencePath = next();
    else if (a === '--browser-ingress-evidence') args.browserIngressEvidencePath = next();
    else if (a === '--out') args.outPath = next();
    else if (a === '--state') args.statePath = next();
    else if (a === '--run') args.checks.push(...next().split(',').map(s => s.trim()).filter(Boolean));
    else if (a === '--dry-run') args.dryRun = true;
    else if (a === '--help' || a === '-h') args.help = true;
    else throw new Error(`Unknown argument: ${a}`);
  }
  if (args.checks.length === 0) args.checks = ['cold-gateway', 'cold-browser', 'warm', 'staff', 'health'];
  return args;
}

export function validateIngressEvidence(evidence, { now = Date.now(), idleMinutes = 20, label = 'ingress' } = {}) {
  const problems = [];
  if (!evidence || typeof evidence !== 'object') problems.push(`${label} evidence is missing`);
  else {
    if (evidence.zeroIngressConfirmed !== true) problems.push(`${label}.zeroIngressConfirmed must be true`);
    if (!evidence.source) problems.push(`${label}.source is required`);
    if (!evidence.windowStart) problems.push(`${label}.windowStart is required`);
    if (!evidence.windowEnd) problems.push(`${label}.windowEnd is required`);
    if (evidence.observedRequestCount !== 0 && evidence.observedRequestCount !== '0') {
      problems.push(`${label}.observedRequestCount must be explicitly 0 (numerical zero, not an empty series)`);
    }
    if (!evidence.evidenceKind || !ALLOWED_EVIDENCE_KINDS.has(evidence.evidenceKind)) {
      problems.push(`${label}.evidenceKind must be one of platform-metrics|calibrated-app-logs|count-only-support`);
    }
    if (evidence.windowStart && evidence.windowEnd) {
      const start = Date.parse(evidence.windowStart);
      const end = Date.parse(evidence.windowEnd);
      if (Number.isNaN(start) || Number.isNaN(end)) problems.push(`${label} window timestamps are invalid`);
      else if (end <= start) problems.push(`${label}.windowEnd must be after windowStart`);
      else {
        const minutes = (end - start) / 60000;
        if (minutes < idleMinutes) problems.push(`${label} window is ${minutes.toFixed(1)}m < required ${idleMinutes}m`);
        if (end > now + 5 * 60000) problems.push(`${label}.windowEnd is in the future`);
        if (now - end > 10 * 60000) problems.push(`${label}.windowEnd is stale (>10m old); capture evidence immediately before probe`);
      }
    }
    if (evidence.coversDirectServiceTraffic !== true) problems.push(`${label}.coversDirectServiceTraffic must be true`);
    if (evidence.includesKnownProbeValidation !== true) problems.push(`${label}.includesKnownProbeValidation must be true (prove telemetry sees real traffic)`);
  }
  return { ok: problems.length === 0, problems };
}

/**
 * Prevent reusing one idle window (or a warmed service) for both cold probes.
 * The browser window must start at/after the gateway probe and last idleMinutes.
 */
export function validateColdWindowSeparation(evidence, gatewayProbeAt, { now = Date.now(), idleMinutes = 20, label = 'browser-ingress' } = {}) {
  if (!gatewayProbeAt) {
    return { ok: false, problems: [`${label}: no recorded gateway probe timestamp; cannot prove an independent idle window`] };
  }
  const probeAt = Date.parse(gatewayProbeAt);
  const start = evidence ? Date.parse(evidence.windowStart) : NaN;
  const end = evidence ? Date.parse(evidence.windowEnd) : NaN;
  if (Number.isNaN(probeAt) || Number.isNaN(start) || Number.isNaN(end)) {
    return { ok: false, problems: [`${label}: invalid gateway probe or window timestamps`] };
  }
  const problems = [];
  if (start < probeAt) problems.push(`${label}.windowStart precedes the gateway probe; not an independent window`);
  if (end <= start) problems.push(`${label}.windowEnd must be after windowStart`);
  const elapsedMinutes = (end - probeAt) / 60000;
  if (elapsedMinutes < idleMinutes) {
    problems.push(`${label}: only ${elapsedMinutes.toFixed(1)}m since gateway probe < required ${idleMinutes}m`);
  }
  if (end > now + 5 * 60000) problems.push(`${label}.windowEnd is in the future`);
  if (now - end > 10 * 60000) problems.push(`${label}.windowEnd is stale (>10m old)`);
  return { ok: problems.length === 0, problems };
}

export function sanitizeHeaders(headers) {
  const allow = new Set(['content-type', 'x-request-id', 'x-vercel-id', 'cache-control', 'x-render-routing', 'server']);
  const out = {};
  for (const [k, v] of headers.entries()) {
    if (allow.has(k.toLowerCase())) out[k.toLowerCase()] = v;
  }
  return out;
}

export function evaluateCatalogPayload(body) {
  const problems = [];
  if (!Array.isArray(body)) return { ok: false, problems: ['response body is not a JSON array'], count: 0, names: [] };
  const names = body.map(r => (r && typeof r === 'object' ? r.name : undefined));
  const ids = body.map(r => (r && typeof r === 'object' ? r.id : undefined));
  if (body.length !== CANONICAL_RESTAURANT_NAMES.length) {
    problems.push(`expected ${CANONICAL_RESTAURANT_NAMES.length} restaurants, got ${body.length}`);
  }
  for (const name of CANONICAL_RESTAURANT_NAMES) {
    if (!names.includes(name)) problems.push(`missing expected restaurant ${name}`);
  }
  const bad = body.find(r => !r || typeof r !== 'object' || typeof r.id !== 'string' || !r.id || typeof r.name !== 'string' || !r.name);
  if (bad !== undefined) problems.push('restaurant entry missing required non-empty string id/name');
  const uniqueIds = new Set(ids.filter(id => typeof id === 'string' && id));
  if (uniqueIds.size !== body.length) problems.push('duplicate or missing restaurant ids detected');
  return { ok: problems.length === 0, problems, count: body.length, names: names.slice(0, 12) };
}

export function evaluateStaffMembershipDenial(status, body) {
  const problems = [];
  if (status !== 503) problems.push(`anonymous memberships expected HTTP 503, got ${status}`);
  const allowedTopKeys = new Set(['error']);
  const allowedErrorKeys = new Set(['code', 'message', 'request_id', 'fields']);
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    problems.push('anonymous memberships response body must be a JSON object');
    return { ok: false, problems };
  }
  const unexpectedTop = Object.keys(body).filter(k => !allowedTopKeys.has(k));
  if (unexpectedTop.length > 0) problems.push(`unexpected top-level keys in denial response: ${unexpectedTop.join(',')}`);
  const err = body.error;
  if (!err || typeof err !== 'object' || Array.isArray(err)) {
    problems.push('anonymous memberships response missing error envelope');
    return { ok: false, problems };
  }
  const unexpectedErrorKeys = Object.keys(err).filter(k => !allowedErrorKeys.has(k));
  if (unexpectedErrorKeys.length > 0) problems.push(`unexpected error envelope keys: ${unexpectedErrorKeys.join(',')}`);
  if (err.code !== 'storage_unavailable') problems.push(`anonymous memberships expected error.code=storage_unavailable, got ${JSON.stringify(err.code)}`);
  if (err.fields !== undefined && (!Array.isArray(err.fields) || err.fields.length > 0)) {
    problems.push('anonymous memberships denial response should not expose field values');
  }
  const serialized = JSON.stringify({ ...body, error: { ...err, code: undefined } });
  if (/restaurant_id|clerk_user_id|"role"|"memberships"|bearer |eyJ/i.test(serialized)) {
    problems.push('anonymous memberships denial response may leak private data');
  }
  return { ok: problems.length === 0, problems };
}

export function evaluateBrowserCatalogRequests(catalogRequests) {
  const problems = [];
  let retryObserved = false;
  if (!Array.isArray(catalogRequests) || catalogRequests.length === 0) {
    return { ok: false, retryObserved: false, problems: ['expected at least 1 catalog request, saw 0'] };
  }
  if (catalogRequests.length === 1) {
    const first = catalogRequests[0];
    if (first.status !== 200) problems.push(`catalog request expected HTTP 200, got ${first.status ?? first.failure ?? 'unknown'}`);
  } else if (catalogRequests.length === 2) {
    const [first, second] = catalogRequests;
    const transient = first.status === 502 || first.status === 504 || Boolean(first.failure);
    if (!transient) problems.push(`unexpected duplicate catalog request after status ${first.status ?? 'unknown'}`);
    else retryObserved = true;
    if (second.status !== 200) problems.push(`retried catalog request expected HTTP 200, got ${second.status ?? second.failure ?? 'unknown'}`);
  } else {
    problems.push(`expected 1 catalog request (or at most 1 bounded retry), saw ${catalogRequests.length}`);
  }
  return { ok: problems.length === 0, retryObserved, problems };
}

export function result(name, status, details = {}) {
  return { name, status, at: new Date().toISOString(), ...details };
}

async function readBoundedText(res, maxBytes = MAX_RESPONSE_BYTES) {
  const reader = res.body?.getReader?.();
  if (!reader) {
    const text = await res.text();
    if (globalThis.Buffer.byteLength(text, 'utf8') > maxBytes) {
      throw new Error(`response exceeded ${maxBytes} byte cap`);
    }
    return text;
  }
  const chunks = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel().catch(() => undefined);
        throw new Error(`response exceeded ${maxBytes} byte cap`);
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  return globalThis.Buffer.concat(chunks.map(c => globalThis.Buffer.from(c))).toString('utf8');
}

async function fetchBounded(url, timeoutMs, accept = 'application/json') {
  const started = performance.now();
  const controller = new globalThis.AbortController();
  const timer = globalThis.setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await globalThis.fetch(url, {
      signal: controller.signal,
      redirect: 'manual',
      headers: { accept },
    });
    const text = await readBoundedText(res);
    return {
      ok: res.ok,
      status: res.status,
      elapsedMs: Math.round(performance.now() - started),
      headers: sanitizeHeaders(res.headers),
      text,
    };
  } catch (err) {
    return {
      ok: false,
      status: 0,
      elapsedMs: Math.round(performance.now() - started),
      headers: {},
      text: '',
      error: err instanceof Error ? `${err.name}: ${err.message}` : String(err),
    };
  } finally {
    globalThis.clearTimeout(timer);
  }
}

async function fetchJson(url, timeoutMs) {
  const res = await fetchBounded(url, timeoutMs, 'application/json');
  let json;
  if (res.text) {
    try { json = JSON.parse(res.text); } catch { json = undefined; }
  }
  return {
    ok: res.ok,
    status: res.status,
    elapsedMs: res.elapsedMs,
    headers: res.headers,
    json,
    error: res.error,
    textPreview: json === undefined && res.text ? res.text.slice(0, 200) : undefined,
  };
}

function isCatalogPath(urlString) {
  try {
    return new globalThis.URL(urlString).pathname === '/api/orderly/restaurants';
  } catch {
    return false;
  }
}

async function runColdGateway(args, ingressEvidence) {
  const validation = validateIngressEvidence(ingressEvidence, { idleMinutes: args.idleMinutes, label: 'gateway-ingress' });
  if (!validation.ok) {
    return result('cold-gateway', 'BLOCKED', { reason: 'authoritative zero-ingress evidence missing/invalid', problems: validation.problems, ingressEvidence });
  }
  const url = `${args.frontendUrl.replace(/\/$/, '')}/api/orderly/restaurants`;
  const observed = await fetchJson(url, args.gatewayTimeoutMs);
  const payload = evaluateCatalogPayload(observed.json);
  const problems = [...payload.problems];
  if (observed.error) problems.push(`request failed: ${observed.error}`);
  if (observed.status !== 200) problems.push(`expected HTTP 200, got ${observed.status}`);
  if (observed.elapsedMs > args.gatewayTimeoutMs) problems.push(`elapsed ${observed.elapsedMs}ms exceeded ${args.gatewayTimeoutMs}ms`);
  return result('cold-gateway', problems.length === 0 ? 'PASS' : 'FAIL', {
    url,
    ...observed,
    payload,
    frontendShaVerified: args.expectedFrontendSha ? false : null,
    frontendShaNote: args.expectedFrontendSha
      ? 'Vercel deployment SHA is not exposed in catalog response headers; verify independently via deployment metadata'
      : undefined,
    problems,
    ingressEvidenceSource: ingressEvidence.source,
  });
}

async function runColdBrowser(args, ingressEvidence, gatewayProbeAt) {
  const validation = validateIngressEvidence(ingressEvidence, { idleMinutes: args.idleMinutes, label: 'browser-ingress' });
  const separation = validateColdWindowSeparation(ingressEvidence, gatewayProbeAt, { idleMinutes: args.idleMinutes });
  const problems = [...validation.problems, ...separation.problems];
  if (problems.length > 0) {
    return result('cold-browser', 'BLOCKED', { reason: 'authoritative zero-ingress evidence or independent idle window missing/invalid', problems, ingressEvidence, gatewayProbeAt: gatewayProbeAt ?? null });
  }
  let chromium;
  try {
    ({ chromium } = await import('@playwright/test'));
  } catch (err) {
    return result('cold-browser', 'BLOCKED', { reason: 'Playwright is unavailable', error: String(err) });
  }
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext();
  const page = await context.newPage();
  const consoleErrors = [];
  const requestMap = new Map();
  const catalogRequests = [];

  page.on('console', msg => { if (msg.type() === 'error') consoleErrors.push(msg.text()); });
  page.on('pageerror', err => consoleErrors.push(String(err)));
  page.on('request', req => {
    if (isCatalogPath(req.url())) {
      const entry = { url: req.url(), method: req.method(), status: null, requestId: null, vercelId: null, failure: null, startedAtMs: Math.round(performance.now()), durationMs: null };
      requestMap.set(req, entry);
      catalogRequests.push(entry);
    }
  });
  page.on('response', res => {
    const req = res.request();
    if (isCatalogPath(req.url())) {
      const entry = requestMap.get(req) ?? { url: req.url(), method: req.method(), status: null, requestId: null, vercelId: null, failure: null, startedAtMs: null, durationMs: null };
      if (!requestMap.has(req)) {
        requestMap.set(req, entry);
        catalogRequests.push(entry);
      }
      entry.status = res.status();
      const headers = res.headers();
      entry.requestId = headers['x-request-id'] ?? null;
      entry.vercelId = headers['x-vercel-id'] ?? null;
    }
  });
  page.on('requestfinished', req => {
    const entry = requestMap.get(req);
    if (entry && entry.startedAtMs !== null) entry.durationMs = Math.round(performance.now()) - entry.startedAtMs;
  });
  page.on('requestfailed', req => {
    const entry = requestMap.get(req);
    if (entry) {
      entry.failure = req.failure()?.errorText ?? 'request_failed';
      if (entry.startedAtMs !== null) entry.durationMs = Math.round(performance.now()) - entry.startedAtMs;
    }
  });

  const started = performance.now();
  const url = `${args.frontendUrl.replace(/\/$/, '')}/restaurants`;
  let slowNoticeSeen = false;
  const slowNoticeAbort = new globalThis.AbortController();
  const watchSlowNotice = async () => {
    try {
      await page.getByText('Waking catalog service…').waitFor({ state: 'visible', timeout: args.browserTimeoutMs });
      if (!slowNoticeAbort.signal.aborted) slowNoticeSeen = true;
    } catch {
      // Expected if catalog renders before SLOW_CATALOG_NOTICE_MS (3s)
    }
  };

  try {
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: args.browserTimeoutMs });
    const slowWatch = watchSlowNotice();
    const outcome = await Promise.race([
      page.getByRole('heading', { name: 'Brooklyn Basil Works' }).waitFor({ timeout: args.browserTimeoutMs }).then(() => 'catalog').catch(() => null),
      page.getByText('Catalog unavailable').waitFor({ timeout: args.browserTimeoutMs }).then(() => 'error').catch(() => null),
    ]);
    slowNoticeAbort.abort();
    await slowWatch.catch(() => undefined);
    const elapsedMs = Math.round(performance.now() - started);
    const bodyText = await page.locator('body').innerText();
    const missingNames = CANONICAL_RESTAURANT_NAMES.filter(name => !bodyText.includes(name));
    const hasPlaceholderNotice = bodyText.includes('No placeholder catalog is loaded.') ? false : null;
    const reqCheck = evaluateBrowserCatalogRequests(catalogRequests);
    const runProblems = [...reqCheck.problems];
    if (outcome !== 'catalog') runProblems.push(`expected catalog render, got ${outcome ?? 'timeout'}`);
    if (missingNames.length > 0) runProblems.push(`missing rendered restaurants: ${missingNames.join(', ')}`);
    if (elapsedMs > args.browserTimeoutMs) runProblems.push(`elapsed ${elapsedMs}ms exceeded ${args.browserTimeoutMs}ms`);
    if (consoleErrors.length > 0) runProblems.push(`console/page errors observed (${consoleErrors.length})`);
    if (elapsedMs >= args.slowNoticeMs + 1_500 && !slowNoticeSeen) {
      runProblems.push(`slow-start notice did not appear despite ${elapsedMs}ms load (>= ${args.slowNoticeMs}ms threshold)`);
    }
    const sanitizedRequests = catalogRequests.map(({ url: u, method, status, requestId, vercelId, failure, durationMs }) => ({
      url: u, method, status, requestId, vercelId, failure, durationMs,
    }));
    return result('cold-browser', runProblems.length === 0 ? 'PASS' : 'FAIL', {
      url,
      elapsedMs,
      slowNoticeSeen,
      retryObserved: reqCheck.retryObserved,
      outcome,
      catalogRequests: sanitizedRequests,
      renderedSignals: {
        renderedCanonicalCount: CANONICAL_RESTAURANT_NAMES.length - missingNames.length,
        missingNames,
        hasPlaceholderNotice,
      },
      consoleErrors: consoleErrors.slice(0, 10),
      frontendShaVerified: args.expectedFrontendSha ? false : null,
      problems: runProblems,
      ingressEvidenceSource: ingressEvidence.source,
    });
  } finally {
    slowNoticeAbort.abort();
    await context.close();
    await browser.close();
  }
}

async function runWarmChecks(args) {
  const frontend = args.frontendUrl.replace(/\/$/, '');
  const catalog = await fetchJson(`${frontend}/api/orderly/restaurants`, args.gatewayTimeoutMs);
  const payload = evaluateCatalogPayload(catalog.json);
  const problems = [...payload.problems];
  if (catalog.error) problems.push(`request failed: ${catalog.error}`);
  if (catalog.status !== 200) problems.push(`warm catalog expected HTTP 200, got ${catalog.status}`);
  if (catalog.elapsedMs > args.gatewayTimeoutMs) problems.push(`elapsed ${catalog.elapsedMs}ms exceeded ${args.gatewayTimeoutMs}ms`);
  return result('warm-catalog', problems.length === 0 ? 'PASS' : 'FAIL', { response: catalog, payload, problems });
}

async function runStaffChecks(args) {
  const frontend = args.frontendUrl.replace(/\/$/, '');
  const signIn = await fetchBounded(`${frontend}/staff/sign-in`, 15_000, 'text/html');
  const hasUnavailable = signIn.text.includes('Staff sign-in is unavailable.');
  const memberships = await fetchJson(`${frontend}/api/orderly/live/staff/memberships`, args.gatewayTimeoutMs);
  const denial = evaluateStaffMembershipDenial(memberships.status, memberships.json);
  const problems = [...denial.problems];
  if (signIn.error) problems.push(`staff sign-in request failed: ${signIn.error}`);
  if (signIn.status !== 200) problems.push(`staff sign-in expected 200, got ${signIn.status}`);
  if (!hasUnavailable) problems.push('staff sign-in page missing unavailable message');
  if (memberships.error) problems.push(`anonymous memberships request failed: ${memberships.error}`);
  const cacheControl = memberships.headers['cache-control'] ?? '';
  if (!cacheControl.toLowerCase().includes('no-store')) {
    problems.push(`anonymous memberships missing cache-control no-store (got ${JSON.stringify(cacheControl)})`);
  }
  return result('staff-fail-closed', problems.length === 0 ? 'PASS' : 'FAIL', {
    signIn: { status: signIn.status, elapsedMs: signIn.elapsedMs, hasUnavailable, error: signIn.error },
    memberships: { status: memberships.status, elapsedMs: memberships.elapsedMs, error: memberships.json?.error ?? null, headers: memberships.headers },
    problems,
  });
}

async function runHealthChecks(args) {
  const backend = args.backendUrl.replace(/\/$/, '');
  const live = await fetchJson(`${backend}/health/live`, 15_000);
  const ready = await fetchJson(`${backend}/health/ready`, 15_000);
  const problems = [];
  if (live.error) problems.push(`live request failed: ${live.error}`);
  if (live.status !== 200) problems.push(`live expected 200, got ${live.status}`);
  const backendShaVerified = args.expectedBackendSha ? live.json?.source_sha === args.expectedBackendSha : null;
  if (args.expectedBackendSha && !backendShaVerified) {
    problems.push(`live source_sha ${live.json?.source_sha} != expected ${args.expectedBackendSha}`);
  }
  return result('health', problems.length === 0 ? 'PASS' : 'FAIL', {
    live,
    ready,
    backendShaVerified,
    note: ready.status === 503 ? 'readiness 503 is currently a known separate blocker (#99) unless migrations were applied' : 'readiness returned non-503',
    problems,
  });
}

export async function run(args) {
  const report = {
    schemaVersion: 2,
    tool: 'rs08-hosted-verification',
    startedAt: new Date().toISOString(),
    args: {
      frontendUrl: args.frontendUrl,
      backendUrl: args.backendUrl,
      expectedFrontendSha: args.expectedFrontendSha ?? null,
      expectedBackendSha: args.expectedBackendSha ?? null,
      environment: args.environment ?? null,
      idleMinutes: args.idleMinutes,
      checks: args.checks,
      dryRun: !!args.dryRun,
    },
    deploymentRevisionNotes: {
      frontendShaVerifiedByRunner: false,
      note: args.expectedFrontendSha
        ? 'Confirm Vercel deployment revision from deployment metadata; response headers do not carry git SHA.'
        : 'No --expected-frontend-sha provided.',
    },
    results: [],
  };

  const loadEvidence = async (p) => {
    if (!p) return undefined;
    return JSON.parse(await fs.readFile(path.resolve(p), 'utf8'));
  };

  if (args.dryRun) {
    for (const name of args.checks) report.results.push(result(name, 'NOT_EXECUTED', { reason: 'dry-run' }));
    report.finishedAt = new Date().toISOString();
    return report;
  }

  let state = {};
  if (args.statePath) {
    try {
      state = JSON.parse(await fs.readFile(path.resolve(args.statePath), 'utf8'));
    } catch {
      state = {};
    }
  }
  let gatewayProbeAt = state.lastGatewayProbeAt ?? null;

  for (const check of args.checks) {
    if (check === 'cold-gateway') {
      const gatewayResult = await runColdGateway(args, await loadEvidence(args.ingressEvidencePath));
      report.results.push(gatewayResult);
      // Only an actually executed gateway probe may start the browser idle-window clock.
      // BLOCKED/INVALID/NOT_EXECUTED results must never create a separation anchor.
      if (gatewayResult.status === 'PASS' || gatewayResult.status === 'FAIL') {
        gatewayProbeAt = gatewayResult.at;
        if (args.statePath) {
          state = { lastGatewayProbeAt: gatewayProbeAt, lastGatewayProbeResult: gatewayResult.status, environment: args.environment ?? null };
          await fs.mkdir(path.dirname(path.resolve(args.statePath)), { recursive: true });
          await fs.writeFile(path.resolve(args.statePath), JSON.stringify(state, null, 2) + '\n', 'utf8');
        }
      }
    } else if (check === 'cold-browser') {
      report.results.push(await runColdBrowser(args, await loadEvidence(args.browserIngressEvidencePath ?? args.ingressEvidencePath), gatewayProbeAt));
    } else if (check === 'warm') {
      report.results.push(await runWarmChecks(args));
    } else if (check === 'staff') {
      report.results.push(await runStaffChecks(args));
    } else if (check === 'health') {
      report.results.push(await runHealthChecks(args));
    } else {
      report.results.push(result(check, 'INVALID', { reason: 'unknown check' }));
    }
  }

  report.finishedAt = new Date().toISOString();
  report.summary = report.results.reduce((acc, r) => { acc[r.status] = (acc[r.status] || 0) + 1; return acc; }, {});
  return report;
}

function usage() {
  return `Usage: node scripts/rs08-hosted-verification.mjs [options]
  --frontend-url <url>                 default ${DEFAULTS.frontendUrl}
  --backend-url <url>                  default ${DEFAULTS.backendUrl}
  --expected-frontend-sha <sha>        recorded for deployment metadata reconciliation
  --expected-backend-sha <sha>         optional /health/live source_sha assertion
  --environment <name>                 label for evidence
  --idle-minutes <n>                   default ${DEFAULTS.idleMinutes}
  --ingress-evidence <path.json>       required for cold-gateway PASS
  --browser-ingress-evidence <path>    required for cold-browser PASS (defaults to --ingress-evidence)
  --run <csv>                          cold-gateway,cold-browser,warm,staff,health
  --out <path.json>                    write report JSON
  --state <path.json>                  persist last cold gateway probe timestamp across runs
  --dry-run                            validate args only

Ingress evidence JSON fields:
  {"evidenceKind":"platform-metrics|calibrated-app-logs|count-only-support",
   "source":"render-support|...", "windowStart":"ISO", "windowEnd":"ISO",
   "zeroIngressConfirmed":true, "observedRequestCount":0,
   "coversDirectServiceTraffic":true, "includesKnownProbeValidation":true}

Ordering guard: cold-browser is BLOCKED unless a distinct >=idleMinutes window is
validated after the recorded cold-gateway probe timestamp (via --state or same run).
`;
}

async function main() {
  const args = parseArgs(process.argv);
  if (args.help) { process.stdout.write(usage()); return; }
  const report = await run(args);
  const json = JSON.stringify(report, null, 2);
  if (args.outPath) {
    await fs.mkdir(path.dirname(path.resolve(args.outPath)), { recursive: true });
    await fs.writeFile(args.outPath, json + '\n', 'utf8');
  }
  process.stdout.write(json + '\n');
  const failed = report.results.some(r => ['FAIL', 'INVALID'].includes(r.status));
  const blocked = report.results.some(r => r.status === 'BLOCKED');
  process.exitCode = failed ? 1 : blocked ? 2 : 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  main().catch(err => { console.error(err); process.exit(1); });
}
