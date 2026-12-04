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
  /** The box's last step: the words before its links, and the terms' link there, short so the line fits a phone */
  beforeSend: { lead: string; terms: string };
  company: { eik: string; vat: string };
  days: { one: string; many: string };
  none: string;
  allergens: Head & {
    /** The title, description and intro once every flavour's ingredients are in too; until then the page promises only allergens */
    full: { meta: { title: string; description: string }; intro: string };
    /** The table at the top: an allergen per row, the flavours that have it, then those that may have traces */
    glance: { title: string; caption: string; allergen: string; contains: string; traces: string; all: string; none: string; absent: string };
    /** Before a shape's own extra allergens, in the ingredients */
    also: string;
    ingredients: string;
    contains: string;
    traces: string;
    allergy: { title: string; body: string };
    storage: string;
    storageHow: string;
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
    withdrawal: { title: string; law: string; custom: string; still: string };
    /** Only on a preview before the terms are checked (lib/facts-load.ts termsDraft) */
    draft: string;
    complaints: { title: string; rights: string; disputes: string };
    data: { title: string; body: string };
    /** The text of the links the paragraphs name */
    ordering: string;
    privacy: string;
  };
  about: Omit<Head, 'intro'> & { story: string; reviews: string; reviewsNote: string; google: string; googleLink: string };
  /** The privacy notice's lines that need question 21's answer */
  privacy: { controller: string; controllerCompany: string; kept: string };
}

