/* eslint-disable @next/next/no-img-element -- a plain <img> with srcset, like the main page's photographs (components/Home.tsx) */
import type { CSSProperties, ReactNode } from 'react';
import type { Dictionary, FlavourId } from '@/dictionaries';
import { flavourLooks } from '@/lib/flavours';
import type { Locale } from '@/lib/i18n';

/*
 * The pages around the page: not found, something went wrong, offline. The site's own nav and footer (Header and Footer from
 * components/Home.tsx, rendered on the server by lib/status.tsx) around one screen that says what happened in the main page's
 * voice: a label, a two-line heading landing on its italic line, a sentence, a way on, and beside it a pop with a cream speech
 * bubble (the flavour guide's, in small). It renders from static copy only, so it works when whatever failed is gone, and it has
 * no hooks or browser APIs, so the error boundary (a client component) can use it too. Styles: "Edge pages" in app/globals.css.
 */

/** What a status page needs for one language: the skip link, the nav and footer (already rendered), the dictionary's status block */
export interface StatusChrome {
  locale: Locale;
  skip: string;
  header: ReactNode;
  footer: ReactNode;
  status: Dictionary['status'];
}

export type StatusKind = 'notFound' | 'error' | 'offline';

/** Each page's pop: the funfetti, dressed for a party that isn't here; the brownie (it stayed in too long); the oreo, waiting for
    its milk */
const pops: Record<StatusKind, FlavourId> = { notFound: 'funfetti', error: 'brownie', offline: 'oreo' };

type Vars = CSSProperties & Record<`--${string}`, string | number>;

export function StatusPage({ chrome, kind, actions }: { chrome: StatusChrome; kind: StatusKind; actions: ReactNode }) {
  const copy = chrome.status[kind];
  const pop = pops[kind];
  const look = flavourLooks[pop];
  return (
    <>
      <a className="skip" href="#main">
        {chrome.skip}
      </a>
      {chrome.header}
      <main id="main" className="status" data-status={kind}>
        <div className="status__copy">
          <p className="status__label">{copy.label}</p>
          <h1>
            <span>{copy.heading[0]}</span>{' '}
            <span>
              <em>{copy.heading[1]}</em>
            </span>
          </h1>
          <p className="status__body">{copy.body}</p>
          <p className="status__cta">{actions}</p>
        </div>
        {/* Decoration: the heading says it all */}
        <div className="status__art" aria-hidden="true" style={{ '--t': look.tick, '--sat': look.sat ?? 1 } as Vars}>
          <p className={copy.say ? 'status__say' : 'status__say status__say--dots'}>
            {copy.say ?? (
              <>
                <i />
                <i />
                <i />
              </>
            )}
          </p>
          <img
            className="status__pop"
            src={`/img/pop-15-flavour-${pop}-400.webp`}
            srcSet={`/img/pop-15-flavour-${pop}-400.webp 400w, /img/pop-15-flavour-${pop}-cut.webp 700w`}
            sizes="(max-width: 767px) 40vw, min(27vw, 460px)"
            width={700}
            height={900}
            decoding="async"
            alt=""
          />
        </div>
      </main>
      {chrome.footer}
    </>
  );
}
