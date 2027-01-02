import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, test, type Page } from '@playwright/test';

const fixture = JSON.parse(readFileSync(resolve(process.cwd(), 'tests/fixtures/restaurant-service/v1.json'), 'utf8'));
const contracts = Object.fromEntries(['CON-08', 'CON-39', 'CON-40'].map(key => [key, fixture.contracts[key]]));
let bundle: string;

// Virtual browser-only entry, compiled with the actual CON-08 controller and
// CON-40 components. The SDK stand-in exists only in this runner's Vite graph.
test.beforeAll(async () => {
  const { build } = await import('vite');
  const entry = resolve(process.cwd(), 'e2e/rs40-virtual-entry.tsx');
  const source = `
    import { useState } from 'react';
    import { createRoot } from 'react-dom/client';
    import { StaffSessionController, useStaffAccess } from '../app/staff/_components/StaffSessionController';
    import { LiveShell, LiveFeedback, LiveSaveButton } from '../app/components/LiveShell';
    import { FormErrors } from '../app/components/FormErrors';
    import { decodeStaffSession } from '../lib/staff-session';
    import { fixture } from './fixtures/staff-clerk-harness-sdk';
    const contracts = ${JSON.stringify(contracts)};
    function Draft() {
      const [name, setName] = useState('');
      const [note, setNote] = useState('');
      const [errors, setErrors] = useState(contracts['CON-40'].positive.payload.errors);
      const [submitted, setSubmitted] = useState(false);
      const [status, setStatus] = useState('loading');
      const access = useStaffAccess();
      return <><label htmlFor="outside-draft">Unrelated field</label><input id="outside-draft"/><form onSubmit={event => {
        event.preventDefault();
        setSubmitted(true);
        setErrors([{field_id:'draft-name',message:'Check name'}, {field_id:'draft-note',message:'Check note'}]);
      }}>
        <FormErrors errors={errors} submitted={submitted}/>
        <label htmlFor="draft-name">Draft name</label>
        <input id="draft-name" aria-describedby="draft-help" value={name} onChange={e => { setName(e.target.value); access?.setDraftDirty(true); }}/>
        <p id="draft-help">Keep your existing draft.</p>
        <label htmlFor="draft-note">Draft note</label>
        <textarea id="draft-note" value={note} onChange={e => { setNote(e.target.value); access?.setDraftDirty(true); }}/>
        <LiveSaveButton pending={status === 'pending'} uncertain={status === 'uncertain'}>Save draft</LiveSaveButton>
        <button type="button" id="refresh" onClick={() => {
          setSubmitted(false); setErrors([{field_id:'draft-name',message:'Refresh failed'}]); setStatus('unavailable');
        }}>Refresh</button>
        <button type="button" onClick={() => { setSubmitted(false); setErrors([]); setStatus('empty'); }}>Clear feedback</button>
        <button type="button" onClick={() => {setSubmitted(false); setErrors([{field_id:'outside-draft',message:'Unrelated error'}]);}}>Foreign field error</button>
        <button type="button" onClick={() => setStatus('pending')}>Start pending</button>
        <button type="button" onClick={() => setStatus('uncertain')}>Uncertain result</button>
        <LiveFeedback status={status} onRetry={() => setStatus('loading')}/>
      </form></>;
    }
    const mode = new URLSearchParams(location.search).get('mode');
    const positive = contracts['CON-08'].positive.payload;
    const invalid = {...positive, unexpected_field:true};
    window.rs40Probe = { ...fixture, positive: decodeStaffSession(positive), negative: decodeStaffSession(invalid),
      enumNegative: decodeStaffSession({...positive, status:'not-a-valid-enum'}) };
    const root = document.getElementById('root');
    createRoot(root).render(mode === 'invalid-role' ?
      <LiveShell restaurant="r-demo" role="admin"><p>Protected content</p></LiveShell> :
      mode === 'guest' ? <LiveShell restaurant="r-demo" role="guest"><Draft/></LiveShell> :
      mode === 'bad-form' ? <FormErrors {...contracts['CON-40'].positive.payload} unexpected_field={true}/> :
      <StaffSessionController signIn={<a href="/staff/sign-in">Staff sign-in</a>}><Draft/></StaffSessionController>);
  `;
  const result = await build({
    configFile: false, define: { 'process.env.NODE_ENV': JSON.stringify('production') },
    resolve: { alias: { '@clerk/nextjs': resolve(process.cwd(), 'e2e/fixtures/staff-clerk-harness-sdk.tsx') } },
    plugins: [{ name: 'rs40-runner-only', resolveId(id) { if (id === entry) return entry; }, load(id) { if (id === entry) return source; } }],
    build: { write: false, minify: false, lib: { entry, name: 'RS40Harness', formats: ['iife'] } },
  });
  const chunks = (Array.isArray(result) ? result : [result]).flatMap(value =>
    'output' in value ? value.output.filter(item => item.type === 'chunk') : []);
  if (chunks.length !== 1 || chunks[0].type !== 'chunk') throw new Error('Expected one isolated browser bundle');
  bundle = chunks[0].code;
});

