#!/usr/bin/env node
// RS-08: read-only, redacted configuration preflight. No network or DB access.
import process from 'node:process';
import { Buffer } from 'node:buffer';
import { URL } from 'node:url';
import { log } from 'node:console';

const env = process.env;
const checks = [];
const check = (name, valid) => checks.push({ name, valid: Boolean(valid) });
function url(value) {
  try { return new URL(value); } catch { return null; }
}
function exactHttpsOrigin(value) {
  const parsed = url(value);
  return parsed && parsed.protocol === 'https:' && parsed.origin === value &&
    !parsed.username && !parsed.password ? parsed : null;
}
const issuer = exactHttpsOrigin(env.ORDERLY_CLERK_ISSUER);
const developmentIssuer = issuer && issuer.hostname.endsWith('.clerk.accounts.dev') && !issuer.port;
check('ORDERLY_CLERK_ISSUER: dedicated development HTTPS origin', developmentIssuer);
check('ORDERLY_CLERK_JWKS_URL: same instance public JWKS',
  developmentIssuer && env.ORDERLY_CLERK_JWKS_URL === issuer.origin + '/.well-known/jwks.json');
const publishable = env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY || '';
let publishableHost = null;
if (/^pk_test_[A-Za-z0-9+/_=-]+$/.test(publishable)) {
  try {
    const decoded = Buffer.from(publishable.slice(8), 'base64').toString('utf8');
    if (decoded.endsWith('$')) publishableHost = decoded.slice(0, -1);
  } catch { /* report only a redacted failure */ }
}
check('NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY: test key matches issuer',
  developmentIssuer && publishableHost === issuer.hostname);
check('CLERK_SECRET_KEY: test key format (not provider-verified)',
  /^sk_test_[A-Za-z0-9_-]+$/.test(env.CLERK_SECRET_KEY || ''));
const parties = (env.ORDERLY_CLERK_AUTHORIZED_PARTIES || '').split(',').map(value => value.trim());
const local = parties.length > 0 && parties.every(value => {
  const origin = exactHttpsOrigin(value);
  return origin && ['localhost', '127.0.0.1', '[::1]'].includes(origin.hostname);
});
check('ORDERLY_CLERK_AUTHORIZED_PARTIES: exact HTTPS loopback origins only', local);
check('NEXT_PUBLIC_APP_URL: matches an authorized origin if configured',
  local && (!env.NEXT_PUBLIC_APP_URL || parties.includes(env.NEXT_PUBLIC_APP_URL)));
check('NEXT_PUBLIC_CLERK_SIGN_IN_URL: staff route if configured',
  !env.NEXT_PUBLIC_CLERK_SIGN_IN_URL || env.NEXT_PUBLIC_CLERK_SIGN_IN_URL === '/staff/sign-in');
check('ORDERLY_ENVIRONMENT: not production',
  !env.ORDERLY_ENVIRONMENT || ['development', 'test'].includes(env.ORDERLY_ENVIRONMENT));
check('ORDERLY_LIVE_ENABLED: disabled for configuration preflight',
  !env.ORDERLY_LIVE_ENABLED || env.ORDERLY_LIVE_ENABLED === '0');
for (const { name, valid } of checks) log((valid ? 'PASS ' : 'FAIL ') + name);
if (checks.some(({ valid }) => !valid)) process.exitCode = 1;
else log('Configuration shape passed. Real provider, HTTPS, database and staff-route validation remain pending.');
