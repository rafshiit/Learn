import { Suspense } from 'react';
import { LoginCard } from './login-card';

export const metadata = { title: 'Masuk · Keuanganku' };

export default function LoginPage() {
  return (
    <main className="grid min-h-screen place-items-center px-4">
      <Suspense>
        <LoginCard />
      </Suspense>
    </main>
  );
}
