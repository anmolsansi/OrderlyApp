'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { StaffRole, StaffSelectionView } from '../../../lib/staff-session';
import { LiveShell } from '../../components/LiveShell';

const roleLabel: Record<StaffRole, string> = {
  owner: 'Owner',
  order_staff: 'Order staff',
  cashier: 'Cashier',
};

type Props = {
  state: StaffSelectionView;
  onChoose: (restaurantId: string, discardConfirmed: boolean) => void;
  onRetry: () => void;
  onSignOut: () => void;
  signedIn?: boolean;
  signIn: ReactNode;
  workspace: ReactNode;
  settingsRoute?: boolean;
  requestedDenied?: boolean;
};

/**
 * Presentation only. The controller supplies the result of the CON-06 read.
 */
export function StaffSelectionPanel(props: Props) {
  return <StaffSelectionPanelContent key={props.state.generation} {...props} />;
}

function StaffSelectionPanelContent({ state, onChoose, onRetry, onSignOut, signedIn, signIn, workspace, settingsRoute, requestedDenied }: Props) {
  const [pending, setPending] = useState<{ restaurantId: string; scopeKey: number } | null>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const restoreFocus = useRef(false);
  const pendingSelection = state.view === 'workspace' && pending?.scopeKey === state.scopeKey &&
    state.memberships.some((row) => row.restaurant_id === pending.restaurantId) ? pending : null;

  useEffect(() => {
    if (pendingSelection) cancelRef.current?.focus();
    else if (restoreFocus.current) {
      restoreFocus.current = false;
      triggerRef.current?.focus();
    }
  }, [pendingSelection]);

  function choose(restaurantId: string, trigger: HTMLButtonElement) {
    if (restaurantId === state.restaurantId) return;
    if (state.dirty) {
      triggerRef.current = trigger;
      setPending({ restaurantId, scopeKey: state.scopeKey });
      return;
    }
    onChoose(restaurantId, false);
  }

  function cancelSwitch() {
    restoreFocus.current = true;
    setPending(null);
  }

  function confirmSwitch() {
    if (!pendingSelection) return;
    const restaurantId = pendingSelection.restaurantId;
    // The confirmation control unmounts; restore focus to the chosen restaurant.
    restoreFocus.current = true;
    setPending(null);
    onChoose(restaurantId, true);
  }

  const selecting = state.view === 'choose' || state.view === 'workspace';

  return (
    <section className="live-task-screen" aria-label="Staff workspace" style={{ padding: '1rem min(1rem, 4vw)' }}>
      <div className="live-panel" style={{ maxWidth: '48rem', margin: '0 auto', padding: '1rem min(1rem, 4vw)', borderRadius: '0.75rem' }}>
        <h1>Restaurant staff</h1>
        {state.view === 'loading' && <p role="status">Loading staff access…</p>}
        {state.view === 'signed_out' && <div><p>Sign in with your staff account.</p>{signIn}</div>}
        {state.view === 'unavailable' && (
          <div>
            <p role="status" className="live-status-error">Staff access is unavailable. Please try again.</p>
            <button className="live-primary-action" type="button" onClick={onRetry}>Retry</button>
          </div>
        )}
        {state.view === 'denied' && <p role="status">Access denied. Contact your restaurant owner.</p>}
        {requestedDenied && <p role="status">Access denied to the requested restaurant settings.</p>}
        {state.view === 'empty' && <p role="status">You have no active restaurant memberships. Contact your restaurant owner.</p>}
        {selecting && (
          <>
            <h2>Choose a restaurant</h2>
            <div role="group" aria-label="Allowed restaurants" style={{ display: 'grid', gap: '0.5rem' }}>
              {state.memberships.map((membership) => (
                <button key={membership.restaurant_id} type="button" className="live-primary-action"
                  aria-pressed={state.restaurantId === membership.restaurant_id}
                  disabled={Boolean(pendingSelection)}
                  onClick={(event) => choose(membership.restaurant_id, event.currentTarget)}>
                  {membership.restaurant_id} ({roleLabel[membership.role]})
                </button>
              ))}
            </div>
          </>
        )}
        {pendingSelection && (
          <div role="group" aria-label="Unsaved changes warning" style={{ padding: '0.75rem', marginBlock: '1rem' }}>
            <p className="live-status-warning">Switching restaurants will discard unsaved changes in this workspace. Unresolved saves remain protected.</p>
            <button ref={cancelRef} type="button" className="live-primary-action" onClick={cancelSwitch}>Keep editing</button>
            <button type="button" className="live-primary-action" onClick={confirmSwitch}>Discard changes and switch</button>
          </div>
        )}
        {state.view !== 'signed_out' && (state.view !== 'loading' || signedIn) && (
          <button type="button" className="live-primary-action" style={{ marginBlockStart: '1rem' }} onClick={onSignOut}>Sign out</button>
        )}
      </div>
      {state.view === 'workspace' && state.restaurantId !== null && state.activeRole !== null && (
        <div key={state.scopeKey}>
          <p role="status" aria-label="Selected restaurant workspace">{state.restaurantId} · {roleLabel[state.activeRole]}</p>
          <LiveShell restaurant={state.restaurantId} role={state.activeRole} settingsRoute={settingsRoute} dirty={state.dirty}>{workspace}</LiveShell>
        </div>
      )}
    </section>
  );
}
