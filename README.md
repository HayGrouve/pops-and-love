# Pops and Love

The website of Pops and Love, a handmade cake-pop bakery in Bulgaria: one long page (hero, flavour guide, craft, how to order,
close) in Bulgarian and English, at `/bg` and `/en`.

Next.js (App Router, TypeScript), statically rendered. No CSS framework: the stylesheet is the hand-calibrated one from the
design prototype.

## Commands

Node 24 and pnpm (the version is pinned in `package.json`).

```sh
pnpm install
pnpm dev      # http://localhost:3000 (redirects to /bg or /en)
pnpm build    # production build; type-checks too
pnpm start    # serve the build (pnpm start -p 3100 for another port)
pnpm lint
```

## Structure

```
app/
  [locale]/
    layout.tsx            <html lang>, font preloads per language, metadataBase, viewport
    page.tsx              the page, per-language metadata (canonical, hreflang, Open Graph, Twitter)
    opengraph-image.tsx   1200×630 link preview per language (also used for Twitter)
  globals.css             the prototype's stylesheet, ported verbatim
  fonts.css               @font-face rules for the webfonts in public/fonts
  icon.tsx, apple-icon.tsx   favicon and home-screen icon (drawn by lib/mark.tsx)
  sitemap.ts, robots.ts
  global-not-found.tsx    404 for unmatched URLs
components/
  Home.tsx                the page's markup (server component)
  PageEffects.tsx         all client behaviour: scroll reveal, smooth in-page links, flavour bubbles and hints, parallax,
                          the language switcher's cookie
  JsonLd.tsx              structured data (Bakery, WebSite, WebPage)
  Flag.tsx                the switcher's flags
dictionaries/
  en.ts, bg.ts            every string on the page, typed by types.ts
lib/
  site.ts                 SITE_URL, contact details, brand colours
  i18n.ts                 locales, cookie name, <html lang> and Open Graph locale per language
  flavours.ts             each pop's resting pose and colour in the flavour guide
proxy.ts                  sends / to /bg or /en
assets/og/                TrueType fonts and the baked bouquet for the generated images (Satori cannot read WOFF2)
public/fonts, public/img  webfonts and photographs (served with a one-year immutable cache)
design/                   the design prototypes and their assets; the reference, not used by the build
```

## Languages

Each language has its own URL and is complete server-rendered HTML: `/bg` (`<html lang="bg">`) and `/en` (`<html lang="en-GB">`).

- **Copy** lives in `dictionaries/en.ts` and `dictionaries/bg.ts`, plain strings typed by `dictionaries/types.ts`. No-break
  spaces are written `\u00a0` so they stay visible; keep them where they are, they hold short words to the next one.
  The Bulgarian was proofread in the prototype and copied verbatim.
- **`/`** redirects (307) to a language in `proxy.ts`: the `NEXT_LOCALE` cookie first (set when someone uses the switcher),
  then the browser's `Accept-Language` (the first of Bulgarian or English by preference), else English. The prototype's
  `?lang=bg|en` links redirect too. `/bg` and `/en` themselves are never redirected, so crawlers reach both.
- **The switcher** is a plain link to the other language that also sets the cookie (`components/PageEffects.tsx`).
- Bulgarian-only CSS hangs off `html[lang=bg]` in `app/globals.css` (Vollkorn for Cyrillic headings, standard Cyrillic letterforms,
  per-language fit values). The Cyrillic fonts are preloaded on `/bg` only.

## The domain

All absolute URLs (canonical, hreflang, Open Graph, sitemap, robots, structured data) come from `SITE_URL` in `lib/site.ts`:

1. `NEXT_PUBLIC_SITE_URL`, if set (e.g. `https://popsandlove.bg`, no trailing slash);
2. else the Vercel project's production domain (`VERCEL_PROJECT_PRODUCTION_URL`, set by Vercel automatically);
3. else `http://localhost:3000`.

When the domain is live, set `NEXT_PUBLIC_SITE_URL` for Production in Vercel and redeploy. See `.env.example`.
Preview deployments get `noindex` from Vercel itself; `robots.txt` allows everything.

## Changing the design

`app/globals.css` is calibrated by hand: fluid sizes hang off `--u`, the fallback fonts carry measured metric overrides so
nothing moves when the webfonts arrive, and some headings divide by the measured width of their longest line (the `--fit-*`
variables, different in Bulgarian). After a change, check both languages at phone and desktop widths, and the
open speech bubbles. The prototype in `design/07-midnight-pop.html` (`?lang=bg|en`) is the reference.

Images are plain `<img>`/`<picture>` with hand-tuned `srcset`/`sizes` rather than `next/image`; files in `public/img` keep stable
names, so a replaced photograph needs a new file name (they are cached for a year).
