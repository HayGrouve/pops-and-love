/* eslint-disable @next/next/no-img-element -- a plain <img> with srcset, like the main page's photographs (components/Home.tsx) */
import type { CSSProperties, ReactNode } from 'react';
import type { Dictionary, FlavourId } from '@/dictionaries';
import { flavourLooks } from '@/lib/flavours';
import { otherLocale, type Locale } from '@/lib/i18n';
import { Flag } from './Flag';

/*
 * The pages around the page: not found, something went wrong, offline. The site's nav and footer around one screen that says what
 * happened in the main page's voice: a label, a two-line heading landing on its italic line, a sentence, a way on, and beside it a
 * pop with a cream speech bubble (the flavour guide's, in small). It renders from static copy only, so it works when whatever
 * failed is gone, and it has no hooks or browser APIs, so the error boundary (a client component) can use it too.
 * Its links go to the home page's sections, not to #ids on this page. Styles: "Edge pages" at the end of app/globals.css.
 */

/** The words a status page needs, for one language: the nav's and footer's, and the status block of the dictionary */
export interface StatusChrome {
  locale: Locale;
  skip: string;
  nav: Pick<Dictionary['nav'], 'aria' | 'flavours' | 'how' | 'cta' | 'ctaShort'>;
  /** The switcher's accessible name, in the other language ("English (EN)" on the Bulgarian page) */
  switchTo: string;
  footerNavAria: string;
  status: Dictionary['status'];
}

export type StatusKind = 'notFound' | 'error' | 'offline';

/** Each page's pop: the raspberry who is lost too, the lemon (it went sour), the blueberry who waits, typing */
const pops: Record<StatusKind, FlavourId> = { notFound: 'raspberry', error: 'lemon', offline: 'blueberry' };

const YEAR = new Date().getFullYear();

type Vars = CSSProperties & Record<`--${string}`, string | number>;

export function StatusPage({ chrome, kind, actions }: { chrome: StatusChrome; kind: StatusKind; actions: ReactNode }) {
  const { locale, nav } = chrome;
  const copy = chrome.status[kind];
  const other = otherLocale(locale);
  const home = `/${locale}`;
  const pop = pops[kind];
  const look = flavourLooks[pop];
  return (
    <>
      <a className="skip" href="#main">
        {chrome.skip}
      </a>
      <header>
        <nav className="nav" aria-label={nav.aria}>
          <a className="nav__brand" href={home} translate="no" lang="en">
            <span>
              Pops <em>and</em> Love
            </span>
          </a>
          <a className="nav__link" href={`${home}#flavours`}>
            {nav.flavours}
          </a>
          <a className="nav__link" href={`${home}#how`}>
            {nav.how}
          </a>
          <a className="lang" href={`/${other}`} hrefLang={other} lang={other} aria-label={chrome.switchTo}>
            <Flag locale={other} />
            <span className="lang__code">{other.toUpperCase()}</span>
          </a>
          <a className="btn btn--line" href={`${home}#order`}>
            {nav.ctaShort ? (
              <>
                <span className="cta-long">{nav.cta}</span>
                <span className="cta-short">{nav.ctaShort}</span>
              </>
            ) : (
              nav.cta
            )}
          </a>
        </nav>
      </header>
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
            src={`/img/pop-06-flavour-${pop}-400.webp`}
            srcSet={`/img/pop-06-flavour-${pop}-400.webp 400w, /img/pop-flavour-${pop}-cut.webp 700w`}
            sizes="(max-width: 767px) 44vw, min(24vw, 400px)"
            width={700}
            height={900}
            decoding="async"
            alt=""
          />
        </div>
      </main>
      <footer className="footer">
        <div className="footer__row">
          <p>
            {`© ${YEAR} `}
            <span translate="no" lang="en">
              {'Pops and Love'}
            </span>
          </p>
          <nav aria-label={chrome.footerNavAria}>
            <a href={`${home}#flavours`}>{nav.flavours}</a>
            <a href={`${home}#how`}>{nav.how}</a>
          </nav>
        </div>
        <p className="footer__mark" translate="no" lang="en" aria-hidden="true">
          Pops <em>and</em> Love
        </p>
      </footer>
    </>
  );
}
