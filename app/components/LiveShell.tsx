'use client';

import { useId, useState, type ReactNode, type ButtonHTMLAttributes } from 'react';
import type { StaffRole } from '../../lib/staff-session';
import { ThemeToggle } from './ThemeToggle';

type Section = 'Overview' | 'Orders' | 'Menu' | 'Marketing' | 'Settings';
type Role = StaffRole | 'guest';
const destinations: Record<StaffRole, readonly Section[]> = {
  owner: ['Overview', 'Orders', 'Menu', 'Marketing', 'Settings'],
  order_staff: ['Orders', 'Menu'],
  cashier: ['Orders'],
};
const roleNames: Record<Role, string> = { owner: 'Owner', order_staff: 'Order staff', cashier: 'Cashier', guest: 'Guest' };

export function LiveHeader({ title }: { title: string }) {
  return <header className="live-theme-header">
    <div className="live-theme-header-inner">
      <span className="live-theme-identity">{title}</span>
      <ThemeToggle />
    </div>
  </header>;
}

/** Presentation only: role/restaurant must come from the verified session, never URL or storage.
 * Protected actions and reads still require fresh CON-08 access and backend authorization.
 */
export function LiveShell({ restaurant, role, children, settingsRoute = false, dirty = false }: {
  dirty?:boolean;
  settingsRoute?: boolean;
  restaurant: string | null;
  role: Role | null;
  children: ReactNode;
}) {
  // A client-provided invalid discriminator is never treated as a privileged role.
  if (!restaurant?.trim() || !role || !Object.hasOwn(roleNames, role)) {
    return <section className="live-task-screen live-role-shell">
      <LiveHeader title="Restaurant staff" />
      <div className="live-shell-content">
        <h2>Staff access required</h2>
        <p>Sign in and select an allowed restaurant to continue.</p>
        <a className="live-shell-link" href="/staff/sign-in">Staff sign-in</a>
      </div>
    </section>;
  }
  return <RoleWorkspace key={JSON.stringify([restaurant, role])} restaurant={restaurant} role={role} settingsRoute={settingsRoute} dirty={dirty}>{children}</RoleWorkspace>;
}

function RoleWorkspace({ restaurant, role, children, settingsRoute, dirty }: { dirty:boolean; restaurant: string; role: Role; children: ReactNode; settingsRoute:boolean }) {
  const id = useId();
  const links = role === 'guest' ? [] : destinations[role];
  const contentSection = settingsRoute && role === 'owner' ? 'Settings' : links[0];
  const [selected, setSelected] = useState<Section | undefined>(contentSection);
  // Keep the task subtree mounted when moving between destinations. The owning
  // downstream routes supply actual screens; this shell never fakes their data.
  const home = selected === contentSection;
  return <section className="live-task-screen live-role-shell" aria-label={restaurant + ' workspace'}>
    <LiveHeader title={restaurant + ' · ' + roleNames[role]} />
    {links.length > 0 && <nav className="live-shell-nav" aria-label="Restaurant workspace">
      {links.map(section => <a key={section} className="live-shell-link" href={section === 'Settings' && !settingsRoute ? '/staff/'+encodeURIComponent(restaurant)+'/settings' : '#' + id + '-' + section.toLowerCase()}
        aria-current={selected === section ? 'page' : undefined}
        onClick={event => {
          // Same-document destination; native keyboard activation remains available.
          if (section === 'Settings' && !settingsRoute) {
            if (!event.altKey && !event.ctrlKey && !event.metaKey && !event.shiftKey && dirty && !window.confirm('Leave this workspace and discard unsaved drafts? Unresolved operations remain protected.')) event.preventDefault();
            return;
          }
          if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
          event.preventDefault();
          setSelected(section);
        }}>{section}</a>)}
    </nav>}
    <div className="live-shell-content">
      {links.map(section => <section key={section} id={id + '-' + section.toLowerCase()} hidden={selected !== section} aria-label={section}>
        <h2>{section}</h2>
        {section === contentSection ? children : <p>This workspace is not available yet.</p>}
      </section>)}
      {role === 'guest' && children}
      {!home && role !== 'guest' && <p className="live-muted">Return to {contentSection} to continue your previous task.</p>}
    </div>
  </section>;
}

type Feedback = 'loading' | 'unavailable' | 'empty' | 'pending' | 'uncertain';
/** Status is explicit, never inferred from a missing or failed response. */
export function LiveFeedback({ status, message, onRetry }: { status: Feedback; message?: string; onRetry?: () => void }) {
  const defaults: Record<Feedback, string> = {
    loading: 'Loading…', unavailable: 'Unable to load. Please try again.',
    empty: 'No results.', pending: 'Saving…', uncertain: 'The result is uncertain. Check the original action before retrying.',
  };
  return <div>
    <p role="status" className={status === 'unavailable' ? 'live-status-error' : status === 'uncertain' ? 'live-status-warning' : 'live-status-pending'}>
      {message ?? defaults[status]}
    </p>
    {status === 'unavailable' && onRetry && <button type="button" className="live-primary-action" onClick={onRetry}>Retry</button>}
  </div>;
}

/** Disables only the invoking action, never clears form state or reports success. */
export function LiveSaveButton({ pending, uncertain = false, children, disabled, ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { pending: boolean; uncertain?: boolean }) {
  return <button {...props} type={props.type ?? 'submit'} className="live-primary-action" disabled={disabled || pending || uncertain}>
    {uncertain ? 'Check original action' : pending ? 'Saving…' : children}
  </button>;
}
