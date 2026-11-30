import { expect, test } from '@playwright/test';
import { getDictionary, type PrivacyItem } from '../../dictionaries';
import { privacyWithBox } from '../../lib/page-copy';
import { ORDER_CHANNELS } from '../../lib/site';

/*
 * The privacy notice with Create your box (lib/page-copy.ts; #24, #29). The two sentences that count the stored items are today's,
 * word for word, with only the count changed, so the flag-on notice can't drift from the flag-off one.
 */

const counts = {
  en: [['Four things', 'Five things'], ['all four', 'all five']],
  bg: [['четири неща', 'пет неща'], ['и четирите', 'и петте']],
} as const;

for (const locale of ['en', 'bg'] as const) {
  const t = getDictionary(locale);
  const storage = t.privacy.sections.find((section) => section.id === 'storage')!;
  const [count, all] = counts[locale];

  test(`${locale}: the counting sentences are today's with only the count changed`, () => {
    const today = storage.body.filter((block): block is string => typeof block === 'string');
    expect(today).toHaveLength(2);
    const [intro, outro] = today;
    expect(intro).toContain(count[0]);
    expect(outro).toContain(all[0]);
    expect(t.privacy.box.storage.intro).toBe(intro.replace(count[0], count[1]));
    expect(t.privacy.box.storage.outro).toBe(outro.replace(all[0], all[1]));
  });

  test(`${locale}: the saved box goes in after pops-talked, the messages paragraph after the email one`, () => {
    const p = privacyWithBox(t, locale);
    const withBox = p.sections.find((section) => section.id === 'storage')!;
    expect(withBox.body[0]).toBe(t.privacy.box.storage.intro);
    expect(withBox.body.at(-1)).toBe(t.privacy.box.storage.outro);
    const items = withBox.body.find((block): block is PrivacyItem[] => Array.isArray(block))!;
    expect(items.map((item) => item.name)).toEqual(['NEXT_LOCALE', 'pops-talked', 'pops-box', 'pops-craft-opened', items[4].name]);
    expect(items).toHaveLength(5);

    const orders = t.privacy.sections.find((section) => section.id === 'orders')!;
    const ordersWithBox = p.sections.find((section) => section.id === 'orders')!;
    expect(ordersWithBox.body).toHaveLength(orders.body.length + 1);
    expect(ordersWithBox.body[0]).toBe(orders.body[0]);
    expect(ordersWithBox.body[1]).toContain('Viber (Rakuten Viber)');
    expect(ordersWithBox.body.slice(2)).toEqual(orders.body.slice(1));
    // the other sections untouched
    expect(p.sections.filter((section) => !section.id)).toEqual(t.privacy.sections.filter((section) => !section.id));
    // and with WhatsApp gone from the channel list, so is it from the paragraph
    const viberOnly = privacyWithBox(t, locale, ORDER_CHANNELS.filter((channel) => channel.id === 'viber'));
    expect(viberOnly.sections.find((section) => section.id === 'orders')!.body[1]).not.toContain('WhatsApp');
  });
}
