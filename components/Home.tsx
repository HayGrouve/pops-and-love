/* eslint-disable @next/next/no-img-element -- the photographs keep the prototype's hand-tuned <picture>/srcset/sizes art direction
   (phone crops, a lit variant for stacked layouts, sizes measured against the layout); next/image would re-derive all of it. */
import type { CSSProperties } from 'react';
import { Fragment } from 'react';
import { preload } from 'react-dom';
import { flavourIds, getDictionary, type Dictionary } from '@/dictionaries';
import { flavourLooks } from '@/lib/flavours';
import { otherLocale, type Locale } from '@/lib/i18n';
import type { PagePath } from '@/lib/seo';
import { CONTACT } from '@/lib/site';
import { Flag } from './Flag';
import { Icon, type IconName } from './Icon';

/** The logo (scripts/logo.mjs): "Pops", the mascot and "Love", cut out of the owner's artwork, 2718×1136 at full size */
const LOGO_RATIO = 2718 / 1136;
const logoSrcSet = (widths: number[]) => widths.map((w) => `/img/logo-${w}.webp ${w}w`).join(', ');

/** The copyright year: the year of the build (the pages are static) */
const YEAR = new Date().getFullYear();

/** CSS custom properties in a style prop (the stagger index --i, a pop's resting pose) */
type Vars = CSSProperties & Record<`--${string}`, string | number>;

/** A heading set on fixed lines; the last line is the italic phrase that lands it */
function Lines({ lines }: { lines: string[] }) {
  const last = lines.length - 1;
  return lines.map((line, i) =>
    i < last ? (
      <Fragment key={i}>
        {/* the space keeps the words apart in the heading's text (search snippets, reader modes); it hangs at the break, unseen */}
        {line}{' '}
        <br />
      </Fragment>
    ) : (
      <em key={i}>{line}</em>
    ),
  );
}

/** The links to the home page's sections: in-page on the home page, to the home page from any other */
function homeHref(locale: Locale, page: PagePath | null) {
  return page === '' ? '' : `/${locale}`;
}

/** The nav, shared by every page. `page` is the current page's path below its language ('' for the home page), or null for a page
    outside the site's map (404, error, offline: components/StatusPage.tsx), whose switcher goes to the other home page. */
export function Header({ t, locale, page = '' }: { t: Dictionary; locale: Locale; page?: PagePath | null }) {
  const other = otherLocale(locale);
  const home = homeHref(locale, page);
  return (
    <header id="top">
      <nav className="nav" aria-label={t.nav.aria}>
        <a className="nav__brand" href={home || '#top'} translate="no" lang="en">
          {/* 56px tall (48 on phones): its srcset covers 1x to 3x screens */}
          <img
            src="/img/logo-280.webp"
            srcSet={logoSrcSet([140, 280, 420])}
            sizes="(max-width: 640px) 115px, 134px"
            width={Math.round(56 * LOGO_RATIO)}
            height={56}
            alt="Pops and Love"
          />
        </a>
        {/* The two ways into the page, in the middle of the bar (hidden on phones, where the hero's buttons right below do the same) */}
        <div className="nav__actions">
          <a className="nav__link" href={`${home}#flavours`}>
            <Icon name="pop" />
            {t.nav.flavours}
          </a>
          <a className="nav__link" href={`${home}#how`}>
            <Icon name="gift" />
            {t.nav.cta}
          </a>
        </div>
        {/* This page in the other language, at the far right: a real link (crawlable, works without scripts); PageEffects remembers the choice */}
        <a className="lang" href={`/${other}${page ?? ''}`} hrefLang={other} lang={other} aria-label={getDictionary(other).switchTo}>
          <Flag locale={other} />
          <span className="lang__code">{other.toUpperCase()}</span>
        </a>
      </nav>
    </header>
  );
}

