import { ClerkProvider } from '@clerk/nextjs';
import type { ReactNode } from 'react';
import { LiveHeader } from '../components/LiveShell';

const staffSignInUrl = '/staff/sign-in';

export default function StaffLayout({ children }: { children: ReactNode }) {
  const publishableKey = process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY;
  const encodedHost = /^pk_(?:test|live)_([A-Za-z0-9+/=_-]+)$/.exec(publishableKey ?? '')?.[1];
  const decodedHost = encodedHost ? Buffer.from(encodedHost, 'base64').toString('utf8') : '';
  if (!publishableKey || !/^(?:[a-z0-9-]+\.)+[a-z0-9-]+\$$/i.test(decodedHost)) {
    return (
      <main className="live-task-screen live-role-shell">
        <LiveHeader title="Restaurant staff" />
        <div className="live-shell-content">
          <h1>Restaurant staff</h1>
          <p role="status" className="live-status-error">Staff sign-in is unavailable.</p>
        </div>
      </main>
    );
  }

  return (
    <ClerkProvider
      publishableKey={publishableKey}
      signInUrl={staffSignInUrl}
      signInForceRedirectUrl={staffSignInUrl}
      afterSignOutUrl={staffSignInUrl}
      allowedRedirectOrigins={[]}
      telemetry={{ disabled: true }}
    >
      {children}
    </ClerkProvider>
  );
}
