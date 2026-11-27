'use client';

/*
 * The guide: a small "next section" link that floats at the bottom right of the screen and takes the visitor down the page one
 * section at a time: the flavours, how the pops are made, how to order, the box, the call section. It names where it goes next
 * and points down. Styles: "The guide" in app/globals.css.
 * - Its target is always the section after the one in view, so it stays right whichever way the visitor moves: by this link,
 *   the nav, or by hand. A section is in view once its top edge has come up past LINE of the screen (a link lands it at the top).
 * - It shows once the hero's own button has left the screen (on the first screen that button is the one way in), and stays
 *   until there is nowhere further to go (the call section, the foot of the page). It never hides to get out of the way.
 * - It never sits on words or on anything that can be pressed (OBSTACLES: the line boxes of the page's text, links, buttons
 *   and fields, the offline banner). If something is under its corner it first lifts, as little as clears it and no
 *   more than LIFT of the screen; if no lift clears it with its label, it folds to the arrow alone (its name unchanged) at the
 *   lowest clear place, within LIFT if it can, else anywhere up the screen's edge; only if there is none at all does the
 *   arrow stand where it covers least. It finds its place with the page at rest (REST without a scroll): while the page is
 *   being scrolled it holds still, words passing under it as under anything fixed, rather than ride up on each line that
 *   reaches it and drop back after, or flicker. On phones (upright or on their side) it is the arrow alone anyway, its label
 *   opening for a moment each time the target changes, and on focus, where the label has room.
 * - Its own glide changes nothing on the way: target, label and place are worked out again once the page has settled (SETTLE
 *   without a scroll), and then it moves to its clear place at once, so it is there, in view, wherever it lands.
 * Keyboard and screen readers: it is a plain in-page link right after the hero, in the tab order while it has somewhere to go
 * (unseen until it has focus on the first screen, like a skip link). PageEffects's glide() takes the click (the address; the
 * glide, slowed down through the craft pop's opening). Pressed from the keyboard, focus stays on it, so Enter goes on section
 * by section, and once the page has settled a polite live region says where it went ("How it's made"). Tab from it after it
 * has moved the page goes into the section it brought you to (focus on the section, which the next Tab carries on from),
 * not back up to the flavours that follow the hero in the page. Only at the end does it leave the tab order, focus then going
 * to the section in view.
 * - Observers say which sections have passed the line, whether the hero's button and the foot of the page are on screen, and
 *   which OBSTACLES are on screen above its foot; only those are measured, and only while the page moves.
 * - React's development mode runs the effect twice (mount, clean up, mount): everything it sets up is torn down in between.
 * An enhancement: nothing of it is in the served page, so without scripts there is nothing to break.
 */

import { useEffect, useRef, useState, useSyncExternalStore, type KeyboardEvent, type MouseEvent } from 'react';
import type { GuideTarget } from '@/dictionaries';
import { Icon } from './Icon';

/** How far down the screen a section's top edge has to come for it to be the one in view */
const LINE = 0.4;
/** How long a phone shows the label after the target changes, in milliseconds */
const PEEK = 2600;
/** How long the page must go without a scroll for a glide to count as over, in milliseconds */
const SETTLE = 220;
/** How long the page must go without a scroll for it to count as at rest, when the guide finds its place, in milliseconds */
const REST = 160;
/** The most it lifts, in the screen's height */
const LIFT = 0.35;
/** The air it keeps from what it avoids, in pixels */
const AIR = 6;
/** Where it is the arrow alone (the stylesheet's query) */
const COMPACT = '(max-width: 640px), (max-height: 520px) and (orientation: landscape)';
/** What it must not sit on: anything that can be pressed, and the offline banner (their boxes), and words: the line boxes of
    the text of every element in the page with words of its own (measured from the text itself, not the blocks: a column is
    often far wider than its words) */
const BOXES = 'main a[href]:not(.guide), main button, main input, main select, main textarea, footer a[href], .netbar__say';
/** The elements with words of their own (a text node of their own that is not blank) */
function wordy() {
  return [...document.querySelectorAll('main *, footer *')].filter(
    (el) => !el.closest('.guide') && [...el.childNodes].some((n) => n.nodeType === Node.TEXT_NODE && n.textContent!.trim()),
  );
}

