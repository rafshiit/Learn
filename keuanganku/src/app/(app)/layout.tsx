import { Suspense } from 'react';
import { AppShell } from '@/components/app-shell';

// Seluruh area aplikasi bergantung pada sesi & tanggal hari ini → dirender saat request (di dalam Suspense).
export default function AppLayout({ children }: LayoutProps<'/'>) {
  return (
    <Suspense fallback={<div className="grid min-h-screen place-items-center text-sub text-muted">Memuat…</div>}>
      <AppShell>{children}</AppShell>
    </Suspense>
  );
}
