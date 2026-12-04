'use client';

import { useStatusChrome } from '@/components/StatusChrome';
import { Icon } from '@/components/Icon';
import { StatusPage } from '@/components/StatusPage';

/* The same 404 page as app/global-not-found.tsx, for a notFound() thrown inside a page under /bg or /en (a page that shows the
   owners' answers before they are in, lib/fact-pages.ts). Unknown addresses never get here: they have no route, so Next answers
   with the global page, server-rendered. Next 16 renders this boundary in the browser (status 404), inside the layout, whose copy it reads
   (components/StatusChrome.tsx). The robots tag says noindex itself rather than trusting Next to add one (it does not on Vercel's
   global 404, see app/global-not-found.tsx); React puts it and the title in the head, where it outranks the layout's "index". */
export default function NotFound() {
  const chrome = useStatusChrome();
  const { status } = chrome;
  return (
    <>
      <title>{status.notFound.title}</title>
      <meta name="robots" content="noindex, follow" />
      <StatusPage
        chrome={chrome}
        kind="notFound"
        actions={
          <a className="btn" href={`/${chrome.locale}`}>
            <Icon name="arrow-left" />
            {status.home}
          </a>
        }
      />
    </>
  );
}