type Step = { id: GuideTarget; label: string };
type Box = { top: number; bottom: number; left: number; right: number };

const never = () => () => {};

export function Guide({ steps, next }: { steps: Step[]; next: string }) {
  const ref = useRef<HTMLAnchorElement>(null);
  const said = useRef<HTMLParagraphElement>(null);
  // false in the server's render and the hydration that matches it, true from then on
  const mounted = useSyncExternalStore(never, () => true, () => false);
  const [target, setTarget] = useState(0); // the index in steps of where it goes; -1: nowhere
  const [hidden, setHidden] = useState(true); // the hero's button is on screen
  const [peek, setPeek] = useState(false);
  const handlers = useRef<{ click: (e: MouseEvent<HTMLAnchorElement>) => void; key: (e: KeyboardEvent<HTMLAnchorElement>) => void; focus: () => void }>({
    click: () => {},
    key: () => {},
    focus: () => {},
  });

  useEffect(() => {
    if (!mounted) return;
    const me = ref.current!;
    const sections = steps.map(({ id }) => document.getElementById(id));
    const passed = sections.map(() => false);
    const near = new Set<Element>(); // OBSTACLES on screen
    const compact = matchMedia(COMPACT);
    let current = -1; // the section in view
    let hero = true;
    let end = false;
    let gliding = false;
    let going = -1; // where its own glide is going, from the keyboard (-1: not from the keyboard)
    let moved = false; // it has moved the page since it took focus
    let settle = 0;
    let shown: number | null = null; // the target it last showed
    let peeking = 0;
    let frame = 0;
    let place = { lift: 0, folded: false, shift: 0 }; // where it stands now
    let moving = false; // the page is being scrolled (by hand): it holds its place until the page is at rest
    let resting = 0;

    /** Its box at rest (from its layout, so neither a lift nor its fade counts), and its widths: the arrow alone, with its label */
    function corner() {
      const label = me.querySelector<HTMLElement>('.guide__label');
      const margin = label ? parseFloat(getComputedStyle(label).marginRight) || 0 : 0;
      const arrow = label ? me.offsetWidth - label.offsetWidth - margin : me.offsetWidth;
      const gap = label ? parseFloat(getComputedStyle(label).getPropertyValue('--gap')) || 10 : 0; // its margin when open
      return { top: me.offsetTop, bottom: me.offsetTop + me.offsetHeight, right: me.offsetLeft + me.offsetWidth, arrow, open: label ? arrow + label.scrollWidth + gap : arrow };
    }
    /** The line boxes of the words and the boxes of the controls in its band */
    function obstacles(): Box[] {
      const found: Box[] = [];
      const add = (r: DOMRect) => r.width > 1 && r.height > 1 && found.push(r);
      for (const el of near) {
        if (!el.isConnected) continue;
        if (el.matches(BOXES)) add(el.getBoundingClientRect());
        if (getComputedStyle(el).visibility === 'hidden') continue;
        const range = document.createRange();
        for (const node of el.childNodes) {
          if (node.nodeType !== Node.TEXT_NODE || !node.textContent!.trim()) continue;
          range.selectNodeContents(node);
          for (const r of range.getClientRects()) add(r);
        }
      }
      return found;
    }
    /** How much it overlaps the obstacles, `width` wide and lifted by `lift` (and moved right by `shift`) */
    function overlap(c: ReturnType<typeof corner>, width: number, lift: number, obs: Box[], shift = 0) {
      const right = c.right + shift;
      const left = right - width;
      const top = c.top - lift - AIR;
      const bottom = c.bottom - lift + AIR;
      let sum = 0;
      for (const r of obs) if (r.right > left && r.left < right) sum += Math.max(0, Math.min(bottom, r.bottom) - Math.max(top, r.top));
      return sum;
    }
    /** The lifts worth trying, up to `most`: none, and each just clearing the top of something under it */
    function lifts(c: ReturnType<typeof corner>, obs: Box[], most: number) {
      return [0, ...obs.map((r) => c.bottom + AIR - r.top).filter((l) => l > 0 && l <= most)].sort((a, b) => a - b);
    }
    /** The least lift, up to `most`, at which it overlaps nothing `width` wide (null: none) */
    function fit(c: ReturnType<typeof corner>, width: number, obs: Box[], most: number, shift = 0) {
      return lifts(c, obs, most).find((l) => !overlap(c, width, l, obs, shift)) ?? null;
    }
    /** The place it should stand in now: with its label, lifted no more than LIFT of the screen; else the arrow alone, so
        lifted, on its own edge or out in the gutter (8px from the screen's edge, or the safe area's: the stylesheet's
        scroll-margin-right on it; words seldom reach there); else the arrow
        alone at the lowest clear place anywhere up the screen, its edge then the gutter; else where it covers least */
    function best(c: ReturnType<typeof corner>, obs: Box[]): typeof place {
      const folded = !compact.matches;
      const within = LIFT * innerHeight;
      const top = c.top - AIR; // the highest it can go: its top at the top of the screen
      const edge = parseFloat(getComputedStyle(me).scrollMarginRight) || 8;
      const gutter = Math.max(0, innerWidth - edge - c.right); // how far right the gutter is
      if (!compact.matches) {
        const open = fit(c, c.open, obs, within);
        if (open !== null) return { lift: open, folded: false, shift: 0 };
      }
      for (const [most, shift] of [
        [within, 0],
        [within, gutter],
        [top, 0],
        [top, gutter],
      ]) {
        const lift = fit(c, c.arrow, obs, most, shift);
        if (lift !== null) return { lift, folded, shift };
      }
      const least = lifts(c, obs, top).reduce((a, b) => (overlap(c, c.arrow, b, obs, gutter) < overlap(c, c.arrow, a, obs, gutter) ? b : a));
      return { lift: least, folded, shift: gutter };
    }
    function stand(to: typeof place) {
      place = to;
      me.style.setProperty('--lift', `${Math.round(to.lift)}px`);
      me.style.setProperty('--shift', `${Math.round(to.shift)}px`);
      me.toggleAttribute('data-folded', to.folded);
    }
    /** Moves it to its clear place. Only with the page at rest: while it is being scrolled the guide holds still (words pass
        under it as under anything fixed) rather than ride up on each line that reaches it and drop back after */
    function clear() {
      if (moving || gliding || me.hasAttribute('data-gone') || hero) return;
      const c = corner();
      const obs = obstacles();
      const want = best(c, obs);
      // its label, on a phone, opens only where it has room
      me.toggleAttribute('data-crowded', overlap(c, c.open, want.lift, obs) > 0);
      if (want.lift !== place.lift || want.folded !== place.folded || want.shift !== place.shift) stand(want);
    }
    function scrolled() {
      if (gliding) return;
      moving = true;
      clearTimeout(resting);
      resting = window.setTimeout(() => {
        moving = false;
        sync();
      }, REST);
    }

    function sync() {
      if (gliding) return; // worked out again once its own glide is over
      let at = -1;
      passed.forEach((past, i) => {
        if (past) at = i;
      });
      current = at;
      const to = at + 1 < steps.length && !end ? at + 1 : -1;
      // nowhere further to go, with focus on it: focus goes to the section in view, before it leaves the tab order
      if (to < 0 && document.activeElement === me) focusSection(sections[at] ?? null);
      me.toggleAttribute('data-gone', to < 0); // at once, so clear() below knows
      setTarget(to);
      setHidden(hero);
      if (!hero && to >= 0 && to !== shown) {
        // a phone shows the label for a moment each time the guide shows somewhere new
        shown = to;
        setPeek(true);
        clearTimeout(peeking);
        peeking = window.setTimeout(() => setPeek(false), PEEK);
      }
      clear();
    }
    function schedule() {
      if (!frame) frame = requestAnimationFrame(() => ((frame = 0), sync()));
    }

    /** Its own glide: nothing changes until the page has gone SETTLE without a scroll (or the glide could not start) */
    function settled() {
      gliding = false;
      moved = true;
      removeEventListener('scroll', waiting);
      // a frame later, once React has drawn the new label: then to its clear place at once
      moving = false;
      clearTimeout(resting);
      requestAnimationFrame(() => {
        sync();
        requestAnimationFrame(() => clear());
      });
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
    handlers.current = {
      click(e) {
        gliding = true;
        let keyed = false;
        try {
          keyed = e.currentTarget.matches(':focus-visible');
        } catch {}
        going = keyed ? steps.findIndex(({ id }) => `#${id}` === e.currentTarget.hash) : -1;
        addEventListener('scroll', waiting, { passive: true });
        clearTimeout(settle);
        settle = window.setTimeout(settled, SETTLE + 400); // the glide's first frame is a frame away; no scroll at all: over
      },
      key(e) {
        // Tab after it has moved the page: into the section it brought you to, not back up to the flavours
        if (e.key !== 'Tab' || e.shiftKey || !moved || current < 0 || !sections[current]) return;
        e.preventDefault();
        focusSection(sections[current]);
      },
      focus() {
        moved = false;
      },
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

    // the OBSTACLES on screen above its foot (the arrow may go anywhere up the screen's edge; the whole width, for simplicity).
    // Set up again for a new window; new ones (the box builder's steps, the offline banner) are watched as they come.
    let band: IntersectionObserver | null = null;
    function watchBand() {
      band?.disconnect();
      near.clear();
      const bottom = innerHeight - me.offsetTop - me.offsetHeight - 2 * AIR;
      band = new IntersectionObserver(
        (entries) => {
          for (const e of entries) {
            if (e.isIntersecting) near.add(e.target);
            else near.delete(e.target);
          }
          schedule();
        },
        { rootMargin: `0px 0px ${-Math.max(0, bottom)}px 0px` },
      );
      for (const el of [...document.querySelectorAll(BOXES), ...wordy()]) band.observe(el);
    }
    watchBand();
    let adding = 0;
    const added = new MutationObserver(() => {
      clearTimeout(adding);
      adding = window.setTimeout(() => {
        for (const el of [...document.querySelectorAll(BOXES), ...wordy()]) band?.observe(el);
        schedule();
      }, 100);
    });
    added.observe(document.body, { childList: true, subtree: true });
    let sizing = 0;
    const resized = () => {
      cancelAnimationFrame(sizing);
      sizing = requestAnimationFrame(() => {
        watchBand();
        sync();
      });
    };
    addEventListener('resize', resized, { passive: true });
    addEventListener('scroll', scrolled, { passive: true });
    // words that move by themselves (rising into place as they scroll in, a bubble opening): looked at again once they have
    const ended = (e: Event) => e.target !== me && schedule();
    document.addEventListener('transitionend', ended, { passive: true });
    document.addEventListener('animationend', ended, { passive: true });

    return () => {
      clearTimeout(peeking);
      clearTimeout(settle);
      clearTimeout(resting);
      clearTimeout(adding);
      cancelAnimationFrame(frame);
      cancelAnimationFrame(sizing);
      line.disconnect();
      screen.disconnect();
      band?.disconnect();
      added.disconnect();
      removeEventListener('scroll', scrolled);
      removeEventListener('scroll', waiting);
      removeEventListener('resize', resized);
      document.removeEventListener('transitionend', ended);
      document.removeEventListener('animationend', ended);
      handlers.current = { click: () => {}, key: () => {}, focus: () => {} };
    };
  }, [mounted, steps]);

  if (!mounted) return null;
  const step = steps[target];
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
        data-shown={hidden || !step ? undefined : ''}
        data-peek={peek ? '' : undefined}
        aria-hidden={step ? undefined : true}
        tabIndex={step ? undefined : -1}
        onClick={(e) => handlers.current.click(e)}
        onKeyDown={(e) => handlers.current.key(e)}
        onFocus={() => handlers.current.focus()}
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
