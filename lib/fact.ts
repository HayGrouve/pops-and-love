/**
 * One thing only the bakery's owners can say. It is `known` once they have said it, and `unknown` until then. Some unknowns
 * already have a value on the site (`shown`): it was written before anyone asked, so it stays until they confirm or change it.
 */
export type Fact<T> = { status: 'known'; value: T } | { status: 'unknown'; shown?: T };

/** The owners have said so */
export const known = <T>(value: T): Fact<T> => ({ status: 'known', value });

/** Not answered yet, and the site says nothing about it */
export const unknown: Fact<never> = { status: 'unknown' };

/** Not answered yet, but the site already says this */
export const unconfirmed = <T>(shown: T): Fact<T> => ({ status: 'unknown', shown });

/** What the owners said, or undefined: what a page reads, so nothing unconfirmed can appear */
export function answer<T>(fact: Fact<T>): T | undefined {
  return fact.status === 'known' ? fact.value : undefined;
}
