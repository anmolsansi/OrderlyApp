'use client';

import { SignIn } from '@clerk/nextjs';
import { StaffSessionController, useStaffAccess, useStaffSession } from '../staff/_components/StaffSessionController';
import { createLiveApi } from '../../lib/live-api';
import type { LiveSettings, Result } from '../../lib/live-types';
import { useEffect, useState } from 'react';
import { LiveFeedback } from './LiveShell';

const api = createLiveApi();

/** The URL identifies the requested restaurant, not the staff authority. */
export function OwnerSettingsScreen({ restaurantId }: { restaurantId: string }) {
  return <main><StaffSessionController signIn={<SignIn routing="hash" withSignUp={false} />}>
    <OwnerSettings restaurantId={restaurantId} />
  </StaffSessionController></main>;
}

export function OwnerSettings({ restaurantId }: { restaurantId: string }) {
  const session = useStaffSession();
  const access = useStaffAccess();
  if (session.status !== 'ready' || !access || session.restaurantId !== restaurantId || session.role !== 'owner') {
    return <section aria-label="Owner settings"><h2>Owner settings</h2><p role="status">Access denied. Select this restaurant with an active owner membership.</p></section>;
  }
  return <SettingsRead key={restaurantId} restaurantId={restaurantId} getFreshAccess={access.getFreshAccess} />;
}

function SettingsRead({ restaurantId, getFreshAccess }: { restaurantId: string; getFreshAccess: NonNullable<ReturnType<typeof useStaffAccess>>['getFreshAccess'] }) {
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<{ attempt: number; value: Result<LiveSettings> } | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    void (async () => {
      try {
        const value = await api.getSettings(restaurantId, getFreshAccess, controller.signal);
        if (!controller.signal.aborted) setResult({ attempt, value });
      } catch {
        if (!controller.signal.aborted) setResult({ attempt, value: { ok: false, error: { code: 'invalid_request', message: 'Unable to load restaurant settings.', fields: [], kind: 'definitive' } } });
      }
    })();
    return () => controller.abort();
  }, [restaurantId, getFreshAccess, attempt]);

  const value = result?.attempt === attempt ? result.value : null;
  return <section aria-labelledby="owner-settings-heading">
    <h2 id="owner-settings-heading">Owner settings</h2>
    {value === null ? <LiveFeedback status="loading" message="Loading restaurant settings…" /> : !value.ok ?
      <LiveFeedback status="unavailable" message={value.error.message} onRetry={() => setAttempt(a => a + 1)} /> :
      <><h3>{value.data.name}</h3>
        <dl><dt>Brand label</dt><dd>{value.data.brandLabel}</dd><dt>Timezone</dt><dd>{value.data.timezone}</dd>
          <dt>Restaurant status</dt><dd>{value.data.isOpen ? 'Open' : 'Closed'}</dd>
          <dt>Ordering availability</dt><dd>{value.data.orderingEnabled ? 'Enabled' : 'Disabled'}</dd></dl>
      </>}
  </section>;
}
