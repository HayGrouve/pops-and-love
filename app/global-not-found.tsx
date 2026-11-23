import type { Metadata } from 'next';
import Link from 'next/link';
import { SITE_URL } from '@/lib/site';
import './fonts.css';
import './globals.css';

/* Unmatched URLs. The root layout lives under [locale], so this page brings its own document; it speaks both languages and
   points to both pages, styled like the close of the main page. */

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: '404 | Pops and Love',
};

export default function GlobalNotFound() {
  return (
    <html lang="en-GB">
      <body>
        <main className="close" style={{ minHeight: '100vh' }}>
          <h1 style={{ fontSize: 'clamp(64px, 11.7vw, 204px)' }}>404</h1>
          <p>
            This page doesn’t exist. <span lang="bg">Тази страница не съществува.</span>
          </p>
          <p className="close__links">
            <Link className="link" href="/en">
              Pops and Love
            </Link>
            <Link className="link" href="/bg" lang="bg">
              Към началото
            </Link>
          </p>
        </main>
      </body>
    </html>
  );
}
