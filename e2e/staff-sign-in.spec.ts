import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, test, type Page } from '@playwright/test';

let browserBundle: string;
const syntheticToken = 'synthetic-token-not-valid-for-auth';

/**
 * Bundle the actual panel and pure model with a runner-only fixture. No Next
 * route, Clerk impersonation, application flag, or test token reaches the API.
 */
test.beforeAll(async () => {
  const { build } = await import('vite');
  const result = await build({
    configFile: false,
    define: { 'process.env.NODE_ENV': JSON.stringify('production') },
    build: {
      write: false,
      minify: false,
      lib: {
        entry: resolve(process.cwd(), 'e2e/fixtures/staff-selection-harness.tsx'),
        name: 'StaffSelectionHarness',
        formats: ['iife'],
      },
    },
  });
  const bundles = Array.isArray(result) ? result : [result];
  const chunks = bundles.flatMap((bundle) => {
    if (!('output' in bundle)) throw new Error('Expected an isolated browser bundle');
    return bundle.output.filter((entry) => entry.type === 'chunk');
  });
  if (chunks.length !== 1 || chunks[0].type !== 'chunk') throw new Error('Expected one browser bundle');
  browserBundle = chunks[0].code;
});

async function mount(page: Page, mode = '', theme = 'light') {
  await page.route('**/synthetic-staff-panel', (route) => route.fulfill({
    contentType: 'text/html',
    body: '<!doctype html><html lang="en"><head><meta charset="utf-8"></head><body><main id="staff-harness"></main></body></html>',
  }));
  await page.goto('/synthetic-staff-panel' + mode);
  await page.evaluate((value) => document.documentElement.setAttribute('data-theme', value), theme);
  await page.addStyleTag({ content: readFileSync(resolve(process.cwd(), 'app/globals.css'), 'utf8') });
  await page.addScriptTag({ content: browserBundle });
}

async function assertNoStoredToken(page: Page) {
  expect(await page.evaluate((token) => {
    const storageText = [localStorage, sessionStorage].flatMap((storage) =>
      Array.from({ length: storage.length }, (_, index) => {
        const key = storage.key(index) ?? '';
        return [key, storage.getItem(key) ?? ''].join(' ');
      }),
    ).join('');
    return storageText.includes(token) || document.body.innerText.includes(token);
  }, syntheticToken)).toBe(false);
}

test('isolated staff panel keyboard cancellation preserves draft and confirmed switch clears workspace', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await mount(page);
  const owner = page.getByRole('button', { name: 'r-one (Owner)' });
  const staff = page.getByRole('button', { name: 'r-two (Order staff)' });
  await expect(owner).toBeVisible();
  expect((await owner.boundingBox())?.height).toBeGreaterThanOrEqual(44);
  await owner.focus();
  await page.keyboard.press('Enter');
  const draft = page.getByRole('textbox', { name: 'Draft notes' });
  await draft.fill('unsaved owner draft');
  await staff.focus();
  await page.keyboard.press('Enter');
  const cancel = page.getByRole('button', { name: 'Keep editing' });
  await expect(cancel).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(staff).toBeFocused();
  await expect(draft).toHaveValue('unsaved owner draft');
  await page.keyboard.press('Enter');
  await expect(cancel).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('button', { name: 'Discard changes and switch' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(staff).toBeFocused();
  await expect(draft).toHaveValue('');
  await expect(staff).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: 'r-three (Cashier)' }).click();
  await expect(page.getByRole('button', { name: 'r-three (Cashier)' })).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page.getByText('Isolated sign-in slot')).toBeVisible();
  await expect(draft).toHaveCount(0);
  await expect(owner).toHaveCount(0);
  await assertNoStoredToken(page);
});