/* The bouquet is the largest paint. It comes in two art-directed crops (the lit one for stacked layouts, the cut one for side by
   side), each as AVIF (about half the bytes; the same pixels to the eye, PSNR over 44 dB against the WebP) with the WebP behind it
   for any browser without AVIF. Both AVIF crops are preloaded from the head, each under its own media query and with the same
   srcset/sizes as the <picture> below, so the browser starts on exactly the file the picture will pick before it has parsed down
   to it, and fetches nothing else. A browser without AVIF skips the preloads (type) and loads the WebP as before. */
const HERO_STACKED = '(orientation: portrait), (max-width: 560px), (max-height: 520px)';
const HERO_SIDE = '(orientation: landscape) and (width > 560px) and (height > 520px)'; // the complement of HERO_STACKED
const HERO_STACKED_SIZES = '(orientation: portrait) min(96vw, 600px), 40vw';
const HERO_SIZES = 'min(50.5vw, 868px)';
const stackedSrcSet = (ext: string) =>
  `/img/pop-06-hero-vase-cut-lit-800.${ext} 800w, /img/pop-06-hero-vase-cut-lit-1200.${ext} 1200w`;
const srcSet = (ext: string) =>
  `/img/pop-06-hero-vase-cut-880.${ext} 880w, /img/pop-06-hero-vase-cut-1200.${ext} 1200w, /img/pop-06-hero-vase-cut.${ext} 1760w`;

function Hero({ t }: { t: Dictionary }) {
  const image = { as: 'image', type: 'image/avif', fetchPriority: 'high' } as const;
  preload('/img/pop-06-hero-vase-cut-lit-800.avif', {
    ...image,
    imageSrcSet: stackedSrcSet('avif'),
    imageSizes: HERO_STACKED_SIZES,
    media: HERO_STACKED,
  });
  preload('/img/pop-06-hero-vase-cut-880.avif', { ...image, imageSrcSet: srcSet('avif'), imageSizes: HERO_SIZES, media: HERO_SIDE });
  return (
    <section className="hero" aria-labelledby="hero-title">
      <div className="hero__in">
        <div className="hero__copy">
          <h1 id="hero-title">
            <span>{t.hero.line1}</span>{' '}
            <span>
              <em>{t.hero.line2}</em>
            </span>
          </h1>
          <p className="hero__sub">{t.hero.sub}</p>
          <p className="hero__cta">
            <a className="btn" href="#how">
              <Icon name="gift" />
              {t.hero.cta}
            </a>
            <a className="link" href="#flavours">
              {t.hero.link}
              <Icon name="arrow-down" />
            </a>
          </p>
        </div>
        <div className="hero__photo">
          <picture>
            <source
              media={HERO_STACKED}
              type="image/avif"
              srcSet={stackedSrcSet('avif')}
              sizes={HERO_STACKED_SIZES}
              width={1200}
              height={1588}
            />
            <source media={HERO_STACKED} srcSet={stackedSrcSet('webp')} sizes={HERO_STACKED_SIZES} width={1200} height={1588} />
            <source type="image/avif" srcSet={srcSet('avif')} sizes={HERO_SIZES} width={1760} height={2328} />
            <img
              src="/img/pop-06-hero-vase-cut-880.webp"
              srcSet={srcSet('webp')}
              sizes={HERO_SIZES}
              width={1760}
              height={2328}
              fetchPriority="high"
              alt={t.hero.alt}
            />
          </picture>
        </div>
      </div>
    </section>
  );
}

