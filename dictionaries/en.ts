import type { Dictionary } from './types';

/** English (British). The source copy: the Bulgarian in bg.ts follows it. */
export const en: Dictionary = {
  meta: {
    title: 'Pops and Love | Cake pops, made to order',
    description:
      'Cake pops in 6 flavours, rolled and dipped by hand and baked fresh for your date. Boxes of 6, 12 or 24.',
  },
  skip: 'Skip to content',
  nav: {
    aria: 'Main',
    flavours: 'Flavours',
    how: 'How to order',
    cta: 'Order a box',
  },
  switchTo: 'English (EN)',
  hero: {
    line1: 'Cake pops,',
    line2: 'made to order.',
    sub: 'Baked fresh for the day you choose, in 6\u00a0flavours.',
    cta: 'Order a box',
    link: 'See the flavours',
    alt: '7 milk chocolate cake pops dusted with gold sugar, standing on sticks in a dark fluted vase',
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
    body: 'Sponge baked from scratch, crumbled with buttercream and dipped in real chocolate, one pop at a time.',
    note: 'Ask about macarons and celebration cakes too.',
    alt: 'A hand holding a dark chocolate cakesicle with pink drizzle, pink sugar crystals and a little pink sugar bow',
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
    alt: '3 rose and cream cake pops with sugar pearls, standing in paper cases, their wooden sticks rising into the dark',
  },
  close: {
    title: ['Have a date', 'in mind?'],
    body: 'Email the date and the occasion for ideas and a price.',
    cta: 'Order by email',
    mailto:
      'mailto:popsandlove@gmail.com?subject=Cake%20pop%20order&body=Date%3A%20%0AOccasion%3A%20%0AHow%20many%20people%3A%20%0AFlavours%3A%20',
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
      body: 'This page needs the internet, and we couldn’t reach it. Check your connection and try again; pages you’ve already opened still work.',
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
};
