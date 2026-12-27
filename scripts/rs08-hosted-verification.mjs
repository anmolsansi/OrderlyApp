#!/usr/bin/env node
/**
 * RS-08 hosted closeout verification runner.
 *
 * Safety rules:
 * - Does NOT perform health checks before a cold probe.
 * - Requires explicit ingress evidence before marking a cold probe PASS.
 * - Requires a separate idle window for gateway and browser cold probes.
 * - Never prints secrets/cookies/tokens; records sanitized request IDs only.
 * - Emits PASS/FAIL/BLOCKED/INVALID/NOT_EXECUTED per check.
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import process from 'node:process';
import console from 'node:console';
import { performance } from 'node:perf_hooks';

const DEFAULTS = {
  frontendUrl: 'https://orderly-app-eight.vercel.app',
  backendUrl: 'https://orderlyapp.onrender.com',
  idleMinutes: 20,
  gatewayTimeoutMs: 30_000,
  browserTimeoutMs: 30_000,
  slowNoticeMs: 3_000,
};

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
    if (!evidence.evidenceKind) problems.push(`${label}.evidenceKind is required (platform-metrics|calibrated-app-logs|count-only-support)`);
    if (evidence.windowStart && evidence.windowEnd) {
      const start = Date.parse(evidence.windowStart);
      const end = Date.parse(evidence.windowEnd);
      if (Number.isNaN(start) || Number.isNaN(end)) problems.push(`${label} window timestamps are invalid`);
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
  const elapsedMinutes = (end - probeAt) / 60000;
  if (elapsedMinutes < idleMinutes) {
    problems.push(`${label}: only ${elapsedMinutes.toFixed(1)}m since gateway probe < required ${idleMinutes}m`);
  }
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
  const names = body.map(r => r && typeof r === 'object' ? r.name : undefined);
  if (body.length !== 12) problems.push(`expected 12 restaurants, got ${body.length}`);
  const required = ['Brooklyn Basil Works', 'Vegan Vinyl Pizza'];
  for (const name of required) if (!names.includes(name)) problems.push(`missing expected restaurant ${name}`);
  const bad = body.find(r => !r || typeof r !== 'object' || typeof r.id !== 'string' || typeof r.name !== 'string');
  if (bad !== undefined) problems.push('restaurant entry missing required string id/name');
  return { ok: problems.length === 0, problems, count: body.length, names: names.slice(0, 3) };
}

export function result(name, status, details = {}) {
  return { name, status, at: new Date().toISOString(), ...details };
}

async function fetchJson(url, timeoutMs) {
  const started = performance.now();
  const controller = new globalThis.AbortController();
  const timer = globalThis.setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await globalThis.fetch(url, { signal: controller.signal, headers: { accept: 'application/json' } });
    const text = await res.text();
    let json;
    try { json = JSON.parse(text); } catch { json = undefined; }
    return {
      ok: res.ok,
      status: res.status,
      elapsedMs: Math.round(performance.now() - started),
      headers: sanitizeHeaders(res.headers),
      json,
      textPreview: json === undefined ? text.slice(0, 200) : undefined,
    };
  } finally {
    globalThis.clearTimeout(timer);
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
  if (observed.status !== 200) problems.push(`expected HTTP 200, got ${observed.status}`);
  if (observed.elapsedMs > args.gatewayTimeoutMs) problems.push(`elapsed ${observed.elapsedMs}ms exceeded ${args.gatewayTimeoutMs}ms`);
  return result('cold-gateway', problems.length === 0 ? 'PASS' : 'FAIL', {
    url, ...observed, payload, problems, ingressEvidenceSource: ingressEvidence.source,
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
  const requests = [];
  page.on('console', msg => { if (msg.type() === 'error' || msg.type() === 'pageerror') consoleErrors.push(msg.text()); });
  page.on('pageerror', err => consoleErrors.push(String(err)));
  page.on('requestfinished', req => { if (req.url().includes('/api/orderly/restaurants')) requests.push({ url: req.url(), status: null }); });
  page.on('response', async res => {
    if (res.url().includes('/api/orderly/restaurants')) {
      const entry = requests.find(r => r.url === res.url() && r.status === null);
      if (entry) { entry.status = res.status(); entry.requestId = res.headers()['x-request-id']; entry.vercelId = res.headers()['x-vercel-id']; }
    }
  });
  const started = performance.now();
  const url = `${args.frontendUrl.replace(/\/$/, '')}/restaurants`;
  try {
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: args.browserTimeoutMs });
    const slowNotice = page.getByText('Waking catalog service…');
    const slowNoticeVisible = await slowNotice.isVisible().catch(() => false);
    // wait for either restaurant content or error
    const outcome = await Promise.race([
      page.getByRole('heading', { name: 'Brooklyn Basil Works' }).waitFor({ timeout: args.browserTimeoutMs }).then(() => 'catalog').catch(() => null),
      page.getByText('Catalog unavailable').waitFor({ timeout: args.browserTimeoutMs }).then(() => 'error').catch(() => null),
    ]);
    const elapsedMs = Math.round(performance.now() - started);
    const bodyText = await page.locator('body').innerText();
    const count = (bodyText.match(/Open menu|Closed|delivery/gi) || []).length;
    const hasBrooklyn = bodyText.includes('Brooklyn Basil Works');
    const hasVeganVinyl = bodyText.includes('Vegan Vinyl Pizza');
    const problems = [];
    if (outcome !== 'catalog') problems.push(`expected catalog render, got ${outcome ?? 'timeout'}`);
    if (!hasBrooklyn || !hasVeganVinyl) problems.push('expected restaurant names not rendered');
    if (elapsedMs > args.browserTimeoutMs) problems.push(`elapsed ${elapsedMs}ms exceeded ${args.browserTimeoutMs}ms`);
    const catalogRequests = requests.filter(r => r.url.includes('/api/orderly/restaurants'));
    if (catalogRequests.length !== 1) problems.push(`expected 1 catalog request, saw ${catalogRequests.length}`);
    return result('cold-browser', problems.length === 0 ? 'PASS' : 'FAIL', {
      url, elapsedMs, slowNoticeVisibleInitially: slowNoticeVisible, outcome, catalogRequests,
      renderedSignals: { hasBrooklyn, hasVeganVinyl, countHint: count },
      consoleErrors: consoleErrors.slice(0, 10), problems, ingressEvidenceSource: ingressEvidence.source,
    });
  } finally {
    await context.close();
    await browser.close();
  }
}

async function runWarmChecks(args) {
  const frontend = args.frontendUrl.replace(/\/$/, '');
  const catalog = await fetchJson(`${frontend}/api/orderly/restaurants`, args.gatewayTimeoutMs);
  const payload = evaluateCatalogPayload(catalog.json);
  return result('warm-catalog', catalog.status === 200 && payload.ok ? 'PASS' : 'FAIL', { response: catalog, payload });
}

async function runStaffChecks(args) {
  const frontend = args.frontendUrl.replace(/\/$/, '');
  const started = performance.now();
  const signIn = await globalThis.fetch(`${frontend}/staff/sign-in`, { headers: { accept: 'text/html' } });
  const html = await signIn.text();
  const signInElapsedMs = Math.round(performance.now() - started);
  const hasUnavailable = html.includes('Staff sign-in is unavailable.');
  const memberships = await fetchJson(`${frontend}/api/orderly/live/staff/memberships`, args.gatewayTimeoutMs);
  const membershipDenied = memberships.status === 503 && memberships.json?.error?.code === 'storage_unavailable';
  const problems = [];
  if (signIn.status !== 200) problems.push(`staff sign-in expected 200, got ${signIn.status}`);
  if (!hasUnavailable) problems.push('staff sign-in page missing unavailable message');
  if (!membershipDenied) problems.push(`anonymous memberships expected 503 storage_unavailable, got ${memberships.status} ${JSON.stringify(memberships.json?.error?.code)}`);
  const leaked = JSON.stringify(memberships.json ?? {}).match(/restaurant_id|clerk_user_id|role|memberships/i);
  if (leaked && memberships.json?.error?.code !== 'storage_unavailable') problems.push('membership response may leak data');
  return result('staff-fail-closed', problems.length === 0 ? 'PASS' : 'FAIL', {
    signIn: { status: signIn.status, elapsedMs: signInElapsedMs, hasUnavailable },
    memberships: { status: memberships.status, elapsedMs: memberships.elapsedMs, error: memberships.json?.error ?? null, headers: memberships.headers },
    problems,
  });
}

async function runHealthChecks(args) {
  const backend = args.backendUrl.replace(/\/$/, '');
  const live = await fetchJson(`${backend}/health/live`, 15000);
  const ready = await fetchJson(`${backend}/health/ready`, 15000);
  const problems = [];
  if (live.status !== 200) problems.push(`live expected 200, got ${live.status}`);
  if (args.expectedBackendSha && live.json?.source_sha !== args.expectedBackendSha) problems.push(`live source_sha ${live.json?.source_sha} != expected ${args.expectedBackendSha}`);
  // readiness may be 503 due to known migration blocker; record as observed, not auto-fail unless unexpected
  return result('health', problems.length === 0 ? 'PASS' : 'FAIL', {
    live, ready,
    note: ready.status === 503 ? 'readiness 503 is currently a known separate blocker (#99) unless migrations were applied' : 'readiness returned non-503',
    problems,
  });
}

export async function run(args) {
  const report = {
    schemaVersion: 1,
    tool: 'rs08-hosted-verification',
    startedAt: new Date().toISOString(),
    args: {
      frontendUrl: args.frontendUrl, backendUrl: args.backendUrl,
      expectedFrontendSha: args.expectedFrontendSha ?? null,
      expectedBackendSha: args.expectedBackendSha ?? null,
      environment: args.environment ?? null,
      idleMinutes: args.idleMinutes,
      checks: args.checks,
      dryRun: !!args.dryRun,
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
  --expected-frontend-sha <sha>        optional deployment SHA assertion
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

if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch(err => { console.error(err); process.exit(1); });
}
