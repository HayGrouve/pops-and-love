import type { Dictionary } from './types';

/** English (British). The source copy: the Bulgarian in bg.ts follows it. */
export const en: Dictionary = {
  meta: {
    title: 'Pops and Love | Handmade cake pops to order in Bulgaria',
    description:
      'Cake pops in 6 flavours, rolled and dipped by hand and baked fresh for the day you choose. Mix them in boxes of 6, 12 or 24 and order by phone.',
  },
  skip: 'Skip to content',
  nav: {
    aria: 'Main',
    flavours: 'Flavours',
    how: 'How to order',
    cta: 'Order a box',
  },
  switchTo: 'English, EN',
  hero: {
    line1: 'Cake pops,',
    line2: 'made to order.',
    sub: 'Baked fresh for the day you choose, in 6\u00a0flavours.',
    cta: 'Order a box',
    link: 'See the flavours',
    alt: '8 cake pops in the colours of the six flavours (raspberry pink, blueberry violet, lemon yellow, vanilla white, strawberry pink and caramel), speckled, some drizzled with chocolate and some with sugar pearls, standing on sticks in a dark fluted vase',
  },
  flavours: {
    title: 'The flavour guide',
    intro: 'Mix them however you like, in boxes of 6, 12 or\u00a024.',
    madeWith: 'Made with',
    close: 'Close',
    items: {
      raspberry: {
        name: 'Raspberry',
        note: 'Tart berry, white chocolate',
        alt: 'A deep pink raspberry cake pop with a chocolate drizzle',
        more: 'Raspberry: more about this flavour',
        hi: 'Hello, I’m Raspberry.',
        body: 'I’m vanilla sponge rolled with tart raspberry, dipped in white chocolate and finished with a dark drizzle.',
        made: ['raspberries', 'vanilla sponge', 'white chocolate', 'dark chocolate'],
      },
      blueberry: {
        name: 'Blueberry',
        note: 'Wild berries, vanilla cream',
        alt: 'A violet blueberry cake pop with a chocolate drizzle',
        more: 'Blueberry: more about this flavour',
        hi: 'Hello, I’m Blueberry.',
        body: 'I’m soft sponge with wild blueberries, bound with vanilla cream and dipped in a violet coat.',
        made: ['wild blueberries', 'vanilla cream', 'sponge', 'white chocolate'],
      },
      caramel: {
        name: 'Salted caramel',
        note: 'Slow-cooked caramel, sea salt',
        alt: 'A golden salted caramel cake pop with a chocolate drizzle',
        more: 'Salted caramel: more about this flavour',
        hi: 'Hello, I’m Salted caramel.',
        body: 'I’m brown-sugar sponge with caramel cooked slowly until it’s deep and dark, then a pinch of sea salt.',
        made: ['slow-cooked caramel', 'sea salt flakes', 'brown-sugar sponge', 'milk chocolate'],
      },
      strawberry: {
        name: 'Strawberry\u00a0&\u00a0cream',
        note: 'Ripe berry, whipped cream',
        alt: 'A pale pink strawberry and cream cake pop with a chocolate drizzle',
        more: 'Strawberry & cream: more about this flavour',
        hi: 'Hello, I’m Strawberry\u00a0& cream.',
        body: 'I’m summer in a bite: ripe strawberries folded into whipped cream and light sponge.',
        made: ['ripe strawberries', 'whipped cream', 'vanilla sponge', 'white chocolate'],
      },
      vanilla: {
        name: 'Vanilla bean',
        note: 'Real vanilla, nothing else',
        alt: 'An ivory vanilla bean cake pop with a chocolate drizzle',
        more: 'Vanilla bean: more about this flavour',
        hi: 'Hello, I’m Vanilla bean.',
        body: 'I’m the classic: real Madagascan vanilla seeds, buttery sponge, nothing else.',
        made: ['vanilla beans', 'butter sponge', 'white chocolate'],
      },
      lemon: {
        name: 'Lemon',
        note: 'Sharp curd, soft sponge',
        alt: 'A yellow lemon cake pop with a chocolate drizzle',
        more: 'Lemon: more about this flavour',
        hi: 'Hello, I’m Lemon.',
        body: 'I’m sharp lemon curd in soft sponge, bright and never too sweet.',
        made: ['lemon curd', 'lemon zest', 'soft sponge', 'white chocolate'],
      },
    },
  },
  craft: {
    title: ['Rolled, dipped', 'and finished', 'by hand.'],
    parts: [
      { name: 'Rolled', note: 'Scratch-\u2060baked sponge and buttercream' },
      { name: 'Dipped', note: 'A\u00a0coat of real chocolate' },
      { name: 'Finished', note: 'Drizzled by hand, one pop at\u00a0a\u00a0time' },
    ],
    note: 'Ask about macarons and celebration cakes too.',
    alt: 'A pink strawberry cake pop cut open: a sponge and buttercream centre inside a thin chocolate shell, with a dark chocolate drizzle on top',
  },
  how: {
    title: 'How to order',
    steps: [
      {
        title: 'Name the date',
        body: 'Say what you are celebrating and how many people are coming. Order at least 5\u00a0days ahead.',
      },
      {
        title: 'Choose your flavours',
        body: 'Pick from the guide or ask for a suggestion. You get a price before anything is baked.',
      },
      {
        title: 'Collect or have it delivered',
        body: 'Fresh on the day, boxed and ready to give.',
      },
    ],
    alt: '3 cake pops with sugar pearls, lemon yellow, raspberry pink and blueberry violet, standing in paper cases, their wooden sticks rising into the dark',
  },
  close: {
    title: ['Have a date', 'in mind?'],
    body: 'Call us with the date and the occasion for ideas and a price.',
    cta: 'Call',
  },
  /* -- Edge pages -- */
  status: {
    home: 'Back to the home page',
    notFound: {
      title: 'Page not found | Pops and Love',
      label: 'Error 404',
      heading: ['This page', 'wandered off.'],
      body: 'The link may be old, or the address may have a typo. Everything we bake is still on the home page.',
      say: 'Hello, I’m lost too.',
    },
    error: {
      title: 'Something went wrong | Pops and Love',
      label: 'Error',
      heading: ['Something', 'went wrong.'],
      body: 'A hiccup on our side, not yours. Try again in a moment, or head back to the home page.',
      say: 'Oh, crumbs.',
      retry: 'Try again',
    },
    offline: {
      title: 'Offline | Pops and Love',
      label: 'Offline',
      heading: ['No connection,', 'for now.'],
      body: 'This page needs the internet, and we couldn’t reach it. Check your connection and try again; pages you’ve opened recently may still work.',
      retry: 'Try again',
    },
    banner: {
      offline: 'You’re offline. Some things may not load until you’re back.',
      online: 'Back online.',
    },
  },
  footer: {
    navAria: 'Footer',
  },

  /* The privacy notice (/en/privacy) and its footer link */
  privacy: {
    link: 'Privacy',
    meta: {
      title: 'Privacy and cookies | Pops and Love, handmade cake pops',
      description:
        'How Pops and Love handles your data: no tracking cookies, one cookie for your language, cookieless statistics, and email orders used only to make yours.',
    },
    title: 'Privacy',
    updated: 'Last updated',
    intro:
      'Pops and Love is a small bakery, and this is a small website. It doesn’t track you and collects as little as it can. Here is exactly what happens to your data.',
    sections: [
      {
        title: 'Who we are',
        body: [
          'Pops and Love makes cake pops by hand in Bulgaria. We run this website and look after any personal data you send us. You can reach us at {email} or on {phone}.',
        ],
      },
      {
        title: 'Cookies and storage',
        body: [
          'There are no advertising or tracking cookies here, which is why you haven’t seen a cookie banner. Three things may be saved in your browser, only so the site works the way you expect:',
          [
            {
              name: 'NEXT_LOCALE',
              body: 'A cookie that remembers the language you picked with the switcher (bg or en), so the site opens in it next time. It is set only when you switch language, and it expires after a year.',
            },
            {
              name: 'pops-talked',
              body: 'A note in your browser’s local storage that you have opened one of the flavours’ speech bubbles, so the little hints stop. It never leaves your device.',
            },
            {
              name: 'Offline copies',
              plain: true,
              body: 'Copies of the pages you’ve opened (and of the page shown when you’re offline), and of the site’s fonts, images and scripts. They are kept in your browser’s Cache Storage, only on your device, so those pages can still open without a connection, and they are replaced when the site updates.',
            },
          ],
          'You can delete all three at any time in your browser’s settings.',
        ],
      },
      {
        title: 'Visit statistics',
        body: [
          'We use anonymous, cookieless usage statistics from our hosting provider Vercel: how many people visit, which pages they open, where they arrive from and how quickly the pages load. They set no cookies, don’t follow you to other sites and can’t tell us who you are.',
        ],
      },
      {
        title: 'Hosting',
        body: [
          'The site is hosted by Vercel Inc. Like any web server, theirs receives your IP address and basic details about your browser in order to send you the pages and keep the site secure. Vercel keeps these logs only briefly, and may process them outside the EU under the safeguards the GDPR requires.',
        ],
      },
      {
        title: 'Orders and messages',
        body: [
          'When you email us, we receive your email address and whatever you write: usually the date, the occasion, the number of guests and your flavours, and perhaps a phone number or a delivery address. We use it only to reply, give you a price, and make and deliver your order. Our email runs on Google’s Gmail.',
          'We don’t sell your details or share them with anyone, except what a courier needs if your order is delivered. We keep your messages for as long as your order needs them, and longer only where accounting law requires it.',
          'If you write to us on Instagram or TikTok, that platform’s own privacy policy applies to the conversation.',
        ],
      },
      {
        title: 'Your rights',
        body: [
          'You can ask us what data we hold about you, have it corrected or deleted, or object to how we use it: just write to {email}. If you think we have mishandled your data, you can also complain to Bulgaria’s Commission for Personal Data Protection ({cpdp}).',
        ],
      },
      {
        title: 'Changes',
        body: ['If anything here changes, we’ll update this page and the date at the top.'],
      },
    ],
  },
};
