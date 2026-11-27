'use client';

/*
 * The guide: a small "next section" link that floats at the bottom right of the screen and takes the visitor down the page one
 * section at a time: the flavours, how the pops are made, how to order, the box, the call section. It names where it goes next
 * and points down. Styles: "The guide" in app/globals.css.
 * - Its target is always the section after the one in view, so it stays right whichever way the visitor moves: by this link,
 *   the nav, or by hand. A section is in view once its top edge has come up past LINE of the screen (a link lands it at the top).
 * - It shows only once the hero's own button has left the screen: on the first screen that button is the one way in, and two
 *   would be one too many.
 * - It is a plain in-page link: PageEffects's glide() takes the click like any other (the address; the glide, slowed through
 *   the craft pop's opening). Its name says what it does: "Next: How to order". From the keyboard it keeps focus, so Enter
 *   goes on section by section, and Tab goes into the section it brought you to. It comes right after the hero in the page, so
 *   Tab reaches it there too.
 * - It steps aside wherever it would sit on something: the box builder (its controls, its pinned "N more to go" bar on a
 *   phone), the craft section's note, the call section's button and links; and where there is nowhere further to go (the call
 *   section, the foot of the page). If it had focus, focus goes to the section in view.
 * - On phones (upright or on their side) it is the arrow alone, with its label showing for a moment each time the target
 *   changes (and on focus), unless the label would sit on one of those things; elsewhere the label always shows.
 * - Nothing is measured as the page scrolls: intersection observers say which sections have passed the line, whether the
 *   hero's button is on screen, whether anything is under the guide, and whether the foot of the page is in view.
 * An enhancement: nothing of it is in the served page, so without scripts there is nothing to break.
 */

import { useEffect, useRef, useState, useSyncExternalStore, type KeyboardEvent } from 'react';
import type { GuideTarget } from '@/dictionaries';
import { Icon } from './Icon';

/** How far down the screen a section's top edge has to come for it to be the one in view */
const LINE = 0.4;
/** How long a phone shows the label after the target changes, in milliseconds */
const PEEK = 2600;
/** What the guide must never sit on: the box builder, the craft note, the call section's button and links */
const AVOID = ['#box', '.craft__note', '.close__cta', '.close__links'];
/** Where it is the arrow alone (the stylesheet's query) */
const COMPACT = '(max-width: 640px), (max-height: 520px) and (orientation: landscape)';
/** The air it keeps above and below itself, in pixels */
const AIR = 12;

type Step = { id: GuideTarget; label: string };

const never = () => () => {};

