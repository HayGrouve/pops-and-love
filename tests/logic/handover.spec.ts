import { expect, test } from '@playwright/test';
import { getDictionary } from '../../dictionaries';
import { known, unknown } from '../../lib/fact';
import { addDays, dateProblem, earliestDay, handoverRules, handoverSent, isClosed, isDay, openHandover, todayIn, weekdayOf, type HandoverRules } from '../../lib/handover';
import { emptyBox } from '../../lib/box';
import { boxSummaryWith, dateNote, fillRest, frozen } from './frozen';

/* The day and the way on "Your box" (lib/handover.ts): what the owners' facts allow, the dates on Bulgaria's calendar, and how the
   message carries them. The frozen rules order 5 days ahead. */

const en = getDictionary('en');
const bg = getDictionary('bg');
// a Friday
const TODAY = '2026-12-04';
const none = { date: null, way: null };
const facts = (over: Partial<Parameters<typeof handoverRules>[0]> = {}) =>
  handoverRules({ pickup: unknown, delivery: unknown, closedWeekdays: unknown, closedDates: unknown, ...over });

test.describe('what the owners allow', () => {
  test('unknown answers allow both ways and every day: what the site already offers', () => {
    expect(facts()).toEqual(openHandover);
  });

  test('"none" takes a way out; days off, closed dates and pickup hours come through', () => {
    expect(facts({ delivery: known('none') }).ways).toEqual(['pickup']);
    expect(facts({ pickup: known('none') }).ways).toEqual(['delivery']);
    const pickup = known({ city: { bg: 'София', en: 'Sofia' }, hours: { mon: [{ from: '10:00', to: '13:00' }], sat: [{ from: '10:00', to: '14:00' }], tue: [] } });
    expect(facts({ pickup }).pickupDays).toEqual(['mon', 'sat']);
    expect(facts({ pickup: known({ city: { bg: 'София', en: 'Sofia' }, hours: 'by appointment' }) }).pickupDays).toBeNull();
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
    expect(earliestDay(TODAY, openHandover, null, frozen)).toBe('2026-12-09');
    const h: HandoverRules = { ...openHandover, closedWeekdays: ['wed'], closedDates: [{ from: '2026-12-10', to: '2026-12-11' }] };
    expect(earliestDay(TODAY, h, null, frozen)).toBe('2026-12-12');
    // collection only on Mondays and Saturdays: the Saturday too, but not for delivery
    const hours: HandoverRules = { ...openHandover, pickupDays: ['mon', 'sat'] };
    expect(earliestDay(TODAY, hours, 'pickup', frozen)).toBe('2026-12-12');
    expect(earliestDay(TODAY, hours, 'delivery', frozen)).toBe('2026-12-09');
    expect(isClosed('2026-12-13', hours, null)).toBe(false);
  });

  test('a day too soon, closed or more than a year away is a problem, and the message leaves it out', () => {
    const h: HandoverRules = { ...openHandover, closedWeekdays: ['sun'] };
    expect(dateProblem({ date: '2026-12-08', way: null }, h, TODAY, frozen)).toEqual({ kind: 'early', earliest: '2026-12-09' });
    expect(dateProblem({ date: '2026-12-13', way: null }, h, TODAY, frozen)).toEqual({ kind: 'closed' });
    expect(dateProblem({ date: '2028-01-01', way: null }, h, TODAY, frozen)).toEqual({ kind: 'late' });
    expect(dateProblem({ date: '2026-12-09', way: null }, h, TODAY, frozen)).toBeNull();
    // typed where there is no date picker: anything but a real day, with the earliest as the example
    for (const typed of ['13/12/2026', '2026-12-9', '2026-02-30', 'tomorrow'])
      expect(dateProblem({ date: typed, way: null }, h, TODAY, frozen)).toEqual({ kind: 'format', example: '2026-12-09' });
    expect(handoverSent({ date: '13/12/2026', way: null }, h, TODAY, frozen)).toEqual(none);
    expect(handoverSent({ date: '2026-12-13', way: 'pickup' }, h, TODAY, frozen)).toEqual({ date: null, way: 'pickup' });
    // only one way left: a way saved before it went isn't sent, and the only one sets the days
    const pickupOnly: HandoverRules = { ...openHandover, ways: ['pickup'], pickupDays: ['sat'] };
    expect(handoverSent({ date: null, way: 'delivery' }, pickupOnly, TODAY, frozen)).toEqual(none);
    expect(dateProblem({ date: '2026-12-09', way: null }, pickupOnly, TODAY, frozen)).toEqual({ kind: 'closed' });
  });

  test('the notes, in words', () => {
    const h: HandoverRules = { ...openHandover, closedWeekdays: ['sun'] };
    const at = (date: string) => ({ handover: { date, way: null }, rules: h, today: TODAY });
    expect(dateNote(at('2026-12-05'), en, 'en')).toBe('The earliest is Wednesday 9 December.');
    expect(dateNote(at('2026-12-05'), bg, 'bg')).toBe('Готова най-рано за сряда, 9 декември.');
    expect(dateNote(at('2026-12-13'), en, 'en')).toBe(en.box.handover.closed);
    expect(dateNote(at('2026-12-13'), bg, 'bg')).toBe('Тогава не работим: избери друг ден.');
    expect(dateNote(at('2026-12-14'), en, 'en')).toBeNull();
    expect(dateNote(at('2028-01-01'), en, 'en')).toBe('Too far ahead: choose a day within a year.');
    expect(dateNote(at('2028-01-01'), bg, 'bg')).toBe('Твърде далече е: избери ден до година.');
    expect(dateNote(at('13/12/2026'), en, 'en')).toBe('Write it as 2026-12-09.');
    expect(dateNote(at('13/12/2026'), bg, 'bg')).toBe('Напиши я така: 2026-12-09.');
  });
});

test.describe('the message', () => {
  const box = fillRest(emptyBox(6), 'raspberry', 'cakepop');
  const tail = (text: string | null) => text!.split('\n').slice(-2);

  test('the day and the way picked, in a sentence each, in both languages', () => {
    const input = { handover: { date: '2026-12-12', way: 'pickup' as const }, rules: openHandover, today: TODAY };
    expect(tail(boxSummaryWith(box, en, 'en', input))).toEqual(['Date: Saturday 12 December 2026', 'I’ll collect it.']);
    expect(tail(boxSummaryWith(box, bg, 'bg', input))).toEqual(['Дата: събота, 12 декември 2026 г.', 'Ще я взема на място.']);
    const delivered = { ...input, handover: { date: null, way: 'delivery' as const } };
    expect(tail(boxSummaryWith(box, en, 'en', delivered))).toEqual(['Date: ', 'I’d like it delivered.']);
    expect(tail(boxSummaryWith(box, bg, 'bg', delivered))).toEqual(['Дата: ', 'Искам доставка.']);
  });

  test('nothing picked: the blank prompts as before; one way only: no way line at all', () => {
    const input = { handover: none, rules: openHandover, today: TODAY };
    expect(tail(boxSummaryWith(box, en, 'en', input))).toEqual(['Date: ', 'Collect or delivery: ']);
    const one = { ...input, rules: { ...openHandover, ways: ['delivery' as const] } };
    expect(boxSummaryWith(box, en, 'en', one)!.split('\n').at(-1)).toBe('Date: ');
  });

  test('a day that can’t be it is left blank', () => {
    const input = { handover: { date: '2026-12-05', way: null }, rules: openHandover, today: TODAY };
    expect(tail(boxSummaryWith(box, en, 'en', input))).toEqual(['Date: ', 'Collect or delivery: ']);
  });
});
