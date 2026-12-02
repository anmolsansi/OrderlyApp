/** Runner-only Clerk SDK stand-in. Vite aliases it only for the controller harness. */
import { useSyncExternalStore, type ReactNode } from 'react';

type Session = {
  id: string;
  user: { id: string };
  status: 'active';
  getToken: (options: { skipCache: boolean }) => Promise<string | null>;
};
let calls: boolean[] = [];
let sequence = 0;
let hold = false;
let rejectNext = false;
let nullNext = false;
const pending: (() => void)[] = [];
const listeners = new Set<() => void>();
function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}
function createSession(id: string): Session {
  return {
    id, user: { id: 'user_' + id }, status: 'active',
    async getToken(options) {
      calls = [...calls, options.skipCache];
      const token = 'synthetic-fresh-' + (++sequence);
      if (rejectNext) { rejectNext = false; throw new Error('Synthetic provider failure'); }
      if (nullNext) { nullNext = false; return null; }
      if (hold) {
        hold = false;
        await new Promise<void>((resolve) => pending.push(resolve));
      }
      return token;
    },
  };
}
let session: Session | null = createSession('sessionA');
function snapshot() { return session; }
function setSession(next: Session | null) {
  session = next;
  for (const listener of listeners) listener();
}
const clerk = {
  status: 'ready',
  get session() { return session; },
  async signOut() { setSession(null); },
};
export function useClerk() { return clerk; }
export function useSession() {
  const current = useSyncExternalStore(subscribe, snapshot);
  return { isLoaded: true, isSignedIn: current !== null, session: current };
}
export function ClerkLoaded({ children }: { children: ReactNode }) { return children; }
export function ClerkLoading() { return null; }
export function ClerkFailed() { return null; }
export function ClerkDegraded() { return null; }

export const fixture = {
  calls: () => calls.slice(),
  holdNext: () => { hold = true; },
  rejectNext: () => { rejectNext = true; },
  nullNext: () => { nullNext = true; },
  release: () => { for (const resolve of pending.splice(0)) resolve(); },
  changeIdentity: () => setSession(createSession('sessionB')),
};
