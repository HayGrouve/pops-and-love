/**
 * The site's address, in one place. Set NEXT_PUBLIC_SITE_URL to the real domain (e.g. https://popsandlove.bg) and every
 * canonical URL, hreflang link, Open Graph URL, sitemap entry and JSON-LD id follows. Without it, a Vercel deployment uses its
 * production domain, and local development uses localhost.
 */
function siteUrl(): string {
  const explicit = process.env.NEXT_PUBLIC_SITE_URL;
  if (explicit) return explicit.replace(/\/+$/, '');
  const vercel = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  if (vercel) return `https://${vercel}`;
  return 'http://localhost:3000';
}

export const SITE_URL = siteUrl();

export const SITE_NAME = 'Pops and Love';

export const CONTACT = {
  email: 'popsandlove@gmail.com',
  /** E.164; shown locally as 0878 837 052 */
  telephone: '+359878837052',
  telephoneDisplay: '+359 878 837 052',
  /** The local form, as on the business card: the order button's label */
  telephoneLocal: '0878 837 052',
  instagram: 'https://www.instagram.com/popsandlovee/',
  instagramHandle: '@popsandlovee',
  tiktok: 'https://www.tiktok.com/@popsandlovee',
  tiktokHandle: '@popsandlovee',
} as const;

/** The page background (black cherry): theme colour, icons, Open Graph image */
export const BRAND_BG = '#1F0D17';
export const BRAND_TEXT = '#F4E6DF';

/**
 * When each page's words last changed (YYYY-MM-DD): the sitemap's <lastmod> and the date on the privacy notice. Change the date
 * by hand along with the copy. A build-time date would move on every deploy, and search engines learn to ignore a lastmod that
 * always changes; Vercel exposes the deployed commit's SHA but not its date, and its shallow clone has no history to ask.
 */
export const CONTENT_UPDATED = {
  home: '2026-11-27',
  privacy: '2026-11-27',
} as const;

/* -- Order channels (#24): the messaging apps the owners take box summaries on, listed once for the whole site -- */

export type OrderChannelId = 'viber' | 'whatsapp';

export interface OrderChannel {
  id: OrderChannelId;
  /** The app's name, never translated */
  name: string;
  /** Who runs it, for the privacy paragraph: "Viber (Rakuten Viber)" */
  company: string;
}

/**
 * The order channels, lead first. Removing one here removes it from the finish step, the call section's links, the privacy
 * paragraph and the "Viber didn't open?" wording. Whether 0878 837 052 is on each is an owner fact still open (#24).
 */
export const ORDER_CHANNELS: readonly OrderChannel[] = [
  { id: 'viber', name: 'Viber', company: 'Rakuten Viber' },
  { id: 'whatsapp', name: 'WhatsApp', company: 'Meta' },
];

/** Viber's chat with the bakery, empty (Viber can't prefill a chat with a personal number). The `+` is sent as `%2B`; the real-device
    check may change that (#31 decision 4), and channels.spec.ts pins it. */
export function viberChatUrl(phone: string = CONTACT.telephone): string {
  return `viber://chat?number=${encodeURIComponent(phone)}`;
}

/** WhatsApp's chat with the bakery, prefilled with `text` when given (the box summary), percent-encoded */
export function whatsappUrl(text?: string, phone: string = CONTACT.telephone): string {
  const chat = `https://wa.me/${phone.replace(/^\+/, '')}`;
  return text === undefined ? chat : `${chat}?text=${encodeURIComponent(text)}`;
}

export function telUrl(phone: string = CONTACT.telephone): string {
  return `tel:${phone}`;
}

/** An order channel's plain chat link, with no summary: the call section's links row */
export function channelChatUrl(id: OrderChannelId): string {
  return id === 'viber' ? viberChatUrl() : whatsappUrl();
}

/** The finish step's buttons in order: the order channels (Viber leads: copy, then open the chat), then Call and Copy */
export type FinishAction = OrderChannelId | 'call' | 'copy';

export function finishActions(channels: readonly OrderChannel[] = ORDER_CHANNELS): FinishAction[] {
  return [...channels.map((channel) => channel.id), 'call', 'copy'];
}

/** The call section's links row with prices confirmed (#24): the order channels, then email, Instagram and TikTok */
export type CallSectionLink = OrderChannelId | 'email' | 'instagram' | 'tiktok';

export function callSectionLinks(channels: readonly OrderChannel[] = ORDER_CHANNELS): CallSectionLink[] {
  return [...channels.map((channel) => channel.id), 'email', 'instagram', 'tiktok'];
}
