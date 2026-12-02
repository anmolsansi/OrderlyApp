import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const issuer = 'https://rs08-example.clerk.accounts.dev';
const pk = 'pk_test_' + Buffer.from('rs08-example.clerk.accounts.dev$').toString('base64');
const secret = 'sk_test_fixture_not_a_real_secret';
const config = {
  NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY: pk,
  CLERK_SECRET_KEY: secret,
  ORDERLY_CLERK_ISSUER: issuer,
  ORDERLY_CLERK_JWKS_URL: issuer + '/.well-known/jwks.json',
  ORDERLY_CLERK_AUTHORIZED_PARTIES: 'https://localhost:3000',
  NEXT_PUBLIC_CLERK_SIGN_IN_URL: '/staff/sign-in',
  NEXT_PUBLIC_APP_URL: 'https://localhost:3000',
  ORDERLY_ENVIRONMENT: 'development',
  ORDERLY_LIVE_ENABLED: '0',
};
function run(overrides: Partial<Record<string, string>> = {}) {
  // Do not inherit local credentials or load a real .env.local in CI.
  const result = spawnSync(process.execPath, [join(process.cwd(), 'scripts', 'check-staff-development.mjs')], {
    env: { ...config, ...overrides, NODE_ENV: 'test' }, encoding: 'utf8',
  });
  const output = result.stdout + result.stderr;
  expect(output).not.toContain(secret);
  expect(output).not.toContain(pk);
  expect(output).not.toContain(issuer);
  return { status: result.status, output };
}
describe('RS-08 local credential-redacted preflight', () => {
  it('accepts a consistent development configuration without claiming actual authentication', () => {
    const result = run();
    expect(result.status).toBe(0);
    expect(result.output).toContain('Real provider, HTTPS, database and staff-route validation remain pending');
  });
  it.each([
    { CLERK_SECRET_KEY: 'sk_live_fixture' },
    { NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY: 'pk_live_fixture' },
    { NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY: 'pk_test_' + Buffer.from('different.clerk.accounts.dev$').toString('base64') },
    { ORDERLY_CLERK_ISSUER: 'https://example.com' },
    { ORDERLY_CLERK_JWKS_URL: 'https://different.clerk.accounts.dev/.well-known/jwks.json' },
    { ORDERLY_CLERK_AUTHORIZED_PARTIES: 'http://localhost:3000' },
    { ORDERLY_CLERK_AUTHORIZED_PARTIES: 'https://localhost:3000,https://example.com' },
    { ORDERLY_CLERK_AUTHORIZED_PARTIES: 'https://localhost:3000/path' },
    { NEXT_PUBLIC_APP_URL: 'http://localhost:3000' },
    { NEXT_PUBLIC_CLERK_SIGN_IN_URL: '/sign-in' },
    { ORDERLY_ENVIRONMENT: 'production' },
    { ORDERLY_LIVE_ENABLED: '1' },
  ])('rejects invalid development configuration', (override) => {
    const result = run(override);
    expect(result.status).toBe(1);
    expect(result.output).toContain('FAIL ');
  });
});
