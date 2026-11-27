/* eslint-disable @next/next/no-img-element -- the photographs keep the prototype's hand-tuned <picture>/srcset/sizes art direction
   (phone crops, a lit variant for stacked layouts, sizes measured against the layout); next/image would re-derive all of it. */
import type { CSSProperties } from 'react';
import { Fragment } from 'react';
import { preload } from 'react-dom';
import { flavourIds, getDictionary, type Dictionary, type GuideTarget } from '@/dictionaries';
import { craftPartVars, craftVars } from '@/lib/craft';
import { flavourLooks } from '@/lib/flavours';
import { otherLocale, type Locale } from '@/lib/i18n';
import { pageDictionary } from '@/lib/page-copy';
import { buildPriceMode, type PriceMode } from '@/lib/prices';
import type { PagePath } from '@/lib/seo';
import { callSectionLinks, channelChatUrl, CONTACT, ORDER_CHANNELS, type OrderChannelId } from '@/lib/site';
import { BoxSection } from './BoxSection';
import { Flag } from './Flag';
import { Guide } from './Guide';
import { Icon, type IconName } from './Icon';
/* The logo (scripts/logo.mjs): "Pops", the mascot and "Love", redrawn as a vector from the owner's artwork */
import { LOGO_RATIO, logoSrc, logoSrcSet } from '@/lib/logo';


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
            src={logoSrc(280)}
            srcSet={logoSrcSet([140, 280, 420])}
            sizes="(max-width: 640px) 115px, 134px"
            width={Math.round(56 * LOGO_RATIO)}
            height={56}
            alt="Pops and Love"
          />
        </a>
        {/* The two ways into the page, in the middle of the bar (hidden on phones: the hero's button right below goes to the
            flavours, and the guide button follows on from there) */}
        <div className="nav__actions">
          <a className="nav__link" href={`${home}#flavours`}>
            <Icon name="pop" />
            {t.nav.flavours}
          </a>
          {/* How to order, always: the steps are read first, and Create your box follows them */}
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

/* The bouquet (scripts/hero-bouquet.mjs) is the largest paint. It comes in two art-directed crops (the lit one for stacked layouts, the cut one for side by
   side), each as AVIF (about half the bytes; the same pixels to the eye, PSNR over 44 dB against the WebP) with the WebP behind it
   for any browser without AVIF. Both AVIF crops are preloaded from the head, each under its own media query and with the same
   srcset/sizes as the <picture> below, so the browser starts on exactly the file the picture will pick before it has parsed down
   to it, and fetches nothing else. A browser without AVIF skips the preloads (type) and loads the WebP as before. */
const HERO_STACKED = '(orientation: portrait), (max-width: 560px), (max-height: 520px)';
const HERO_SIDE = '(orientation: landscape) and (width > 560px) and (height > 520px)'; // the complement of HERO_STACKED
const HERO_STACKED_SIZES = '(orientation: portrait) min(96vw, 600px), 40vw';
const HERO_SIZES = 'min(50.5vw, 868px)';
const stackedSrcSet = (ext: string) =>
  `/img/pop-11-hero-smooth-lit-800.${ext} 800w, /img/pop-11-hero-smooth-lit-1200.${ext} 1200w`;
const srcSet = (ext: string) =>
  `/img/pop-11-hero-smooth-880.${ext} 880w, /img/pop-11-hero-smooth-1200.${ext} 1200w, /img/pop-11-hero-smooth.${ext} 1760w`;

