import { leadDaysText } from '@/lib/site';
import type { Dictionary } from './types';

const days = leadDaysText('en');

/** English (British). The source copy: the Bulgarian in bg.ts follows it. */
export const en: Dictionary = {
  meta: {
    title: 'Pops and Love | Handmade cake pops to order in Bulgaria',
    description:
      'Cake pops in 6 flavours, rolled and dipped by hand and baked fresh for the day you choose. Mix them in boxes of 6 to 24 and order by phone.',
    descriptionBox:
      'Cake pops in 6 flavours, rolled and dipped by hand and baked fresh for the day you choose. Fill a box of 6 to 24 and see the price as you go.',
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
    cta: 'See the flavours',
    alt: '8 cake pops in the colours of the six flavours (raspberry pink, blueberry violet, lemon yellow, vanilla white, strawberry pink and caramel), speckled, some drizzled with chocolate and some with sugar pearls, standing on sticks in a dark fluted vase',
  },
  flavours: {
    title: 'The flavour guide',
    intro: 'Mix them however you like, in boxes of 6 to\u00a024.',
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
        body: `Say what you are celebrating and how many people are coming. Order at least ${days} ahead.`,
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
    stepsBox: [
      {
        title: 'Fill your box',
        body: 'Choose 6 to 24 pops in any mix of flavours and shapes. You see the price as you go.',
      },
      {
        title: 'Send it to us',
        body: `In one message, with your date. Order at least ${days} ahead.`,
      },
      {
        title: 'Collect or have it delivered',
        body: 'Fresh on the day, boxed and ready to give. Delivery is extra, priced when you order.',
      },
    ],
    alt: '3 cake pops with sugar pearls, lemon yellow, raspberry pink and blueberry violet, standing in paper cases, their wooden sticks rising into the dark',
  },
  close: {
    title: ['Have a date', 'in mind?'],
    body: 'Call us with the date and the occasion for ideas and a price.',
    box: {
      title: ['Something', 'bigger in\u00a0mind?'],
      body: 'An event, macarons, a cake, or just a question? Call or message us and we’ll work it out together.',
    },
    cta: 'Call',
  },
  /* -- Create your box (#25, #27, #23, #24, #29; strings no ticket gave are the build spec's, #33). Not rendered until slice 4. -- */
  box: {
    sizeName: 'Box of {size}',
    inShape: '{price} with {shape}',
    sizeLabel: 'Box size',
    sizesLine: 'A box holds any even number of pops from 6 to\u00a024, in any mix of flavours and shapes.',
    noScript: 'Turn on JavaScript to fill your box here, or call us and we’ll put it together.',
    sample: 'Sample prices, not real',
    sampleMark: { price: 'sample price', total: 'includes sample prices' },
    priceNote: {
      vat: 'Prices include VAT. Delivery is extra, priced when you order.',
      noVat: 'Final prices. Delivery is extra, priced when you order.',
    },
    popShapes: {
      cakepop: { label: 'Cake pop', one: 'cake pop', many: 'cake pops' },
      disc: { label: 'Disc', one: 'disc', many: 'discs' },
      cakesicle: { label: 'Cakesicle', one: 'cakesicle', many: 'cakesicles' },
    },
    flavourShapes: '{flavour}: {shapes}',
    flavourJoin: '; ',
    steps: {
      aria: 'Steps',
      labels: ['Fill it', 'Your box'],
      name: 'Step {n}: {label}',
      detail: [', {count} of {size}', ', {price}'],
      headings: ['Fill your box', 'Your box of {size}'],
    },
    flavourInBox: '{flavour}, {n} in the box: {shapes}',
    shapeCount: '{count} {shape}',
    shapesGroup: '{flavour} shapes',
    // "a" before the flavour (here) and before the shape (shortcuts.fillLastOne): every flavour's and shape's name starts with a
    // consonant (a vowel-initial one would need "an")
    add: 'Add a {flavour} {shape}',
    takeOut: 'Take out a {flavour} {shape}',
    label: { pops: '{name}. {parts}', empty: '{n} empty', emptyOne: '1 empty' },
    tally: {
      soFar: '{count} of {size} · {price} so far',
      full: '{size} of {size} · {price} box price',
    },
    toGo: '{n} more pops to go',
    toGoOne: '1 more pop to go',
    seeYourBox: 'See your box',
    shortcuts: {
      fillRest: 'Fill with…',
      mixRest: 'Mix evenly',
      mixRestName: 'Mix evenly',
      clear: 'Empty the box',
      fillLast: 'Fill the last {n} with {shape}',
      fillLastOne: 'Fill the last one with a {shape}',
      shape: 'Fill and mix with',
    },
    undo: 'Undo',
    live: {
      inBox: '{flavour}: {count} {shape} in the box.',
      noneInBox: '{flavour}: no {shape} in the box.',
      sampleSuffix: ' (includes sample prices)',
      soFar: '{count} of {size}, {price} so far',
      full: '{size} of {size}, box price {price}',
      nowFull: 'Your box is full: {size} of {size}, box price {price}.',
      nowEmpty: 'Your box is empty.',
      nowSize: 'Now a box of {size}.',
      filled: 'The last {n} are {flavour} {shape}.',
      filledOne: {
        cakepop: 'The last one is a {flavour} cake pop.',
        disc: 'The last one is a {flavour} disc.',
        cakesicle: 'The last one is a {flavour} cakesicle.',
      },
      mixed: 'The last {n} are mixed evenly, all {shape}.',
      cleared: 'Your box is empty: all {n} came out.',
      clearedOne: {
        cakepop: 'Your box is empty: the only pop came out.',
        disc: 'Your box is empty: the only pop came out.',
        cakesicle: 'Your box is empty: the only pop came out.',
      },
      backAsItWas: 'Back as it was.',
      backToSize: 'Back to a box of {size}.',
      sizeDown: 'A box of {size} holds {size}, so your newest {n} came out.',
      sizeDownOne: {
        cakepop: 'A box of {size} holds {size}, so your newest pop, a {flavour} cake pop, came out.',
        disc: 'A box of {size} holds {size}, so your newest pop, a {flavour} disc, came out.',
        cakesicle: 'A box of {size} holds {size}, so your newest pop, a {flavour} cakesicle, came out.',
      },
      sizeDownNote: { one: '1 pop came out', many: '{n} pops came out' },
      startedOver: 'Your box is cleared.',
    },
    boxFull: {
      offer: 'Your box is full.',
      said: 'Your box is full. Take a pop out to make room, or make it a box of {size}.',
      last: 'Your box is full. Take a pop out to make room.',
      button: 'Make it a box of {size}',
    },
    restored: 'Your box is where you left it.',
    startOver: 'Start over',
    offMenu: {
      one: {
        m: '{flavour} isn’t on the menu any more, so it came out of your box.',
        f: '{flavour} isn’t on the menu any more, so it came out of your box.',
      },
      many: '{flavours} aren’t on the menu any more, so they came out of your box.',
      // English needs no article or gender: flavours on the menu are named from `flavours.items`. Add one here only once it leaves.
      names: {},
      sizes: 'The Mini and Large sizes aren’t on the menu any more, so those pops came out of your box.',
      pairs: 'Some pops aren’t on the menu in that shape any more, so they came out of your box.',
    },
    finish: {
      send: 'Send on Viber',
      whatsapp: 'WhatsApp',
      call: 'Call',
      copy: 'Copy',
      orderAhead: `Order at least ${days} ahead.`,
      copiedSend: 'Your order is in the message. It’s copied too, if the chat opens empty',
      copied: 'Copied',
      copyFailed: 'We couldn’t copy it: the text is selected, copy it from there',
      didntOpen: {
        others: 'Viber didn’t open? Send it {channels}, copy it, or call us',
        alone: 'Viber didn’t open? Copy it or call us',
      },
    },
    order: {
      title: 'Your order',
      box: 'The box',
      discount: 'Discount',
      total: 'Total',
      vatIncluded: 'VAT included',
      blanks: 'In the message, add the date and whether you’ll collect it or want it delivered.',
      message: 'See the message',
    },
    summary: {
      greeting: 'Hello Pops and Love! I’d like this box:',
      size: 'Box of {size}',
      line: '{flavour}: {shapes}',
      charge: '{label}: {price}',
      price: 'Price: {price}, VAT included',
      priceNoVat: 'Price: {price}',
      sampleNote: 'Some of these prices are samples for now: we’ll confirm the price.',
      date: 'Date: ',
      delivery: 'Collect or delivery: ',
    },
    channels: {
      on: { viber: 'on Viber', whatsapp: 'on WhatsApp' },
    },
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
        id: 'storage',
        title: 'Cookies and storage',
        body: [
          'There are no advertising or tracking cookies here, which is why you haven’t seen a cookie banner. Four things may be saved in your browser, only so the site works the way you expect:',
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
              name: 'pops-craft-opened',
              body: 'A note in your browser’s session storage that you have scrolled the cake pop in “Rolled, dipped and finished by hand” open, so it stays open for the rest of your visit. It’s deleted when you close the tab and never leaves your device.',
            },
            {
              name: 'Offline copies',
              plain: true,
              body: 'Copies of the pages you’ve opened (and of the page shown when you’re offline), and of the site’s fonts, images and scripts. They are kept in your browser’s Cache Storage, only on your device, so those pages can still open without a connection, and they are replaced when the site updates.',
            },
          ],
          'You can delete all four at any time in your browser’s settings.',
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
        id: 'orders',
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
    box: {
      description:
        'How Pops and Love handles your data: no tracking cookies, one cookie for your language, cookieless statistics, and messages used only to make your order.',
      storage: {
        intro:
          'There are no advertising or tracking cookies here, which is why you haven’t seen a cookie banner. Five things may be saved in your browser, only so the site works the way you expect:',
        item: {
          name: 'pops-box',
          body: 'Your box while you put it together: its size and the flavour and shape of each pop in it. It’s kept in your browser’s local storage so it’s still there after a reload, a trip to Viber or closing the tab. It never leaves your device. It’s deleted 24\u00a0hours after your last change, or straight away when you tap “Start over”.',
        },
        outro: 'You can delete all five at any time in your browser’s settings.',
      },
      messages: {
        many: 'If you call us or send us your box {channels}, we receive your phone number, your name as it shows in the app, and what you send: the flavours, the price, your date and how you’d like to get your order. We use it the same way. {carriers} carry those conversations under their own privacy policies.',
        one: 'If you call us or send us your box {channels}, we receive your phone number, your name as it shows in the app, and what you send: the flavours, the price, your date and how you’d like to get your order. We use it the same way. {carriers} carries those conversations under its own privacy policy.',
      },
    },
  },
};
