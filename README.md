# Pops and Love

The website of Pops and Love, a handmade cake-pop bakery in Bulgaria, live at <https://popsandlove.com>: one long page (hero,
flavour guide, craft, how to order, Create your box, the call section) in Bulgarian and English, at `/bg` and `/en`, a privacy
notice at `/bg/privacy` and `/en/privacy`, and the pages that show the owners' answers (ordering, with the allergens; terms; about)
once those answers are in.

Next.js (App Router, TypeScript), statically rendered. No CSS framework: the stylesheet is the hand-calibrated one from the
design prototype.

## Commands

Node 24 and pnpm (the version is pinned in `package.json`).

```sh
pnpm install
pnpm check    # every check in order: types, lint, logic tests, build, Chromium and phone tests (PORT=3170 pnpm check if 3100 is taken)
pnpm dev      # http://localhost:3000 (redirects to /bg or /en)
pnpm build    # production build; type-checks too
pnpm start    # serve the build (pnpm start -p 3100 for another port)
pnpm lint
pnpm exec tsc --noEmit           # after a build or `pnpm exec next typegen` (the route types are generated)
pnpm exec playwright test -c playwright.logic.config.ts   # logic tests: no browser, no build
pnpm exec playwright test        # browser tests of the build (see Tests and CI)
pnpm facts                       # which of the owners' answers are in, and which can't be right (--launch: fails while something stops it)
pnpm facts --readback            # the answers as sentences, to send to the owners for their yes (docs/client-answers.md)
pnpm facts --yes VERSION DATE    # the owners said yes to that read-back
FACTS=sample pnpm build && FACTS=sample pnpm start   # the site with made-up answers: the pages they bring (never in production)
FACTS=sample pnpm exec playwright test --project=chromium   # on that build: only the @sample tests
FACTS=terms-draft pnpm build && FACTS=terms-draft pnpm start   # the owners' answers, with the terms shown as a draft before their check
pnpm photos                      # take in the owners' photographs (--check: only check; --remove NAME: take one off)
```

## Structure