function FlavourGuide({ t }: { t: Dictionary }) {
  const f = t.flavours;
  return (
    <section className="flavours" id="flavours" aria-labelledby="flavours-title">
      <div className="card" data-rise="">
        <h2 id="flavours-title">{f.title}</h2>
        <p className="card__intro">{f.intro}</p>
        <ul className="pops" role="list">
          {flavourIds.map((id, i) => {
            const look = flavourLooks[id];
            const copy = f.items[id];
            const style: Vars = { '--i': i, '--r': look.r, '--s': look.s, '--flip': look.flip };
            if (look.sat != null) style['--sat'] = look.sat;
            style['--t'] = look.tick;
            return (
              <li key={id} data-rise="" style={style}>
                <img
                  src={`/img/pop-flavour-${id}-cut.webp`}
                  srcSet={`/img/pop-06-flavour-${id}-400.webp 400w, /img/pop-flavour-${id}-cut.webp 700w`}
                  sizes="(max-width: 599px) 54vw, (max-width: 939px) 28vw, min(20.7vw, 360px)"
                  width={700}
                  height={900}
                  loading="lazy"
                  decoding="async"
                  alt={copy.alt}
                />
                {/* Hidden until PageEffects runs: without scripts the guide is a plain list */}
                <button
                  className="pops__btn"
                  type="button"
                  popoverTarget={`say-${id}`}
                  aria-controls={`say-${id}`}
                  aria-expanded="false"
                  aria-label={copy.more}
                  hidden
                />
                <h3>{copy.name}</h3>
                <p>{copy.note}</p>
              </li>
            );
          })}
        </ul>
        <div className="says">
          {flavourIds.map((id) => {
            const copy = f.items[id];
            return (
              <div className="say" id={`say-${id}`} popover="" key={id}>
                <p className="say__hi">{copy.hi}</p>
                <p>{copy.body}</p>
                <p className="say__label" id={`say-${id}-made`}>
                  {f.madeWith}
                </p>
                <ul className="say__made" role="list" aria-labelledby={`say-${id}-made`}>
                  {copy.made.map((item, i) => (
                    <Fragment key={item}>
                      {i > 0 && ' '}
                      <li>{item}</li>
                    </Fragment>
                  ))}
                </ul>
                <button
                  className="say__x"
                  type="button"
                  popoverTarget={`say-${id}`}
                  popoverTargetAction="hide"
                  aria-label={f.close}
                />
              </div>
            );
          })}
        </div>
        <p className="sr-only" id="say-live" aria-live="polite"></p>
      </div>
    </section>
  );
}

function Craft({ t }: { t: Dictionary }) {
  return (
    <section className="craft" id="craft" aria-labelledby="craft-title">
      <div className="craft__frame" data-rise="">
        <img
          className="craft__photo"
          src="/img/pop-07-craft-cakesicle-800.webp"
          srcSet="/img/pop-07-craft-cakesicle-800.webp 800w, /img/pop-07-craft-cakesicle-1080.webp 1080w"
          sizes="(max-width: 767px) calc(100vw - 40px), min(40vw, 620px)"
          width={1080}
          height={1458}
          loading="lazy"
          decoding="async"
          alt={t.craft.alt}
        />
      </div>
      <div className="craft__copy" data-rise="" style={{ '--i': 1 } as Vars}>
        <h2 id="craft-title">
          <Lines lines={t.craft.title} />
        </h2>
        <p>{t.craft.body}</p>
        <p className="craft__note">
          <Icon name="cake" />
          <span>{t.craft.note}</span>
        </p>
      </div>
    </section>
  );
}

/** Each step's icon: the date, the flavours, the box */
const stepIcons: IconName[] = ['calendar', 'swatches', 'gift'];

function HowToOrder({ t }: { t: Dictionary }) {
  return (
    <section className="how" id="how" aria-labelledby="how-title">
      <h2 id="how-title" data-rise="">
        {t.how.title}
      </h2>
      <ol className="steps" role="list">
        {t.how.steps.map((step, i) => (
          <li key={i} data-rise="" style={{ '--i': i } as Vars}>
            <span aria-hidden="true">{i + 1}</span>
            <h3>
              <Icon name={stepIcons[i]} />
              {step.title}
            </h3>
            <p>{step.body}</p>
          </li>
        ))}
      </ol>
      <picture>
        <source
          media="(max-width: 640px)"
          srcSet="/img/pop-08-row-flavours-phone-800.webp 800w, /img/pop-08-row-flavours-phone.webp 1280w"
          sizes="100vw"
          width={1280}
          height={954}
        />
        <img
          className="how__row"
          data-rise=""
          src="/img/pop-08-row-flavours-1760.webp"
          srcSet="/img/pop-08-row-flavours-1200.webp 1200w, /img/pop-08-row-flavours-1760.webp 1760w, /img/pop-08-row-flavours.webp 3200w"
          sizes="min(100vw, 1720px)"
          width={3200}
          height={1424}
          loading="lazy"
          decoding="async"
          alt={t.how.alt}
        />
      </picture>
    </section>
  );
}

