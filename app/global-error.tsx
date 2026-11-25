'use client';

import type { CSSProperties } from 'react';
import { useEffect } from 'react';
import { logoSrc } from '@/lib/logo';
import './fonts.css';

/*
 * The last resort: the language's layout itself failed, so this replaces it and brings its own document. It stays minimal and
 * self-contained: no stylesheet but the @font-face rules (the page's fonts, with plain serif and sans fallbacks if even those
 * fail), style attributes only (no <style> element or inline script, for the Content-Security-Policy), no copy from the
 * dictionaries (the layout that loads them is what failed), and both languages, since the page's language is unknown here.
 * Test it in development at /en/dev-error?scope=global.
 */

const bg = '#1F0D17';
const text = '#F4E6DF';
const muted = '#BBA8B0';
const accent = '#E1939C';
const display = "'Fraunces', 'Vollkorn', Georgia, 'Times New Roman', serif";
const body = "'Sofia Sans', system-ui, -apple-system, 'Segoe UI', sans-serif";

const s = {
  body: { margin: 0, minHeight: '100vh', background: bg, color: text, font: `400 18px/1.55 ${body}`, WebkitFontSmoothing: 'antialiased' },
  main: {
    boxSizing: 'border-box',
    display: 'grid',
    alignContent: 'center',
    gap: 20,
    minHeight: '100vh',
    maxWidth: 880,
    margin: '0 auto',
    padding: 'clamp(40px, 8vw, 96px) clamp(20px, 5vw, 72px)',
  },
  brand: { display: 'block', margin: '0 0 clamp(16px, 4vw, 40px)' },
  h1: { margin: 0, font: `900 clamp(48px, 9vw, 112px)/.95 ${display}`, letterSpacing: '-.01em' },
  bg: { margin: 0, font: `italic 900 clamp(26px, 4vw, 40px)/1.1 ${display}`, color: muted },
  p: { margin: 0, maxWidth: '42ch', color: muted },
  actions: { display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '8px 32px', marginTop: 12 },
  button: {
    minHeight: 56,
    padding: '0 32px',
    border: 0,
    borderRadius: 5,
    background: accent,
    color: bg,
    font: `600 17px/1 ${body}`,
    cursor: 'pointer',
  },
  link: { padding: '10px 0', color: text, fontWeight: 500, textUnderlineOffset: 7 },
  // The standard Cyrillic letterforms the whole site uses: Sofia Sans keeps them behind its Russian locl, and Vollkorn falls back
  // to them without a Bulgarian one (see the Bulgarian notes in app/globals.css)
  cyrillic: { fontLanguageOverride: '"RUS"' },
} satisfies Record<string, CSSProperties>;

export default function GlobalError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <html lang="en-GB">
      <body style={s.body}>
        <title>Something went wrong | Pops and Love</title>
        <meta name="robots" content="noindex, follow" />
        <main style={s.main}>
          {/* The logo (scripts/logo.mjs), a static file: this page stands in for the whole layout, so it loads nothing else */}
          {/* eslint-disable-next-line @next/next/no-img-element -- no next/image outside the layout's tree */}
          <img src={logoSrc(280)} width={134} height={56} alt="Pops and Love" style={s.brand} />
          <h1 style={s.h1}>
            Something
            <br />
            <em>went wrong.</em>
          </h1>
          <p style={{ ...s.bg, ...s.cyrillic }} lang="bg">
            Нещо се обърка.
          </p>
          <p style={s.p}>
            A hiccup on our side, not yours. Try again in a moment.{' '}
            <span lang="bg" style={s.cyrillic}>Проблемът е при нас, не при теб. Опитай пак след малко.</span>
          </p>
          <p style={s.actions}>
            <button type="button" style={s.button} onClick={() => retry()}>
              Try again <span lang="bg" style={s.cyrillic}>· Опитай пак</span>
            </button>
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- a full load on purpose: the app around it has failed */}
            <a style={s.link} href="/">
              Home page <span lang="bg" style={s.cyrillic}>· Начална страница</span>
            </a>
          </p>
        </main>
      </body>
    </html>
  );
}
