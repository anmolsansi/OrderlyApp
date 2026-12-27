export interface IngressEvidence {
  evidenceKind?: string;
  source?: string;
  windowStart?: string;
  windowEnd?: string;
  zeroIngressConfirmed?: boolean;
  observedRequestCount?: number | string;
  coversDirectServiceTraffic?: boolean;
  includesKnownProbeValidation?: boolean;
}

export interface VerificationArgs {
  frontendUrl: string;
  backendUrl: string;
  expectedFrontendSha?: string;
  expectedBackendSha?: string;
  environment?: string;
  idleMinutes: number;
  gatewayTimeoutMs: number;
  browserTimeoutMs: number;
  slowNoticeMs: number;
  ingressEvidencePath?: string;
  browserIngressEvidencePath?: string;
  outPath?: string;
  statePath?: string;
  checks: string[];
  dryRun?: boolean;
  help?: boolean;
}

export interface ValidationResult {
  ok: boolean;
  problems: string[];
}

export interface VerificationResult {
  name: string;
  status: 'PASS' | 'FAIL' | 'BLOCKED' | 'INVALID' | 'NOT_EXECUTED';
  at: string;
  problems?: string[];
  reason?: string;
  [key: string]: unknown;
}

export interface VerificationReport {
  schemaVersion: number;
  tool: string;
  startedAt: string;
  finishedAt: string;
  args: Record<string, unknown>;
  deploymentRevisionNotes: {
    frontendShaVerifiedByRunner: boolean;
    note: string;
  };
  results: VerificationResult[];
  summary?: Record<string, number>;
}

export const CANONICAL_RESTAURANT_NAMES: string[];
export function parseArgs(argv: string[]): VerificationArgs;
export function validateIngressEvidence(
  evidence: IngressEvidence | undefined,
  options?: { now?: number; idleMinutes?: number; label?: string },
): ValidationResult;
export function validateColdWindowSeparation(
  evidence: IngressEvidence | undefined,
  gatewayProbeAt: string | null,
  options?: { now?: number; idleMinutes?: number; label?: string },
): ValidationResult;
export function sanitizeHeaders(headers: Headers): Record<string, string>;
export function evaluateCatalogPayload(body: unknown): {
  ok: boolean;
  problems: string[];
  count: number;
  names: Array<string | undefined>;
};
export function evaluateStaffMembershipDenial(status: number, body: unknown): ValidationResult;
export function evaluateBrowserCatalogRequests(
  catalogRequests: Array<{ status: number | null; failure?: string | null }>,
): { ok: boolean; retryObserved: boolean; problems: string[] };
export function result(name: string, status: VerificationResult['status'], details?: Record<string, unknown>): VerificationResult;
export function run(args: VerificationArgs): Promise<VerificationReport>;
