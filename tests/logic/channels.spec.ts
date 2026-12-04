import { expect, test } from '@playwright/test';
import { getDictionary, type FlavourId } from '../../dictionaries';
import { addPop, emptyBox, type Box } from './frozen';
import { boxSummary, channelsPrivacyParagraph, didntOpenNote, viber, whatsapp } from './frozen';
import {
  callSectionLinks,
  channelChatUrl,
  CONTACT,
  finishActions,
  telUrl,
  viberChatUrl,
  whatsappUrl,
} from '../../lib/site';

/*
 * Order channels and their links (#24, #31 "channels.spec.ts" and decision 4). The Viber number format is pinned at %2B; the
 * real-device check (#31 manual item 1) may change it before the flip, and this test changes with it.
 */
const en = getDictionary('en');
const bg = getDictionary('bg');
const phone = '+359878837052';
const both = [viber, whatsapp];
const withoutWhatsApp = [viber];

function boxOf(...pops: FlavourId[]): Box {
  return pops.reduce((box, flavour) => addPop(box, flavour, 'cakepop').box, emptyBox(6));
}

test('Viber: viber://chat?number=%2B359878837052 (pinned)', () => {
  expect(viberChatUrl(undefined, phone)).toBe('viber://chat?number=%2B359878837052');
});

test('Viber with a summary: the draft percent-encoded after the number (newlines, €, ×, Cyrillic)', () => {
  expect(viberChatUrl('Здравей!\n2 × Малина\n€5.80', phone)).toBe(
    'viber://chat?number=%2B359878837052&draft=%D0%97%D0%B4%D1%80%D0%B0%D0%B2%D0%B5%D0%B9!%0A2%20%C3%97%20%D0%9C%D0%B0%D0%BB%D0%B8%D0%BD%D0%B0%0A%E2%82%AC5.80',
  );
});

test('Call: tel:+359878837052', () => {
  expect(telUrl(phone)).toBe('tel:+359878837052');
});

test.describe('WhatsApp', () => {
  test('the number without +, and the text percent-encoded: newlines, €, ×, Cyrillic', () => {
    // encoded by hand from UTF-8: × C3 97, М D0 9C, а D0 B0, л D0 BB, и D0 B8, н D0 BD, € E2 82 AC, newline 0A, space 20
    expect(whatsappUrl('1 × Малина\n€2.90', phone)).toBe(
      'https://wa.me/359878837052?text=1%20%C3%97%20%D0%9C%D0%B0%D0%BB%D0%B8%D0%BD%D0%B0%0A%E2%82%AC2.90',
    );
  });

  test('carrying the box summary: decoding gives it back exactly, en and bg', () => {
    const box = boxOf('raspberry', 'raspberry', 'strawberry', 'lemon', 'lemon', 'lemon');
    for (const [t, locale] of [
      [en, 'en'],
      [bg, 'bg'],
    ] as const) {
      const summary = boxSummary(box, t, locale) as string;
      expect(summary).toContain('€');
      const url = new URL(whatsappUrl(summary, phone));
      expect(`${url.origin}${url.pathname}`).toBe('https://wa.me/359878837052');
      expect(url.searchParams.get('text')).toBe(summary);
      expect(decodeURIComponent(whatsappUrl(summary).split('?text=')[1])).toBe(summary);
      // nothing in the query is left unencoded that could cut it short
      expect(whatsappUrl(summary).split('?text=')[1]).not.toMatch(/[\s&#+?€×Ѐ-ӿ]/);
    }
  });

  test('a plain chat link with no text, for the call section', () => {
    expect(whatsappUrl(undefined, phone)).toBe('https://wa.me/359878837052');
    expect(channelChatUrl('whatsapp')).toBe(whatsappUrl(undefined, CONTACT.telephone));
    expect(channelChatUrl('viber')).toBe(viberChatUrl(undefined, CONTACT.telephone));
  });
});

test.describe('taking a channel out of the list removes it everywhere', () => {
  test('the finish buttons', () => {
    expect(finishActions(both)).toEqual(['viber', 'whatsapp', 'call', 'copy']);
    expect(finishActions(withoutWhatsApp)).toEqual(['viber', 'call', 'copy']);
  });

  test('the call section’s links', () => {
    expect(callSectionLinks(both)).toEqual(['viber', 'whatsapp', 'email', 'instagram', 'tiktok']);
    expect(callSectionLinks(withoutWhatsApp)).toEqual(['viber', 'email', 'instagram', 'tiktok']);
  });

  test('the privacy paragraph', () => {
    expect(channelsPrivacyParagraph(en, 'en')).toContain('WhatsApp');
    expect(channelsPrivacyParagraph(en, 'en', withoutWhatsApp)).not.toContain('WhatsApp');
    expect(channelsPrivacyParagraph(en, 'en', withoutWhatsApp)).toContain(
      'send us your box on Viber, we receive your phone number',
    );
    expect(channelsPrivacyParagraph(bg, 'bg', withoutWhatsApp)).toContain('Viber (Rakuten Viber) пренася тези разговори');
    expect(channelsPrivacyParagraph(bg, 'bg', withoutWhatsApp)).not.toContain('WhatsApp');
  });

  test('the "Viber didn’t open?" wording', () => {
    expect(didntOpenNote(en, 'en')).toContain('WhatsApp');
    expect(didntOpenNote(en, 'en', withoutWhatsApp)).toBe('Viber didn’t open? Copy it or call us');
    expect(didntOpenNote(bg, 'bg', withoutWhatsApp)).toBe('Viber не се отвори? Копирай я или ни се обади');
  });
});
