/** Test-only entry: real controller and access hook with a synthetic SDK boundary. */
import { useLayoutEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { StaffSessionController, useStaffAccess } from '../../app/staff/_components/StaffSessionController';
import { fixture } from './staff-clerk-harness-sdk';

type Access = NonNullable<ReturnType<typeof useStaffAccess>>;
type Result = Awaited<ReturnType<Access['getFreshAccess']>>;
let current: Access | null = null;
const requests: { access: Access; result: Result | undefined }[] = [];
function start(access: Access | null) {
  if (!access) throw new Error('No selected workspace');
  const entry = { access, result: undefined as Result | undefined };
  requests.push(entry);
  void access.getFreshAccess().then((result) => { entry.result = result; });
  return requests.length - 1;
}
export const probe = {
  ...fixture,
  start: () => start(current),
  startOld: (index: number) => start(requests[index].access),
  result: (index: number) => {
    const result = requests[index]?.result;
    return result === undefined ? 'pending' : result === null ? null : {
      token: result.token, restaurantId: result.restaurantId, aborted: result.signal.aborted,
    };
  },
};
declare global { interface Window { rs08Probe: typeof probe } }
window.rs08Probe = probe;

function WorkspaceProbe() {
  const access = useStaffAccess();
  useLayoutEffect(() => {
    current = access;
    return () => { current = null; };
  }, [access]);
  return <p>Workspace access probe</p>;
}
const root = document.getElementById('staff-harness');
if (!root) throw new Error('Missing controller harness mount');
createRoot(root).render(<StaffSessionController signIn={<p>Synthetic signed out</p>}><WorkspaceProbe /></StaffSessionController>);
