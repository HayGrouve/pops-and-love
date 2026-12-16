import { allFlavoursText, boxLimitsText, flavourCountText, leadDaysText, mixText } from '@/lib/rules';
import type { Dictionary } from './types';

const days = leadDaysText('en');
/** The smallest and the biggest box */
const sizes = boxLimitsText('en');
const mix = mixText('en');
const flavours = flavourCountText('en');
/** True whatever delivery costs, so it names no price */
const delivery = 'When you order, we’ll tell you what delivery costs.';
/** With VAT, the note says nothing final, so it is the same while any price is a sample */
const withVat = `Prices include VAT. ${delivery}`;

/** English (British). The source copy: the Bulgarian in bg.ts follows it. */
export const en: Dictionary = {
  meta: {
    title: 'Pops and Love | Handmade cake pops to order in Bulgaria',
    description:
      `Cake pops in ${flavours}, rolled and dipped by hand and baked fresh for the day you choose. Fill a box of ${sizes} and see the price as you go.`,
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
    sub: `Baked fresh for the day you choose, in ${flavours}.`,
    cta: 'See the flavours',
    alt: `8 cake pops in the colours of the ${allFlavoursText('en')} (cocoa in milk-chocolate brown, vanilla in warm cream, brownie in deep brown, red velvet in deep red, funfetti in white with sprinkles of every colour and Oreo in grey-white flecked with black), five with a dark drizzle and two with white pearls, standing on sticks in a dark fluted vase`,
  },
  flavours: {
    title: 'The flavour guide',
    intro: `Mix them however you like, in boxes of ${sizes}.`,
    madeWith: 'Made with',
    close: 'Close',
    toBox: 'Fill a box with them',
    items: {
      cocoa: {
        name: 'Cocoa',
        note: 'Deep cocoa, smooth and sweet',
        alt: 'A milk-chocolate brown cocoa cake pop with a dark drizzle',
        more: 'Cocoa: more about this flavour',
        hi: 'Hello, I’m Cocoa.',
        body: 'Inside I hide a tender cocoa sponge, and outside I wear a soft chocolate coat: a real treat.',
        made: [],
      },
      vanilla: {
        name: 'Vanilla',
        note: 'Soft, creamy, classic',
        alt: 'A vanilla cake pop in a warm cream coat, with a dark drizzle',
        more: 'Vanilla: more about this flavour',
        hi: 'Hello, I’m Vanilla.',
        body: 'I’m the classic: a soft, delicate vanilla sponge inside, wrapped in a smooth coat outside.',
        made: [],
      },
      brownie: {
        name: 'Brownie',
        note: 'Dark, dense, rich',
        alt: 'A deep brown brownie cake pop with a dark drizzle',
        more: 'Brownie: more about this flavour',
        hi: 'Hello, I’m Brownie.',
        body: 'Inside I hide a rich, moist brownie centre full of deep chocolate flavour, and outside I wear a delicate chocolate coat.',
        made: [],
      },
      redvelvet: {
        name: 'Red velvet',
        note: 'Soft, with a hint of cocoa',
        alt: 'A red velvet cake pop in a deep red coat, with a dark drizzle',
        more: 'Red velvet: more about this flavour',
        hi: 'Hello, I’m Red\u00a0velvet.',
        body: 'I’m soft and velvety inside, with a gentle hint of cocoa, wrapped in a coat of white or milk chocolate.',
        made: [],
      },
      funfetti: {
        name: 'Funfetti',
        note: 'Sweet, with sprinkles',
        alt: 'A white funfetti cake pop covered in sprinkles of every colour, with a dark drizzle',
        more: 'Funfetti: more about this flavour',
        hi: 'Hello, I’m Funfetti.',
        body: 'A soft vanilla sponge with colourful sugar strands inside and a smooth coat outside: a real party in one bite.',
        made: [],
      },
      oreo: {
        name: 'Oreo',
        note: 'Creamy, flecked with black',
        alt: 'A grey-white Oreo cake pop flecked with black, with a dark drizzle',
        more: 'Oreo: more about this flavour',
        hi: 'Hello, I’m Oreo.',
        body: 'I have a soft sponge with Oreo biscuits inside and a smooth chocolate coat outside.',
        made: [],
      },
    },
  },
  craft: {
    title: ['Rolled, dipped', 'and finished', 'by hand.'],
    parts: [
      { name: 'Rolled', note: 'Soft cake, crumbled and rolled' },
      { name: 'Dipped', note: 'A\u00a0thin, smooth coat' },
      { name: 'Finished', note: 'Drizzled by hand, one pop at\u00a0a\u00a0time' },
    ],
    alt: 'A funfetti cake pop cut open: a cream crumb with sprinkles of every colour inside a thin pale pink shell, with a dark drizzle on top',
  },
  how: {
    title: 'How to order',
    steps: [
      {
        title: 'Fill your box',
        body: `Choose ${sizes} pops in any mix of ${mix}. You see the price as you go.`,
      },
      {
        title: 'Send it to us',
        body: `In one message, with your date. Order at least ${days} ahead.`,
      },
      {
        title: 'Collect or have it delivered',
        body: `Fresh on the day, boxed and ready to give. ${delivery}`,
      },
    ],
    alt: '3 cake pops with tiny white pearls (vanilla in cream, red velvet in deep red and cocoa in milk-chocolate brown) standing in paper cases, their wooden sticks rising into the dark',
  },
  close: {
    title: ['Something', 'bigger in\u00a0mind?'],
    body: 'A wedding, a first birthday, a graduation or another occasion? We make pops with custom decorations. Call or message us and we’ll work it out together.',
    cta: 'Call',
  },
  /* -- Create your box -- */
  box: {
    sizeName: 'Box of {size}',
    inShape: '{price} with {shape}',
    sizeLabel: 'Box size',
    sizesLine: `A box holds any even number of pops from ${sizes}, in any mix of ${mix}.`,
    noScript: 'Turn on JavaScript to fill your box here, or call us and we’ll put it together.',
    notLoaded: 'The box didn’t load. Reload the page, or call us on {phone} and we’ll put it together.',
    sampleMark: { price: 'sample price', total: 'includes sample prices' },
    priceNote: {
      vat: withVat,
      noVat: `Final prices. ${delivery}`,
      whileSamples: { vat: withVat, noVat: delivery },
    },
    popShapes: {
      cakepop: { label: 'Cake pop', one: 'cake pop', many: 'cake pops' },
      disc: { label: 'Disc', one: 'disc', many: 'discs' },
      cakesicle: { label: 'Cakesicle', one: 'cakesicle', many: 'cakesicles' },
    },
    weight: { shown: 'about {grams}\u00a0g', spoken: 'about {grams} grams' },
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
    // {a} before the flavour: "a", or "an" before a name starting with a vowel ("an Oreo disc", lib/box-text.ts). The "a" before
    // the shape (shortcuts.fillLastOne) is written out: every shape's name starts with a consonant
    add: 'Add {a} {flavour} {shape}',
    takeOut: 'Take out {a} {flavour} {shape}',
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
        cakepop: 'The last one is {a} {flavour} cake pop.',
        disc: 'The last one is {a} {flavour} disc.',
        cakesicle: 'The last one is {a} {flavour} cakesicle.',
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
        cakepop: 'A box of {size} holds {size}, so your newest pop, {a} {flavour} cake pop, came out.',
        disc: 'A box of {size} holds {size}, so your newest pop, {a} {flavour} disc, came out.',
        cakesicle: 'A box of {size} holds {size}, so your newest pop, {a} {flavour} cakesicle, came out.',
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
        n: '{flavour} isn’t on the menu any more, so it came out of your box.',
      },
      many: '{flavours} aren’t on the menu any more, so they came out of your box.',
      // English needs no article or gender: flavours on the menu are named from `flavours.items`, so only the gone ones are here.
      names: {
        raspberry: { name: 'Raspberry', gender: 'f' },
        blueberry: { name: 'Blueberry', gender: 'f' },
        caramel: { name: 'Salted caramel', gender: 'm' },
        strawberry: { name: 'Strawberry\u00a0&\u00a0cream', gender: 'f' },
        lemon: { name: 'Lemon', gender: 'm' },
      },
      sizes: 'The Mini and Large sizes aren’t on the menu any more, so those pops came out of your box.',
      pairs: 'Some pops aren’t on the menu in that shape any more, so they came out of your box.',
      size: {
        kept: 'We don’t sell boxes of {from} any more, so yours is now a box of {to}.',
        out: 'We don’t sell boxes of {from} any more, so yours is now a box of {to}. The newest pops came out.',
      },
    },
    finish: {
      send: 'Send on Viber',
      whatsapp: 'WhatsApp',
      sendWhatsapp: 'Send on WhatsApp',
      call: 'Call',
      copy: 'Copy',
      orderAhead: `Order at least ${days} ahead.`,
      copiedSend: 'Your order goes out only when you press Send in Viber itself. If the chat is empty or the text is cut short, paste it: we’ve copied it. If you’ve already sent it, don’t send it again. The order counts once we confirm it in the chat.',
      notCopiedSend: 'Your order goes out only when you press Send in Viber itself. We couldn’t copy the text, but we’ve selected it: if the chat is empty or the text is cut short, copy it from here. If you’ve already sent it, don’t send it again. The order counts once we confirm it in the chat.',
      dayGone: 'We stopped before sending: the day you picked is now too soon. Choose another, or press again to go on without a date.',
      copied: 'Copied',
      copyFailed: 'We couldn’t copy it: the text is selected, copy it from there',
      didntOpen: {
        others: 'Viber didn’t open? Send it {channels}, copy it, or call us',
        alone: 'Viber didn’t open? Copy it or call us',
      },
    },
    order: {
      title: 'Your order',
      pops: 'The pops',
      box: 'The box',
      discount: 'Discount',
      total: 'Total',
      message: 'See the message',
    },
    handover: {
      date: 'Date',
      optional: '(optional)',
      choose: 'Choose a day',
      early: 'The earliest is {date}.',
      closed: 'We’re closed that day: choose another.',
      late: 'Too far ahead: choose a day within a year.',
      format: 'Write it as {example}.',
      leftOut: 'The date you picked won’t go in the message.',
      leftOutTyped: 'What you typed won’t go in the message.',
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
      dateIs: 'Date: {date}',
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
        'How Pops and Love handles your data: no tracking cookies, one cookie for your language, cookieless statistics, and messages used only to make your order.',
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
          'There are no advertising or tracking cookies here, which is why you haven’t seen a cookie banner. Six things may be saved in your browser, only so the site works the way you expect:',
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
              name: 'pops-box',
              body: 'Your box while you put it together: its size, the flavour and shape of each pop in it, and the day you want it, if you pick one. It’s kept in your browser’s local storage so it’s still there after a reload, a trip to Viber or closing the tab. It never leaves your device. It’s deleted 24\u00a0hours after your last change, or straight away when you tap “Start over”.',
            },
            {
              name: 'pops-craft-opened',
              body: 'A note in your browser’s session storage that you have scrolled the cake pop in “Rolled, dipped and finished by hand” open, so it stays open for the rest of your visit. It’s deleted when you close the tab and never leaves your device.',
            },
            {
              name: 'pops-place:…',
              body: 'A note in your browser’s session storage, one for each page you’ve opened, of your place on it, so a reload or the Back and Forward buttons bring you back there. It holds only numbers: the part of the page you’re at and how tall it is, how far the page is scrolled and how wide the window is. It’s deleted when you close the tab and never leaves your device.',
            },
            {
              name: 'Offline copies',
              plain: true,
              body: 'Copies of the pages you’ve opened (and of the page shown when you’re offline), and of the site’s fonts, images and scripts. They are kept in your browser’s Cache Storage, only on your device, so those pages can still open without a connection, and they are replaced when the site updates.',
            },
          ],
          'You can delete all six at any time in your browser’s settings.',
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
          '{messages}',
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
    messages: {
      many: 'If you call us or send us your box {channels}, we receive your phone number, your name as it shows in the app, and what you send: the flavours, the price and, if you add it, the date. We use it the same way. {carriers} carry those conversations under their own privacy policies.',
      one: 'If you call us or send us your box {channels}, we receive your phone number, your name as it shows in the app, and what you send: the flavours, the price and, if you add it, the date. We use it the same way. {carriers} carries those conversations under its own privacy policy.',
    },
  },
};
