import type { FactPagePath, Locale } from '@/lib/i18n';

/*
 * The words of the pages that show the owners' answers (lib/fact-pages.ts): the allergens, ordering, terms and about pages, their
 * links and the footer's company line. Apart from the main dictionaries on purpose: every sentence here is shown only together with the
 * answer it is about, so `pnpm facts` doesn't hold a "Delivery" heading against an answer of no delivery. tests/logic/fact-pages.spec.ts
 * checks they make none of the claims question 10 asks about. Placeholders in {braces} are filled in, or become links.
 */

interface Head {
  meta: { title: string; description: string };
  title: string;
  intro: string;
}

export interface FactPageWords {
  /** In the footer, the flavours section and the box's last step */
  links: Record<FactPagePath, string>;
  /** The longer name, where a link stands alone */
  allergensLink: string;
  company: { eik: string; vat: string };
  days: { one: string; many: string };
  none: string;
  allergens: Head & {
    ingredients: string;
    contains: string;
    traces: string;
    allergy: { title: string; body: string };
    storage: string;
    shelfLife: string;
    producer: string;
    bfsa: string;
  };
  ordering: Head & {
    when: { title: string; ahead: string; leadTime: string; urgent: string; urgentYes: string; urgentNo: string; daysOff: string; closed: string };
    replies: { title: string; who: string; howFast: string; confirmed: string };
    pickup: { title: string; city: string; address: string; hours: string; byAppointment: string; note: string };
    delivery: { title: string; how: string; free: string; agreed: string; freeFrom: string };
    payment: { title: string; methods: string; deposit: string; percent: string; how: string };
    changes: { title: string; cancel: string; changeDate: string; complaints: string };
    storage: { title: string; how: string; shelfLife: string };
  };
  terms: Head & {
    seller: { title: string; address: string; vat: string; bfsa: string; contact: string };
    scope: { title: string; body: string };
    prices: { title: string; included: string; notRegistered: string; delivery: string };
    contract: { title: string; body: string; confirmed: string; writing: string };
    getting: { title: string; body: string };
    withdrawal: { title: string; law: string; still: string };
    complaints: { title: string; rights: string; disputes: string };
    data: { title: string; body: string };
    /** The text of the links the paragraphs name */
    ordering: string;
    privacy: string;
  };
  about: Omit<Head, 'intro'> & { story: string; reviews: string; google: string; googleLink: string };
}