const roles = [
  { restaurant_id: 'r-demo', role: 'owner', version: 1 },
  { restaurant_id: 'r-staff', role: 'order_staff', version: 1 },
  { restaurant_id: 'r-cashier', role: 'cashier', version: 1 },
];

async function mount(page: Page, mode = '', memberships: unknown = roles) {
  await page.route('**/rs40-isolated*', route => route.fulfill({
    contentType: 'text/html', body: '<!doctype html><html lang="en" data-theme="light"><head><meta charset="utf-8"></head><body><header class="root-appearance live-theme-header">Legacy appearance</header><main id="root"></main></body></html>',
  }));
  await page.route('**/api/orderly/live/staff/memberships', route => route.fulfill({ json: { memberships } }));
  await page.goto('/rs40-isolated' + (mode ? '?mode=' + mode : ''));
  await page.addStyleTag({ content: readFileSync(resolve(process.cwd(), 'app/globals.css'), 'utf8') });
  await page.addScriptTag({ content: bundle });
}

async function choose(page: Page, name = 'r-demo (Owner)') {
  await page.getByRole('button', { name }).click();
  await expect(page.getByRole('textbox', { name: 'Draft name' })).toBeVisible();
}

async function navNames(page: Page) {
  return page.getByRole('navigation', { name: 'Restaurant workspace' }).getByRole('link').allTextContents();
}

test('owner navigation is identical at narrow/wide widths and keyboard zoom, with one theme control', async ({ page }) => {
  await mount(page);
  await choose(page);
  const nav = page.getByRole('navigation', { name: 'Restaurant workspace' });
  const names = ['Overview', 'Orders', 'Menu', 'Marketing', 'Settings'];
  await expect(nav.getByRole('link',{name:'Settings'})).toHaveAttribute('href','/staff/r-demo/settings');
  for (const [width, zoom] of [[1280,100], [375,100], [640,100], [320,100], [1280,200], [1280,400]]) {
    await page.setViewportSize({ width, height: 900 });
    await page.evaluate(value => { document.documentElement.style.fontSize = value + '%'; }, zoom);
    expect(await navNames(page)).toEqual(names);
    const theme = page.getByRole('button', { name: /^Switch to .* mode$/ });
    await expect(theme).toHaveCount(1);
    await expect(page.locator('.root-appearance')).toBeHidden();
    // Real sequential Tab traversal, including when the navigation wraps.
    await theme.focus();
    for (const label of names) {
      await page.keyboard.press('Tab');
      const link = nav.getByRole('link', { name: label });
      await expect(link).toBeFocused();
      const box = await link.boundingBox();
      expect(box).not.toBeNull();
      expect(box!.height).toBeGreaterThanOrEqual(44);
      expect(box!.width).toBeGreaterThanOrEqual(44);
      expect(box!.x).toBeGreaterThanOrEqual(0);
      expect(box!.x + box!.width).toBeLessThanOrEqual(width + 1);
    }
    await page.keyboard.press('Tab');
    await expect(page.getByRole('textbox', { name: 'Unrelated field' })).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(page.getByRole('textbox', { name: 'Draft name' })).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(page.getByRole('textbox', { name: 'Draft note' })).toBeFocused();
  }
});

