'use client';

/*
 * The guide: a small "next section" link that floats at the bottom right of the screen and takes the visitor down the page one
 * section at a time: the flavours, how the pops are made, how to order, the box, the call section. It names where it goes next
 * and points down. Styles: "The guide" in app/globals.css.
 * - Its target is always the section after the one in view, so it stays right whichever way the visitor moves: by this link,
 *   the nav, or by hand. A section is in view once its top edge has come up past LINE of the screen (a link lands it at the top).
 * - It shows only once the hero's own button has left the screen: on the first screen that button is the one way in.
 * - It steps aside wherever it would sit on something (AVOID: the box builder, the words of the craft section's note, the call
 *   section's button and links) and where there is nowhere further to go (the call section, the foot of the page).
 * - On phones (upright or on their side) it is the arrow alone, its label showing for a moment each time the target changes,
 *   and on focus, unless the label would sit on one of those things; elsewhere the label always shows.
 * - Its own glide changes nothing on the way: target, label and whether it shows are worked out again once the page has
 *   settled (SETTLE without a scroll), so it never steps aside, or changes under a finger or a key, part way there.
 * Keyboard and screen readers, kept simple: it is a plain in-page link right after the hero, always in the tab order while it
 * has somewhere to go (unseen until it has focus, like a skip link, where it would otherwise step aside). PageEffects's
 * glide() takes the click (the address; the glide, slowed down through the craft pop's opening). Pressed from the keyboard,
 * focus stays on it, so Enter goes on section by section, and once the page has settled a polite live region says where it
 * went ("How it's made"). Only where there is nowhere further to go does it leave the tab order, and if it had focus, focus
 * goes to the section in view.
 * - Nothing is measured as the page scrolls, except while one of the AVOID blocks is near its corner: intersection observers
 *   say which sections have passed the line, whether the hero's button and the foot of the page are on screen, and which
 *   AVOID blocks are near; then the words, links and buttons in those blocks are measured against its corner.
 * - React's development mode runs the effect twice (mount, clean up, mount): everything it sets up is torn down in between.
 * An enhancement: nothing of it is in the served page, so without scripts there is nothing to break.
 */

import { useEffect, useRef, useState, useSyncExternalStore, type MouseEvent } from 'react';
import type { GuideTarget } from '@/dictionaries';
import { Icon } from './Icon';

/** How far down the screen a section's top edge has to come for it to be the one in view */
const LINE = 0.4;
/** How long a phone shows the label after the target changes, in milliseconds */
const PEEK = 2600;
/** How long the page must go without a scroll for a glide to count as over, in milliseconds */
const SETTLE = 220;
/** Where it is the arrow alone (the stylesheet's query) */
const COMPACT = '(max-width: 640px), (max-height: 520px) and (orientation: landscape)';
/** The air it keeps above and below itself, in pixels */
const AIR = 12;

/** What the guide must never sit on, and what of each it is measured against: the whole box builder; the craft note's words
    (its block is as wide as the column, its words often far shorter); the call section's button and links themselves */
const AVOID: [string, (el: Element) => DOMRect[]][] = [
  ['#box', (el) => [el.getBoundingClientRect()]],
  [
    '.craft__note',
    (el) => {
      const range = document.createRange();
      range.selectNodeContents(el);
      return [...range.getClientRects()];
    },
  ],
  ['.close__cta, .close__links', (el) => [...el.querySelectorAll('a')].map((a) => a.getBoundingClientRect())],
];

type Step = { id: GuideTarget; label: string };

const never = () => () => {};