const en: FactPageWords = {
  links: { '/allergens': 'Allergens', '/ordering': 'Ordering', '/terms': 'Terms', '/about': 'About us' },
  allergensLink: 'Allergens and ingredients',
  company: { eik: 'EIK', vat: 'VAT' },
  days: { one: 'day', many: 'days' },
  none: 'none',
  allergens: {
    meta: {
      title: 'Allergens and ingredients | Pops and Love, cake pops',
      description: 'What is in every Pops and Love flavour, in each pop shape: the ingredients, the allergens, and the traces it may contain.',
    },
    title: 'Allergens',
    intro: 'The ingredients of each flavour, and the allergens the law asks us to name, in each pop shape.',
    ingredients: 'Ingredients',
    contains: 'Allergens',
    traces: 'May contain traces of',
    allergy: { title: 'Allergies', body: 'Have an allergy? Ask us before you order, at {email} or on {phone}.' },
    storage: 'Storage',
    shelfLife: 'Shelf life',
    producer: 'Made by',
    bfsa: 'BFSA registration',
  },
  ordering: {
    meta: {
      title: 'Order information | Pops and Love, cake pops',
      description: 'How ordering from Pops and Love works: when to order, how you get your box, paying, changes and cancelling, and storage.',
    },
    title: 'Ordering',
    intro: 'What to know before you send us your box.',
    when: {
      title: 'When to order',
      ahead: 'Order at least {days} ahead.',
      leadTime: 'Order ahead',
      urgent: 'Urgent orders',
      urgentYes: 'Possible.',
      urgentNo: 'Not taken.',
      daysOff: 'Days off',
      closed: 'Also closed',
    },
    replies: { title: 'Replies', who: 'Who replies', howFast: 'How fast', confirmed: 'Your order is confirmed' },
    pickup: { title: 'Pickup', city: 'Town', address: 'Address', hours: 'Hours', byAppointment: 'By appointment', note: 'Good to know' },
    delivery: { title: 'Delivery', how: 'How', free: 'free', agreed: 'agreed when you order', freeFrom: 'free from {amount}' },
    payment: { title: 'Payment', methods: 'Ways to pay', deposit: 'Deposit', percent: '{percent}% of the price', how: 'When and how' },
    changes: { title: 'Changes and cancelling', cancel: 'Cancelling', changeDate: 'Changing the date', complaints: 'Complaints' },
    storage: { title: 'Storage', how: 'How to keep them', shelfLife: 'Shelf life' },
  },
  terms: {
    meta: {
      title: 'Terms of sale | Pops and Love, cake pops',
      description: 'The terms of buying from Pops and Love: who sells, prices, how an order is made and confirmed, payment, cancelling and complaints.',
    },
    title: 'Terms of sale',
    intro: 'The terms that apply when you order from Pops and Love. Please read them before you send us your box.',
    seller: { title: 'Who sells', address: 'Registered address', vat: 'VAT number', bfsa: 'BFSA registration', contact: 'Contact' },
    scope: {
      title: 'These terms',
      body: 'They apply to every order placed with us from this site, by message or by phone. The site shows the pops and their prices and turns your box into a message; it takes no orders or payments itself.',
    },
    prices: {
      title: 'Prices',
      included: 'Prices are in euros and include VAT.',
      notRegistered: 'Prices are in euros and are final. We are not registered for VAT.',
      delivery: 'What delivery costs, where it costs extra, is in the {ordering}.',
    },
    contract: {
      title: 'How an order is made',
      body: 'You put a box together on the site and send it to us {channels}, or tell us it by phone. That is your order. The contract is made once we confirm the order to you.',
      confirmed: 'When an order is confirmed',
      writing: 'We confirm it in writing, in the same conversation, with the pops, the price and the date.',
    },
    getting: { title: 'Getting your order', body: 'How you get your order, and what that costs, is in the {ordering}.' },
    withdrawal: {
      title: 'Cancelling',
      law: 'Our pops are perishable and made to order for you, so the 14-day right to withdraw from a distance contract doesn’t apply to them (Consumer Protection Act, Art. 57, points 3 and 4; Directive 2011/83/EU, Art. 16(c) and (d)).',
      still: 'What you can still do:',
    },
    complaints: {
      title: 'Complaints',
      rights: 'This doesn’t limit your rights under the law when what you receive doesn’t match your order.',
      disputes: 'If we can’t agree, you can turn to the Commission for Consumer Protection ({kzp}), and to its conciliation committees to settle the dispute out of court.',
    },
    data: { title: 'Personal data', body: 'How we look after what you send us is in the {privacy}.' },
    ordering: 'order information',
    privacy: 'privacy notice',
  },
  about: {
    meta: { title: 'About us | Pops and Love, cake pops', description: 'The people behind Pops and Love cake pops, in their own words.' },
    title: 'About us',
    story: 'Our story',
    reviews: 'Reviews',
    google: 'On Google',
    googleLink: 'Our Google profile',
  },
};