test('role restrictions, current section, theme and navigation keep task state; sign-out removes it', async ({ page }) => {
  await mount(page);
  await choose(page);
  const draft = page.getByRole('textbox', { name: 'Draft name' });
  await draft.fill('unsaved');
  await draft.evaluate(el => el.setAttribute('data-same-node', 'true'));
  const nav = page.getByRole('navigation', { name: 'Restaurant workspace' });
  await nav.getByRole('link', { name: 'Marketing' }).focus();
  await page.keyboard.press('Enter');
  await expect(nav.getByRole('link', { name: 'Marketing' })).toHaveAttribute('aria-current', 'page');
  await expect(page.getByRole('region', { name: 'Marketing' }).getByText('This workspace is not available yet.')).toBeVisible();
  await nav.getByRole('link', { name: 'Overview' }).click();
  await expect(draft).toHaveValue('unsaved');
  await draft.focus();
  await page.evaluate(() => document.querySelector<HTMLButtonElement>('.live-role-shell .live-theme-toggle')?.click());
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(draft).toBeFocused();
  await expect(draft).toHaveAttribute('data-same-node', 'true');
  await expect(draft).toHaveValue('unsaved');
  await page.getByRole('button', { name: 'r-staff (Order staff)' }).click();
  await page.getByRole('button', { name: 'Discard changes and switch' }).click();
  expect(await navNames(page)).toEqual(['Orders','Menu']);
  await expect(draft).toHaveValue('');
  await choose(page, 'r-cashier (Cashier)');
  expect(await navNames(page)).toEqual(['Orders']);
  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page.getByRole('link', { name: 'Staff sign-in' })).toBeVisible();
  await expect(nav).toHaveCount(0);
  await expect(draft).toHaveCount(0);
  expect(await page.evaluate(() => Object.values(localStorage).join('').includes('synthetic-fresh'))).toBe(false);
});