export function Guide({ steps, next }: { steps: Step[]; next: string }) {
  const ref = useRef<HTMLAnchorElement>(null);
  const said = useRef<HTMLParagraphElement>(null);
  // false in the server's render and the hydration that matches it, true from then on
  const mounted = useSyncExternalStore(never, () => true, () => false);
  const [target, setTarget] = useState(0); // the index in steps of where it goes; -1: nowhere
  const [away, setAway] = useState(true); // stepped aside (still in the tab order)
  const [peek, setPeek] = useState(false);
  const [crowded, setCrowded] = useState(false); // its open label would sit on something
  const glided = useRef<(e: MouseEvent<HTMLAnchorElement>) => void>(() => {});

  useEffect(() => {
    if (!mounted) return;
    const me = ref.current!;
    const sections = steps.map(({ id }) => document.getElementById(id));
    const passed = sections.map(() => false);
    const nearby = new Set<Element>(); // AVOID blocks near its corner
    const compact = matchMedia(COMPACT);
    let hero = true;
    let end = false;
    let gliding = false;
    let going = -1; // where its own glide is going, from the keyboard (-1: not from the keyboard)
    let settle = 0;
    let shown: number | null = null; // the target it last showed
    let peeking = 0;
    let frame = 0;

    /** Its corner: as it stands (on a phone, the arrow alone) and with its label open, whatever the label is doing right now;
        from its layout, not its box, which may be part way through its fade */
    function corner() {
      const label = me.querySelector<HTMLElement>('.guide__label');
      const rest = label ? me.offsetWidth - label.offsetWidth - parseFloat(getComputedStyle(label).marginRight) : me.offsetWidth;
      const open = label ? rest + label.scrollWidth + 10 : rest;
      const right = me.offsetLeft + me.offsetWidth;
      return { top: me.offsetTop - AIR, bottom: me.offsetTop + me.offsetHeight + AIR, right, now: right - (compact.matches ? rest : open), open: right - open };
    }
    /** Does anything it must avoid lie under its corner, from `left` to its right edge? */
    function clash(left: number, c: ReturnType<typeof corner>) {
      for (const el of nearby) {
        const parts = AVOID.find(([selector]) => el.matches(selector))![1](el);
        if (parts.some((r) => r.width && r.left < c.right && r.right > left && r.top < c.bottom && r.bottom > c.top)) return true;
      }
      return false;
    }

    function sync() {
      if (gliding) return; // worked out again once its own glide is over
      let now = -1;
      passed.forEach((past, i) => {
        if (past) now = i;
      });
      const to = now + 1 < steps.length && !end ? now + 1 : -1;
      const c = corner();
      const under = clash(c.now, c);
      const hidden = to < 0 || hero || under;
      // nowhere further to go, with focus on it: focus goes to the section in view, before it leaves the tab order
      if (to < 0 && document.activeElement === me) focusSection(now >= 0 ? sections[now] : null);
      setTarget(to);
      setAway(hidden);
      setCrowded(clash(c.open, c));
      // a phone shows the label for a moment each time the guide shows somewhere new
      if (!hidden && to !== shown) {
        shown = to;
        setPeek(true);
        clearTimeout(peeking);
        peeking = window.setTimeout(() => setPeek(false), PEEK);
      }
    }
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(() => ((frame = 0), sync()));
    };

    /** Its own glide: nothing changes until the page has gone SETTLE without a scroll (or the glide could not start) */
    function settled() {
      gliding = false;
      removeEventListener('scroll', waiting);
      sync();
      if (going >= 0 && said.current) {
        // where it went, said once the page has settled: the live region is emptied first, so the same words are said again
        const words = steps[going].label;
        said.current.textContent = '';
        requestAnimationFrame(() => said.current && (said.current.textContent = words));
      }
      going = -1;
    }
    function waiting() {
      clearTimeout(settle);
      settle = window.setTimeout(settled, SETTLE);
    }
    glided.current = (e) => {
      gliding = true;
      let keyed = false;
      try {
        keyed = e.currentTarget.matches(':focus-visible');
      } catch {}
      going = keyed ? steps.findIndex(({ id }) => `#${id}` === e.currentTarget.hash) : -1;
      addEventListener('scroll', waiting, { passive: true });
      clearTimeout(settle);
      settle = window.setTimeout(settled, SETTLE + 400); // the glide's first frame is a frame away; no scroll at all: over
    };

    // the sections whose top edge has come up past the line: the root is everything above it, the screen down to the line and
    // the whole page over the screen, so that a jump past a section in one go still tells (it would not, with the screen alone)
    const line = new IntersectionObserver(
      (entries) => {
        for (const e of entries) passed[sections.indexOf(e.target as HTMLElement)] = e.isIntersecting;
        sync();
      },
      { rootMargin: `1000000px 0px -${(1 - LINE) * 100}% 0px` },
    );
    sections.forEach((el) => el && line.observe(el));

    // the hero's button, and the foot of the page
    const screen = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.target.classList.contains('hero__cta')) hero = e.isIntersecting;
          else end = e.intersectionRatio > 0.98 || (e.isIntersecting && e.boundingClientRect.bottom <= (e.rootBounds?.bottom ?? innerHeight) + 2);
        }
        sync();
      },
      { threshold: [0, 0.5, 0.98, 1] },
    );
    const cta = document.querySelector('.hero__cta');
    const foot = document.querySelector('footer');
    if (cta) screen.observe(cta);
    else hero = false;
    if (foot) screen.observe(foot);

    // the AVOID blocks near its corner (its height and a little, the whole width: the words inside are measured in sync());
    // while any is, the scroll is followed. Set up again for a new window.
    let near: IntersectionObserver | null = null;
    function watchNear() {
      near?.disconnect();
      nearby.clear();
      near = new IntersectionObserver(
        (entries) => {
          for (const e of entries) {
            if (e.isIntersecting) nearby.add(e.target);
            else nearby.delete(e.target);
          }
          if (nearby.size) addEventListener('scroll', schedule, { passive: true });
          else removeEventListener('scroll', schedule);
          sync();
        },
        { rootMargin: `${-(me.offsetTop - 2 * AIR)}px 0px ${-(innerHeight - me.offsetTop - me.offsetHeight - 2 * AIR)}px 0px` },
      );
      for (const el of document.querySelectorAll(AVOID.map(([selector]) => selector).join())) near.observe(el);
    }
    watchNear();
    let sizing = 0;
    const resized = () => {
      cancelAnimationFrame(sizing);
      sizing = requestAnimationFrame(watchNear);
    };
    addEventListener('resize', resized, { passive: true });

    return () => {
      clearTimeout(peeking);
      clearTimeout(settle);
      cancelAnimationFrame(frame);
      cancelAnimationFrame(sizing);
      line.disconnect();
      screen.disconnect();
      near?.disconnect();
      removeEventListener('scroll', schedule);
      removeEventListener('scroll', waiting);
      removeEventListener('resize', resized);
      glided.current = () => {};
    };
  }, [mounted, steps]);

  if (!mounted) return null;
  const step = steps[target];
  const gone = !step; // nowhere further to go
  // the last target it had, so that it fades out with its words on it
  const label = step?.label ?? steps[steps.length - 1].label;
  const href = `#${step?.id ?? steps[steps.length - 1].id}`;
  return (
    <>
      <a
        ref={ref}
        className="guide"
        href={href}
        aria-label={next.replace('{label}', label)}
        data-shown={away ? undefined : ''}
        data-gone={gone ? '' : undefined}
        data-peek={peek && !crowded ? '' : undefined}
        aria-hidden={gone ? true : undefined}
        tabIndex={gone ? -1 : undefined}
        onClick={(e) => glided.current(e)}
      >
        <span className="guide__label" key={label}>
          {label}
        </span>
        <Icon name="arrow-down" />
      </a>
      <p className="sr-only" aria-live="polite" ref={said}></p>
    </>
  );
}

/** Moves focus to a section without moving the page, as an in-page link leaves it (tabindex -1, so it can take focus) */
function focusSection(el: HTMLElement | null) {
  if (!el) return;
  if (!el.hasAttribute('tabindex')) el.setAttribute('tabindex', '-1');
  el.focus({ preventScroll: true });
}