const en: FactPageWords = {
  links: { '/allergens': 'Allergens', '/ordering': 'Ordering', '/terms': 'Terms', '/about': 'About us' },
  allergensLink: 'Allergens in every flavour',
  beforeSend: { lead: 'Before you send:', terms: 'Terms' },
  company: { eik: 'EIK', vat: 'VAT' },
  days: { one: 'day', many: 'days' },
  none: 'none',
  allergens: {
    meta: {
      title: 'Allergens | Pops and Love, cake pops',
      description: 'The allergens in every Pops and Love flavour, in each pop shape, and the traces it may contain.',
    },
    title: 'Allergens',
    intro: 'The allergens the law asks us to name, in every flavour and pop shape.',
    full: {
      meta: {
        title: 'Allergens and ingredients | Pops and Love, cake pops',
        description: 'What is in every Pops and Love flavour, in each pop shape: the ingredients, the allergens, and the traces it may contain.',
      },
      intro: 'The ingredients of each flavour, and the allergens the law asks us to name, in each pop shape.',
    },
    glance: {
      title: 'At a glance',
      caption: 'The allergens in our flavours',
      allergen: 'Allergen',
      contains: 'Contained in',
      traces: 'May contain traces',
      all: 'All flavours',
      none: 'None',
      absent: 'In none of our flavours, not even as traces: {list}.',
    },
    also: 'also',
    ingredients: 'Ingredients',
    contains: 'Allergens',
    traces: 'May contain traces of',
    allergy: { title: 'Allergies', body: 'Have an allergy? Ask us before you order, at {email} or on {phone}.' },
    storage: 'Storage',
    storageHow: 'How to keep them',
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
      ahead: 'At least {days}.',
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
    payment: { title: 'Payment', methods: 'Ways to pay', deposit: 'Advance payment', percent: '{percent}% of the price', how: 'When and how' },
    changes: { title: 'Changes and cancelling', cancel: 'Cancelling an order', changeDate: 'Changing the date', complaints: 'Complaints' },
    storage: { title: 'Storage', how: 'How to keep them', shelfLife: 'Shelf life' },
  },
  terms: {
    meta: {
      title: 'Terms of sale | Pops and Love, cake pops',
      description: 'The terms of buying from Pops and Love: who sells, prices, how an order is made and confirmed, payment, withdrawal and complaints.',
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
      writing: 'We confirm it in writing, in the same conversation, with its key terms: our company’s name, the pops, the final price, the date and how you get your order, the advance payment if there is one, that the right of withdrawal doesn’t apply, and a link to these terms.',
    },
    getting: { title: 'Getting your order', body: 'How you get your order, and what that costs, is in the {ordering}.' },
    withdrawal: {
      title: 'Right of withdrawal',
      law: 'Our pops are food that spoils quickly, so the 14-day right of withdrawal from a distance contract doesn’t apply to them (Consumer Protection Act, Art. 57, point 4; Directive 2011/83/EU, Art. 16(d)).',
      custom: 'If an order is made to your own specifications, beyond choosing our flavours and shapes, that excludes it as well (the Act’s Art. 57, point 3; the Directive’s Art. 16(c)).',
      still: 'What you can still do:',
    },
    draft: 'Draft, for checking: these terms are not in force yet.',
    complaints: {
      title: 'Complaints',
      rights: 'When what you receive doesn’t conform to the contract, you have the legal guarantee of conformity under the Digital Content and Digital Services and Sale of Goods Act: you can ask for the pops to be replaced or, where that can’t be done, for a lower price or your money back. Nothing in these terms limits it.',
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
    reviewsNote: 'We show only reviews from customers whose orders we have in our chats, with their permission.',
    google: 'On Google',
    googleLink: 'Our Google profile',
  },
  privacy: {
    controller: 'The controller of your personal data is {name}.',
    controllerCompany: 'The controller of your personal data is {name}, EIK {eik}, {address}.',
    kept: 'For us, that is {time}.',
  },
};

const bg: FactPageWords = {
  links: { '/allergens': 'Алергени', '/ordering': 'Поръчки', '/terms': 'Общи условия', '/about': 'За нас' },
  allergensLink: 'Алергените във всеки вкус',
  beforeSend: { lead: 'Преди да изпратиш:', terms: 'Условия' },
  company: { eik: 'ЕИК', vat: 'ДДС №' },
  days: { one: 'ден', many: 'дни' },
  none: 'няма',
  allergens: {
    meta: {
      title: 'Алергени | Pops and Love, кейк попс',
      description: 'Алергените във всеки вкус на Pops and Love, във всяка форма, и следите, които може да съдържа.',
    },
    title: 'Алергени',
    intro: 'Алергените, които законът изисква да посочим, във всеки вкус и форма.',
    full: {
      meta: {
        title: 'Алергени и съставки | Pops and Love, кейк попс',
        description: 'Какво има във всеки вкус на Pops and Love, във всяка форма: съставките, алергените и следите, които може да съдържа.',
      },
      intro: 'Съставките на всеки вкус и алергените, които законът изисква да посочим, във всяка форма.',
    },
    glance: {
      title: 'Накратко',
      caption: 'Алергените във вкусовете ни',
      allergen: 'Алерген',
      contains: 'Съдържат го',
      traces: 'Може да съдържат следи',
      all: 'Всички вкусове',
      none: 'Няма',
      absent: 'В нито един от вкусовете ни, дори като следи: {list}.',
    },
    also: 'също',
    ingredients: 'Съставки',
    contains: 'Алергени',
    traces: 'Може да съдържа следи от',
    allergy: { title: 'Алергии', body: 'Имаш алергия? Попитай ни, преди да поръчаш: на {email} или на {phone}.' },
    storage: 'Съхранение',
    storageHow: 'Как да ги пазиш',
    shelfLife: 'Годност',
    producer: 'Производител',
    bfsa: 'Регистрация в БАБХ',
  },
  ordering: {
    meta: {
      title: 'Информация за поръчките | Pops and Love, кейк попс',
      description: 'Как се поръчва от Pops and Love: кога да поръчаш, как получаваш кутията, плащане, промени и анулиране, съхранение.',
    },
    title: 'Поръчки',
    intro: 'Какво да знаеш, преди да ни изпратиш кутията си.',
    when: {
      title: 'Кога да поръчаш',
      ahead: 'Поне {days}.',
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
    payment: { title: 'Плащане', methods: 'Начини на плащане', deposit: 'Аванс', percent: '{percent}% от цената', how: 'Кога и как' },
    changes: { title: 'Промени и анулиране', cancel: 'Анулиране на поръчката', changeDate: 'Смяна на датата', complaints: 'Оплаквания' },
    storage: { title: 'Съхранение', how: 'Как да ги пазиш', shelfLife: 'Годност' },
  },
  terms: {
    meta: {
      title: 'Общи условия | Pops and Love, кейк попс',
      description: 'Условията за покупка от Pops and Love: продавач, цени, как се сключва и потвърждава поръчката, плащане, право на отказ и рекламации.',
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
      writing: 'Потвърждаваме я писмено, в същия разговор, с основните ѝ условия: името на фирмата, кейк попсовете, крайната цена, датата и как получаваш поръчката, аванса, ако има такъв, че правото на отказ не се прилага, и връзка към тези условия.',
    },
    getting: { title: 'Получаване', body: 'Как получаваш поръчката си и колко струва това е описано в {ordering}.' },
    withdrawal: {
      title: 'Право на отказ',
      law: 'Кейк попсовете ни са бързо развалящи се храни, затова правото на отказ от договор от разстояние в 14-дневен срок не се прилага за тях (чл. 57, т. 4 от Закона за защита на потребителите; чл. 16, буква „г“ от Директива 2011/83/ЕС).',
      custom: 'Ако поръчката е направена по твои индивидуални изисквания, отвъд избора на наши вкусове и форми, и това я изключва (чл. 57, т. 3 от закона; чл. 16, буква „в“ от директивата).',
      still: 'Какво можеш да направиш все пак:',
    },
    draft: 'Чернова за проверка: тези условия още не са в сила.',
    complaints: {
      title: 'Рекламации',
      rights: 'Когато полученото не съответства на договора, имаш право на законовата гаранция за съответствие по Закона за предоставянето на цифрово съдържание и цифрови услуги и за продажбата на стоки: можеш да поискаш замяна на кейк попсовете, а ако тя не е възможна – по-ниска цена или връщане на парите. Нищо в тези условия не я ограничава.',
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
    reviewsNote: 'Показваме само отзиви от клиенти, чиито поръчки са в чатовете ни, и само с тяхно разрешение.',
    google: 'В Google',
    googleLink: 'Профилът ни в Google',
  },
  privacy: {
    controller: 'Администратор на личните ти данни е {name}.',
    controllerCompany: 'Администратор на личните ти данни е {name}, ЕИК {eik}, {address}.',
    kept: 'При нас този срок е {time}.',
  },
};

export const factPageWords: Record<Locale, FactPageWords> = { bg, en };