export function Guide({ steps, next }: { steps: Step[]; next: string }) {
  const ref = useRef<HTMLAnchorElement>(null);
  // false in the server's render and the hydration that matches it, true from then on
  const mounted = useSyncExternalStore(never, () => true, () => false);
  const [target, setTarget] = useState(0); // the index in steps of where it goes; -1: nowhere
  const [away, setAway] = useState(true); // the hero's button on screen, something under it, or the foot of the page
  const [peek, setPeek] = useState(false);
  const [crowded, setCrowded] = useState(false); // its open label would sit on something
  const current = useRef<HTMLElement | null>(null); // the section in view

  useEffect(() => {
    if (!mounted) return;
    const me = ref.current!;
    const sections = steps.map(({ id }) => document.getElementById(id));
    const passed = sections.map(() => false);
    const under = new Set<Element>(); // what it would sit on as it is now
    const near = new Set<Element>(); // and with its label open
    const compact = matchMedia(COMPACT);
    let hero = true;
    let end = false;
    let shown: number | null = null; // the target it last showed
    let last: number | null = null; // the target it last had
    let peeking = 0;
    let frame = 0;
    let gone = true;
    let refocus = 0;

    function sync() {
      let now = -1;
      passed.forEach((past, i) => {
        if (past) now = i;
      });
      current.current = now >= 0 ? sections[now] : null;
      const to = now + 1 < steps.length ? now + 1 : -1;
      const hidden = to < 0 || hero || end || under.size > 0;
      if (to !== last) {
        last = to;
        cancelAnimationFrame(frame);
        frame = requestAnimationFrame(watchCorner); // a new label: a new width once it is drawn
      }
      setTarget(to);
      setAway(hidden);
      setCrowded(near.size > 0);
      // a phone shows the label for a moment each time the guide shows somewhere new
      if (!hidden && to !== shown) {
        shown = to;
        setPeek(true);
        clearTimeout(peeking);
        peeking = window.setTimeout(() => setPeek(false), PEEK);
      }
      // going away with focus on it: focus goes to the section in view, where the visitor is (once every observer has had its
      // say about where that is)
      gone = hidden;
      if (hidden && document.activeElement === me) {
        clearTimeout(refocus);
        refocus = window.setTimeout(() => {
          if (gone && document.activeElement === me) focusSection(current.current);
        }, 60);
      }
    }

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
    const screen = new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (e.target.classList.contains('hero__cta')) hero = e.isIntersecting;
        else end = e.intersectionRatio > 0.98 || (e.isIntersecting && e.boundingClientRect.bottom <= (e.rootBounds?.bottom ?? innerHeight) + 2);
      }
      sync();
    }, { threshold: [0, 0.5, 0.98, 1] });
    const cta = document.querySelector('.hero__cta');
    const foot = document.querySelector('footer');
    if (cta) screen.observe(cta);
    else hero = false;
    if (foot) screen.observe(foot);

    // what is under the guide: two observers whose root is its own corner of the screen, as it stands and with its label open
    let corners: IntersectionObserver[] = [];
    let size = '';
    function watchCorner() {
      const label = me.querySelector<HTMLElement>('.guide__label');
      if (!label) return;
      // its width as it stands (on a phone, the arrow alone) and with its label open, whatever the label is doing right now;
      // its place from its layout, not its box, which may be part way through its fade
      const rest = me.offsetWidth - label.offsetWidth - parseFloat(getComputedStyle(label).marginRight);
      const open = rest + label.scrollWidth + 10;
      const width = compact.matches ? rest : open;
      const right = me.offsetLeft + me.offsetWidth;
      const key = [innerWidth, innerHeight, right, me.offsetTop, me.offsetHeight, width, open].map(Math.round).join();
      if (key === size) return;
      size = key;
      corners.forEach((io) => io.disconnect());
      under.clear();
      near.clear();
      const margin = (w: number) =>
        `${-(me.offsetTop - AIR)}px ${-(innerWidth - right)}px ${-(innerHeight - me.offsetTop - me.offsetHeight - AIR)}px ${-(right - w)}px`;
      corners = [
        [under, width],
        [near, open],
      ].map(([set, w]) => {
        const io = new IntersectionObserver(
          (entries) => {
            for (const e of entries) {
              if (e.isIntersecting) (set as Set<Element>).add(e.target);
              else (set as Set<Element>).delete(e.target);
            }
            sync();
          },
          { rootMargin: margin(w as number) },
        );
        for (const el of document.querySelectorAll(AVOID.join())) io.observe(el);
        return io;
      });
    }
    watchCorner();
    const sized = new ResizeObserver(() => watchCorner());
    sized.observe(me);
    addEventListener('resize', watchCorner, { passive: true });

    return () => {
      clearTimeout(peeking);
      clearTimeout(refocus);
      cancelAnimationFrame(frame);
      line.disconnect();
      screen.disconnect();
      corners.forEach((io) => io.disconnect());
      sized.disconnect();
      removeEventListener('resize', watchCorner);
    };
  }, [mounted, steps]);

  if (!mounted) return null;
  const step = steps[target];
  const shown = !!step && !away;
  // the last target it had, so that it fades out with its words on it
  const label = step?.label ?? steps[steps.length - 1].label;
  const href = `#${step?.id ?? steps[steps.length - 1].id}`;
  /** Tab from the guide goes into the section in view, not back up to the flavours after the hero */
  function onKeyDown(e: KeyboardEvent<HTMLAnchorElement>) {
    if (e.key !== 'Tab' || e.shiftKey || !current.current) return;
    e.preventDefault();
    focusSection(current.current);
  }
  return (
    <a
      ref={ref}
      className="guide"
      href={href}
      aria-label={next.replace('{label}', label)}
      data-shown={shown ? '' : undefined}
      data-peek={peek && !crowded ? '' : undefined}
      aria-hidden={shown ? undefined : true}
      tabIndex={shown ? undefined : -1}
      onKeyDown={onKeyDown}
    >
      <span className="guide__label" key={label}>
        {label}
      </span>
      <Icon name="arrow-down" />
    </a>
  );
}

/** Focus on a section without moving the page: its first heading's container, as an in-page link leaves it */
function focusSection(el: HTMLElement | null) {
  if (!el) return;
  if (!el.hasAttribute('tabindex')) el.setAttribute('tabindex', '-1');
  el.focus({ preventScroll: true });
}