function Hero({ t }: { t: Dictionary }) {
  const image = { as: 'image', type: 'image/avif', fetchPriority: 'high' } as const;
  preload('/img/pop-11-hero-smooth-lit-800.avif', {
    ...image,
    imageSrcSet: stackedSrcSet('avif'),
    imageSizes: HERO_STACKED_SIZES,
    media: HERO_STACKED,
  });
  preload('/img/pop-11-hero-smooth-880.avif', { ...image, imageSrcSet: srcSet('avif'), imageSizes: HERO_SIZES, media: HERO_SIDE });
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
          {/* One way in: down to the flavours, with the nav's and footer's icon for them. Further down, the guide (Guide.tsx)
              takes the visitor on, section by section. */}
          <p className="hero__cta">
            <a className="btn" href="#flavours">
              <Icon name="pop" />
              {t.hero.cta}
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
              src="/img/pop-11-hero-smooth-880.webp"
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

/* The craft pop: one strawberry pop photographed whole and cut open, on one canvas (lib/craft.ts), 500 and 1000 wide. Its width
   follows "3. Craft" in app/globals.css: .72 of the measure where the section stacks (the gutter is 20px up to 454px, 4.4vw
   beyond), .72 of .74 of it on portrait tablets, .72 of the 43 u figure beside the heading up to 1009px and .78 of it beyond;
   and on a short screen no more than the stylesheet's --cap (vh here, where the stylesheet has svh: a few pixels' difference
   on a phone, and none in the file chosen). */
const CRAFT_CAP = 'max(82vh - 205px, 200px)';
const CRAFT_SIZES = [
  `(max-width: 454px) min(72vw - 29px, ${CRAFT_CAP})`,
  `(max-width: 699px) min(65.7vw, ${CRAFT_CAP})`,
  `(max-width: 899px) and (orientation: portrait) min(48.6vw, ${CRAFT_CAP})`,
  `(max-width: 1009px) min(31vw, ${CRAFT_CAP})`,
  `min(33.6vw, 577px, ${CRAFT_CAP})`,
].join(', ');
const craftSrcSet = (state: 'open' | 'whole') => `/img/pop-09-craft-${state}-500.webp 500w, /img/pop-09-craft-${state}-1000.webp 1000w`;

function Craft({ t }: { t: Dictionary }) {
  return (
    // In reading order: the heading, the figure that explains it, the aside. The stylesheet stands them where they belong.
    // .craft__in is the grid and .craft__run holds the figure: plain boxes as served. While the pop opens, PageEffects pins one of
    // them to the middle of the screen (craft--pin: "Craft, pinned" in app/globals.css), the section a stretch of scroll taller.
    <section className="craft" id="craft" aria-labelledby="craft-title" style={craftVars() as Vars}>
      <div className="craft__in">
        <h2 id="craft-title" data-rise="" style={{ '--i': 1 } as Vars}>
          <Lines lines={t.craft.title} />
        </h2>
        <div className="craft__run">
          {/* The pop cut open, each of the three steps pointing at its part. This is the whole of it: PageEffects only ties how
              far it is open to the scroll (--p), so without scripts nothing is missing. */}
          <figure className="craft__fig" data-rise="">
            {/* data-whole: the same pop before the cut; PageEffects lays the piece of it that comes away over this one */}
            <div className="craft__pop" data-whole={craftSrcSet('whole')}>
              <img
                className="craft__open"
                src="/img/pop-09-craft-open-500.webp"
                srcSet={craftSrcSet('open')}
                sizes={CRAFT_SIZES}
                width={1000}
                height={1600}
                loading="lazy"
                decoding="async"
                alt={t.craft.alt}
              />
            </div>
            <ol className="craft__parts" role="list">
              {t.craft.parts.map((part, i) => (
                <li key={part.name} style={craftPartVars(i) as Vars}>
                  <p className="craft__name">{part.name}</p>
                  <p className="craft__says">{part.note}</p>
                </li>
              ))}
            </ol>
          </figure>
        </div>
        <p className="craft__note" data-rise="" style={{ '--i': 2 } as Vars}>
          <Icon name="cake" />
          <span>{t.craft.note}</span>
        </p>
      </div>
    </section>
  );
}

/** Each step's icon: the date, the flavours, the box. With Create your box the first two swap places with the steps they
    follow: mix the flavours in your box, then send it with your date. */
const stepIcons: IconName[] = ['calendar', 'swatches', 'gift'];
const stepIconsBox: IconName[] = ['swatches', 'calendar', 'gift'];

function HowToOrder({ t, mode }: { t: Dictionary; mode: PriceMode }) {
  const icons = mode === 'hidden' ? stepIcons : stepIconsBox;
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
              <Icon name={icons[i]} />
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

/** An order channel's plain chat link in the call section's links row (no box summary: that is the finish step's) */
function ChannelLink({ id }: { id: OrderChannelId }) {
  const channel = ORDER_CHANNELS.find((c) => c.id === id)!;
  return (
    <a className="link" href={channelChatUrl(id)}>
      <Icon name={id} />
      <span translate="no">{channel.name}</span>
    </a>
  );
}

function Close({ t, mode }: { t: Dictionary; mode: PriceMode }) {
  /* The links row: email, Instagram and TikTok today; with Create your box, the order channels lead it (lib/site.ts) */
  const links = callSectionLinks(mode === 'hidden' ? [] : ORDER_CHANNELS);
  return (
    <section className={mode === 'hidden' ? 'close' : 'close close--box'} id="order" aria-labelledby="order-title">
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
        {links.map((link) => {
          switch (link) {
            case 'email':
              return (
                <a key={link} className="link" href={`mailto:${CONTACT.email}`} translate="no" lang="en">
                  <Icon name="envelope" />
                  {CONTACT.email}
                </a>
              );
            case 'instagram':
              return (
                <a key={link} className="link" href={CONTACT.instagram} rel="me noopener">
                  <Icon name="instagram" />
                  {/* one span, so the label is one flex item with one underline */}
                  <span>
                    {'Instagram '}
                    <span translate="no" lang="en">
                      {CONTACT.instagramHandle}
                    </span>
                  </span>
                </a>
              );
            case 'tiktok':
              return (
                <a key={link} className="link" href={CONTACT.tiktok} rel="me noopener">
                  <Icon name="tiktok" />
                  <span>
                    {'TikTok '}
                    <span translate="no" lang="en">
                      {CONTACT.tiktokHandle}
                    </span>
                  </span>
                </a>
              );
            default:
              return <ChannelLink key={link} id={link} />;
          }
        })}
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
          src={logoSrc(600)}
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
  // the words follow the price mode: Create your box changes How to order and the call section (lib/page-copy.ts)
  const mode = buildPriceMode();
  const t = pageDictionary(locale, mode);
  return (
    <>
      <a className="skip" href="#main">
        {t.skip}
      </a>
      <Header t={t} locale={locale} />
      <main id="main">
        <Hero t={t} />
        {/* Fixed at the bottom right; here in the page, right after the hero, so that Tab reaches it next */}
        <Guide next={t.guide.next} steps={guideTargets(mode).map((id) => ({ id, label: t.guide.labels[id] }))} />
        <FlavourGuide t={t} />
        <Craft t={t} />
        {/* How to order first, so the steps are read before the box: building it and sending it is the last step */}
        <HowToOrder t={t} mode={mode} />
        <BoxSection t={t} locale={locale} />
        <Close t={t} mode={mode} />
      </main>
      <Footer t={t} locale={locale} />
    </>
  );
}

/** The sections the guide steps through, in page order: Create your box only where it renders */
function guideTargets(mode: PriceMode): GuideTarget[] {
  return mode === 'hidden' ? ['flavours', 'craft', 'how', 'order'] : ['flavours', 'craft', 'how', 'box', 'order'];
}
