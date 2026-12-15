import { expect, test } from '@playwright/test';
import { getDictionary } from '../../dictionaries';
import { known, unknown } from '../../lib/fact';
import { addDays, dateProblem, earliestDay, handoverRules, handoverSent, isClosed, isDay, openHandover, todayIn, weekdayOf, type HandoverRules } from '../../lib/handover';
import { emptyBox } from '../../lib/box';
import { boxSummaryWith, dateNote, fillRest, frozen } from './frozen';

/* The day on "Your box" (lib/handover.ts): what the owners' facts allow, the dates on Bulgaria's calendar, and how the message carries
   it. The frozen rules order 5 days ahead. */

const en = getDictionary('en');
const bg = getDictionary('bg');
// a Friday
const TODAY = '2026-12-04';
const none = { date: null };
const facts = (over: Partial<Parameters<typeof handoverRules>[0]> = {}) =>
  handoverRules({ pickup: unknown, delivery: unknown, closedWeekdays: unknown, closedDates: unknown, ...over });

test.describe('what the owners allow', () => {
  test('unknown answers allow every day: what the site already offers', () => {
    expect(facts()).toEqual(openHandover);
  });

  test('days off and closed dates come through; pickup hours only when collecting is the only way', () => {
    const pickup = known({ city: { bg: 'София', en: 'Sofia' }, hours: { mon: [{ from: '10:00', to: '13:00' }], sat: [{ from: '10:00', to: '14:00' }], tue: [] } });
    // the way is settled in the chat: with delivery there too, a box can be ready any open day
    expect(facts({ pickup }).pickupDays).toBeNull();
    expect(facts({ pickup, delivery: known('none') }).pickupDays).toEqual(['mon', 'sat']);
    expect(facts({ pickup: known({ city: { bg: 'София', en: 'Sofia' }, hours: 'by appointment' }), delivery: known('none') }).pickupDays).toBeNull();
    expect(facts({ pickup: known('none') }).pickupDays).toBeNull();
    const closed = facts({ closedWeekdays: known(['sun'] as const), closedDates: known([{ from: '2026-12-24', to: '2026-12-27' }]) });
    expect(closed.closedWeekdays).toEqual(['sun']);
    expect(closed.closedDates).toEqual([{ from: '2026-12-24', to: '2026-12-27' }]);
  });
});