function Close({ t }: { t: Dictionary }) {
  return (
    <section className="close" id="order" aria-labelledby="order-title">
      <h2 id="order-title" data-rise="">
        <Lines lines={t.close.title} />
      </h2>
      <p data-rise="" style={{ '--i': 1 } as Vars}>
        {t.close.body}
      </p>
      <p className="close__cta" data-rise="" style={{ '--i': 2 } as Vars}>
        {/* Orders come by phone: the owners take them on a call, not by email */}
        {/* The icon and the number say it on screen; the label says it aloud ("Call 0878 837 052"), the number in it as shown */}
        <a className="btn" href={`tel:${CONTACT.telephone}`} aria-label={`${t.close.cta} ${CONTACT.telephoneLocal}`}>
          <Icon name="phone" />
          {CONTACT.telephoneLocal}
        </a>
      </p>
      <p className="close__links" data-rise="" style={{ '--i': 3 } as Vars}>
        <a className="link" href={`mailto:${CONTACT.email}`} translate="no" lang="en">
          <Icon name="envelope" />
          {CONTACT.email}
        </a>
        <a className="link" href={CONTACT.instagram} rel="me noopener">
          <Icon name="instagram" />
          {/* one span, so the label is one flex item with one underline */}
          <span>
            {'Instagram '}
            <span translate="no" lang="en">
              {CONTACT.instagramHandle}
            </span>
          </span>
        </a>
        <a className="link" href={CONTACT.tiktok} rel="me noopener">
          <Icon name="tiktok" />
          <span>
            {'TikTok '}
            <span translate="no" lang="en">
              {CONTACT.tiktokHandle}
            </span>
          </span>
        </a>
      </p>
    </section>
  );
}

/** The footer, shared by every page (see Header for `page`) */
export function Footer({ t, locale, page = '' }: { t: Dictionary; locale: Locale; page?: PagePath | null }) {
  const home = homeHref(locale, page);
  return (
    <footer className="footer">
      <div className="footer__row">
        <p>
          {`©\u00a0${YEAR} `}
          <span translate="no" lang="en">
            {'Pops\u00a0and\u00a0Love'}
          </span>
        </p>
        <nav aria-label={t.footer.navAria}>
          <a href={`${home}#flavours`}>
            <Icon name="pop" />
            {t.nav.flavours}
          </a>
          <a href={`${home}#how`}>
            <Icon name="gift" />
            {t.nav.how}
          </a>
          <a href={`/${locale}/privacy`} aria-current={page === '/privacy' ? 'page' : undefined}>
            <Icon name="shield" />
            {t.privacy.link}
          </a>
        </nav>
      </div>
      {/* The logo, large, where the page ends (the brand's name is in the copyright line above, so this one is decoration) */}
      <div className="footer__mark">
        <img
          src="/img/logo-600.webp"
          srcSet={logoSrcSet([420, 600, 900, 1200])}
          sizes="(max-width: 700px) 90vw, 600px"
          width={600}
          height={Math.round(600 / LOGO_RATIO)}
          alt=""
          loading="lazy"
        />
      </div>
    </footer>
  );
}

/** The one page, server-rendered in either language */
export function Home({ locale }: { locale: Locale }) {
  const t = getDictionary(locale);
  return (
    <>
      <a className="skip" href="#main">
        {t.skip}
      </a>
      <Header t={t} locale={locale} />
      <main id="main">
        <Hero t={t} />
        <FlavourGuide t={t} />
        <Craft t={t} />
        <HowToOrder t={t} />
        <Close t={t} />
      </main>
      <Footer t={t} locale={locale} />
    </>
  );
}