```
app/
  [locale]/
    layout.tsx            <html lang>, font preloads per language, viewport, site-wide metadata (metadataBase, robots,
                          search-console verification, format detection), Vercel Web Analytics and Speed Insights
    page.tsx              the page and its metadata (lib/seo.ts)
    privacy/page.tsx      the privacy notice, with the home page's nav and footer
    [page]/               the pages that show the owners' answers (lib/fact-pages.ts says which exist)
    offline/, error.tsx, not-found.tsx   the edge pages
    og-image.jpg/route.tsx   1200×630 JPEG link preview per language, drawn at build (Open Graph and Twitter)
    dev-box/, dev-error/  pages for `next dev` only (*.dev.tsx): every box picture, and an error to look at
  globals.css             the page's stylesheet: the prototype's, the craft section ("3. Craft"), text pages (.legal), the edge pages
                          and the icons
  fonts.css               @font-face rules for the webfonts in public/fonts
  icon.tsx, apple-icon.tsx   favicon and home-screen icon (drawn by lib/mark.tsx)
  favicon.ico             16, 32 and 48 px of the same mark, for browsers and tools that ask for /favicon.ico
  manifest.ts             the web app manifest; its icons come from icons/[file]/route.tsx (192, 512, maskable 512)
  sitemap.ts, robots.ts
  global-not-found.tsx, global-error.tsx   404 for unmatched URLs, and the last-resort error page
components/
  Home.tsx                the page's markup (server component)
  PageEffects.tsx         the list of the page's effects, wired up once it has hydrated
  effects/                one module per effect: scroll reveal, gliding in-page links, where they land, the language switcher's
                          cookie, parallax,
                          flavours/ (pops that come forward, speech bubbles, the greeting, hints) and craft/ (the pop that opens
                          with the scroll, once per visit: its pin, its scrub, its pictures, where reloads land)
  BoxSection.tsx, BoxLoader.tsx, BoxBuilder.tsx, BoxPicture.tsx, box/   Create your box: the section, what fetches the builder after
                          the first screen, the builder, the box's picture, and the builder's parts, state, motion and styles
                          (box/box.css; box/section.css and BoxFallback.tsx are what the server sends)
  JsonLd.tsx              structured data (Bakery with its flavours as a Menu, WebSite, WebPage)
  ServiceWorker.tsx, ConnectionStatus.tsx, StatusPage.tsx …   offline support and the edge pages
  Icon.tsx, Flag.tsx      the line icons and the switcher's flags
dictionaries/
  en.ts, bg.ts            every string on the pages, typed by types.ts
lib/
  site.ts                 SITE_URL, contact links, order channels, brand colours, the pages' content dates (CONTENT_UPDATED)
  rules.ts                what the site works with, each written once: prices, shapes made and their weights, box sizes, charges, VAT,
                          lead time, contacts
  facts.ts                the owners' other answers. Pages read them through facts-use.ts; facts-check.ts and
                          facts-readback.ts are `pnpm facts`
  fact-pages.ts           which pages that show the answers exist (ordering, terms, about: app/[locale]/[page],
                          components/fact-pages/, words in dictionaries/fact-pages.ts); the others are 404s with no links
  prices.ts               sums and money formats over the rules' prices. A `placeholder` price shows as "sample price"
  photos.ts, photo-manifest.json   the owners' photographs that `pnpm photos` took in
  box.ts, box-text.ts, box-storage.ts   Create your box: its rules, its words, and the saved box
  box-art.ts, shape-art.ts   where everything is in the generated pictures (written by scripts/)
  seo.ts                  per-page metadata: canonical, hreflang, Open Graph and Twitter with the link preview; the menu's offers
  mark.tsx                the brand mark (the logo's mascot) for the favicon and the app icons
  i18n.ts                 locales, cookie name, <html lang> and Open Graph locale per language
  flavours.ts, pop-shape.ts   each pop's resting pose and colour in the flavour guide; the three pop shapes
  craft.ts                the craft section's pop in numbers: where its ball, cut and three callouts are in the photograph, and the
                          stretches of its opening
  craft-scroll.ts         where in the scroll the craft pop opens, what is pinned, and its spring (arithmetic, no page)
  guide-layout.ts, hint-rules.ts   where the flavour guide's bubbles and hints go, and which pop hints when (the same)
proxy.ts                  sends / and /privacy to a language, lower-cases addresses
next.config.ts            security headers (CSP and friends), cache headers
assets/og/                TrueType fonts, the baked bouquet, the logo and its mascot for the generated images (Satori cannot read WOFF2)
public/                   webfonts, photographs and the logo (served with a one-year immutable cache), and the service worker (sw.js)
scripts/                  make the pictures: logo.mjs (every logo and icon file, from the owner's SVG), hero-bouquet.mjs,
                          order-row-flavours.mjs, craft-cutaway.mjs, shape-thumbs.mjs, flavour-avif.mjs, and box-pops.mjs with
                          box-picture.py; font-split.py (the webfonts' subsets); check.mjs, facts.mjs, and photos/ (names and checks
                          in its README)
design/                   the design prototypes, the business card and their assets; the reference, not used by the build
docs/                     domain-day.md (what is left of the domain's checklist) and adr/ (decisions); client-answers.md (how to put in the
                          owners' answers, question by question), lawyer-checklist.md (the questions for the lawyer, sent with the
                          read-back, before the terms go up) and photo-guide.md (what to photograph, for the owners)
GLOSSARY.md               the project's words
tests/, playwright.config.ts   browser tests (Chromium, Firefox, WebKit, a phone) and axe accessibility checks
tests/logic/, playwright.logic.config.ts   logic tests: plain functions, no browser
.github/workflows/ci.yml  lint, types, logic tests and the browser tests on every pull request and push to main
```

## Languages

Each language has its own URL and is complete server-rendered HTML: `/bg` (`<html lang="bg">`) and `/en` (`<html lang="en-GB">`).

- **Copy** lives in `dictionaries/en.ts` and `dictionaries/bg.ts`, plain strings typed by `dictionaries/types.ts`. No-break
  spaces are written `\u00a0` so they stay visible; keep them where they are, they hold short words to the next one.
