import { expect, test } from '@playwright/test';
import { getDictionary } from '../../dictionaries';

/* The privacy notice: the sentences that count the stored items count all of them, and the messages paragraph has its place. */

const counts = { en: ['Five things', 'all five'], bg: ['пет неща', 'петте'] } as const;

for (const locale of ['en', 'bg'] as const) {
  const { sections } = getDictionary(locale).privacy;

  test(`${locale}: five stored items, counted as five in both sentences`, () => {
    const storage = sections.find((section) => section.body.some((block) => typeof block !== 'string'))!;
    const [intro, items, outro] = storage.body;
    expect(storage.body).toHaveLength(3);
    expect(intro).toContain(counts[locale][0]);
    expect(outro).toContain(counts[locale][1]);
    expect(items).toHaveLength(5);
  });

  test(`${locale}: the messages paragraph comes once, after the email one`, () => {
    const withMessages = sections.filter((section) => section.body.includes('{messages}'));
    expect(withMessages).toHaveLength(1);
    expect(withMessages[0].body.indexOf('{messages}')).toBe(1);
    expect(withMessages[0].body.filter((block) => block === '{messages}')).toHaveLength(1);
  });
}
