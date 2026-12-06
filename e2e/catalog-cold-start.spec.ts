import { expect, test, type Page } from '@playwright/test';

const sampleRestaurant = {
  id: 'cold-start-kitchen',
  name: 'Cold Start Kitchen',
  cuisine: 'Bistro',
  rating: 4.8,
  delivery_minutes: '20–30 min',
  delivery_fee_cents: 199,
  image_emoji: '🥘',
  is_open: true,
  tags: ['Bistro'],
  menu: [{
    id: 'warm-bowl',
    name: 'Warm Harvest Bowl',
    description: 'Loaded from backend catalog after wake-up.',
    price_cents: 1450,
    image_emoji: '🥘',
    popular: true,
    available: true,
    modifier_groups: [{
      id: 'size',
      name: 'Size',
      type: 'single',
      required: true,
      min_selected: 1,
      max_selected: 1,
      default_option_id: 'regular',
      options: [
        { id: 'regular', name: 'Regular', price_delta_cents: 0, available: true },
      ],
    }],
  }],
};

async function mockGuestSupportRoutes(page: Page) {
  await page.route('**/api/orderly/session', route => route.fulfill({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify({ schema_version: 1, expires_at: '2030-01-31T00:00:00Z' }),
  }));
  await page.route('**/api/orderly/cart', route => route.fulfill({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify({ schema_version: 1, revision: 0, items: [] }),
  }));
}

test.describe('guest catalog cold-start recovery in browser', () => {
  test('shows waking notice after 3s on slow response then renders backend catalog once', async ({ page }) => {
    await mockGuestSupportRoutes(page);
    let completedResponses = 0;
    let releaseCatalog!: () => void;
    const catalogGate = new Promise<void>(resolve => { releaseCatalog = resolve; });

    await page.route('**/api/orderly/restaurants', async route => {
      await catalogGate;
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify([sampleRestaurant]),
      }).catch(() => undefined);
    });
    page.on('requestfinished', req => {
      if (new URL(req.url()).pathname === '/api/orderly/restaurants') {
        completedResponses += 1;
      }
    });

    await page.goto('/restaurants');
    await expect(page.getByRole('heading', { name: 'Waking catalog service…' })).toBeVisible({ timeout: 8_000 });
    await expect(page.getByText('Brooklyn Basil Works')).toHaveCount(0);

    releaseCatalog();
    await expect(page.getByRole('heading', { name: 'Cold Start Kitchen' })).toBeVisible({ timeout: 10_000 });
    expect(completedResponses).toBe(1);
  });

  test('recovers automatically from a transient 502 cold-start failure without fake data', async ({ page }) => {
    await mockGuestSupportRoutes(page);
    const statuses: number[] = [];
    page.on('response', res => {
      if (new URL(res.url()).pathname === '/api/orderly/restaurants') {
        statuses.push(res.status());
      }
    });

    await page.route('**/api/orderly/restaurants', async route => {
      await new Promise(resolve => setTimeout(resolve, 100));
      const alreadyFailed = statuses.includes(502);
      await route.fulfill({
        status: alreadyFailed ? 200 : 502,
        contentType: 'application/json',
        body: JSON.stringify(alreadyFailed ? [sampleRestaurant] : { error: { code: 'bad_gateway', message: 'Backend booting' } }),
      }).catch(() => undefined);
    });

    await page.goto('/restaurants');
    await expect(page.getByRole('heading', { name: 'Cold Start Kitchen' })).toBeVisible({ timeout: 10_000 });
    expect(statuses).toEqual([502, 200]);
  });

  test('aborts in-flight catalog loading cleanly when user navigates away mid-load', async ({ page }) => {
    await mockGuestSupportRoutes(page);
    const pageErrors: string[] = [];
    page.on('pageerror', err => pageErrors.push(err.message));

    let releaseCatalog!: () => void;
    const delayed = new Promise<void>(resolve => { releaseCatalog = resolve; });

    await page.route('**/api/orderly/restaurants', async route => {
      await Promise.race([delayed, new Promise(resolve => setTimeout(resolve, 6_000))]);
      await route.abort('aborted').catch(() => undefined);
    });

    await page.goto('/restaurants');
    await expect(page.getByRole('status')).toBeVisible();

    await page.getByRole('link', { name: /cart/i }).first().click();
    await expect(page).toHaveURL(/\/cart$/);
    releaseCatalog();

    await expect(page.getByText('Waking catalog service…')).toHaveCount(0);
    expect(pageErrors).toEqual([]);
  });

  test('fails closed with Retry UI and zero fake restaurants on 503 storage_unavailable', async ({ page }) => {
    await mockGuestSupportRoutes(page);
    let requests = 0;

    await page.route('**/api/orderly/restaurants', async route => {
      requests += 1;
      await route.fulfill({
        status: 503,
        contentType: 'application/json',
        body: JSON.stringify({ error: { code: 'storage_unavailable', message: 'Try later' } }),
      });
    });

    await page.goto('/restaurants');
    const retryButton = page.getByRole('button', { name: /retry/i });
    await expect(retryButton).toBeVisible({ timeout: 8_000 });
    await expect(page.getByText('Cold Start Kitchen')).toHaveCount(0);
    await expect(page.getByText('Brooklyn Basil Works')).toHaveCount(0);

    const beforeManualRetry = requests;
    await retryButton.click();
    await expect(retryButton).toBeVisible({ timeout: 8_000 });
    expect(requests).toBe(beforeManualRetry + 1);
  });

  test('keeps guest catalog independent of Clerk while staff sign-in stays unavailable when Clerk fails', async ({ page }) => {
    await mockGuestSupportRoutes(page);
    await page.route('**/*clerk*', route => route.abort());
    await page.route('**/api/orderly/restaurants', route => route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify([sampleRestaurant]),
    }));

    await page.goto('/restaurants');
    await expect(page.getByRole('heading', { name: 'Cold Start Kitchen' })).toBeVisible({ timeout: 8_000 });

    await page.goto('/staff/sign-in');
    await expect(page.getByText('Staff sign-in is unavailable.')).toBeVisible({ timeout: 15_000 });
  });
});