test('isolated unavailable state retries without exposing old data', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await mount(page, '#unavailable', 'dark');
  await expect(page.getByText('Staff access is unavailable. Please try again.')).toBeVisible();
  await expect(page.getByRole('textbox', { name: 'Draft notes' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Retry' }).click();
  await expect(page.getByRole('button', { name: 'r-one (Owner)' })).toBeVisible();
  await expect(page.getByRole('textbox', { name: 'Draft notes' })).toHaveCount(0);
  await assertNoStoredToken(page);
});

for (const [mode, copy] of [
  ['#loading', 'Loading staff access'],
  ['#signed-out', 'Isolated sign-in slot'],
  ['#denied', 'Access denied'],
  ['#empty', 'You have no active restaurant memberships'],
]) {
  test('isolated staff panel ' + mode + ' does not expose a workspace', async ({ page }) => {
    await mount(page, mode);
    await expect(page.getByText(copy, { exact: false })).toBeVisible();
    await expect(page.getByRole('group', { name: 'Allowed restaurants' })).toHaveCount(0);
    await expect(page.getByRole('textbox', { name: 'Draft notes' })).toHaveCount(0);
    await assertNoStoredToken(page);
  });
}


/** Test only: build the actual controller with the SDK boundary aliased to a
 * deterministic fixture. No production module or runtime flag uses this alias.
 */
test.describe('staff workspace fresh access lifecycle', () => {
  let controllerBundle: string;
  test.beforeAll(async () => {
    const { build } = await import('vite');
    const result = await build({
      configFile: false,
      define: { 'process.env.NODE_ENV': JSON.stringify('production') },
      resolve: { alias: { '@clerk/nextjs': resolve(process.cwd(), 'e2e/fixtures/staff-clerk-harness-sdk.tsx') } },
      build: { write: false, minify: false, lib: {
        entry: resolve(process.cwd(), 'e2e/fixtures/staff-controller-harness.tsx'),
        name: 'StaffControllerHarness', formats: ['iife'],
      } },
    });
    const bundles = Array.isArray(result) ? result : [result];
    const chunks = bundles.flatMap((bundle) => {
      if (!('output' in bundle)) throw new Error('Expected controller bundle');
      return bundle.output.filter((entry) => entry.type === 'chunk');
    });
    if (chunks.length !== 1 || chunks[0].type !== 'chunk') throw new Error('Expected one controller browser bundle');
    controllerBundle = chunks[0].code;
  });

  async function mountController(page: Page) {
    await page.route('**/synthetic-staff-controller', (route) => route.fulfill({
      contentType: 'text/html',
      body: '<!doctype html><html lang="en"><body><main id="staff-harness"></main></body></html>',
    }));
    await page.route('**/api/orderly/live/staff/memberships', (route) => route.fulfill({
      json: { memberships: [
        { restaurant_id: 'r-one', role: 'owner', version: 1 },
        { restaurant_id: 'r-two', role: 'cashier', version: 1 },
      ] },
    }));
    await page.goto('/synthetic-staff-controller');
    await page.addScriptTag({ content: controllerBundle });
    await page.getByRole('button', { name: 'r-one (Owner)' }).click();
    await expect(page.getByText('Workspace access probe')).toBeVisible();
  }

  test('protected operations obtain fresh uncached tokens and fail closed on SDK failure', async ({ page }) => {
    await mountController(page);
    const first = await page.evaluate(() => window.rs08Probe.start());
    await expect.poll(() => page.evaluate((i) => window.rs08Probe.result(i), first)).toEqual({
      token: 'synthetic-fresh-2', restaurantId: 'r-one', aborted: false,
    });
    const second = await page.evaluate(() => window.rs08Probe.start());
    await expect.poll(() => page.evaluate((i) => window.rs08Probe.result(i), second)).toEqual({
      token: 'synthetic-fresh-3', restaurantId: 'r-one', aborted: false,
    });
    const missing = await page.evaluate(() => {
      window.rs08Probe.nullNext();
      return window.rs08Probe.start();
    });
    await expect.poll(() => page.evaluate((i) => window.rs08Probe.result(i), missing)).toBeNull();
    const rejected = await page.evaluate(() => {
      window.rs08Probe.rejectNext();
      return window.rs08Probe.start();
    });
    await expect.poll(() => page.evaluate((i) => window.rs08Probe.result(i), rejected)).toBeNull();
    expect(await page.evaluate(() => window.rs08Probe.calls())).toEqual([true, true, true, true, true]);
  });

  test('switch aborts issued access, rejects pending tokens and fences old workspace callbacks', async ({ page }) => {
    await mountController(page);
    const issued = await page.evaluate(() => window.rs08Probe.start());
    await expect.poll(() => page.evaluate((i) => window.rs08Probe.result(i), issued)).toMatchObject({ restaurantId: 'r-one', aborted: false });
    const held = await page.evaluate(() => {
      window.rs08Probe.holdNext();
      return window.rs08Probe.start();
    });
    await expect.poll(() => page.evaluate(() => window.rs08Probe.calls().length)).toBe(3);
    await page.getByRole('button', { name: 'r-two (Cashier)' }).click();
    await expect(page.getByLabel('Selected restaurant workspace')).toContainText('r-two');
    expect(await page.evaluate((i) => window.rs08Probe.result(i), issued)).toMatchObject({ aborted: true });
    await page.evaluate(() => window.rs08Probe.release());
    await expect.poll(() => page.evaluate((i) => window.rs08Probe.result(i), held)).toBeNull();
    const old = await page.evaluate((i) => window.rs08Probe.startOld(i), issued);
    await expect.poll(() => page.evaluate((i) => window.rs08Probe.result(i), old)).toBeNull();
    const next = await page.evaluate(() => window.rs08Probe.start());
    await expect.poll(() => page.evaluate((i) => window.rs08Probe.result(i), next)).toMatchObject({ restaurantId: 'r-two', aborted: false });
  });

  for (const action of ['sign-out', 'identity change'] as const) {
    test(action + ' invalidates issued and pending workspace access', async ({ page }) => {
      await mountController(page);
      const issued = await page.evaluate(() => window.rs08Probe.start());
      await expect.poll(() => page.evaluate((i) => window.rs08Probe.result(i), issued)).toMatchObject({ aborted: false });
      const held = await page.evaluate(() => {
        window.rs08Probe.holdNext();
        return window.rs08Probe.start();
      });
      await expect.poll(() => page.evaluate(() => window.rs08Probe.calls().length)).toBe(3);
      if (action === 'sign-out') {
        await page.getByRole('button', { name: 'Sign out' }).click();
        await expect(page.getByText('Synthetic signed out')).toBeVisible();
      } else {
        await page.evaluate(() => window.rs08Probe.changeIdentity());
        await expect(page.getByRole('button', { name: 'r-one (Owner)' })).toBeVisible();
      }
      await expect(page.getByLabel('Selected restaurant workspace')).toHaveCount(0);
      expect(await page.evaluate((i) => window.rs08Probe.result(i), issued)).toMatchObject({ aborted: true });
      await page.evaluate(() => window.rs08Probe.release());
      await expect.poll(() => page.evaluate((i) => window.rs08Probe.result(i), held)).toBeNull();
      const old = await page.evaluate((i) => window.rs08Probe.startOld(i), issued);
      await expect.poll(() => page.evaluate((i) => window.rs08Probe.result(i), old)).toBeNull();
    });
  }
});

type ClerkIdentity = { email: string; id: string };
type ClerkFixtures = Record<'owner' | 'other' | 'cashier' | 'empty', ClerkIdentity>;
const fixtureFile = process.env.RS08_BROWSER_FIXTURES;

if (!fixtureFile && (process.env.CI || process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY === '')) {
  test('staff route fails closed when Clerk setup is missing', async ({ page }) => {
    const membershipRequests: string[] = [];
    page.on('request', (request) => {
      if (new URL(request.url()).pathname.endsWith('/staff/memberships')) membershipRequests.push(request.url());
    });
    await page.goto('/staff/sign-in');
    await expect(page.getByText('Staff sign-in is unavailable.')).toBeVisible();
    await expect(page.getByRole('group', { name: 'Allowed restaurants' })).toHaveCount(0);
    expect(membershipRequests).toEqual([]);
  });
}

if (fixtureFile) {
  const issuer = new URL(process.env.ORDERLY_CLERK_ISSUER ?? '');
  const origin = 'https://localhost:3000';
  const certificatePin = process.env.RS08_BROWSER_CERT_PIN ?? '';
  if (issuer.protocol !== 'https:' || !issuer.hostname.endsWith('.clerk.accounts.dev') ||
      process.env.PLAYWRIGHT_BASE_URL !== origin || process.env.PLAYWRIGHT_SKIP_WEBSERVER !== '1' ||
      !/^[A-Za-z0-9+/]{43}=$/.test(certificatePin)) {
    throw new Error('Connected RS-08 tests require the verified development issuer and pinned loopback HTTPS server');
  }
  const fixtures = JSON.parse(readFileSync(fixtureFile, 'utf8')) as ClerkFixtures;
  if (Object.keys(fixtures).length !== 4 || !Object.values(fixtures).every(({ email, id }) =>
    /^orderly-rs08-[a-z0-9-]+\+clerk_test@example\.com$/.test(email) && /^user_[A-Za-z0-9]+$/.test(id))) {
    throw new Error('Only verified development test identities are permitted');
  }
  const testToken = readFileSync(process.env.RS08_BROWSER_TEST_TOKEN_FILE ?? '', 'utf8').trim();
  test.use({
    launchOptions: { args: ['--ignore-certificate-errors-spki-list=' + certificatePin] },
    screenshot: 'off',
    trace: 'off',
    video: 'off',
  });
  const staffApi = '/api/orderly/live/staff';
  const membershipsUrl = origin + staffApi + '/memberships';

  async function signIn(page: Page, identity: ClerkIdentity, checkInvalidCode = false) {
    const identifier = page.locator('input[name=identifier]');
    await expect(identifier).toBeVisible({ timeout: 22_000 });
    await identifier.fill(identity.email);
    await identifier.press('Enter');
    const code = page.getByRole('textbox', { name: 'Enter verification code' });
    await expect(code).toBeVisible();
    if (checkInvalidCode) {
      await code.pressSequentially('000000');
      await expect(page.getByTestId('form-feedback-error')).toContainText(/incorrect code|invalid verification code/i);
    }
    await code.fill('');
    await code.pressSequentially('424242');
  }

  async function signOut(page: Page) {
    await page.getByRole('button', { name: 'Sign out', exact: true }).click();
    await expect(page.locator('input[name=identifier]')).toBeVisible({ timeout: 15_000 });
    await expect(page.getByRole('group', { name: 'Allowed restaurants' })).toHaveCount(0);
  }

  async function staffStatus(page: Page, options: { path: string; method?: string; body?: object; signed?: boolean }) {
    return page.evaluate(async ({ path, body, method = 'GET', signed = true }) => {
      type BrowserClerk = { session?: { getToken(options: { skipCache: true }): Promise<string | null> } };
      const clerk = (window as Window & { Clerk?: BrowserClerk }).Clerk;
      const token = signed ? await clerk?.session?.getToken({ skipCache: true }) : null;
      if (signed && !token) throw new Error('Expected a current development session');
      const headers: Record<string, string> = {};
      if (token) headers.Authorization = 'Bearer ' + token;
      if (body) headers['Content-Type'] = 'application/json';
      const response = await fetch(path, {
        method, body: body ? JSON.stringify(body) : undefined, headers, credentials: 'omit', redirect: 'error',
      });
      return response.status;
    }, options);
  }

  async function enroll(page: Page, rid: string, identity: ClerkIdentity, role: 'order_staff' | 'cashier') {
    const path = staffApi + '/restaurants/' + rid + '/members/' + identity.id;
    const body = { role, active: true, expected_version: 0 };
    const status = await staffStatus(page, { path, method: 'PUT', body });
    if (status === 201) return;
    // The same disposable setup may be used for reruns of the browser suite.
    expect(status).toBe(409);
    expect(await staffStatus(page, { path, method: 'PUT', body: { ...body, expected_version: 1 } })).toBe(200);
  }

  test.describe('connected Clerk development', () => {
    test.beforeEach(async ({ page }) => {
      await page.route((url) => url.origin === issuer.origin && url.pathname.startsWith('/v1/'), async (route) => {
        const url = new URL(route.request().url());
        url.searchParams.set('__clerk_testing_token', testToken);
        await route.continue({ url: url.href });
      });
    });

    test('authenticates by email code, enrolls staff, scopes roles and switches identities', async ({ page }) => {
      test.setTimeout(120_000);
      await page.goto('/staff');
      await expect(page).toHaveURL(origin + '/staff/sign-in');
      expect(await staffStatus(page, { path: staffApi + '/memberships', signed: false })).toBe(401);
      await signIn(page, fixtures.other, true);
      await expect(page.getByRole('button', { name: 'rs08-birch (Owner)' })).toBeVisible();
      await enroll(page, 'rs08-birch', fixtures.owner, 'order_staff');
      await signOut(page);

      const membership = page.waitForResponse(membershipsUrl);
      await signIn(page, fixtures.owner);
      const response = await membership;
      expect(response.status()).toBe(200);
      const bearer = await response.request().headerValue('authorization');
      expect(Boolean(bearer?.startsWith('Bearer '))).toBe(true);
      expect(await page.evaluate((token) => [localStorage, sessionStorage].some((storage) =>
        Object.entries(storage).some(([key, value]) => key.includes(token) || value.includes(token))), bearer!.slice(7))).toBe(false);
      await page.getByRole('button', { name: 'rs08-amber (Owner)' }).click();
      const workspace = page.getByLabel('Selected restaurant workspace');
      await expect(workspace).toHaveText('rs08-amber · Owner');
      expect(await staffStatus(page, { path: staffApi + '/restaurants/rs08-amber/members' })).toBe(200);
      expect(await staffStatus(page, { path: staffApi + '/restaurants/rs08-cedar/members' })).toBe(404);
      await expect(page.getByRole('button', { name: /rs08-cedar/ })).toHaveCount(0);
      await enroll(page, 'rs08-amber', fixtures.cashier, 'cashier');
      const cashierMembership = staffApi + '/restaurants/rs08-amber/members/' + fixtures.cashier.id;
      expect(await staffStatus(page, { path: cashierMembership, method: 'PUT',
        body: { role: 'cashier', active: true, expected_version: 9 } })).toBe(409);
      expect(await staffStatus(page, { path: cashierMembership, method: 'PUT',
        body: { role: 'unrecognized', active: true, expected_version: 1 } })).toBe(422);

      await page.getByRole('button', { name: 'rs08-birch (Order staff)' }).focus();
      await page.keyboard.press('Enter');
      await expect(workspace).toHaveText('rs08-birch · Order staff');
      expect(await staffStatus(page, { path: staffApi + '/restaurants/rs08-birch/members' })).toBe(403);
      await signOut(page);

      await signIn(page, fixtures.cashier);
      await page.getByRole('button', { name: 'rs08-amber (Cashier)' }).click();
      await expect(workspace).toHaveText('rs08-amber · Cashier');
      expect(await staffStatus(page, { path: staffApi + '/restaurants/rs08-amber/members' })).toBe(403);
      await signOut(page);

      await signIn(page, fixtures.empty);
      await expect(page.getByText('You have no active restaurant memberships. Contact your restaurant owner.')).toBeVisible();
      await expect(workspace).toHaveCount(0);
      await expect(page.getByRole('group', { name: 'Allowed restaurants' })).toHaveCount(0);
      await signOut(page);
      expect(await staffStatus(page, { path: staffApi + '/memberships', signed: false })).toBe(401);
    });

    test('retries a membership error and discards a response delayed past sign-out', async ({ page }) => {
      test.setTimeout(60_000);
      await page.goto('/staff/sign-in');
      await page.route(membershipsUrl, (route) => route.fulfill({ status: 503 }), { times: 1 });
      await signIn(page, fixtures.other);
      await expect(page.getByText('Staff access is unavailable. Please try again.')).toBeVisible();
      const heldRequest = new Promise<() => Promise<void>>((resolveRequest) => {
        void page.route(membershipsUrl, (route) => {
          resolveRequest(async () => {
            await route.fulfill({ json: { memberships: [{ restaurant_id: 'rs08-cedar', role: 'owner', version: 1 }] } });
          });
        }, { times: 1 });
      });
      await page.getByRole('button', { name: 'Retry' }).click();
      const release = await heldRequest;
      await signOut(page);
      // Chromium can discard an aborted interception before the response is released.
      await release().catch(() => {});
      await signIn(page, fixtures.empty);
      await expect(page.getByText(/no active restaurant memberships/)).toBeVisible();
      await expect(page.getByRole('button', { name: /rs08-cedar/ })).toHaveCount(0);
      await signOut(page);
    });

    test('guest marketplace loads while the Clerk browser traffic is blocked', async ({ page }) => {
      test.setTimeout(45_000);
      await page.route((url) => url.origin !== origin, (route) => route.abort());
      await page.goto('/staff/sign-in');
      await expect(page.getByText('Staff sign-in is unavailable.')).toBeVisible({ timeout: 24_000 });
      const thirdPartyRequests: string[] = [];
      page.on('request', (request) => {
        if (new URL(request.url()).origin !== origin) thirdPartyRequests.push(new URL(request.url()).origin);
      });
      await page.goto('/restaurants');
      await expect(page.locator('a[href^="/restaurants/"]').first()).toBeVisible();
      expect(thirdPartyRequests).toEqual([]);
    });
  });
}
