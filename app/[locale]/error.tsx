'use client';

import { useEffect } from 'react';
import { useStatusChrome } from '@/components/StatusChrome';
import { Icon } from '@/components/Icon';
import { StatusPage } from '@/components/StatusPage';
import { DEV_GLOBAL_ERROR } from '@/lib/dev-error';

/* Something under /bg or /en failed to render. The layout above is still there (fonts, stylesheet, the page's language and its
   copy, components/StatusChrome.tsx), so this is the branded page; nothing here depends on what failed. "Try again" re-fetches and
   re-renders the segment (retry, Next 16.3+; reset would only re-render what the client already has). If the layout itself fails,
   app/global-error.tsx takes over. Not for search engines (noindex), whatever status the failure was sent with. Development only:
   /bg/dev-error and /en/dev-error throw on purpose (./dev-error/page.dev.tsx). */
export default function Error({ error, retry }: { error: unknown; retry: () => void }) {
  const chrome = useStatusChrome();
  const { status } = chrome;

  useEffect(() => {
    console.error(error);
  }, [error]);

  // Development only: ?scope=global on the test route passes its error on to app/global-error.tsx (gone from production builds)
  if (process.env.NODE_ENV === 'development' && error instanceof globalThis.Error && error.message === DEV_GLOBAL_ERROR) {
    throw error;
  }

  return (
    <>
      <title>{status.error.title}</title>
      <meta name="robots" content="noindex, follow" />
      <StatusPage
        chrome={chrome}
        kind="error"
        actions={
          <>
            <button className="btn" type="button" onClick={() => retry()}>
              <Icon name="retry" />
              {status.error.retry}
            </button>
            <a className="link" href={`/${chrome.locale}`}>
              <Icon name="arrow-left" />
              {status.home}
            </a>
          </>
        }
      />
    </>
  );
}