- **`/`** and **`/privacy`** (the pages' unprefixed addresses, their hreflang `x-default`) redirect (307) to that page in a
  language in `proxy.ts`: the `NEXT_LOCALE` cookie first (set when someone uses the switcher), then the browser's
  `Accept-Language` (the first of Bulgarian or English by preference), else English. The prototype's `?lang=bg|en` links redirect
  too, and an address in capitals (`/BG/Privacy`) is sent (308) to its lower-case self. `/bg` and `/en` themselves are never
  redirected, so crawlers reach both.
- **The switcher** is a plain link to the other language that also sets the cookie (`components/effects/language.ts`).
- Bulgarian-only CSS hangs off `html[lang=bg]` in `app/globals.css` (Vollkorn for Cyrillic headings, standard Cyrillic letterforms,
  per-language fit values). The Cyrillic fonts are preloaded on `/bg` only.

## The domain

All absolute URLs (canonical, hreflang, Open Graph, sitemap, robots, structured data) come from `SITE_URL` in `lib/site.ts`:

1. `NEXT_PUBLIC_SITE_URL`, if set (no trailing slash);
2. else the Vercel project's production domain (`VERCEL_PROJECT_PRODUCTION_URL`, set by Vercel automatically);
3. else `http://localhost:3000`.

Production has `NEXT_PUBLIC_SITE_URL=https://popsandlove.com`, live since 2026-12-03. `www.popsandlove.com` redirects to it (308), and
`pops-and-love.vercel.app` still answers, its canonical URLs pointing to the domain. What is left to do for the domain is in
`docs/domain-day.md`. The value is baked in at build, so a change to it needs a redeploy.
Preview deployments get `noindex` from Vercel itself; `robots.txt` allows everything.

## Changing the design

`app/globals.css` is calibrated by hand: fluid sizes hang off `--u`, the fallback fonts carry measured metric overrides so
nothing moves when the webfonts arrive, and some headings divide by the measured width of their longest line (the `--fit-*`
variables, different in Bulgarian). After a change, check both languages at phone and desktop widths, and the
open speech bubbles. The prototype in `design/07-midnight-pop.html` (`?lang=bg|en`) is the reference.

Images are plain `<img>`/`<picture>` with hand-tuned `srcset`/`sizes` rather than `next/image`; files in `public/img` keep stable
names, so a replaced photograph needs a new file name (they are cached for a year).

The craft section's pop, whole and cut open, is generated: `node scripts/craft-cutaway.mjs` rebuilds the four `pop-09-craft-*`
files (the same bytes every run) and prints where the ball, the seam and the neck are in them. Those numbers, the three points
the callouts name and where each callout's line crosses the pop's outline live in `lib/craft.ts`, the only place the layout
learns them. `/img` is served with a one-year immutable cache, so pictures changed
after a deploy need new file names (in the script, and in `components/Home.tsx` where the section names them).

The hero bouquet is the page's largest paint (LCP), so it gets extra care in `components/Home.tsx`: each of its five WebP files
has an AVIF twin at about half the size, the `<picture>` offers the AVIF first, and both art-directed crops are preloaded from the
head with the same `srcset`/`sizes` and a media query each. The bouquet is generated: `node scripts/hero-bouquet.mjs` keeps the vase
and sticks of the prototype's chocolate bouquet (`design/assets/img/pop-06-hero-vase-cut*.webp`) and draws eight new pops in
them with the flavour guide's speckled coating under a worked-out studio light: the guide photo's real coating mapped onto each
ball, the guide's real chocolate drizzle laid along stripes on five of them and drawn sugar pearls (as in the How to order photo)
on the other three. It writes the ten `pop-11-hero-smooth*` files (WebP
and AVIF) and the link preview's `assets/og/hero-bouquet.jpg`. Which ball gets which flavour, and where each sits, is `BALLS` at
the top of the script; after changing it, give the files new names (in the script and in `components/Home.tsx` and
`components/JsonLd.tsx`), since `/img` is cached for a year. `--preview <dir>` writes only PNG previews of both crops.

The pictures of "Create your box" are generated too: `node scripts/box-pops.mjs` writes an empty box per box size
(6 to 24, seen straight down, each with its soft shadow on the page), a shadow and a rim image per box, the 30 pops (six flavours, five
speckle variants each) as `public/img/box-*`, and `lib/box-art.ts`, which tells the page where every slot is in each picture and
how to layer them (the box, then all the shadows, all the pops, all the rims). The boxes are rendered in Blender 4.2 LTS
(`scripts/box-picture.py`; the portable Linux tarball unpacked into `~/.local/opt`, or `BLENDER=/path/to/blender`) with the CC0
card texture ambientCG Paper001, which the script downloads (with `unzip`) and checks on its first run; the pops are drawn by a
copy of the hero's renderer. The renders are cached in `$TMPDIR/box-pops-work`, so a re-run without scene changes takes about two
minutes; from scratch about fifteen. Blender's denoiser isn't bit-exact from run to run, so a fresh render can differ by a level in
a few pixels of any picture: a file within 2 levels of the committed one for its role keeps the committed file and its name, and
only real changes get new files. Every file name carries a hash of the file, so `/img`'s one-year cache never serves an old
picture; the script removes the files it replaced at the end. `design/prototypes/box-final.html` (serve the repo root over http)
shows boxes layered as the section layers them, beside the hero and a guide pop.

## The first screen's speed

On a phone's slow network the hero's photograph, the largest paint, shares the line with everything the page asks for early, so as
little as possible is asked for before it:

- The styles are in the page (`experimental.inlineCss`), so nothing waits for a stylesheet. The cost: about 12 KB more on each repeat
  view, which no longer finds them in the cache.
- The fonts are preloaded at low priority, behind the photograph. `scripts/font-split.py` cut each file
  into the characters the pages use (`-core`) and the rest (`-more`, fetched only if a page uses one), and Sofia Sans to
  the weights the stylesheet uses. Text shows at once in the measured stand-in faces (top of `app/globals.css`), as wide as the real
  ones, so the swap moves nothing.
- Create your box is fetched after the first screen (`components/BoxLoader.tsx` says when). Until then its place is kept by
  `components/box/BoxFallback.tsx`, with unseen copies of the builder's lines that wrap: change one of those and change its copy
  (`tests/box-page.spec.ts` compares the heights).
- The flavour guide's photographs are AVIF first (`scripts/flavour-avif.mjs`).

Measure over HTTP/2 and Brotli, as Vercel serves the site: plain `pnpm start` is HTTP/1.1, where everything on localhost arrives
before the first frame and Lighthouse's simulation charges all of it to the photograph.

## Search engines and link previews

- **Metadata.** Each page has its own title, description, canonical URL and hreflang links (`bg`, `en`, and `x-default` pointing
  at the unprefixed path, which `proxy.ts` sends to the visitor's language), set in `lib/seo.ts`. The words are in the
  dictionaries (`meta`, `privacy.meta`).
- **Link previews.** `/bg/og-image.jpg` and `/en/og-image.jpg` (1200×630 JPEG, about 65 KB) are drawn once at build and named in
  each page's `og:image` and `twitter:image` with their size, type and alt text. After changing them, refresh the cached previews
  with the debuggers listed in `docs/domain-day.md`.
- **Structured data** (`components/JsonLd.tsx`): the bakery (one `@id` and `url` in both languages), its six flavours as its
  menu (`hasMenu` > `MenuSection` > `MenuItem`: name, the short note per language and the cake pop's price as a plain `Offer`; not
  `Product`s, which Google flags without shipping or reviews), the website and each language's page. Check it with Google's [Rich Results Test](https://search.google.com/test/rich-results) and the
  [Schema Markup Validator](https://validator.schema.org/) after a deploy.
- **Sitemap dates.** `<lastmod>` comes from `CONTENT_UPDATED` in `lib/site.ts`: change a page's date when you change its words.
  The privacy notice shows the same date.
- **Search-console verification.** Set `NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION` and/or `NEXT_PUBLIC_BING_SITE_VERIFICATION` in
  Vercel (Production) to the token from Google Search Console or Bing Webmaster Tools, then redeploy: the `<meta>` tag appears on
  every page. Unset, nothing is rendered. See `.env.example`.
- **Web app manifest.** `/manifest.webmanifest` gives the name, colours and icons for "Add to Home Screen". It uses
  `display: "browser"`, so a home-screen shortcut opens the site in the browser (the reasons are in `app/manifest.ts`).

## Privacy notice

`/bg/privacy` and `/en/privacy` describe what the site actually does: no tracking cookies; one functional cookie (`NEXT_LOCALE`,
the language choice); two localStorage entries (`pops-talked`, whether a flavour bubble has been opened, and `pops-box`, the
box being put together in Create your box, deleted 24 hours after its last change or on "Start over"); two kinds of sessionStorage
entry (`pops-craft-opened`, whether the craft pop has been opened on this visit, and `pops-place:…`, the visitor's place on each page
they opened, for reloads and Back); the service worker's
offline copies in Cache Storage (pages, fonts, images, scripts; replaced on every deploy); anonymous, cookieless usage
statistics via Vercel; hosting logs; orders by email (Gmail), phone, Viber and WhatsApp; the visitor's rights. **It is a template, not legal advice**:
have it checked before relying on it, and update it (and `CONTENT_UPDATED.privacy`) whenever the site starts storing or sending
anything new, such as a contact form, a newsletter or a third-party embed.

## Security headers

`next.config.ts` sends these on every response: `Content-Security-Policy`, `Referrer-Policy: strict-origin-when-cross-origin`,
`X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Cross-Origin-Opener-Policy: same-origin` and a `Permissions-Policy`
that turns off camera, microphone, geolocation, payment, USB and the like (the site uses none of them). Check them with
`curl -sI https://popsandlove.com/bg`.

The Content Security Policy, and what a new feature has to fit into:

| Directive | Allows | Notes |
| --- | --- | --- |
| `default-src` | `'self'` | anything not listed below |
| `script-src` | `'self' 'unsafe-inline'` | the pages are prerendered, so no nonces: `'unsafe-inline'` is for Next's inline bootstrap scripts, which change with every build. JSON-LD is data and needs nothing. No third-party scripts. |
| `style-src` | `'self' 'unsafe-inline'` | the markup sets custom properties in `style` attributes and the script positions the bubbles |
| `img-src` | `'self' data: blob:` | |
| `font-src` | `'self'` | the webfonts in `public/fonts` |
| `connect-src` | `'self'` | `fetch`/beacons; Vercel Web Analytics and Speed Insights report to their hashed first-party paths on the same origin (see Analytics) |
| `worker-src` | `'self'` | the service worker, `/sw.js` (`public/sw.js`); any worker must come from this origin |
| `manifest-src` | `'self'` | `/manifest.webmanifest` |
| `media-src` | `'self'` | |
| `frame-src` | `'none'` | no embeds |
| `object-src` | `'none'` | |
| `base-uri`, `form-action` | `'self'` | (mailto links are not forms) |
| `frame-ancestors` | `'none'` | nobody may frame the site (with `X-Frame-Options: DENY` for old browsers) |
| `upgrade-insecure-requests` | | on Vercel builds only: on `http://localhost`, WebKit would upgrade the page's own requests and fail them |

- **`next dev`** adds `'unsafe-eval'` (React's dev tooling) and `https://va.vercel-scripts.com` (the analytics' debug scripts).
- **Preview deployments** (`VERCEL_ENV=preview`, read at build) add Vercel's documented hosts for the Toolbar and comments:
  `vercel.live` (scripts, styles, images, fonts, frames, connections), `vercel.com` and `assets.vercel.com` (images, fonts) and
  `wss://ws-us3.pusher.com`. Production never loads the Toolbar, so it gets none of them.
- **Adding something?** Prefer serving it from this origin. If a third party is unavoidable (an embed, a script, a font CDN), add
  exactly its host to exactly the directive it needs in `contentSecurityPolicy()`, update this table and the privacy notice, and run
  the browser tests: they fail on any CSP violation in the console.
- **HSTS** is not set here: Vercel sends `Strict-Transport-Security: max-age=63072000` on the domain itself.

## Analytics

Vercel Web Analytics (`@vercel/analytics`) and Speed Insights (`@vercel/speed-insights`) are rendered in
`app/[locale]/layout.tsx`. Both are cookieless and load from the site's own origin, under a hashed first-party prefix per
project that Vercel sets at build (`NEXT_PUBLIC_VERCEL_OBSERVABILITY_BASEPATH`): today Web Analytics loads
`/18518ad607e76dff/script.js` and reports to `/18518ad607e76dff/view` and `/event`, and Speed Insights loads
`/758314d521a471c8/script.js` and reports to `/758314d521a471c8/vitals`. (`/_vercel/insights/*` and `/_vercel/speed-insights/*`
are the packages' default paths without that prefix; they still answer.) Vercel's edge answers all of these itself, before the
deployment is reached, so neither `proxy.ts` nor the 404 page ever sees them: their responses carry none of the site's headers
(no CSP), and an unknown path of the same shape, such as `/abcdef0123456789/view`, gets the site's own 404. The proxy would not
redirect them anyway (only a language, `/` and a page's unprefixed address are), its matcher skips anything with a file extension,
and the service worker leaves them alone. They are rendered only in Vercel builds (`VERCEL=1`); locally and in CI there is nothing
to load. Both must be enabled on the Vercel project
(`vercel project web-analytics enable pops-and-love`, `vercel project speed-insights enable pops-and-love`). Web Analytics is on when the script answers 200 (the prefix is in the page's `<script data-sdkn="@vercel/analytics/next">`
after it loads):

```sh
curl -sI https://popsandlove.com/18518ad607e76dff/script.js   # Web Analytics
curl -sI https://popsandlove.com/758314d521a471c8/script.js   # Speed Insights
```

## Tests and CI

`tests/` holds Playwright browser tests and axe-core accessibility checks, run against a production build. There are four projects:
`chromium`, `firefox`, `webkit` and `phone` (a Pixel 7). Chromium runs everything that isn't phone-only, the phone what its width
and touch change, Firefox and WebKit what differs by engine. Tags on the tests decide (`@desktop`, `@phone`, `@chromium`,
`@engines`, `@focus`, `@webkit`); `playwright.config.ts` says what each means. Choose by tag, not with `test.skip`.

`tests/logic/` holds tests of plain functions (no page, no server), run by `playwright.logic.config.ts`.

```sh
pnpm exec playwright install --with-deps chromium firefox webkit   # once (without --with-deps if sudo is not available)
pnpm exec playwright test -c playwright.logic.config.ts   # the logic tests, no build needed
pnpm build
pnpm exec playwright test                     # starts `pnpm start` on 3100, or reuses a server there
PORT=3203 pnpm exec playwright test --project=chromium   # this worktree's port, one project
```

- **A server already on the port is reused as it is**, whichever checkout or build it serves (only CI always starts its own). Give
  each worktree its own `PORT`, and stop servers you started by hand once their build changes.
- **Build without `NEXT_PUBLIC_SITE_URL` or `VERCEL_PROJECT_PRODUCTION_URL`:** the JSON-LD snapshots (`tests/box-page.spec.ts-snapshots/`) hold
  `http://localhost:3000` as the site's address.

The browser tests cover (`smoke-*.spec.ts` by area: routing, page, flavours, hints, craft, its pin, and the craft as served):

- `/` and `/privacy` redirect by `Accept-Language` and by the `NEXT_LOCALE` cookie; `/BG/Privacy` is lower-cased (query kept);
  the analytics paths (`/_vercel/*` and the hashed ones) are never redirected;
- `/bg` and `/en` have their headline, title and `<html lang>`; the language link opens the other language and sets the cookie;
- a pop opens its speech bubble by click, tap or keyboard, and Esc closes it; the greeting and the hints; the craft pop's opening;
  reduced motion leaves nothing hidden or moving;
- Create your box: filling, sizes, shortcuts, sending, the saved box, its motion, keyboard and screen-reader words;
- every link to the box (`order-path.spec.ts`): where it lands, focus, and a visitor's own scroll left alone;
- the pages that show the owners' answers (`fact-pages.spec.ts`), and with `FACTS=sample` the `@sample` tests of what they bring;
- no console errors or CSP violations on `/bg`, `/en`, the privacy and offline pages and the 404; the service worker registers
  under the CSP; the link previews, icons (`/favicon.ico` too), manifest and security headers are served; an unknown path is a
  404 with `noindex`;
- zero axe violations (WCAG 2.2 A/AA and best practices) on every page, the 404 included, in an open bubble and through the builder.

`.github/workflows/ci.yml` runs lint, the type-check, the logic tests and the browser tests on every pull request and on pushes to
`main`. The browser tests are one job per project (Chromium's in two halves, and one more on a `FACTS=sample` build), each building
the site itself; the `ci` check passes
only when every job has. The pnpm store, the Next build cache and Playwright's browsers are cached. A failed run keeps the traces as
an artifact (`pnpm exec playwright show-trace <trace.zip>`).
