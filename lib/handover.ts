import { answer } from './fact';
import { weekdays, type Facts, type Weekday } from './facts-types';
import { rules, type Rules } from './rules';

/*
 * The handover: the day the visitor wants their box and whether they collect it or have it delivered, both optional, picked on
 * "Your box" and sent in the box summary. What the owners' facts allow (HandoverRules) is worked out on the server, where the facts
 * are, and travels to the builder as plain data; the dates are worked out here, on the calendar in Bulgaria.
 */

export type Way = 'pickup' | 'delivery';
export const ways: readonly Way[] = ['pickup', 'delivery'];

export interface Handover {
  /** YYYY-MM-DD */
  date: string | null;
  way: Way | null;
}
export const noHandover: Handover = { date: null, way: null };

/** What the owners' answers allow. Unknown answers allow everything the site already offers: both ways, any day. */
export interface HandoverRules {
  /** The ways offered: a 'none' answer takes one out */
  ways: readonly Way[];
  closedWeekdays: readonly Weekday[];
  closedDates: readonly { from: string; to: string }[];
  /** The weekdays with pickup hours; null when pickup has no fixed hours, or they aren't known */
  pickupDays: readonly Weekday[] | null;
}

export const openHandover: HandoverRules = { ways, closedWeekdays: [], closedDates: [], pickupDays: null };

/** From the owners' facts (lib/facts-use.ts factsInUse, on the server) */
export function handoverRules(facts: Pick<Facts, 'pickup' | 'delivery' | 'closedWeekdays' | 'closedDates'>): HandoverRules {
  const pickup = answer(facts.pickup);
  const delivery = answer(facts.delivery);
  const hours = pickup && pickup !== 'none' && typeof pickup.hours === 'object' ? pickup.hours : null;
  return {
    ways: ways.filter((way) => (way === 'pickup' ? pickup : delivery) !== 'none'),
    closedWeekdays: answer(facts.closedWeekdays) ?? [],
    closedDates: answer(facts.closedDates) ?? [],
    pickupDays: hours && weekdays.filter((day) => (hours[day]?.length ?? 0) > 0),
  };
}

/** Today in Bulgaria, YYYY-MM-DD */
export function todayIn(now: number = Date.now()): string {
  return new Intl.DateTimeFormat('en-CA', { year: 'numeric', month: '2-digit', day: '2-digit', timeZone: 'Europe/Sofia' }).format(now);
}

export function addDays(date: string, days: number): string {
  const day = new Date(`${date}T00:00:00Z`);
  day.setUTCDate(day.getUTCDate() + days);
  return day.toISOString().slice(0, 10);
}

export const isDay = (value: unknown): value is string =>
  typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(`${value}T00:00:00Z`)) && addDays(value, 0) === value;

export const weekdayOf = (date: string): Weekday => weekdays[(new Date(`${date}T00:00:00Z`).getUTCDay() + 6) % 7];

/** The way that counts for the days: the one picked, or the only one there is */
export const wayFor = (handover: Handover, h: HandoverRules): Way | null => handover.way ?? (h.ways.length === 1 ? h.ways[0] : null);

export function isClosed(date: string, h: HandoverRules, way: Way | null): boolean {
  if (h.closedWeekdays.includes(weekdayOf(date))) return true;
  if (h.closedDates.some(({ from, to }) => from <= date && date <= to)) return true;
  return way === 'pickup' && h.pickupDays !== null && !h.pickupDays.includes(weekdayOf(date));
}

/** How far ahead the date picker goes */
export const LATEST_DAYS = 365;

/** The first day the box can be ready: the lead time from today, then the first open day */
export function earliestDay(today: string, h: HandoverRules, way: Way | null, r: Rules = rules): string {
  const first = addDays(today, r.leadDays);
  for (let i = 0; i <= LATEST_DAYS; i++) {
    const day = addDays(first, i);
    if (!isClosed(day, h, way)) return day;
  }
  return first;
}

export type DateProblem = { kind: 'early'; earliest: string } | { kind: 'closed' } | { kind: 'late' } | { kind: 'format'; example: string };

/** Why a picked date can't be the day, or null when it can (or none is picked) */
export function dateProblem(handover: Handover, h: HandoverRules, today: string, r: Rules = rules): DateProblem | null {
  const { date } = handover;
  if (!date) return null;
  const way = wayFor(handover, h);
  const earliest = earliestDay(today, h, way, r);
  // typed, where the browser has no date picker and the field is plain text: anything but a real day
  if (!isDay(date)) return { kind: 'format', example: earliest };
  if (date < addDays(today, r.leadDays)) return { kind: 'early', earliest };
  if (date > addDays(today, LATEST_DAYS)) return { kind: 'late' };
  return isClosed(date, h, way) ? { kind: 'closed' } : null;
}

/** The handover as the message sends it: a date that can't be the day is left out, and a way that isn't offered */
export function handoverSent(handover: Handover, h: HandoverRules, today: string, r: Rules = rules): Handover {
  return {
    date: dateProblem(handover, h, today, r) ? null : handover.date,
    way: handover.way && h.ways.includes(handover.way) ? handover.way : null,
  };
}
