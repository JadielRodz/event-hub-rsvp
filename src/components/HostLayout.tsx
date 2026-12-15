import type { ReactNode } from 'react';
import { AppNav } from './AppNav';

export function HostLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <AppNav />
      <main className="main-content">{children}</main>
    </>
  );
}
