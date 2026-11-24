'use client';

import type { ReactNode } from 'react';

/* The offline page's "Try again". The service worker shows that page in place of the one that could not load, at that page's own
   address, so trying again is a reload. Without scripts it is a plain link to the home page. */
export function RetryLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a
      className="btn"
      href={href}
      onClick={(e) => {
        if (e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        e.preventDefault();
        location.reload();
      }}
    >
      {children}
    </a>
  );
}
