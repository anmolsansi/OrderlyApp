'use client';

import { SignIn } from '@clerk/nextjs';
import { StaffSessionController } from '../_components/StaffSessionController';

export default function StaffSignInPage() {
  return (
    <main>
      <StaffSessionController signIn={<SignIn routing="hash" withSignUp={false} />} />
    </main>
  );
}
