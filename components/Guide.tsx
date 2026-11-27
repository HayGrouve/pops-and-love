'use client';

/*
 * The guide: a small "next section" link that floats at the bottom right of the screen and takes the visitor down the page one
 * section at a time: the flavours, how the pops are made, how to order, the box, the call section. It names where it goes next
 * and points down. Styles: "The guide" in app/globals.css.
 * - Its target is always the section after the one in view, so it stays right whichever way the visitor moves: by this link,
 *   the nav, or by hand. A section is in view once its top edge has come up past LINE of the screen (a link lands it at the top).
 * - It shows once the hero's own button has left the screen (on the first screen that button is the one way in). It fades
 *   away once the call section's own button is on screen (it has arrived: a second "contact" button beside the real one would
 *   only confuse), and is gone with nowhere further to go.
 * Its place, kept calm. It is an opaque tab with a ring of the page's colour, so words passing under it as the page scrolls
 * are no more trouble than under any floating button. What it must not rest on (the line boxes of the page's words, anything
 * that can be pressed, the offline banner, the flavour card's frame line) is only looked at when it has come to rest:
 * - After its own step (its glide, or a keyboard Enter; or a glide by any other in-page link, such as the hero's button), once
 *   the page has settled: it lands clear. In order: as it stands; a
 *   short lift (SHORT); folded to the arrow alone (its name unchanged) where it stands, or so lifted; a longer lift, but no more
 *   than LIFT_MOST; else the arrow on words but never on a control (see landing()). It keeps AIR from words and controls, and more (BUILDER)
 *   from the box builder's controls, so it never reads as one of them.
 * - Scrolled by the visitor (a wheel, a finger, a key, the scrollbar: any scroll that is not its own glide), it never moves up
 *   or down: if it was lifted it eases back to its home spot once, and stays there. Once the page has rested for REST it may
 *   only change where it stands: folded to the arrow if its tab lies on words or a control, opened again only once its tab
 *   would be clear by a margin (so it does not fold and open by turns), and faded away (still in the tab order, shown on
 *   focus) while even the arrow lies on a control, until a scroll has moved the control away.
 * - On phones (upright or on their side) it is the arrow alone anyway, its label opening for a moment when the target
 *   changes, where the label has room, and on focus.
 * Keyboard and screen readers: it is a plain in-page link right after the hero, in the tab order while it has somewhere to go
 * (unseen until it has focus on the first screen, like a skip link). PageEffects's glide() takes the click (the address; the
 * glide, slowed down through the craft pop's opening). Pressed from the keyboard, focus stays on it, so Enter goes on section
 * by section (an Enter while its own glide is still going is ignored), and once the page has settled a polite live region
 * says where it went ("How it's made"). Tab from it after it has moved the page goes on from the section it brought you to
 * (focus is put on the section, and the Tab carries on from there to its first control), not back up to the flavours that
 * follow the hero in the page. Only at the end does it leave the tab order, focus then going to the section in view.
 * - Observers say which sections have passed the line, whether the hero's button, the call section's button and the foot of
 *   the page are on screen, and which of what it must not rest on are on screen above its foot; only those, and only those
 *   in the strip at the right where it stands, are measured, and only when it comes to rest.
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
/** How long the page must go without a scroll for its own glide to count as over, in milliseconds */
const SETTLE = 220;
/** How long the page must go without a scroll by the visitor before it may fold, open or fade in place, in milliseconds */
const REST = 700;
/** A lift short enough to take before folding, in pixels */
const SHORT = 48;
/** The most it lifts: 120px, or less on a short screen (18% of its height) */
const LIFT_MOST = () => Math.min(120, 0.18 * innerHeight);
/** The air it keeps from words and controls, and from the box builder's controls, in pixels */
const AIR = 12;
const BUILDER = 28;
/** How much clearer its tab must be than AIR before it opens out again after a fold, in pixels */
const MARGIN = 8;
/** Where it is the arrow alone (the stylesheet's query) */
const COMPACT = '(max-width: 640px), (max-height: 520px) and (orientation: landscape)';
/** Things that can be pressed, and the offline banner: their boxes */
const CONTROLS = 'main a[href]:not(.guide), main button, main input, main select, main textarea, footer a[href], .netbar__say';
/** The elements with words of their own (a text node of their own that is not blank): their line boxes, measured from the
    text itself, not the blocks (a column is often far wider than its words) */
