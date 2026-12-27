import { mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  evaluateCatalogPayload,
  parseArgs,
  run,
  sanitizeHeaders,
  validateColdWindowSeparation,
  validateIngressEvidence,
} from '../scripts/rs08-hosted-verification.mjs';

const validEvidence = {
  evidenceKind: 'calibrated-app-logs',
  source: 'render-app-logs-calibrated',
  windowStart: '2026-12-27T09:39:00Z',
  windowEnd: '2026-12-27T10:00:00Z',
  zeroIngressConfirmed: true,
  observedRequestCount: 0,
  coversDirectServiceTraffic: true,
  includesKnownProbeValidation: true,
};

describe('rs08 hosted verification runner', () => {
  it('parses args with safe defaults', () => {
    const args = parseArgs(['node', 'script', '--frontend-url', 'https://example.com', '--run', 'warm,staff']);
    expect(args.frontendUrl).toBe('https://example.com');
    expect(args.backendUrl).toBe('https://orderlyapp.onrender.com');
    expect(args.checks).toEqual(['warm', 'staff']);
    expect(args.idleMinutes).toBe(20);
  });

  it('blocks cold probe when ingress evidence is missing', () => {
    const v = validateIngressEvidence(undefined, { now: Date.parse('2026-12-27T10:02:00Z'), idleMinutes: 20 });
    expect(v.ok).toBe(false);
    expect(v.problems.join(' ')).toMatch(/missing/);
  });

  it('blocks empty metric series presented as zero', () => {
    const v = validateIngressEvidence({
      ...validEvidence,
      observedRequestCount: undefined,
    }, { now: Date.parse('2026-12-27T10:02:00Z'), idleMinutes: 20 });
    expect(v.ok).toBe(false);
    expect(v.problems.join(' ')).toMatch(/explicitly 0/);
  });

  it('blocks stale or incomplete ingress evidence', () => {
    const v = validateIngressEvidence({
      ...validEvidence,
      windowStart: '2026-12-27T09:00:00Z',
      windowEnd: '2026-12-27T09:20:00Z',
      coversDirectServiceTraffic: false,
      includesKnownProbeValidation: false,
    }, { now: Date.parse('2026-12-27T10:00:00Z'), idleMinutes: 20 });
    expect(v.ok).toBe(false);
    expect(v.problems.join(' ')).toMatch(/stale/);
    expect(v.problems.join(' ')).toMatch(/coversDirectServiceTraffic/);
    expect(v.problems.join(' ')).toMatch(/includesKnownProbeValidation/);
  });

  it('accepts a fresh authoritative zero-ingress window', () => {
    const v = validateIngressEvidence(validEvidence, { now: Date.parse('2026-12-27T10:02:00Z'), idleMinutes: 20 });
    expect(v.ok).toBe(true);
    expect(v.problems).toEqual([]);
  });

  it('requires an independent idle window after the gateway cold probe', () => {
    const probeAt = '2026-12-27T10:00:10Z';
    const bad = validateColdWindowSeparation(validEvidence, probeAt, { now: Date.parse('2026-12-27T10:02:00Z'), idleMinutes: 20 });
    expect(bad.ok).toBe(false);
    expect(bad.problems.join(' ')).toMatch(/precedes the gateway probe/);

    const second = {
      ...validEvidence,
      windowStart: '2026-12-27T10:01:00Z',
      windowEnd: '2026-12-27T10:25:00Z',
    };
    const good = validateColdWindowSeparation(second, probeAt, { now: Date.parse('2026-12-27T10:26:00Z'), idleMinutes: 20 });
    expect(good.ok).toBe(true);
    expect(validateColdWindowSeparation(second, null).ok).toBe(false);
  });

  it('sanitizes headers to safe allowlist', () => {
    const headers = new Headers({
      'x-request-id': 'req-1',
      'set-cookie': 'secret=1',
      authorization: 'Bearer secret',
      'content-type': 'application/json',
    });
    expect(sanitizeHeaders(headers)).toEqual({ 'x-request-id': 'req-1', 'content-type': 'application/json' });
  });

  it('validates expected 12-restaurant catalog payload', () => {
    const body = Array.from({ length: 12 }, (_, i) => ({ id: `r-${i}`, name: i === 0 ? 'Brooklyn Basil Works' : i === 1 ? 'Vegan Vinyl Pizza' : `R${i}` }));
    expect(evaluateCatalogPayload(body)).toMatchObject({ ok: true, count: 12 });
    expect(evaluateCatalogPayload([{ id: 'x' }]).ok).toBe(false);
  });

  it('never issues cold probes without valid ingress evidence', async () => {
    const report = await run(parseArgs(['node', 'script', '--run', 'cold-gateway,cold-browser']));
    expect(report.results).toHaveLength(2);
    expect(report.results.every(r => r.status === 'BLOCKED')).toBe(true);
    expect(report.summary).toEqual({ BLOCKED: 2 });
  });

  it('blocks browser cold probe when state shows an unseparated gateway probe', async () => {
    const dir = await mkdtemp(path.join(tmpdir(), 'rs08-runner-'));
    const statePath = path.join(dir, 'state.json');
    const evidencePath = path.join(dir, 'evidence.json');
    await writeFile(statePath, JSON.stringify({ lastGatewayProbeAt: '2026-12-27T10:00:10Z' }));
    await writeFile(evidencePath, JSON.stringify(validEvidence));
    const report = await run(parseArgs([
      'node', 'script', '--run', 'cold-browser',
      '--state', statePath,
      '--browser-ingress-evidence', evidencePath,
    ]));
    expect(report.results[0].status).toBe('BLOCKED');
    expect(report.results[0].problems?.join(' ')).toMatch(/precedes the gateway probe/);
    const persisted = JSON.parse(await readFile(statePath, 'utf8'));
    expect(persisted.lastGatewayProbeAt).toBe('2026-12-27T10:00:10Z');
  });

  it('does not record a gateway probe anchor when cold-gateway is BLOCKED', async () => {
    const dir = await mkdtemp(path.join(tmpdir(), 'rs08-runner-'));
    const statePath = path.join(dir, 'state.json');
    const report = await run(parseArgs([
      'node', 'script', '--run', 'cold-gateway',
      '--state', statePath,
    ]));
    expect(report.results[0].status).toBe('BLOCKED');
    await expect(readFile(statePath, 'utf8')).rejects.toMatchObject({ code: 'ENOENT' });

    await writeFile(statePath, JSON.stringify({ lastGatewayProbeAt: '2026-12-27T10:00:10Z' }));
    const second = await run(parseArgs([
      'node', 'script', '--run', 'cold-gateway',
      '--state', statePath,
    ]));
    expect(second.results[0].status).toBe('BLOCKED');
    expect(JSON.parse(await readFile(statePath, 'utf8'))).toEqual({
      lastGatewayProbeAt: '2026-12-27T10:00:10Z',
    });
  });

  it('emits NOT_EXECUTED for every check on dry-run', async () => {
    const report = await run(parseArgs(['node', 'script', '--dry-run', '--run', 'cold-gateway,warm']));
    expect(report.results.map(r => r.status)).toEqual(['NOT_EXECUTED', 'NOT_EXECUTED']);
  });
});