test('explicit form failure focuses and describes fields, refresh announces without stealing focus', async ({ page }) => {
  await mount(page);
  await choose(page);
  const name = page.getByRole('textbox', { name: 'Draft name' });
  const note = page.getByRole('textbox', { name: 'Draft note' });
  await name.fill('keep name');
  await note.fill('keep note');
  await page.getByRole('button', { name: 'Save draft' }).click();
  const summary = page.getByRole('region', { name: 'Check the following fields' });
  await expect(summary).toBeFocused();
  await expect(name).toHaveAccessibleDescription('Keep your existing draft. Check name');
  await expect(note).toHaveAccessibleDescription('Check note');
  await page.keyboard.press('Tab');
  await expect(summary.getByRole('link', { name: 'Check name' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(name).toBeFocused();
  await page.evaluate(() => document.getElementById('refresh')?.click());
  await expect(name).toBeFocused();
  await expect(page.getByRole('region', { name: 'Unable to complete the update' })).toContainText('Refresh failed');
  await expect(page.locator('[aria-live=polite]')).toContainText('Refresh failed');
  await expect(name).toHaveAccessibleDescription('Keep your existing draft. Refresh failed');
  await expect(note).not.toHaveAttribute('aria-describedby', /./);
  await expect(name).toHaveValue('keep name');
  await expect(note).toHaveValue('keep note');
  await page.getByRole('button', { name: 'Foreign field error' }).click();
  await page.getByRole('link', { name: 'Unrelated error' }).click();
  await expect(page.getByRole('textbox', { name: 'Unrelated field' })).not.toBeFocused();
  await expect(page.getByRole('textbox', { name: 'Unrelated field' })).not.toHaveAttribute('aria-describedby', /./);
  await page.getByRole('button', { name: 'Clear feedback' }).click();
  await expect(name).toHaveAccessibleDescription('Keep your existing draft.');
  await page.getByRole('button', { name: 'Save draft' }).click();
  await expect(summary).toBeFocused();
});

test('loading, unavailable retry, empty, pending and uncertainty remain distinct', async ({ page }) => {
  await mount(page);
  await choose(page);
  await expect(page.getByText('Loading…', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Refresh' }).click();
  await expect(page.getByText('Unable to load. Please try again.')).toBeVisible();
  await page.getByRole('button', { name: 'Retry' }).click();
  await expect(page.getByText('Loading…', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Clear feedback' }).click();
  await expect(page.getByText('No results.')).toBeVisible();
  await page.getByRole('button', { name: 'Start pending' }).click();
  await expect(page.getByRole('button', { name: 'Saving…' })).toBeDisabled();
  await expect(page.getByRole('textbox', { name: 'Draft name' })).toBeEnabled();
  await page.getByRole('button', { name: 'Uncertain result' }).click();
  await expect(page.getByText('The result is uncertain. Check the original action before retrying.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Check original action' })).toBeDisabled();
});

test('invalid membership role, empty membership and unknown shell role fail closed', async ({ page }) => {
  await mount(page, '', [{ restaurant_id: 'r-demo', role: 'admin', version: 1 }]);
  await expect(page.getByText('Staff access is unavailable. Please try again.')).toBeVisible();
  await expect(page.getByRole('navigation', { name: 'Restaurant workspace' })).toHaveCount(0);
  await mount(page, '', []);
  await expect(page.getByText(/no active restaurant memberships/)).toBeVisible();
  await expect(page.getByRole('textbox', { name: 'Draft name' })).toHaveCount(0);
  await mount(page, 'invalid-role');
  await expect(page.getByRole('link', { name: 'Staff sign-in' })).toBeVisible();
  await expect(page.getByText('Protected content')).toHaveCount(0);
});

test('shared schema-v1 fixture conformance and guest shell never exposes staff navigation', async ({ page }) => {
  for (const key of ['CON-08', 'CON-39', 'CON-40']) {
    expect(contracts[key]).toMatchObject({ contract: key, schema_version: 1, synthetic: true, live_provider_verified: false });
    expect(contracts[key].negative[0]).toMatchObject({ expected_status: 422, code: 'invalid_input' });
  }
  await mount(page, 'guest');
  await expect(page.getByRole('textbox', { name: 'Draft name' })).toBeVisible();
  await expect(page.getByRole('navigation', { name: 'Restaurant workspace' })).toHaveCount(0);
  expect(await page.evaluate(() => {
    const probe = (window as unknown as { rs40Probe: { positive: unknown; negative: unknown; enumNegative: unknown } }).rs40Probe;
    return { positive: probe.positive, negative: probe.negative, enumNegative: probe.enumNegative };
  })).toEqual({ positive: contracts['CON-08'].positive.payload, negative: null, enumNegative: null });
  await mount(page, 'bad-form');
  await expect(page.getByText('Unable to display validation feedback.')).toBeVisible();
});

test('real staff route remains unavailable without configured Clerk, with one accessible theme button', async ({ page }) => {
  // CI intentionally supplies no Clerk keys. Never exercise real sign-in.
  if (process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY) throw new Error('RS-40 test requires isolated Clerk-disabled environment');
  await page.goto('/staff/sign-in');
  await expect(page.getByText('Staff sign-in is unavailable.')).toBeVisible();
  await expect(page.getByRole('button', { name: /^Switch to .* mode$/ })).toHaveCount(1);
  await expect(page.getByRole('navigation', { name: 'Restaurant workspace' })).toHaveCount(0);
});
