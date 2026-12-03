/**
 * One thing only the bakery's owners can say: `known` once they have said it, `unknown` until then. Some unknowns already have a
 * value on the site (`shown`), written before anyone asked.
 */
export type Fact<T> = { status: 'known'; value: T } | { status: 'unknown'; shown?: T };
/** A fact the site can't work without: it always has a value, confirmed or not */
export type ShownFact<T> = { status: 'known'; value: T } | { status: 'unknown'; shown: T };

/** The owners have said so */
export const known = <T>(value: T): { status: 'known'; value: T } => ({ status: 'known', value });

/** Not answered yet, and the site says nothing about it */
export const unknown: { status: 'unknown' } = { status: 'unknown' };

/** Not answered yet, but the site already says this */
export const unconfirmed = <T>(shown: T): { status: 'unknown'; shown: T } => ({ status: 'unknown', shown });

/** What the owners said, or undefined: what a page reads, so nothing unconfirmed can appear */
export function answer<T>(fact: Fact<T>): T | undefined {
  return fact.status === 'known' ? fact.value : undefined;
}

/** What the site uses: the owners' answer, or what it already says */
export function inForce<T>(fact: ShownFact<T>): T {
  return fact.status === 'known' ? fact.value : fact.shown;
}