function wordy() {
  return [...document.querySelectorAll('main *, footer *')].filter(
    (el) => !el.closest('.guide') && [...el.childNodes].some((n) => n.nodeType === Node.TEXT_NODE && n.textContent!.trim()),
  );
}
/** Seen at all: not hidden, not faded to nothing (the craft callouts before the pop opens), not a 1px screen-reader box. A
    block about to rise into view (the scroll reveal's .wait) counts as seen: it will be there in a moment. */
function seen(el: Element) {
  const box = el.getBoundingClientRect();
  if (box.width <= 1 || box.height <= 1) return false;
  if (el.closest('.wait')) return true;
  if (typeof el.checkVisibility === 'function') return el.checkVisibility({ opacityProperty: true, visibilityProperty: true });
  const style = getComputedStyle(el);
  return style.visibility !== 'hidden' && style.opacity !== '0';
}

type Step = { id: GuideTarget; label: string };
type Kind = 'words' | 'control' | 'frame' | 'card';
/** `air` to keep at its sides, `airY` above and below it */
type Box = { top: number; bottom: number; left: number; right: number; air: number; airY: number; kind: Kind };
type Place = { lift: number; folded: boolean; faded: boolean };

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
    const near = new Set<Element>(); // what it must not rest on, on screen above its foot
    const compact = matchMedia(COMPACT);
    let current = -1; // the section in view
    let hero = true;
    let arrived = false; // the call section's own button is on screen
    let end = false;
    let gliding = false;
    let going = -1; // where its own glide is going, from the keyboard (-1: not from the keyboard)
    let moved = false; // it has moved the page since it took focus
    let settle = 0;
    let shown: number | null = null; // the target it last showed
    let peeking = 0;
    let place: Place = { lift: 0, folded: false, faded: false };
    let rest = 0; // the timer until the page counts as at rest after the visitor's scroll (0: none running)
    let handScrolled = false; // the visitor has scrolled since its own last step
    let interrupted = false; // the visitor took the page during its glide (a wheel, a finger, a press, a key)
    let introduced = false; // it has shown itself once
    let intro = 0;
    const frames = new Set<number>(); // frames asked for, cancelled on clean up
    const later = (fn: () => void) => {
      const id = requestAnimationFrame(() => {
        frames.delete(id);
        fn();
      });
      frames.add(id);
    };
    const stopRest = () => {
      clearTimeout(rest);
      rest = 0;
    };

    /** Its box at home (from its layout, so neither a lift nor its fade counts), and its widths: the arrow alone, with its label */
    function corner() {
      const label = me.querySelector<HTMLElement>('.guide__label');
      const style = label ? getComputedStyle(label) : null;
      const arrow = label ? me.offsetWidth - label.offsetWidth - (parseFloat(style!.marginRight) || 0) : me.offsetWidth;
      const gap = style ? parseFloat(style.getPropertyValue('--gap')) || 0 : 0; // its margin when open
      return { top: me.offsetTop, bottom: me.offsetTop + me.offsetHeight, right: me.offsetLeft + me.offsetWidth, arrow, open: label ? arrow + label.scrollWidth + gap : arrow };
    }
    type Corner = ReturnType<typeof corner>;
    /** What it must not rest on, in the strip at the right where it may stand (as wide as its open tab, and its air) */
    function obstacles(c: Corner): Box[] {
      const left = c.right - c.open - BUILDER;
      const right = c.right + BUILDER;
      const found: Box[] = [];
      const add = (r: DOMRect | Box, air: number, kind: Kind, airY = air) =>
        r.right - r.left > 1 &&
        r.bottom - r.top > 0 &&
        r.right > left &&
        r.left < right &&
        found.push({ top: r.top, bottom: r.bottom, left: r.left, right: r.right, air, airY, kind });
      for (const el of near) {
        if (!el.isConnected) continue;
        const box = el.getBoundingClientRect();
        if (box.right < left || box.left > right || !seen(el)) continue; // nowhere near its strip, or not seen: not measured
        if (el.classList.contains('card')) {
          // the flavour card's frame line (its ::before, inset from the card's edge): a line to rest clear of, not across
          const inset = parseFloat(getComputedStyle(el, '::before').top) || 0;
          const line = { left: box.left + inset, right: box.right - inset };
          add({ ...line, top: box.top + inset, bottom: box.top + inset + 1, air: 0, airY: 0, kind: 'frame' }, AIR, 'frame');
          add({ ...line, top: box.bottom - inset - 1, bottom: box.bottom - inset, air: 0, airY: 0, kind: 'frame' }, AIR, 'frame');
          add(box, 0, 'card'); // and the card itself: no long lift into the middle of it
          continue;
        }
        // a pop's ball in the flavour guide is pressed like the rest of its column (the whole column opens its bubble), so it
        // counts as part of what it shows there, not as a control of its own the guide could hide
        if (el.matches('.pops__btn')) add(box, AIR, 'words');
        else if (el.matches(CONTROLS)) add(box, el.closest('#box') ? BUILDER : AIR, 'control');
        // a big display face's descenders and swashes (the italic g of "Something") reach above and below its tight line boxes:
        // more air there (its sides keep AIR)
        const size = parseFloat(getComputedStyle(el).fontSize) || 16;
        const airY = AIR + (size > 28 ? 0.15 * size : 0);
        const range = document.createRange();
        for (const node of el.childNodes) {
          if (node.nodeType !== Node.TEXT_NODE || !node.textContent!.trim()) continue;
          range.selectNodeContents(node);
          for (const r of range.getClientRects()) add(r, AIR, 'words', airY);
        }
      }
      return found;
    }
    /** How much it overlaps the obstacles of these kinds, `width` wide and lifted by `lift`, keeping each one's air (and `extra`) */
    function overlap(c: Corner, width: number, lift: number, obs: Box[], kinds: Kind[], extra = 0) {
      const left = c.right - width;
      let sum = 0;
      for (const r of obs) {
        if (!kinds.includes(r.kind)) continue;
        const air = r.air + extra;
        const airY = r.airY + extra;
        if (r.right + air <= left || r.left - air >= c.right) continue;
        sum += Math.max(0, Math.min(c.bottom - lift + airY, r.bottom) - Math.max(c.top - lift - airY, r.top));
      }
      return sum;
    }
    /** How much of the obstacles of these kinds it actually lies on (no air): the area, `width` wide and lifted by `lift` */
    function covers(c: Corner, width: number, lift: number, obs: Box[], kinds: Kind[]) {
      const left = c.right - width;
      let area = 0;
      for (const r of obs) {
        if (!kinds.includes(r.kind)) continue;
        const w = Math.min(c.right, r.right) - Math.max(left, r.left);
        const h = Math.min(c.bottom - lift, r.bottom) - Math.max(c.top - lift, r.top);
        if (w > 0 && h > 0) area += w * h;
      }
      return area;
    }
    /** The lifts worth trying, up to `most`: none, and each just clearing the top of something under it */
    function lifts(c: Corner, obs: Box[], most: number) {
      return [0, ...obs.map((r) => c.bottom + r.airY - r.top).filter((l) => l > 0 && l <= most)].sort((a, b) => a - b);
    }
    /** Where it lands after its own step: clear of everything, preferring a fold to a long lift. Where nothing within reach
        is clear, the arrow alone at the nearest place up its edge that is (keeping its air, never in the middle of the flavour
        card); else it lies on words rather than on a control, at the place within reach where it touches the least of them;
        else, never on a control, at the nearest place up its edge clear of controls (the rare screen where a control fills
        its corner, such as the box builder's cards on a phone on its side); else it fades where it stands. */
    function landing(c: Corner, obs: Box[]): Place {
      const all: Kind[] = ['words', 'control', 'frame'];
      const most = LIFT_MOST();
      const folded = !compact.matches;
      const fits = (width: number, upTo: number, kinds = all) => lifts(c, obs, upTo).find((l) => !overlap(c, width, l, obs, kinds));
      const tries: [boolean, number][] = compact.matches
        ? [[true, 0], [true, SHORT], [true, most]]
        : [[false, 0], [false, SHORT], [true, 0], [true, SHORT], [false, most], [true, most]];
      for (const [fold, upTo] of tries) {
        const lift = fits(fold ? c.arrow : c.open, upTo);
        if (lift !== undefined) return { lift, folded: !compact.matches && fold, faded: false };
      }
      // nothing clear within reach: the arrow alone at the nearest place up its edge clear of everything (not in the middle of
      // the flavour card), such as the gap over a headline on a phone
      const high = fits(c.arrow, c.top - AIR, [...all, 'card']);
      if (high !== undefined) return { lift: high, folded, faded: false };
      const clearOfControls = lifts(c, obs, most).filter((l) => !overlap(c, c.arrow, l, obs, ['control', 'frame']));
      if (clearOfControls.length) {
        // the place where it lies on the least of the words themselves, then keeps the most air from them; the lower first
        const score = (l: number) => [covers(c, c.arrow, l, obs, ['words']), overlap(c, c.arrow, l, obs, ['words'])];
        const least = clearOfControls.reduce((a, b) => {
          const [sa, sb] = [score(a), score(b)];
          return sb[0] < sa[0] || (sb[0] === sa[0] && sb[1] < sa[1]) ? b : a;
        });
        return { lift: least, folded, faded: false };
      }
      const up = fits(c.arrow, c.top - AIR, ['control', 'frame']);
      if (up !== undefined) return { lift: up, folded, faded: false };
      return { lift: 0, folded, faded: true };
    }
    /** At rest after the visitor's scroll: only in place (no lift), with a margin before it opens out again */
    function inPlace(c: Corner, obs: Box[]): Place {
      const lift = place.lift;
      let folded = place.folded;
      if (!compact.matches) {
        if (!folded && overlap(c, c.open, lift, obs, ['words', 'control'])) folded = true;
        else if (folded && !overlap(c, c.open, lift, obs, ['words', 'control'], MARGIN)) folded = false;
      }
      const faded = overlap(c, compact.matches || folded ? c.arrow : c.open, lift, obs, ['control']) > 0;
      return { lift, folded, faded };
    }
    function stand(to: Place) {
      place = to;
      me.style.setProperty('--lift', `${Math.round(to.lift)}px`);
      me.toggleAttribute('data-folded', to.folded);
      fade();
    }
    function fade() {
      me.toggleAttribute('data-faded', place.faded || arrived);
    }
    /** The label's own width again (a new window, new fonts): see measured() */
    function measureLabel() {
      measured(me.querySelector<HTMLElement>('.guide__label'));
    }
    /** Finds its place, as its own step or the visitor's scroll allows */
    function find() {
      if (gliding || me.hasAttribute('data-gone') || hero) return;
      const c = corner();
      const obs = obstacles(c);
      const want = handScrolled ? inPlace(c, obs) : landing(c, obs);
      me.dataset.placed = handScrolled ? 'hand' : 'step'; // which rule placed it (the tests read it)
      // its label, opening for a moment, opens only where it has room: a phone's peek clear of words and controls; the first
      // showing (its one chance to say what it is) clear of controls
      me.toggleAttribute('data-crowded', overlap(c, c.open, want.lift, obs, ['words', 'control']) > 0);
      me.toggleAttribute('data-intro-crowded', overlap(c, c.open, want.lift, obs, ['control']) > 0);
      if (want.lift !== place.lift || want.folded !== place.folded || want.faded !== place.faded) stand(want);
    }
    /** The visitor's scroll: home at once if lifted (eased; and faded at once if home is on a control, rather than tappable
        there until the page rests), and nothing more until the page has rested. data-rest marks the rest (the tests read it). */
    function scrolled() {
      if (gliding) return;
      handScrolled = true;
      me.removeAttribute('data-rest');
      if (place.lift) {
        const c = corner();
        const covers = overlap(c, compact.matches || place.folded ? c.arrow : c.open, 0, obstacles(c), ['control']) > 0;
        stand({ ...place, lift: 0, faded: place.faded || covers });
      }
      clearTimeout(rest);
      rest = window.setTimeout(() => {
        rest = 0;
        find();
        me.setAttribute('data-rest', '');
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
      me.toggleAttribute('data-gone', to < 0);
      fade();
      setTarget(to);
      setHidden(hero);
      if (!hero && to >= 0 && to !== shown) {
        // a phone shows the label for a moment each time the guide shows somewhere new
        shown = to;
        setPeek(true);
        clearTimeout(peeking);
        peeking = window.setTimeout(() => setPeek(false), PEEK);
        // and anywhere, the first time it shows (the first-time visitor's moment), folded or not: its label for a moment too
        if (!introduced) {
          introduced = true;
          me.setAttribute('data-intro', '');
          intro = window.setTimeout(() => me.removeAttribute('data-intro'), PEEK);
        }
      }
    }

    /** Its own glide: nothing changes until the page has gone SETTLE without a scroll (or the glide could not start) */
    function settled() {
      gliding = false;
      if (going >= 0 || document.activeElement === me) moved = true;
      handScrolled = interrupted; // a glide the visitor took over ends as their scroll: in place, no lift
      interrupted = false;
      removeEventListener('scroll', waiting);
      stopRest();
      // a frame later, once React has drawn the new label: then to its clear place at once
      later(() => {
        sync();
        later(find);
      });
      if (going >= 0 && said.current) {
        // where it went, said once the page has settled: the live region is emptied first, so the same words are said again
        const words = steps[going].label;
        said.current.textContent = '';
        later(() => said.current && (said.current.textContent = words));
      }
      going = -1;
    }
    function waiting() {
      clearTimeout(settle);
      settle = window.setTimeout(settled, SETTLE);
    }
    /** A glide begins: nothing changes until it is over */
    function begin() {
      gliding = true;
      interrupted = false;
      stopRest();
      addEventListener('scroll', waiting, { passive: true });
      clearTimeout(settle);
      settle = window.setTimeout(settled, SETTLE + 400); // the glide's first frame is a frame away; no scroll at all: over
    }
    handlers.current = {
      click(e) {
        if (gliding) return e.preventDefault(); // its own glide still going: this one is ignored, not a repeat of it
        let keyed = false;
        try {
          keyed = e.currentTarget.matches(':focus-visible');
        } catch {}
        going = keyed ? steps.findIndex(({ id }) => `#${id}` === e.currentTarget.hash) : -1;
        begin();
      },
      key(e) {
        // Tab after it has moved the page: on from the section it brought you to (the Tab itself carries on from there), not
        // back up to the flavours
        if (e.key !== 'Tab' || e.shiftKey || !moved || current < 0 || !sections[current]) return;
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

    // the hero's button, the call section's button, and the foot of the page
    const screen = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.target.classList.contains('hero__cta')) hero = e.isIntersecting;
          else if (e.target.classList.contains('close__cta')) arrived = e.isIntersecting;
          else end = e.intersectionRatio > 0.98 || (e.isIntersecting && e.boundingClientRect.bottom <= (e.rootBounds?.bottom ?? innerHeight) + 2);
        }
        sync();
        if (!hero) later(find);
      },
      { threshold: [0, 0.5, 0.98, 1] },
    );
    const cta = document.querySelector('.hero__cta');
    if (cta) screen.observe(cta);
    else hero = false;
    for (const el of document.querySelectorAll('.close__cta, footer')) screen.observe(el);

    // what it must not rest on, on screen above its foot (the whole width; the strip is narrowed when measured). Set up again
    // for a new window; new ones in the page (the box builder's steps) or the offline banner are watched as they come.
    let band: IntersectionObserver | null = null;
    const watched = () => [...document.querySelectorAll(`${CONTROLS}, main .card`), ...wordy()];
    function watchBand() {
      band?.disconnect();
      near.clear();
      const bottom = innerHeight - me.offsetTop - me.offsetHeight - 2 * BUILDER;
      band = new IntersectionObserver(
        (entries) => {
          for (const e of entries) {
            if (e.isIntersecting) near.add(e.target);
            else near.delete(e.target);
          }
        },
        { rootMargin: `0px 0px ${-Math.max(0, bottom)}px 0px` },
      );
      for (const el of watched()) band.observe(el);
    }
    watchBand();
    let adding = 0;
    const added = new MutationObserver(() => {
      clearTimeout(adding);
      adding = window.setTimeout(() => {
        for (const el of watched()) band?.observe(el);
      }, 300);
    });
    const main = document.querySelector('main');
    if (main) added.observe(main, { childList: true, subtree: true });
    const netbar = new MutationObserver(() => {
      for (const el of document.querySelectorAll('.netbar__say')) band?.observe(el);
      later(find); // the banner came or went: in place, at once
    });
    netbar.observe(document.body, { childList: true }); // the banner lives outside main
    for (const el of document.querySelectorAll('.netbar')) netbar.observe(el, { childList: true, subtree: true });
    let sizing = 0;
    const resized = () => {
      cancelAnimationFrame(sizing);
      sizing = requestAnimationFrame(() => {
        watchBand();
        measureLabel();
        sync();
        clearTimeout(rest);
        rest = window.setTimeout(() => {
          rest = 0;
          find();
        }, REST);
      });
    };
    addEventListener('resize', resized, { passive: true });
    addEventListener('scroll', scrolled, { passive: true });
    // words that move by themselves (rising into place as they scroll in, a bubble opening): looked at again once they have,
    // unless the visitor is scrolling (then at rest, as ever)
    const ended = (e: Event) => {
      if (e.target === me || e.target instanceof Element && me.contains(e.target)) return;
      if (!rest) later(find);
    };
    document.addEventListener('transitionend', ended, { passive: true });
    document.addEventListener('animationend', ended, { passive: true });
    // a glide by any other in-page link (the hero's button, the nav, the footer) is a step too, not the visitor's scroll: it
    // lands clear the same way
    const linked = (e: Event) => {
      const a = e.target instanceof Element ? e.target.closest<HTMLAnchorElement>('a[href^="#"]') : null;
      const m = e as globalThis.MouseEvent;
      if (!a || a === me || m.button || m.metaKey || m.ctrlKey || m.shiftKey || m.altKey) return;
      if (a.hash.length < 2 || !document.getElementById(decodeURIComponent(a.hash.slice(1)))) return; // a bare "#": no scroll
      begin();
    };
    document.addEventListener('click', linked, { capture: true });
    // the visitor taking the page during its glide (PageEffects stops the glide for these too; an Enter on the guide itself
    // is ignored, not a take-over)
    const took = (e: Event) => {
      if (!gliding) return;
      if (e instanceof KeyboardEvent && e.key === 'Enter' && e.target instanceof Element && e.target.closest('.guide')) return;
      interrupted = true;
    };
    for (const type of ['wheel', 'touchstart', 'pointerdown', 'keydown'] as const) addEventListener(type, took, { passive: true });

    return () => {
      clearTimeout(peeking);
      clearTimeout(settle);
      clearTimeout(rest);
      clearTimeout(adding);
      clearTimeout(intro);
      cancelAnimationFrame(sizing);
      frames.forEach(cancelAnimationFrame);
      for (const type of ['wheel', 'touchstart', 'pointerdown', 'keydown'] as const) removeEventListener(type, took);
      line.disconnect();
      screen.disconnect();
      band?.disconnect();
      added.disconnect();
      netbar.disconnect();
      removeEventListener('scroll', scrolled);
      removeEventListener('scroll', waiting);
      removeEventListener('resize', resized);
      document.removeEventListener('click', linked, { capture: true });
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
        <span className="guide__label" key={label} ref={measured}>
          {label}
        </span>
        <Icon name="arrow-down" />
      </a>
      <p className="sr-only" aria-live="polite" ref={said}></p>
    </>
  );
}

/** The label's own width as --w, so that folding and opening shrink and grow it from its real width at once (a ref callback:
    each new label is measured as it mounts) */
function measured(label: HTMLElement | null) {
  if (label) label.style.setProperty('--w', `${label.scrollWidth}px`);
}

/** Moves focus to a section without moving the page, as an in-page link leaves it (tabindex -1, so it can take focus) */
function focusSection(el: HTMLElement | null) {
  if (!el) return;
  if (!el.hasAttribute('tabindex')) el.setAttribute('tabindex', '-1');
  el.focus({ preventScroll: true });
}
