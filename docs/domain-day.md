# Domain day

<https://popsandlove.com> went live on 2026-12-03. Steps 1 to 4 are done; steps 5 and 6 are left.

## Done

1. **Canonical host:** the apex, `popsandlove.com`.
2. **Domains on the Vercel project:** `popsandlove.com`, and `www.popsandlove.com`, which redirects to it (308).
   `pops-and-love.vercel.app` still answers; its pages point search engines to the domain through their canonical URLs.
3. **The site's address:** `NEXT_PUBLIC_SITE_URL=https://popsandlove.com` in Vercel (Production). It is baked in at build time.
4. **Checked:** redirects, canonical URLs, sitemap and robots.txt all use `https://popsandlove.com`. To check again:

```sh
curl -sI https://www.popsandlove.com | grep -i -E '^(HTTP|location)'     # 308 -> https://popsandlove.com/
curl -sI https://popsandlove.com/ | grep -i -E '^(HTTP|location)'        # 307 -> /bg or /en (by language)
curl -s https://popsandlove.com/bg | grep -o -E '<link rel="(canonical|alternate)"[^>]*>|<meta property="og:(url|image)"[^>]*>'
curl -s https://popsandlove.com/sitemap.xml | head -20
curl -s https://popsandlove.com/robots.txt
```

## 5. Search consoles (to do)

**Google Search Console** (<https://search.google.com/search-console>):

1. Add a property. A *Domain* property (`popsandlove.com`, verified with a DNS TXT record) covers apex, `www`, http and https at
   once and needs no change to the site. A *URL-prefix* property (`https://popsandlove.com/`) can be verified with the HTML tag
   instead: copy the `content` value of the `google-site-verification` tag it shows, then
   `vercel env add NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION production`, redeploy, and press Verify.
2. Sitemaps: submit `https://popsandlove.com/sitemap.xml`.
3. URL inspection: request indexing of `https://popsandlove.com/bg` and `https://popsandlove.com/en`.

**Bing Webmaster Tools** (<https://www.bing.com/webmasters>):

1. Add the site: either import it from Google Search Console (quickest, once Google is verified) or verify with the meta tag:
   copy the `content` value of `msvalidate.01`, then `vercel env add NEXT_PUBLIC_BING_SITE_VERIFICATION production` and redeploy.
2. Sitemaps: submit `https://popsandlove.com/sitemap.xml`.

The verification tags render only when their variables are set; check with
`curl -s https://popsandlove.com/en | grep -o -E '<meta name="(google-site-verification|msvalidate.01)"[^>]*>'`.

## 6. Refresh the link previews (to do)

Social networks cache a link's preview for days or weeks, so links shared before the switch keep the old one until they are
scraped again. For each of `https://popsandlove.com/bg`, `https://popsandlove.com/en` (and the vercel.app URLs, if they were shared):

- **Facebook, Messenger**: Facebook Sharing Debugger, <https://developers.facebook.com/tools/debug/>,
  "Scrape Again". It also shows any Open Graph warnings.
- **LinkedIn**: Post Inspector, <https://www.linkedin.com/post-inspector/>.
- **WhatsApp, Viber, Telegram, X**: no public refresh tool. To test a fresh preview, share the URL with a throwaway query string
  (`https://popsandlove.com/bg?v=1`); the canonical URL still points search engines to the clean one.

Do the same after changing the preview image or the page titles and descriptions later.
