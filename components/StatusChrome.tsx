'use client';

import { createContext, useContext, type ReactNode } from 'react';
import type { StatusChrome } from './StatusPage';

/* The status pages' words in the page's language, handed down by the layout (lib/status.ts). The error boundary and the not-found
   page render inside the layout but get no props from it; this is how they learn the language and its copy. */

const Context = createContext<StatusChrome | null>(null);

export function StatusChromeProvider({ value, children }: { value: StatusChrome; children: ReactNode }) {
  return <Context value={value}>{children}</Context>;
}

export function useStatusChrome(): StatusChrome {
  const value = useContext(Context);
  if (!value) throw new Error('useStatusChrome needs StatusChromeProvider (app/[locale]/layout.tsx)');
  return value;
}