const bg: FactPageWords = {
  links: { '/allergens': 'Алергени', '/ordering': 'Поръчки', '/terms': 'Общи условия', '/about': 'За нас' },
  allergensLink: 'Алергени и съставки',
  company: { eik: 'ЕИК', vat: 'ДДС №' },
  days: { one: 'ден', many: 'дни' },
  none: 'няма',
  allergens: {
    meta: {
      title: 'Алергени и съставки | Pops and Love, кейк попс',
      description: 'Какво има във всеки вкус на Pops and Love, във всяка форма: съставките, алергените и следите, които може да съдържа.',
    },
    title: 'Алергени',
    intro: 'Съставките на всеки вкус и алергените, които законът изисква да посочим, във всяка форма.',
    ingredients: 'Съставки',
    contains: 'Алергени',
    traces: 'Може да съдържа следи от',
    allergy: { title: 'Алергии', body: 'Имаш алергия? Попитай ни, преди да поръчаш: на {email} или на {phone}.' },
    storage: 'Съхранение',
    shelfLife: 'Годност',
    producer: 'Производител',
    bfsa: 'Регистрация в БАБХ',
  },
  ordering: {
    meta: {
      title: 'Информация за поръчките | Pops and Love, кейк попс',
      description: 'Как се поръчва от Pops and Love: кога да поръчаш, как получаваш кутията, плащане, промени и отказ, съхранение.',
    },
    title: 'Поръчки',
    intro: 'Какво да знаеш, преди да ни изпратиш кутията си.',
    when: {
      title: 'Кога да поръчаш',
      ahead: 'Поръчай поне {days} предварително.',
      leadTime: 'Предварително',
      urgent: 'Спешни поръчки',
      urgentYes: 'Възможни са.',
      urgentNo: 'Не приемаме.',
      daysOff: 'Почивни дни',
      closed: 'Затворено и на',
    },
    replies: { title: 'Отговори', who: 'Кой отговаря', howFast: 'Колко бързо', confirmed: 'Поръчката е потвърдена' },
    pickup: { title: 'Вземане на място', city: 'Град', address: 'Адрес', hours: 'Часове', byAppointment: 'По уговорка', note: 'Добре е да знаеш' },
    delivery: { title: 'Доставка', how: 'Как', free: 'безплатно', agreed: 'уговаря се при поръчката', freeFrom: 'безплатно от {amount}' },
    payment: { title: 'Плащане', methods: 'Начини на плащане', deposit: 'Капаро', percent: '{percent}% от цената', how: 'Кога и как' },
    changes: { title: 'Промени и отказ', cancel: 'Отказ', changeDate: 'Смяна на датата', complaints: 'Оплаквания' },
    storage: { title: 'Съхранение', how: 'Как да ги пазиш', shelfLife: 'Годност' },
  },
  terms: {
    meta: {
      title: 'Общи условия | Pops and Love, кейк попс',
      description: 'Условията за покупка от Pops and Love: продавач, цени, как се сключва и потвърждава поръчката, плащане, отказ и рекламации.',
    },
    title: 'Общи условия',
    intro: 'Условията, които важат, когато поръчваш от Pops and Love. Прочети ги, преди да ни изпратиш кутията си.',
    seller: { title: 'Продавач', address: 'Адрес на управление', vat: 'ДДС номер', bfsa: 'Регистрация в БАБХ', contact: 'Връзка' },
    scope: {
      title: 'За какво се отнасят',
      body: 'Те важат за всяка поръчка при нас, направена през този сайт, със съобщение или по телефона. Сайтът показва кейк попсовете и цените им и превръща кутията ти в съобщение; сам той не приема поръчки и плащания.',
    },
    prices: {
      title: 'Цени',
      included: 'Цените са в евро и включват ДДС.',
      notRegistered: 'Цените са в евро и са крайни. Не сме регистрирани по ДДС.',
      delivery: 'Колко струва доставката, когато се плаща отделно, е описано в {ordering}.',
    },
    contract: {
      title: 'Как се сключва договорът',
      body: 'Подреждаш кутия на сайта и ни я изпращаш {channels} или ни я казваш по телефона. Това е поръчката ти. Договорът е сключен, когато ти потвърдим поръчката.',
      confirmed: 'Кога поръчката е потвърдена',
      writing: 'Потвърждаваме я писмено, в същия разговор, с кейк попсовете, цената и датата.',
    },
    getting: { title: 'Получаване', body: 'Как получаваш поръчката си и колко струва това е описано в {ordering}.' },
    withdrawal: {
      title: 'Отказ',
      law: 'Нашите кейк попс са бързо развалящи се и се правят по твоя поръчка, затова правото на отказ от договор от разстояние в 14-дневен срок не се прилага за тях (чл. 57, т. 3 и 4 от Закона за защита на потребителите; чл. 16, букви „в“ и „г“ от Директива 2011/83/ЕС).',
      still: 'Какво можеш да направиш все пак:',
    },
    complaints: {
      title: 'Рекламации',
      rights: 'Това не ограничава правата ти по закон, когато полученото не съответства на поръчката ти.',
      disputes: 'Ако не се разберем, можеш да се обърнеш към Комисията за защита на потребителите ({kzp}) и към нейните помирителни комисии за извънсъдебно решаване на спора.',
    },
    data: { title: 'Лични данни', body: 'Как се грижим за това, което ни изпращаш, е описано в {privacy}.' },
    ordering: 'информацията за поръчките',
    privacy: 'политиката за поверителност',
  },
  about: {
    meta: { title: 'За нас | Pops and Love, кейк попс', description: 'Хората зад кейк попсовете на Pops and Love, с техни думи.' },
    title: 'За нас',
    story: 'Нашата история',
    reviews: 'Отзиви',
    google: 'В Google',
    googleLink: 'Профилът ни в Google',
  },
};

export const factPageWords: Record<Locale, FactPageWords> = { bg, en };
