'use client';

/*
 * The guide: a small "next section" link that floats at the bottom right of the screen and takes the visitor down the page one
 * section at a time: the flavours, how the pops are made, how to order, the box, the call section. It names where it goes next
 * and points down. Styles: "The guide" in app/globals.css.
 * - Its target is always the section after the one in view, worked out from the scroll position, so it stays right whichever
 *   way the visitor moves: by this link, the nav, or by hand. A section is in view once its top edge has come up past LINE of
 *   the screen (a link lands it at the top).
 * - It is a plain in-page link: PageEffects's glide() takes the click like any other (the glide, slowed through the craft
 *   pop's opening; the address; focus on the section). Its name says what it does: "Next: How to order".
 * - It fades away where there is nowhere further to go (the call section, the foot of the page) and wherever the box builder
 *   is under it, so it never covers one of the builder's controls or its pinned "N more to go" bar on a phone.
 * - On phones it is the arrow alone, with its label showing for a moment each time the target changes (and on focus), so it
 *   never stands across the pops or the notes for long; elsewhere the label always shows.
 * An enhancement: nothing of it is in the served page, so without scripts there is nothing to break.
 */

import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import type { GuideTarget } from '@/dictionaries';
import { Icon } from './Icon';

/** How far down the screen a section's top edge has to come for it to be the one in view */
const LINE = 0.4;
/** How long a phone shows the label after the target changes, in milliseconds */
const PEEK = 2600;

type Step = { id: GuideTarget; label: string };

const never = () => () => {};

export function Guide({ steps, next }: { steps: Step[]; next: string }) {
  const ref = useRef<HTMLAnchorElement>(null);
  // false in the server's render and the hydration that matches it, true from then on
  const mounted = useSyncExternalStore(never, () => true, () => false);
  const [target, setTarget] = useState<number>(0); // the index in steps of where it goes; -1: nowhere
  const [covered, setCovered] = useState(false);
  const [peek, setPeek] = useState(false);

  useEffect(() => {
    if (!mounted) return;
    const sections = steps.map(({ id }) => document.getElementById(id));
    let frame = 0;
    let last: number | null = null;
    let peeking = 0;
    function update() {
      frame = 0;
      const line = LINE * innerHeight;
      // the last section whose top edge is above the line is in view; the guide goes to the one after it
      let current = -1;
      sections.forEach((el, i) => {
        if (el && el.getBoundingClientRect().top <= line) current = i;
      });
      const end = scrollY + innerHeight >= document.documentElement.scrollHeight - 2;
      const to = current + 1 < steps.length && !end ? current + 1 : -1;
      setTarget(to);
      // a phone shows the label for a moment each time the guide goes somewhere new
      if (to !== last && to >= 0) {
        setPeek(true);
        clearTimeout(peeking);
        peeking = window.setTimeout(() => setPeek(false), PEEK);
      }
      last = to;
      // the box builder under the guide's place: hidden while any of it is
      const me = ref.current?.getBoundingClientRect();
      const box = document.querySelector('.box__in')?.getBoundingClientRect();
      setCovered(!!me && !!box && box.top < me.bottom + 12 && box.bottom > me.top - 12 && box.left < me.right && box.right > me.left);
    }
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    schedule();
    addEventListener('scroll', schedule, { passive: true });
    addEventListener('resize', schedule, { passive: true });
    // the page changes height under a still screen too: the box builder going from step to step, the craft section pinning
    const sized = new ResizeObserver(schedule);
    sized.observe(document.body);
    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(peeking);
      removeEventListener('scroll', schedule);
      removeEventListener('resize', schedule);
      sized.disconnect();
    };
  }, [mounted, steps]);

  if (!mounted) return null;
  const step = steps[target];
  const shown = !!step && !covered;
  // the last target it had, so that it fades out with its words on it
  const label = step?.label ?? steps[steps.length - 1].label;
  const href = `#${step?.id ?? steps[steps.length - 1].id}`;
  return (
    <a
      ref={ref}
      className="guide"
      href={href}
      aria-label={next.replace('{label}', label)}
      data-shown={shown ? '' : undefined}
      data-peek={peek ? '' : undefined}
      aria-hidden={shown ? undefined : true}
      tabIndex={shown ? undefined : -1}
    >
      <span className="guide__label" key={label}>
        {label}
      </span>
      <Icon name="arrow-down" />
    </a>
  );
}