test.describe('dates', () => {
  test('on the calendar in Bulgaria, whatever the device’s clock zone', () => {
    // 23:30 in London on the 3rd is 01:30 on the 4th in Sofia
    expect(todayIn(Date.UTC(2026, 11, 3, 23, 30))).toBe('2026-12-04');
    expect(addDays('2026-12-30', 3)).toBe('2027-01-02');
    expect(weekdayOf(TODAY)).toBe('fri');
    expect(isDay('2026-02-29')).toBe(false);
    expect(isDay('2028-02-29')).toBe(true);
    expect(isDay('31.12.2026')).toBe(false);
  });

  test('the earliest day is the lead time from today, then the first open day', () => {
    expect(earliestDay(TODAY, openHandover, frozen)).toBe('2026-12-09');
    const h: HandoverRules = { ...openHandover, closedWeekdays: ['wed'], closedDates: [{ from: '2026-12-10', to: '2026-12-11' }] };
    expect(earliestDay(TODAY, h, frozen)).toBe('2026-12-12');
    // collection the only way, on Mondays and Saturdays: the Saturday
    const hours: HandoverRules = { ...openHandover, pickupDays: ['mon', 'sat'] };
    expect(earliestDay(TODAY, hours, frozen)).toBe('2026-12-12');
    expect(isClosed('2026-12-13', hours)).toBe(true);
    expect(isClosed('2026-12-14', hours)).toBe(false);
    expect(isClosed('2026-12-13', openHandover)).toBe(false);
  });

  test('a day too soon, closed or more than a year away is a problem, and the message leaves it out', () => {
    const h: HandoverRules = { ...openHandover, closedWeekdays: ['sun'] };
    expect(dateProblem({ date: '2026-12-08' }, h, TODAY, frozen)).toEqual({ kind: 'early', earliest: '2026-12-09' });
    expect(dateProblem({ date: '2026-12-13' }, h, TODAY, frozen)).toEqual({ kind: 'closed' });
    expect(dateProblem({ date: '2028-01-01' }, h, TODAY, frozen)).toEqual({ kind: 'late' });
    expect(dateProblem({ date: '2026-12-09' }, h, TODAY, frozen)).toBeNull();
    // typed where there is no date picker: anything but a real day, with the earliest as the example
    for (const typed of ['13/12/2026', '2026-12-9', '2026-02-30', 'tomorrow'])
      expect(dateProblem({ date: typed }, h, TODAY, frozen)).toEqual({ kind: 'format', example: '2026-12-09' });
    expect(handoverSent({ date: '13/12/2026' }, h, TODAY, frozen)).toEqual(none);
    expect(handoverSent({ date: '2026-12-13' }, h, TODAY, frozen)).toEqual(none);
    expect(handoverSent({ date: '2026-12-09' }, h, TODAY, frozen)).toEqual({ date: '2026-12-09' });
    // collecting the only way, on Saturdays: a Wednesday can't be it
    const pickupOnly: HandoverRules = { ...openHandover, pickupDays: ['sat'] };
    expect(dateProblem({ date: '2026-12-09' }, pickupOnly, TODAY, frozen)).toEqual({ kind: 'closed' });
  });

  test('the notes, in words', () => {
    const h: HandoverRules = { ...openHandover, closedWeekdays: ['sun'] };
    const at = (date: string) => ({ handover: { date }, rules: h, today: TODAY });
    expect(dateNote(at('2026-12-05'), en, 'en')).toBe('The earliest is Wednesday 9 December. The date you picked won’t go in the message.');
    expect(dateNote(at('2026-12-05'), bg, 'bg')).toBe('Готова най-рано за сряда, 9 декември. Избраната от теб дата няма да влезе в съобщението.');
    expect(dateNote(at('2026-12-13'), en, 'en')).toBe('We’re closed that day: choose another. The date you picked won’t go in the message.');
    expect(dateNote(at('2026-12-13'), bg, 'bg')).toBe('Тогава не работим: избери друг ден. Избраната от теб дата няма да влезе в съобщението.');
    expect(dateNote(at('2026-12-14'), en, 'en')).toBeNull();
    expect(dateNote(at('2028-01-01'), en, 'en')).toBe('Too far ahead: choose a day within a year. The date you picked won’t go in the message.');
    expect(dateNote(at('2028-01-01'), bg, 'bg')).toBe('Твърде далече е: избери ден до година. Избраната от теб дата няма да влезе в съобщението.');
    expect(dateNote(at('13/12/2026'), en, 'en')).toBe('Write it as 2026-12-09. What you typed won’t go in the message.');
    expect(dateNote(at('13/12/2026'), bg, 'bg')).toBe('Напиши я така: 2026-12-09. Написаното от теб няма да влезе в съобщението.');
  });
});

test.describe('the message', () => {
  const box = fillRest(emptyBox(6), 'cocoa', 'cakepop');
  const tail = (text: string | null) => text!.split('\n').slice(-2);

  test('the day picked, in a sentence, in both languages, and nothing on collecting or delivery: that is settled in the chat', () => {
    const input = { handover: { date: '2026-12-12' }, rules: openHandover, today: TODAY };
    expect(tail(boxSummaryWith(box, en, 'en', input))).toEqual(['', 'Date: Saturday 12 December 2026']);
    expect(tail(boxSummaryWith(box, bg, 'bg', input))).toEqual(['', 'Дата: събота, 12 декември 2026 г.']);
    for (const [t, locale] of [[en, 'en'], [bg, 'bg']] as const)
      expect(boxSummaryWith(box, t, locale, input)).not.toMatch(/collect|deliver|получаване|вземане|доставк/i);
  });

  test('nothing picked: the blank prompt, the message’s last line', () => {
    const input = { handover: none, rules: openHandover, today: TODAY };
    expect(tail(boxSummaryWith(box, en, 'en', input))).toEqual(['', 'Date: ']);
    expect(tail(boxSummaryWith(box, bg, 'bg', input))).toEqual(['', 'Дата: ']);
  });

  test('a day that can’t be it is left blank', () => {
    const input = { handover: { date: '2026-12-05' }, rules: openHandover, today: TODAY };
    expect(tail(boxSummaryWith(box, en, 'en', input))).toEqual(['', 'Date: ']);
  });
});
