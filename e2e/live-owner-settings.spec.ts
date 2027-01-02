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

test('settings draft survives a stale version and requires explicit review before another PUT', async ({ page }) => {
  let current = settings;
  let puts = 0;
  const versions: number[] = [];
  await page.route('**/api/orderly/live/staff/restaurants/r-demo/settings', route => {
    if (route.request().method() === 'GET') return route.fulfill({ json: current });
    expect(route.request().method()).toBe('PUT');
    const body = route.request().postDataJSON();
    expect(body).not.toHaveProperty('ordering_enabled');
    expect(body).not.toHaveProperty('secret');
    versions.push(body.expected_version);
    puts++;
    if (puts === 1) {
      current = { ...current, version: 2, brand_label: 'Server brand' };
      return route.fulfill({ status: 409, json: { error: { code: 'version_conflict', message: 'Changed since review', fields: ['expected_version'], request_id: 'synthetic-conflict' } } });
    }
    current = { ...current, name: body.name, brand_label: body.brand_label, hours: body.hours, is_open: body.is_open, version: 3 };
    return route.fulfill({ json: current });
  });
  await mount(page, [{ restaurant_id: 'r-demo', role: 'owner', version: 1 }]);
  await page.getByRole('button', { name: 'r-demo (Owner)' }).click();
  const name = page.getByRole('textbox', { name: 'Restaurant name' });
  await expect(name).toHaveValue('Synthetic Restaurant');
  await name.fill('');
  await page.getByRole('button', { name: 'Save settings' }).click();
  await expect(page.getByRole('region', { name: 'Check the following fields' })).toBeFocused();
  expect(puts).toBe(0);
  await name.fill('Edited restaurant');
  await page.getByRole('button', { name: 'Save settings' }).click();
  await expect(page.getByText('Settings changed since review.', { exact: false })).toBeVisible();
  await expect(name).toHaveValue('Edited restaurant');
  await expect(page.getByRole('button', { name: 'Save settings' })).toBeDisabled();
  await page.getByRole('button', { name: 'Check latest settings' }).click();
  await expect(page.getByRole('region', { name: 'Latest server settings' })).toContainText('Server brand');
  await expect(name).toHaveValue('Edited restaurant');
  await page.getByRole('button', { name: 'Keep draft and review' }).click();
  await page.getByRole('button', { name: 'Save settings' }).click();
  await expect(page.getByText('Settings saved.')).toBeVisible();
  expect(versions).toEqual([1, 2]);
});

