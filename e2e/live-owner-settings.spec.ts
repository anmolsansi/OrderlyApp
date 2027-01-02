import { resolve } from 'node:path';
import { expect, test, type Page } from '@playwright/test';

let bundle: string;

// Use the real selection controller and typed client. The SDK stand-in and
// intercepted HTTP responses are runner-only; they are not provider acceptance.
test.beforeAll(async () => {
  const { build } = await import('vite');
  const entry = resolve(process.cwd(), 'e2e/rs50-virtual-entry.tsx');
  const sdk = resolve(process.cwd(), 'e2e/fixtures/staff-clerk-harness-sdk.tsx');
  const sdkEntry = resolve(process.cwd(), 'e2e/rs50-virtual-sdk.tsx');
  const source = `
    import { createRoot } from 'react-dom/client';
    import { OwnerSettings } from '../app/components/OwnerSettings';
    import { StaffSessionController } from '../app/staff/_components/StaffSessionController';
    createRoot(document.getElementById('root')).render(<StaffSessionController signIn={<p>Sign in</p>}><OwnerSettings restaurantId="r-demo"/></StaffSessionController>);
  `;
  const result = await build({
    configFile: false,
    define: { 'process.env.NODE_ENV': JSON.stringify('production') },
    resolve: { alias: { '@clerk/nextjs': sdkEntry } },
    plugins: [{ name: 'rs50-runner-only', resolveId(id) { if (id === entry || id === sdkEntry) return id; }, load(id) { if (id === entry) return source; if (id === sdkEntry) return `export * from ${JSON.stringify(sdk)}; export function SignIn() { return null; }`; } }],
    build: { write: false, minify: false, lib: { entry, name: 'RS50Harness', formats: ['iife'] } },
  });
  const chunks = (Array.isArray(result) ? result : [result]).flatMap(value =>
    'output' in value ? value.output.filter(item => item.type === 'chunk') : []);
  if (chunks.length !== 1 || chunks[0].type !== 'chunk') throw new Error('Expected isolated owner settings bundle');
  bundle = chunks[0].code;
});

const settings = { id: 'r-demo', name: 'Synthetic Restaurant', brand_label: 'Synthetic Brand', is_open: false, ordering_enabled: false, timezone: 'Asia/Kolkata', version: 1, hours: [] };

async function mount(page: Page, memberships: { restaurant_id: string; role: string; version: number }[]) {
  await page.route('**/rs50-isolated', route => route.fulfill({ contentType: 'text/html', body: '<!doctype html><html lang="en"><div id="root"></div></html>' }));
  await page.route('**/api/orderly/live/staff/memberships', route => route.fulfill({ json: { memberships } }));
  await page.goto('/rs50-isolated');
  await page.addScriptTag({ content: bundle });
}

test('restricted or foreign selection cannot request owner settings', async ({ page }) => {
  let requests = 0;
  await page.route('**/api/orderly/live/staff/restaurants/*/settings', route => { requests++; return route.fulfill({ json: settings }); });
  await mount(page, [{ restaurant_id: 'r-demo', role: 'cashier', version: 1 }, { restaurant_id: 'r-other', role: 'owner', version: 1 }]);
  await page.getByRole('button', { name: 'r-demo (Cashier)' }).click();
  await expect(page.getByText('Access denied. Select this restaurant with an active owner membership.')).toBeVisible();
  await page.getByRole('button', { name: 'r-other (Owner)' }).click();
  await expect(page.getByText('Access denied. Select this restaurant with an active owner membership.')).toBeVisible();
  await expect(page.getByText('Synthetic Restaurant')).toHaveCount(0);
  expect(requests).toBe(0);
});

test('owner read uses fresh bearer and rejects a foreign response', async ({ page }) => {
  let requests = 0;
  await page.route('**/api/orderly/live/staff/restaurants/r-demo/settings', route => {
    requests++;
    expect(route.request().method()).toBe('GET');
    expect(route.request().headers().authorization).toMatch(/^Bearer synthetic-fresh-\d+$/);
    return route.fulfill({ json: requests === 1 ? { ...settings, id: 'r-other' } : settings });
  });
  await mount(page, [{ restaurant_id: 'r-demo', role: 'owner', version: 1 }]);
  await page.getByRole('button', { name: 'r-demo (Owner)' }).click();
  await expect(page.getByText('Invalid live service response')).toBeVisible();
  await expect(page.getByText('Synthetic Restaurant')).toHaveCount(0);
  await page.getByRole('button', { name: 'Retry' }).click();
  await expect(page.getByText('Synthetic Restaurant')).toBeVisible();
  expect(requests).toBe(2);
});
