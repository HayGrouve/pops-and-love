import { answer } from './fact';
import { weekdays, type Facts, type Weekday } from './facts-types';
import { rules, type Rules } from './rules';

/*
 * The handover: the day the visitor wants their box, optional, picked on "Your box" and sent in the box summary. Whether they collect
 * it or have it delivered is settled with the owners once they are in touch (the box offered that choice until 2026-12-13). What the
 * owners' facts allow (HandoverRules) is worked out on the server, where the facts are, and travels to the builder as plain data; the
 * dates are worked out here, on the calendar in Bulgaria.
 */

export interface Handover {
  /** YYYY-MM-DD */
  date: string | null;
}
export const noHandover: Handover = { date: null };

/** What the owners' answers allow. Unknown answers allow any day. */
export interface HandoverRules {
  closedWeekdays: readonly Weekday[];
  closedDates: readonly { from: string; to: string }[];
  /** The weekdays with pickup hours when collecting is the only way (no delivery): then a box can only be ready on one of them. Null
      while there is delivery too, or pickup has no fixed hours, or they aren't known. */
  pickupDays: readonly Weekday[] | null;
}

export const openHandover: HandoverRules = { closedWeekdays: [], closedDates: [], pickupDays: null };

/** From the owners' facts (lib/facts-use.ts factsInUse, on the server) */
export function handoverRules(facts: Pick<Facts, 'pickup' | 'delivery' | 'closedWeekdays' | 'closedDates'>): HandoverRules {
  const pickup = answer(facts.pickup);
  const onlyPickup = answer(facts.delivery) === 'none';
  const hours = onlyPickup && pickup && pickup !== 'none' && typeof pickup.hours === 'object' ? pickup.hours : null;
  return {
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

export function isClosed(date: string, h: HandoverRules): boolean {
  if (h.closedWeekdays.includes(weekdayOf(date))) return true;
  if (h.closedDates.some(({ from, to }) => from <= date && date <= to)) return true;
  return h.pickupDays !== null && !h.pickupDays.includes(weekdayOf(date));
}

/** How far ahead the date picker goes */
export const LATEST_DAYS = 365;

/** The first day the box can be ready: the lead time from today, then the first open day */
export function earliestDay(today: string, h: HandoverRules, r: Rules = rules): string {
  const first = addDays(today, r.leadDays);
  for (let i = 0; i <= LATEST_DAYS; i++) {
    const day = addDays(first, i);
    if (!isClosed(day, h)) return day;
  }
  return first;
}

export type DateProblem = { kind: 'early'; earliest: string } | { kind: 'closed' } | { kind: 'late' } | { kind: 'format'; example: string };

/** Why a picked date can't be the day, or null when it can (or none is picked) */
export function dateProblem(handover: Handover, h: HandoverRules, today: string, r: Rules = rules): DateProblem | null {
  const { date } = handover;
  if (!date) return null;
  const earliest = earliestDay(today, h, r);
  // typed, where the browser has no date picker and the field is plain text: anything but a real day
  if (!isDay(date)) return { kind: 'format', example: earliest };
  if (date < addDays(today, r.leadDays)) return { kind: 'early', earliest };
  if (date > addDays(today, LATEST_DAYS)) return { kind: 'late' };
  return isClosed(date, h) ? { kind: 'closed' } : null;
}

/** The handover as the message sends it: a date that can't be the day is left out */
export function handoverSent(handover: Handover, h: HandoverRules, today: string, r: Rules = rules): Handover {
  return { date: dateProblem(handover, h, today, r) ? null : handover.date };
}