test('shape-valid but mismatched save acknowledgement preserves draft and blocks another write', async ({ page }) => {
  let writes = 0;
  await page.route('**/api/orderly/live/staff/restaurants/r-demo/settings', route => {
    if (route.request().method() === 'GET') return route.fulfill({ json: settings });
    writes++;
    return route.fulfill({ json: { ...settings, version: 2 } });
  });
  await mount(page, [{ restaurant_id: 'r-demo', role: 'owner', version: 1 }]);
  await page.getByRole('button', { name: 'r-demo (Owner)' }).click();
  const name = page.getByRole('textbox', { name: 'Restaurant name' });
  await name.fill('New draft');
  await page.getByRole('button', { name: 'Save settings' }).click();
  await expect(page.getByText('Save response did not match the submitted settings.', { exact: false })).toBeVisible();
  await expect(name).toHaveValue('New draft');
  await expect(page.getByText('Settings saved.')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Check original action' })).toBeDisabled();
  await page.getByRole('button', { name: 'Check latest settings' }).click();
  await expect(page.getByText('The original outcome is still uncertain.', { exact: false })).toBeVisible();
  expect(writes).toBe(1);
});

test('owner deactivates table and reload reveals provider state; restricted staff cannot request it',async({page})=>{
  const id='00000002-1111-4111-8111-111111111111';
  let row={id,restaurant_id:'r-demo',label:'T1',active:true,version:1,url:'/r/r-demo?table='+id};
  let writes=0,reads=0;
  await page.route('**/api/orderly/live/staff/restaurants/r-demo/settings',route=>route.fulfill({json:settings}));
  await page.route('**/api/orderly/live/staff/restaurants/r-demo/members',route=>route.fulfill({json:{memberships:[]}}));
  await page.route('**/api/orderly/live/staff/restaurants/r-demo/tables',route=>{reads++;return route.fulfill({json:{tables:[row]}});});
  await page.route('**/api/orderly/live/staff/restaurants/r-demo/tables/'+id,route=>{
    expect(route.request().method()).toBe('PUT');
    expect(route.request().postDataJSON()).toEqual({expected_version:1,label:'T1',active:false});
    writes++;row={...row,active:false,version:2};return route.fulfill({json:row});
  });
  await mount(page,[{restaurant_id:'r-demo',role:'owner',version:1}]);
  await page.getByRole('button',{name:'r-demo (Owner)'}).click();
  const form=page.getByRole('form',{name:'Edit table T1'});
  await form.getByRole('checkbox',{name:'Active'}).uncheck();
  await form.getByRole('button',{name:'Save table'}).click();
  await expect(form.getByText('Server version 2 · Inactive · T1')).toBeVisible();
  await mount(page,[{restaurant_id:'r-demo',role:'owner',version:1}]);
  await page.getByRole('button',{name:'r-demo (Owner)'}).click();
  await expect(form.getByRole('checkbox',{name:'Active'})).not.toBeChecked();
  await expect(form.getByText('Server version 2 · Inactive · T1')).toBeVisible();
  expect(writes).toBe(1);
  const before=reads;
  await mount(page,[{restaurant_id:'r-demo',role:'cashier',version:1}]);
  await page.getByRole('button',{name:'r-demo (Cashier)'}).click();
  await expect(page.getByText('Access denied. Select this restaurant with an active owner membership.')).toBeVisible();
  await expect(page.getByRole('form',{name:'Edit table T1'})).toHaveCount(0);
  expect(reads).toBe(before);
});

test('unknown member and last owner are definitive rejections; membership action requires confirmation',async({page})=>{
  const owner={restaurant_id:'r-demo',clerk_user_id:'clerk-owner',role:'owner',active:true,version:1};
  let writes=0;
  await page.route('**/api/orderly/live/staff/restaurants/r-demo/settings',route=>route.fulfill({json:settings}));
  await page.route('**/api/orderly/live/staff/restaurants/r-demo/tables',route=>route.fulfill({json:{tables:[]}}));
  await page.route('**/api/orderly/live/staff/restaurants/r-demo/members',route=>route.fulfill({json:{memberships:[owner]}}));
  await page.route('**/api/orderly/live/staff/restaurants/r-demo/members/*',route=>{
    writes++;const existing=route.request().url().endsWith('/clerk-owner');
    return route.fulfill({status:existing?409:404,json:{error:{code:existing?'last_owner':'not_found',message:'Rejected',fields:[],request_id:'synthetic'}}});
  });
  await mount(page,[{restaurant_id:'r-demo',role:'owner',version:1}]);
  await page.getByRole('button',{name:'r-demo (Owner)'}).click();
  const add=page.getByRole('form',{name:'Add verified member'});
  await add.getByRole('textbox',{name:'Verified Clerk subject'}).fill('clerk-unknown');
  await add.getByRole('button',{name:'Add member'}).click();
  await expect(add.getByText('Confirm the requested membership change.')).toBeVisible();expect(writes).toBe(0);
  await add.getByRole('checkbox',{name:/Confirm this membership/}).check();
  await add.getByRole('button',{name:'Add member'}).click();
  await expect(add.getByText('Verified subject or target not found.')).toBeVisible();
  const edit=page.getByRole('form',{name:'Edit member clerk-owner'});
  await edit.getByRole('checkbox',{name:'Active'}).uncheck();
  await edit.getByRole('checkbox',{name:/Confirm this membership/}).check();
  await edit.getByRole('button',{name:'Save member'}).click();
  await expect(edit.getByText('At least one active owner is required.')).toBeVisible();
  expect(writes).toBe(2);
  await expect(page.getByText(/Messaging readiness unavailable/)).toBeVisible();
});

test('uncertain settings action survives reload without storing draft or credentials',async({page})=>{
  let writes=0;
  await page.route('**/api/orderly/live/staff/restaurants/r-demo/settings',route=>{
    if(route.request().method()==='GET')return route.fulfill({json:settings});
    writes++;return route.fulfill({status:503,json:{error:{code:'storage_unavailable',message:'Unavailable',fields:[],request_id:'synthetic'}}});
  });
  await mount(page,[{restaurant_id:'r-demo',role:'owner',version:1}]);
  await page.getByRole('button',{name:'r-demo (Owner)'}).click();
  await page.getByRole('textbox',{name:'Restaurant name'}).fill('Private unsaved draft');
  await page.getByRole('button',{name:'Save settings'}).click();
  await expect(page.getByText(/Save outcome uncertain/)).toBeVisible();
  const storage=await page.evaluate(()=>JSON.stringify(Object.entries(sessionStorage)));
  expect(storage).toContain('orderly:rs50:pending:');
  expect(storage).not.toMatch(/Private unsaved draft|synthetic-fresh|r-demo|user_sessionA/);
  await mount(page,[{restaurant_id:'r-demo',role:'owner',version:1}]);
  await page.getByRole('button',{name:'r-demo (Owner)'}).click();
  await expect(page.getByRole('region',{name:'Unresolved owner action'})).toBeVisible();
  await expect(page.getByRole('button',{name:'Save settings'})).toBeDisabled();
  await page.getByRole('button',{name:'Check unresolved operation'}).click();
  await expect(page.getByText(/Original outcome unresolved/)).toBeVisible();
  expect(writes).toBe(1);
});
