'use client';

import { ClerkDegraded, ClerkFailed, ClerkLoaded, ClerkLoading, useClerk, useSession } from '@clerk/nextjs';
import { createContext, useContext, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import {
  applyStaffSelectionLoad,
  chooseStaffRestaurant,
  failStaffMemberships,
  initialStaffSelection,
  loadStaffSelection,
  projectStaffSelection,
  resetStaffSelection,
  setStaffDraftDirty,
  staffSelectionView,
  type StaffSession,
} from '../../../lib/staff-session';
import { StaffSelectionPanel } from './StaffSelectionPanel';

const unavailableSession: StaffSession = { status: 'unavailable', token: null, restaurantId: null, role: null };
const loadingSession: StaffSession = { ...unavailableSession, status: 'loading' };
const signedOutSession: StaffSession = { ...unavailableSession, status: 'signed_out' };
const StaffSessionContext = createContext<StaffSession>(unavailableSession);
const StaffAccessContext = createContext<{
  getFreshAccess: () => Promise<{ token: string; restaurantId: string; signal: AbortSignal } | null>;
  setDraftDirty: (dirty: boolean) => void;
  actorId: string;
  invalidateAccess:()=>void;
} | null>(null);

export function useStaffSession(): StaffSession {
  return useContext(StaffSessionContext);
}

/** Use this for protected requests. Pass its signal to the request and check it before applying results. */
export function useStaffAccess() {
  return useContext(StaffAccessContext);
}

function StaffProviderStatus({ loading = false }: { loading?: boolean }) {
  const [timedOut, setTimedOut] = useState(false);
  useEffect(() => {
    if (!loading) return;
    const timeout = window.setTimeout(() => setTimedOut(true), 12_000);
    return () => window.clearTimeout(timeout);
  }, [loading]);

  return (
    <StaffSessionContext.Provider value={loading && !timedOut ? loadingSession : unavailableSession}>
      <section className="live-task-screen" aria-label="Staff sign-in">
        <h1>Restaurant staff</h1>
        {loading && !timedOut ? <p role="status">Loading staff access…</p> : (
          <>
            <p role="status" className="live-status-error">Staff sign-in is unavailable.</p>
            <button type="button" className="live-primary-action" onClick={() => window.location.reload()}>Retry</button>
          </>
        )}
      </section>
    </StaffSessionContext.Provider>
  );
}

export function StaffSessionController({ signIn, children, requestedRestaurant }: { signIn: ReactNode; children?: ReactNode; requestedRestaurant?: string }) {
  return (
    <>
      <ClerkLoading><StaffProviderStatus loading /></ClerkLoading>
      <ClerkFailed><StaffProviderStatus /></ClerkFailed>
      <ClerkDegraded><StaffProviderStatus /></ClerkDegraded>
      <ClerkLoaded><StaffIdentity signIn={signIn} requestedRestaurant={requestedRestaurant}>{children}</StaffIdentity></ClerkLoaded>
    </>
  );
}

function StaffIdentity({ signIn, children, requestedRestaurant }: { signIn: ReactNode; children?: ReactNode; requestedRestaurant?: string }) {
  const clerk = useClerk();
  const { isLoaded, isSignedIn, session } = useSession();
  const [logout, setLogout] = useState<'idle' | 'pending' | 'failed'>('idle');
  const logoutBlocked = useRef(false);

  async function signOut() {
    // Fence off token acquisition before Clerk performs asynchronous sign-out.
    logoutBlocked.current = true;
    setLogout('pending');
    try {
      await clerk.signOut();
      logoutBlocked.current = false;
      setLogout('idle');
    } catch {
      setLogout('failed');
    }
  }

  if (clerk.status !== 'ready') return null;
  if (logout === 'pending') return <p role="status">Signing out…</p>;
  if (logout === 'failed') {
    return (
      <div className="live-task-screen">
        <p role="status" className="live-status-error">Sign-out could not be completed.</p>
        <button type="button" className="live-primary-action" onClick={signOut}>Retry sign-out</button>
      </div>
    );
  }
  if (!isLoaded) return <StaffProviderStatus loading />;
  if (!isSignedIn) {
    return (
      <StaffSessionContext.Provider value={signedOutSession}>
        <StaffSelectionPanel
          state={staffSelectionView(resetStaffSelection(initialStaffSelection(), 'signed_out'))}
          onChoose={() => {}} onRetry={() => {}} onSignOut={() => {}}
          signIn={signIn} workspace={null}
        />
      </StaffSessionContext.Provider>
    );
  }

  const activeSession = session;
  const sessionId = activeSession.id;
  const userId = activeSession.user.id;
  async function getToken(signal: AbortSignal) {
    const isCurrent = () => !signal.aborted && !logoutBlocked.current && clerk.status === 'ready' &&
      clerk.session?.id === sessionId && clerk.session.user.id === userId &&
      clerk.session.status === 'active';
    if (!isCurrent()) return null;

    let timer: number | undefined;
    try {
      const token = await Promise.race([
        activeSession.getToken({ skipCache: true }),
        new Promise<null>((resolve) => { timer = window.setTimeout(() => resolve(null), 10_000); }),
      ]);
      return isCurrent() ? token : null;
    } catch {
      return null;
    } finally {
      window.clearTimeout(timer);
    }
  }

  return (
    <StaffSelection key={sessionId + ':' + userId} getToken={getToken} onSignOut={signOut} actorId={userId} requestedRestaurant={requestedRestaurant}>
      {children}
    </StaffSelection>
  );
}

type TokenLoader = (signal: AbortSignal) => Promise<string | null>;

function StaffSelection({ getToken, onSignOut, children, actorId, requestedRestaurant }: {
  actorId: string; requestedRestaurant?: string;
  getToken: TokenLoader;
  onSignOut: () => void;
  children: ReactNode;
}) {
  const [attempt, setAttempt] = useState(0);
  return (
    <StaffMembershipLoad key={attempt} getToken={getToken} actorId={actorId} requestedRestaurant={requestedRestaurant} autoSelectRequested={attempt===0} onSignOut={onSignOut} onRetry={() => setAttempt((value) => value + 1)}>
      {children}
    </StaffMembershipLoad>
  );
}

function StaffMembershipLoad({ getToken, onSignOut, onRetry, children, actorId, requestedRestaurant, autoSelectRequested }: {
  actorId: string; requestedRestaurant?: string;autoSelectRequested:boolean;
  getToken: TokenLoader;
  onSignOut: () => void;
  onRetry: () => void;
  children: ReactNode;
}) {
  const [initial] = useState(initialStaffSelection);
  const [state, setState] = useState(initial);
  const tokenLoader = useRef(getToken);
  useLayoutEffect(() => { tokenLoader.current = getToken; }, [getToken]);

  useLayoutEffect(() => {
    const controller = new AbortController();
    const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(15_000)]);
    void loadStaffSelection(initial, () => tokenLoader.current(signal), signal).then((completed) => {
      if (controller.signal.aborted) return;
      setState((current) => {
        const loaded=applyStaffSelectionLoad(current, completed ?? failStaffMemberships(initial, initial.generation, 'unavailable'));
        return autoSelectRequested && requestedRestaurant && loaded.view==='choose' ? chooseStaffRestaurant(loaded,requestedRestaurant) : loaded;
      });
    });
    return () => controller.abort();
  }, [initial, requestedRestaurant, autoSelectRequested]);

  const session = projectStaffSelection(state);
  return (
    <StaffSessionContext.Provider value={session}>
      <StaffSelectionPanel
        state={staffSelectionView(state)}
        onChoose={(id, discard) => {
          const next=chooseStaffRestaurant(state,id,discard);
          if(next===state) return;
          if(requestedRestaurant && id!==requestedRestaurant) window.location.assign('/staff/'+encodeURIComponent(id)+'/settings');
          else setState(next);
        }}
        settingsRoute={requestedRestaurant!==undefined}
        requestedDenied={requestedRestaurant!==undefined && ['choose','empty','workspace'].includes(state.view) && !state.memberships.some(row=>row.restaurant_id===requestedRestaurant&&row.role==='owner')}
        onRetry={onRetry} onSignOut={onSignOut} signedIn signIn={null}
        workspace={session.status === 'ready' ? (
          <StaffWorkspace restaurantId={session.restaurantId} actorId={actorId} getToken={getToken} onInvalidate={onRetry}
            setDraftDirty={(dirty) => setState((current) => setStaffDraftDirty(current, state.scopeKey, dirty))}>
            {children}
          </StaffWorkspace>
        ) : null}
      />
    </StaffSessionContext.Provider>
  );
}

function StaffWorkspace({ restaurantId, getToken, setDraftDirty, children, actorId, onInvalidate }: {
  actorId: string;onInvalidate:()=>void;
  restaurantId: string;
  getToken: TokenLoader;
  setDraftDirty: (dirty: boolean) => void;
  children: ReactNode;
}) {
  const scope = useRef<AbortController | null>(null);
  useLayoutEffect(() => {
    const controller = new AbortController();
    scope.current = controller;
    return () => {
      controller.abort();
      scope.current = null;
    };
  }, []);

  async function getFreshAccess() {
    const signal = scope.current?.signal;
    if (!signal || signal.aborted) return null;
    const token = await getToken(signal);
    return token && !signal.aborted ? { token, restaurantId, signal } : null;
  }

  return <StaffAccessContext.Provider value={{ getFreshAccess, setDraftDirty, actorId, invalidateAccess:()=>{scope.current?.abort();onInvalidate();} }}>{children}</StaffAccessContext.Provider>;
}
