# Domain day

The checklist for the day the real domain goes live. `popsandlove.bg` stands in for it below. Until then, every absolute URL
uses the Vercel production domain (`https://pops-and-love.vercel.app`, see "The domain" in the README).

Run the commands from the repository root, with the Vercel CLI logged in and the project linked (`vercel link`).

## 1. Choose the canonical host: apex or www

Pick one host for the site and redirect the other to it. The apex (`popsandlove.bg`) is shorter and fits on the business card;
`www` is the safer choice only if the DNS provider can't point an apex at Vercel (no A record or ALIAS/ANAME support). Whichever
you pick, `NEXT_PUBLIC_SITE_URL` must be exactly that host, so that canonical URLs, hreflang and the sitemap all agree with where
the redirect lands.

## 2. Add the domains to the Vercel project

```sh
vercel domains add popsandlove.bg
vercel domains add www.popsandlove.bg
vercel domains inspect popsandlove.bg       # prints the DNS records Vercel expects
vercel domains inspect www.popsandlove.bg
```

At the DNS provider, create the records `inspect` prints: usually an `A` record for the apex (`76.76.21.21`) and a `CNAME` for
`www` (`cname.vercel-dns.com`). Vercel issues the HTTPS certificates itself once DNS resolves.

Then make `www` a permanent (308) redirect to the apex. The CLI can't set a redirect, so either use the project's Domains page
(Edit next to `www.popsandlove.bg`, "Redirect to popsandlove.bg", 308) or the REST API with a token from
<https://vercel.com/account/tokens>:

```sh
# PROJECT is the project's name or id (`vercel project ls`); add ?teamId=... if the project belongs to a team
curl -X PATCH "https://api.vercel.com/v9/projects/$PROJECT/domains/www.popsandlove.bg" \
  -H "Authorization: Bearer $VERCEL_TOKEN" -H "Content-Type: application/json" \
  -d '{"redirect": "popsandlove.bg", "redirectStatusCode": 308}'
```

Optionally redirect `pops-and-love.vercel.app` to the new domain the same way, so old shared links land on it. If you don't, it
keeps working and its pages already point search engines to the new domain through their canonical URLs.

## 3. Point the site at its address, and redeploy

```sh
vercel env add NEXT_PUBLIC_SITE_URL production      # value: https://popsandlove.bg  (no trailing slash)
```

`NEXT_PUBLIC_*` values are baked in at build time, so the change shows only after a new production build: redeploy the current
production deployment (`vercel redeploy <deployment-url>`, or merge the next change to `main`). A production deploy needs the
owner's go-ahead.

## 4. Check the result

```sh
curl -sI https://www.popsandlove.bg | grep -i -E '^(HTTP|location)'     # 308 -> https://popsandlove.bg/
curl -sI https://popsandlove.bg/ | grep -i -E '^(HTTP|location)'        # 307 -> /bg or /en (by language)
curl -s https://popsandlove.bg/bg | grep -o -E '<link rel="(canonical|alternate)"[^>]*>|<meta property="og:(url|image)"[^>]*>'
curl -s https://popsandlove.bg/sitemap.xml | head -20
curl -s https://popsandlove.bg/robots.txt
```

Every URL printed must start with `https://popsandlove.bg`. In particular:

- **hreflang**: `/bg` and `/en` (and `/bg/privacy`, `/en/privacy`) each list `bg`, `en` and `x-default`, the same set on both
  pages of a pair, and each lists itself. The sitemap repeats the same links. A second opinion:
  <https://technicalseo.com/tools/hreflang/>.
- **Open Graph**: `og:url` is the page itself and `og:image` is `https://popsandlove.bg/bg/og-image.jpg` (or `/en/...`); open the
  image URL to see it load.
- **Structured data**: run `/bg` and `/en` through <https://search.google.com/test/rich-results> and
  <https://validator.schema.org/>: Bakery, WebSite, WebPage and six Products, with no errors.

## 5. Search consoles

**Google Search Console** (<https://search.google.com/search-console>):

1. Add a property. A *Domain* property (`popsandlove.bg`, verified with a DNS TXT record) covers apex, `www`, http and https at
   once and needs no change to the site. A *URL-prefix* property (`https://popsandlove.bg/`) can be verified with the HTML tag
   instead: copy the `content` value of the `google-site-verification` tag it shows, then
   `vercel env add NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION production`, redeploy, and press Verify.
2. Sitemaps: submit `https://popsandlove.bg/sitemap.xml`.
3. URL inspection: request indexing of `https://popsandlove.bg/bg` and `https://popsandlove.bg/en`.
4. If the old `pops-and-love.vercel.app` property exists and now redirects, use Settings > Change of address.

**Bing Webmaster Tools** (<https://www.bing.com/webmasters>):

1. Add the site: either import it from Google Search Console (quickest, once Google is verified) or verify with the meta tag:
   copy the `content` value of `msvalidate.01`, then `vercel env add NEXT_PUBLIC_BING_SITE_VERIFICATION production` and redeploy.
2. Sitemaps: submit `https://popsandlove.bg/sitemap.xml`.

The verification tags render only when their variables are set; check with
`curl -s https://popsandlove.bg/en | grep -o -E '<meta name="(google-site-verification|msvalidate.01)"[^>]*>'`.

## 6. Refresh the link previews

Social networks cache a link's preview for days or weeks, so links shared before the switch keep the old one until they are
scraped again. For each of `https://popsandlove.bg/bg`, `https://popsandlove.bg/en` (and the vercel.app URLs, if they were
shared):

- **Facebook, Messenger**: Facebook Sharing Debugger, <https://developers.facebook.com/tools/debug/>,
  "Scrape Again". It also shows any Open Graph warnings.
- **LinkedIn**: Post Inspector, <https://www.linkedin.com/post-inspector/>.
- **WhatsApp, Viber, Telegram, X**: no public refresh tool. To test a fresh preview, share the URL with a throwaway query string
  (`https://popsandlove.bg/bg?v=1`); the canonical URL still points search engines to the clean one.

Do the same after changing the preview image or the page titles and descriptions later.
