import type { Cleanup } from '../media';
import { Bubbles } from './bubbles';
import { Greeting } from './greeting';
import { findGuide, resetGuide } from './guide';
import { Hints } from './hints';
import { Lift } from './lift';

/** The flavour guide: pops that come forward (Lift) and talk (Bubbles), the first one by itself (Greeting), and Hints that they
    do. Each part knows only the ones before it. */
export function flavours(signal: AbortSignal): Cleanup | void {
  const guide = findGuide();
  if (!guide) return;
  const lift = new Lift(guide.list, signal);
  const parts: { stop(): void }[] = [lift];
  if (guide.talks) {
    const bubbles = new Bubbles(guide, lift, signal);
    const hints = new Hints(guide, lift, bubbles, signal);
    parts.push(bubbles, hints, new Greeting(guide, lift, bubbles, hints, signal));
  }
  return () => {
    for (const part of parts) part.stop();
    resetGuide(guide);
  };
}
