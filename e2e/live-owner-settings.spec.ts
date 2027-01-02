import { readFileSync } from 'node:fs';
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
    import { fixture } from './fixtures/staff-clerk-harness-sdk';
    window.rs50Fixture=fixture;
    const requestedRestaurant=new URLSearchParams(location.search).get('requested')??undefined;
    createRoot(document.getElementById('root')).render(<StaffSessionController requestedRestaurant={requestedRestaurant} signIn={<p>Sign in</p>}><OwnerSettings restaurantId="r-demo"/></StaffSessionController>);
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

async function mount(page: Page, memberships: { restaurant_id: string; role: string; version: number }[],requested?:string) {
  await page.route('**/rs50-isolated*', route => route.fulfill({ contentType: 'text/html', body: '<!doctype html><html lang="en"><div id="root"></div></html>' }));
  await page.route('**/api/orderly/live/staff/memberships', route => route.fulfill({ json: { memberships } }));
  await page.goto('/rs50-isolated'+(requested?'?requested='+encodeURIComponent(requested):''));
  await page.addStyleTag({ content: readFileSync(resolve(process.cwd(), 'app/globals.css'), 'utf8') });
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
  await page.getByRole('region',{name:'Owner settings'}).getByRole('button', { name: 'Retry' }).click();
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
  await expect(add.getByRole('textbox',{name:'Verified Clerk subject'})).toHaveValue('clerk-unknown');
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

test('direct settings route selects verified owner and denies foreign requested restaurant',async({page})=>{
  let calls=0;
  await page.route('**/api/orderly/live/staff/restaurants/r-demo/settings',route=>{calls++;return route.fulfill({json:settings});});
  await page.route('**/api/orderly/live/staff/restaurants/r-demo/tables',route=>route.fulfill({json:{tables:[]}}));
  await page.route('**/api/orderly/live/staff/restaurants/r-demo/members',route=>route.fulfill({json:{memberships:[]}}));
  await mount(page,[{restaurant_id:'r-demo',role:'owner',version:1}],'r-other');
  await expect(page.getByText('Access denied to the requested restaurant settings.')).toBeVisible();
  expect(calls).toBe(0);
  await mount(page,[{restaurant_id:'r-demo',role:'owner',version:1}],'r-demo');
  await expect(page.getByRole('link',{name:'Settings'})).toHaveAttribute('aria-current','page');
  await expect(page.getByRole('textbox',{name:'Restaurant name'})).toHaveValue(settings.name);
  expect(calls).toBe(1);
});

test('self-revocation removes all owner controls and refreshes verified authority',async({page})=>{
  let memberships=[{restaurant_id:'r-demo',role:'owner',version:1}];
  const owner={restaurant_id:'r-demo',clerk_user_id:'user_sessionA',role:'owner',active:true,version:1};
  await page.route('**/api/orderly/live/staff/restaurants/r-demo/settings',route=>route.fulfill({json:settings}));
  await page.route('**/api/orderly/live/staff/restaurants/r-demo/tables',route=>route.fulfill({json:{tables:[]}}));
  await page.route('**/api/orderly/live/staff/restaurants/r-demo/members',route=>route.fulfill({json:{memberships:[owner]}}));
  await page.route('**/api/orderly/live/staff/restaurants/r-demo/members/user_sessionA',route=>{
    memberships=[];return route.fulfill({json:{...owner,active:false,version:2}});
  });
  await mount(page,memberships);
  await page.route('**/api/orderly/live/staff/memberships',route=>route.fulfill({json:{memberships}}));
  await page.getByRole('button',{name:'r-demo (Owner)'}).click();
  const form=page.getByRole('form',{name:'Edit member user_sessionA'});
  await form.getByRole('checkbox',{name:'Active'}).uncheck();
  await form.getByRole('checkbox',{name:/Confirm this membership/}).check();
  await form.getByRole('button',{name:'Save member'}).click();
  await expect(page.getByText('You have no active restaurant memberships.')).toBeVisible();
  await expect(page.getByRole('textbox',{name:'Restaurant name'})).toHaveCount(0);
  await expect(page.getByRole('region',{name:'Staff memberships'})).toHaveCount(0);
});

test('actor switch does not inherit another actor unresolved fence',async({page})=>{
  let writes=0;
  await page.route('**/api/orderly/live/staff/restaurants/r-demo/settings',route=>{
    if(route.request().method()==='GET')return route.fulfill({json:settings});
    writes++;return route.fulfill({status:503,json:{error:{code:'storage_unavailable',message:'Unavailable',fields:[],request_id:'synthetic'}}});
  });
  await mount(page,[{restaurant_id:'r-demo',role:'owner',version:1},{restaurant_id:'r-other',role:'owner',version:1}]);
  await page.getByRole('button',{name:'r-demo (Owner)'}).click();
  await page.getByRole('textbox',{name:'Restaurant name'}).fill('Pending');
  await page.getByRole('button',{name:'Save settings'}).click();
  await expect(page.getByText(/Save outcome uncertain/)).toBeVisible();
  await page.getByRole('button',{name:'r-other (Owner)'}).click();
  await page.getByRole('button',{name:'Discard changes and switch'}).click();
  await page.getByRole('button',{name:'r-demo (Owner)'}).click();
  await expect(page.getByRole('region',{name:'Unresolved owner action'})).toBeVisible();
  await page.evaluate(()=>{(window as unknown as {rs50Fixture:{changeIdentity:()=>void}}).rs50Fixture.changeIdentity();});
  await page.getByRole('button',{name:'r-demo (Owner)'}).click();
  await expect(page.getByRole('button',{name:'Save settings'})).toBeEnabled();
  await expect(page.getByRole('region',{name:'Unresolved owner action'})).toHaveCount(0);
  expect(writes).toBe(1);
});

test('uncertain create preserves one draft editor until explicit provider review and save',async({page})=>{
  let row: {id:string;restaurant_id:string;label:string;active:boolean;version:number;url:string}|null=null;
  let writes=0;
  await page.route('**/api/orderly/live/staff/restaurants/r-demo/settings',route=>route.fulfill({json:settings}));
  await page.route('**/api/orderly/live/staff/restaurants/r-demo/members',route=>route.fulfill({json:{memberships:[]}}));
  await page.route('**/api/orderly/live/staff/restaurants/r-demo/tables',route=>route.fulfill({json:{tables:row?[row]:[]}}));
  await page.route('**/api/orderly/live/staff/restaurants/r-demo/tables/*',route=>{
    if(route.request().method()==='GET')return route.fulfill({json:row});
    const body=route.request().postDataJSON();
    const id=route.request().url().split('/').pop()!;
    writes++;
    if(writes===1){
      expect(body.expected_version).toBe(0);
      row={id,restaurant_id:'r-demo',label:body.label,active:body.active,version:1,url:'/r/r-demo?table='+id};
      return route.fulfill({status:503,json:{error:{code:'storage_unavailable',message:'Unavailable',fields:[],request_id:'synthetic'}}});
    }
    expect(id).toBe(row!.id);
    expect(body.expected_version).toBe(1);
    row={...row!,label:body.label,active:body.active};
    return route.fulfill({json:row});
  });
  await mount(page,[{restaurant_id:'r-demo',role:'owner',version:1}]);
  await page.getByRole('button',{name:'r-demo (Owner)'}).click();
  const create=page.getByRole('form',{name:'Create table'});
  await create.getByRole('textbox',{name:'Table label'}).fill('T-recovered');
  await create.getByRole('button',{name:'Create table'}).click();
  await expect(create.getByText(/Save outcome uncertain/)).toBeVisible();
  await page.getByRole('button',{name:'Check unresolved operation'}).click();
  await expect(page.getByText('Table T-recovered · Version 1 · Active')).toBeVisible();
  await page.getByRole('button',{name:'Acknowledge manual review'}).click();
  await expect(page.getByRole('form',{name:'Edit table T-recovered'})).toHaveCount(0);
  await create.getByRole('button',{name:'Review latest table'}).click();
  await create.getByRole('button',{name:'Keep draft after review'}).click();
  const edit=page.getByRole('form',{name:'Edit table T-recovered'});
  await expect(edit).toHaveCount(1);
  await edit.getByRole('button',{name:'Save table'}).click();
  await expect(page.getByRole('form',{name:'Create table'})).toBeVisible();
  await expect(edit).toHaveCount(1);
  expect(writes).toBe(2);
});

test('definitive owner denial invalidates private scope even when recovery cleanup fails',async({page})=>{
  let memberships=[{restaurant_id:'r-demo',role:'owner',version:1}];
  await page.route('**/api/orderly/live/staff/restaurants/r-demo/settings',async route=>{
    if(route.request().method()==='GET')return route.fulfill({json:settings});
    memberships=[];
    await page.evaluate(()=>{Storage.prototype.removeItem=()=>{throw new Error('synthetic storage failure');};});
    return route.fulfill({status:403,json:{error:{code:'permission_denied',message:'Denied',fields:[],request_id:'synthetic'}}});
  });
  await page.route('**/api/orderly/live/staff/restaurants/r-demo/tables',route=>route.fulfill({json:{tables:[]}}));
  await page.route('**/api/orderly/live/staff/restaurants/r-demo/members',route=>route.fulfill({json:{memberships:[]}}));
  await mount(page,memberships);
  await page.route('**/api/orderly/live/staff/memberships',route=>route.fulfill({json:{memberships}}));
  await page.getByRole('button',{name:'r-demo (Owner)'}).click();
  await page.getByRole('textbox',{name:'Restaurant name'}).fill('Changed');
  await page.getByRole('button',{name:'Save settings'}).click();
  await expect(page.getByText('You have no active restaurant memberships.')).toBeVisible();
  await expect(page.getByRole('textbox',{name:'Restaurant name'})).toHaveCount(0);
  await expect(page.getByRole('region',{name:'Staff memberships'})).toHaveCount(0);
});

test('hours save persists on reload; refresh, theme, keyboard and narrow width retain draft',async({page})=>{
  let current=settings;
  let writes=0;
  await page.route('**/api/orderly/live/staff/restaurants/r-demo/settings',route=>{
    if(route.request().method()==='GET')return route.fulfill({json:current});
    const body=route.request().postDataJSON();
    expect(body).toEqual({expected_version:1,name:settings.name,brand_label:settings.brand_label,is_open:true,timezone:'Asia/Kolkata',hours:[{day:1,opens_minute:570,closes_minute:1080}]});
    writes++;current={...current,is_open:body.is_open,hours:body.hours,version:2};return route.fulfill({json:current});
  });
  await page.route('**/api/orderly/live/staff/restaurants/r-demo/tables',route=>route.fulfill({json:{tables:[]}}));
  await page.route('**/api/orderly/live/staff/restaurants/r-demo/members',route=>route.fulfill({json:{memberships:[]}}));
  await mount(page,[{restaurant_id:'r-demo',role:'owner',version:1}]);
  await page.getByRole('button',{name:'r-demo (Owner)'}).click();
  await page.getByRole('button',{name:'Add interval'}).focus();
  await page.keyboard.press('Enter');
  await page.getByRole('textbox',{name:'Opens'}).fill('09:30');
  await page.getByRole('textbox',{name:'Closes'}).fill('18:00');
  await page.getByRole('checkbox',{name:'Restaurant open'}).check();
  await page.getByRole('button',{name:'Refresh settings'}).click();
  await expect(page.getByRole('button',{name:'Save settings'})).toBeEnabled();
  for(const width of [375,1280]){
    await page.setViewportSize({width,height:900});
    await page.getByRole('button',{name:/Switch to .* mode/}).click();
    await expect(page.getByRole('textbox',{name:'Opens'})).toHaveValue('09:30');
    await expect(page.getByRole('textbox',{name:'Closes'})).toHaveValue('18:00');
    const bounds=await page.getByRole('button',{name:'Save settings'}).boundingBox();
    expect(bounds!.height).toBeGreaterThanOrEqual(44);
    expect(bounds!.x+bounds!.width).toBeLessThanOrEqual(width+1);
  }
  await page.getByRole('button',{name:'Save settings'}).click();
  await expect(page.getByText('Settings saved.')).toBeVisible();
  await mount(page,[{restaurant_id:'r-demo',role:'owner',version:1}]);
  await page.getByRole('button',{name:'r-demo (Owner)'}).click();
  await expect(page.getByRole('textbox',{name:'Opens'})).toHaveValue('09:30');
  await expect(page.getByRole('textbox',{name:'Closes'})).toHaveValue('18:00');
  await expect(page.getByRole('checkbox',{name:'Restaurant open'})).toBeChecked();
  expect(writes).toBe(1);
});

test('verified staff member can be added, role changed and revoked with explicit confirmation',async({page})=>{
  const owner={restaurant_id:'r-demo',clerk_user_id:'clerk-owner',role:'owner',active:true,version:1};
  let row:{restaurant_id:string;clerk_user_id:string;role:string;active:boolean;version:number}|null=null;
  const operations:{expected_version:number;role:string;active:boolean}[]=[];
  await page.route('**/api/orderly/live/staff/restaurants/r-demo/settings',route=>route.fulfill({json:settings}));
  await page.route('**/api/orderly/live/staff/restaurants/r-demo/tables',route=>route.fulfill({json:{tables:[]}}));
  await page.route('**/api/orderly/live/staff/restaurants/r-demo/members',route=>route.fulfill({json:{memberships:row?[owner,row]:[owner]}}));
  await page.route('**/api/orderly/live/staff/restaurants/r-demo/members/clerk-approved',route=>{
    const body=route.request().postDataJSON();operations.push(body);
    expect(body.expected_version).toBe(row?.version??0);
    row={restaurant_id:'r-demo',clerk_user_id:'clerk-approved',role:body.role,active:body.active,version:(row?.version??0)+1};
    return route.fulfill({status:body.expected_version===0?201:200,json:row});
  });
  await mount(page,[{restaurant_id:'r-demo',role:'owner',version:1}]);
  await page.getByRole('button',{name:'r-demo (Owner)'}).click();
  const add=page.getByRole('form',{name:'Add verified member'});
  await add.getByRole('textbox',{name:'Verified Clerk subject'}).fill('clerk-approved');
  await add.getByRole('checkbox',{name:/Confirm this membership/}).check();
  await add.getByRole('button',{name:'Add member'}).click();
  const member=page.getByRole('form',{name:'Edit member clerk-approved'});
  await expect(member.getByText('Server version 1 · Active · order_staff')).toBeVisible();
  await member.getByRole('combobox',{name:'Role'}).selectOption('cashier');
  await member.getByRole('checkbox',{name:/Confirm this membership/}).check();
  await member.getByRole('button',{name:'Save member'}).click();
  await expect(member.getByText('Server version 2 · Active · cashier')).toBeVisible();
  await member.getByRole('checkbox',{name:'Active'}).uncheck();
  await member.getByRole('checkbox',{name:/Confirm this membership/}).check();
  await member.getByRole('button',{name:'Save member'}).click();
  await expect(member.getByText('Server version 3 · Inactive · cashier')).toBeVisible();
  await mount(page,[{restaurant_id:'r-demo',role:'owner',version:1}]);
  await page.getByRole('button',{name:'r-demo (Owner)'}).click();
  await expect(member.getByRole('checkbox',{name:'Active'})).not.toBeChecked();
  expect(operations).toEqual([{expected_version:0,role:'order_staff',active:true},{expected_version:1,role:'cashier',active:true},{expected_version:2,role:'cashier',active:false}]);
});

// The real provider masks revoked membership as 404, not only 401/403.
for (const trigger of ['Refresh settings','Refresh tables','Refresh staff memberships','Save settings','Add member','Review latest table','Check unresolved operation'] as const) {
  test('external owner revocation clears the private workspace: '+trigger, async ({page}) => {
    let revoked=false;
    let uncertain=false;
    let ownerCalls=0;
    const owner={restaurant_id:'r-demo',clerk_user_id:'user_sessionA',role:'owner',active:true,version:1};
    const table={id:'00000000-0000-4000-8000-000000000050',restaurant_id:'r-demo',label:'Private table',active:true,version:1,url:'/r/r-demo?table=00000000-0000-4000-8000-000000000050'};
    await page.route('**/api/orderly/live/staff/restaurants/r-demo/**',route=>{
      ownerCalls++;
      const path=new URL(route.request().url()).pathname;
      if(revoked)return route.fulfill({status:404,json:{error:{code:'not_found',message:'Not found',fields:[],request_id:'synthetic'}}});
      if(trigger==='Review latest table'&&route.request().method()==='PUT')return route.fulfill({status:409,json:{error:{code:'version_conflict',message:'Conflict',fields:[],request_id:'synthetic'}}});
      if(uncertain&&route.request().method()==='PUT')return route.fulfill({status:503,json:{error:{code:'storage_unavailable',message:'Unavailable',fields:[],request_id:'synthetic'}}});
      if(path.endsWith('/settings'))return route.fulfill({json:settings});
      if(path.endsWith('/tables'))return route.fulfill({json:{tables:[table]}});
      return route.fulfill({json:{memberships:[owner]}});
    });
    await mount(page,[{restaurant_id:'r-demo',role:'owner',version:1}]);
    await page.route('**/api/orderly/live/staff/memberships',route=>route.fulfill({json:{memberships:revoked?[]:[{restaurant_id:'r-demo',role:'owner',version:1}]}}));
    await page.getByRole('button',{name:'r-demo (Owner)'}).click();
    const name=page.getByRole('textbox',{name:'Restaurant name'});
    await expect(name).toHaveValue(settings.name);
    await expect(page.getByRole('form',{name:'Edit table Private table'})).toBeVisible();
    await expect(page.getByRole('form',{name:'Edit member user_sessionA'})).toBeVisible();
    if(trigger==='Add member'){
      const add=page.getByRole('form',{name:'Add verified member'});
      await add.getByRole('textbox',{name:'Verified Clerk subject'}).fill('clerk-unknown');
      await add.getByRole('checkbox',{name:/Confirm this membership/}).check();
    }
    if(trigger==='Review latest table'){
      const editor=page.getByRole('form',{name:'Edit table Private table'});
      await editor.getByRole('textbox',{name:'Table label'}).fill('Private draft');
      await editor.getByRole('button',{name:'Save table'}).click();
      await expect(editor.getByRole('button',{name:trigger})).toBeVisible();
    }
    if(trigger==='Save settings'||trigger==='Check unresolved operation')await name.fill('Private draft');
    if(trigger==='Check unresolved operation'){
      uncertain=true;
      await page.getByRole('button',{name:'Save settings'}).click();
      await expect(page.getByRole('button',{name:trigger})).toBeVisible();
      await expect(page.getByText(/Save outcome uncertain/)).toBeVisible();
    }
    revoked=true;
    await page.getByRole('button',{name:trigger,exact:true}).click();
    await expect(page.getByText('You have no active restaurant memberships.')).toBeVisible();
    await expect(name).toHaveCount(0);
    await expect(page.getByRole('form',{name:'Edit table Private table'})).toHaveCount(0);
    await expect(page.getByRole('region',{name:'Staff memberships'})).toHaveCount(0);
    const pastCalls=ownerCalls;
    await page.reload();
    // Reload cannot reuse the revoked authority; the synthetic stand-in is runner-only.
    await page.addStyleTag({content:readFileSync(resolve(process.cwd(),'app/globals.css'),'utf8')});
    await page.addScriptTag({content:bundle});
    await expect(page.getByText('You have no active restaurant memberships.')).toBeVisible();
    expect(ownerCalls).toBe(pastCalls);
  });
}
