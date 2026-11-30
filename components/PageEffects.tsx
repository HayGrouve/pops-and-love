'use client';

/*
 * The page's behaviour, ported from the prototype's scripts (design/07-midnight-pop.html). It renders nothing: once the page has
 * hydrated, one effect wires up the server-rendered markup, which is complete and usable without it.
 *   - scroll reveal ([data-rise])
 *   - in-page links that glide, with focus management
 *   - the flavour guide: pops that lift, talking speech bubbles (popovers), a live region, the first pop's greeting, the
 *     first-visit hint
 *   - the craft pop opening with the scroll
 *   - hero parallax
 *   - the language switcher remembering a choice (the NEXT_LOCALE cookie)
 * Every listener, observer and timer is torn down on unmount (React runs effects twice in development).
 */

import { useEffect } from 'react';
import { craftPin } from '@/lib/craft';
import { LOCALE_COOKIE } from '@/lib/i18n';
import { SAVED_BOX_KEY } from '@/lib/saved-box-key';

type Cleanup = () => void;

const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** The craft pop has been opened by the scroll once this visit (sessionStorage: this tab, until it is closed) */
const CRAFT_OPENED_KEY = 'pops-craft-opened';
function craftOpenedBefore() {
  try {
    return sessionStorage.getItem(CRAFT_OPENED_KEY) === '1';
  } catch {
    return false;
  }
}
function rememberCraftOpened() {
  try {
    sessionStorage.setItem(CRAFT_OPENED_KEY, '1');
  } catch {}
}
/** Keeps where the page is in its history entry as it is left, for a reload, back or forward (craft, below) */
function keepCraftPlace(signal: AbortSignal, before?: () => void) {
  addEventListener(
    'pagehide',
    () => {
      before?.();
      try {
        history.replaceState({ ...(history.state ?? {}), craftY: Math.round(scrollY), craftW: innerWidth }, '');
      } catch {}
    },
    { signal },
  );
}
/** The place keepCraftPlace kept, on a reload, back or forward in a window of the same width; else null */
function craftKeptY(afresh: boolean): number | null {
  const state = (history.state ?? {}) as { craftY?: number; craftW?: number };
  return !afresh && typeof state.craftY === 'number' && state.craftW === innerWidth ? state.craftY : null;
}
/** The pop seen open before this visit: no lid and no pin, but a reload, back or forward still lands exactly where the page was
    left (a browser may have saved its own position while the pin was still there), at once, as it finishes loading, a moment
    later and once its fonts are in, unless the visitor has moved it meanwhile */
function craftUnpinned(afresh: boolean): Cleanup {
  const ac = new AbortController();
  keepCraftPlace(ac.signal);
  const kept = craftKeptY(afresh);
  if (kept !== null) {
    const on = { passive: true, once: true, signal: ac.signal };
    let moved = false;
    for (const type of ['wheel', 'touchstart', 'keydown', 'pointerdown'] as const) addEventListener(type, () => (moved = true), on);
    const land = () => requestAnimationFrame(() => !moved && !ac.signal.aborted && scrollTo({ top: kept, behavior: 'instant' }));
    const later = () => {
      land();
      window.setTimeout(land, 300);
    };
    land();
    if (document.readyState === 'complete') later();
    else addEventListener('load', later, on);
    document.fonts?.ready.then(land);
  }
  return () => ac.abort();
}

/* Scroll reveal. Everything is visible by default. A block is hidden only while it is still fully below the fold and about
   to scroll in, rises once it is inside, and a timer shows it anyway if that never happens. Anything on screen is left alone. */
function reveal(): Cleanup | void {
  if (!('IntersectionObserver' in window) || reducedMotion()) return;
  const timers: number[] = [];
  function show(el: Element) {
    el.classList.add('in');
  }
  function watch(margin: string, hit: (el: Element, top: number) => void) {
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (e.isIntersecting) {
            io.unobserve(e.target);
            hit(e.target, e.boundingClientRect.top);
          }
        });
      },
      { rootMargin: margin },
    );
    return io;
  }
  const inside = watch('0px 0px -12% 0px', show);
  const near = watch('0px 0px 160px 0px', (el, top) => {
    if (top < innerHeight) return;
    el.classList.add('wait');
    inside.observe(el);
    timers.push(window.setTimeout(show, 1500, el));
  });
  // the builder's blocks (#box) rise by its own hook (components/box/hooks.ts useRise): hydration and a restored box render them afresh
  document.querySelectorAll('[data-rise]:not(#box *)').forEach((el) => near.observe(el));
  return () => {
    near.disconnect();
    inside.disconnect();
    timers.forEach(clearTimeout);
    document.querySelectorAll('.wait:not(.in)').forEach((el) => el.classList.remove('wait'));
  };
}

/** The scroll position at which `t` lands: its top at its scroll-margin-top, as an in-page link means it. Not the browser's own
    scrollIntoView, which also honours the page's scroll padding: the box builder's, there to keep a focused control clear of
    its pinned strip, which must not put every section a strip's height short of where it belongs. */
function landing(t: HTMLElement) {
  const y = t.getBoundingClientRect().top + scrollY - parseFloat(getComputedStyle(t).scrollMarginTop);
  return Math.min(Math.max(0, Math.round(y)), document.documentElement.scrollHeight - innerHeight);
}

/* In-page links glide to their section (and jump when motion is reduced), landing where scroll-margin-top says, and put the
   #section in the address so back, forward and copied links work. Only clicks glide: a link opened with a #section, or Tab to
   something off screen, lands at once. Focus moves to the section too, so a keyboard or screen reader user carries on from there;
   preventScroll keeps it from jumping ahead of the glide. The glide is the browser's own, so the visitor can always take the
   page back mid-way. */
function glide(signal: AbortSignal) {
  document.addEventListener(
    'click',
    (e) => {
      const a = e.target instanceof Element ? e.target.closest<HTMLAnchorElement>('a[href^="#"]') : null;
      if (!a || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const t = document.getElementById(decodeURIComponent(a.hash.slice(1)));
      if (!t) return;
      e.preventDefault();
      scrollTo({ top: landing(t), behavior: reducedMotion() ? 'instant' : 'smooth' });
      if (location.hash !== a.hash) history.pushState(history.state, '', a.hash);
      if (!t.hasAttribute('tabindex')) t.setAttribute('tabindex', '-1');
      t.focus({ preventScroll: true });
    },
    { signal },
  );
}

/* Flavours: which pop is up, and its speech bubble (see the CSS). A pop is up while its bubble is open, else while the keyboard
   has focused its ball, else while the mouse is over its column (ball, stick, name or note). The mouse counts only by moving
   there: a page scrolling or gliding under a still pointer lifts nothing, and a scroll lets a hovered pop down, so a glide
   always arrives quiet. A click or tap anywhere in a column, or Enter on its ball, opens its bubble; another column moves it
   there; the same column, the ×, a click elsewhere or Esc close it. The script opens it itself (not popovertarget's default) so
   it is placed before it paints; popovertarget stays for the free light dismiss and the link between button and bubble.
   Opening moves no focus. Opened by a pointer, the bubble's words go to a polite live region so a screen reader hears them; opened
   from the keyboard they don't, since Tab goes on into the bubble and reads them there (and focus entering it clears the region),
   so nothing is heard twice. Closing from inside the bubble puts focus back on the ball. */
function flavours(signal: AbortSignal): Cleanup | void {
  const pops = document.querySelector<HTMLElement>('.pops');
  if (!pops) return;
  const talk = typeof HTMLElement.prototype.togglePopover === 'function';
  const motion = !reducedMotion();
  const live = document.getElementById('say-live')!;
  const card = pops.closest<HTMLElement>('.card') || pops;
  const on = { passive: true, signal } as const;
  let up: HTMLElement | null = null;
  let open: HTMLElement | null = null;
  let focused: HTMLElement | null = null;
  let hover: HTMLElement | null = null;
  let down: HTMLElement | null = null;
  let speak = false;
  let lx: number | undefined;
  let ly: number | undefined;
  let raf = 0;
  let rest = 0;
  let moved = 0;
  const added: Element[] = []; // nodes this script adds, removed on cleanup

  function sync() {
    const li = open || focused || hover;
    // the greeting keeps its pop up: a pop the visitor points at or reaches from the keyboard still ends a hint at once
    if (auto && (focused || hover)) unhint();
    if (li === up) return;
    if (up) up.classList.remove('up');
    if (li) {
      li.classList.add('up');
      unhint(); // a hint gives way the moment a pop comes forward
    }
    clearTimeout(rest);
    if (!li || open || focused) pops!.classList.toggle('has-up', !!li);
    // the others dim only once the mouse rests on a column, so a sweep across the row lifts each pop in turn and dims nothing
    else if (!pops!.classList.contains('has-up')) rest = window.setTimeout(() => pops!.classList.add('has-up'), 120);
    up = li;
  }
  function button(li: Element) {
    return li.querySelector<HTMLButtonElement>('.pops__btn')!;
  }
  function bubble(li: Element) {
    return document.getElementById(button(li).getAttribute('aria-controls')!)!;
  }
  // "Hello, I'm Raspberry. I'm … Made with raspberries, vanilla sponge, …" / "… Съставки: малини, …", in the page's language
  function words(say: HTMLElement) {
    const p = say.querySelectorAll('p');
    const made = Array.from(say.querySelectorAll('.say__made li'), (i) => i.textContent);
    const label = say.querySelector('.say__label')!.textContent + (document.documentElement.lang === 'bg' ? ': ' : ' ');
    return p[0].textContent + ' ' + p[1].textContent + ' ' + label + made.join(', ') + '.';
  }
  pops.querySelectorAll<HTMLButtonElement>('.pops__btn').forEach((b) => {
    b.hidden = false;
    if (!talk) {
      // no popovers in this browser: the ball only lifts
      b.tabIndex = -1;
      b.setAttribute('aria-hidden', 'true');
    }
  });
  if (talk) pops.classList.add('live');

  document.addEventListener(
    'pointermove',
    (e) => {
      if (e.pointerType !== 'mouse') return;
      const moved = e.clientX !== lx || e.clientY !== ly;
      const li = e.target instanceof Element ? e.target.closest<HTMLElement>('.pops > li') : null;
      lx = e.clientX;
      ly = e.clientY;
      if (!li) hover = null;
      else if (moved) hover = li;
      sync();
    },
    on,
  );
  document.documentElement.addEventListener(
    'pointerleave',
    (e) => {
      // a finger leaves after every tap
      if (e.pointerType === 'mouse') {
        hover = null;
        sync();
      }
    },
    on,
  );
  pops.addEventListener(
    'focusin',
    (e) => {
      let key: boolean;
      try {
        key = (e.target as Element).matches('.pops__btn:focus-visible');
      } catch {
        key = false;
      }
      focused = key ? ((e.target as Element).parentNode as HTMLElement) : null;
      if (key) greeted = true; // the visitor got there first, by keyboard: no greeting opens under them
      sync();
    },
    { signal },
  );
  pops.addEventListener(
    'focusout',
    () => {
      focused = null;
      sync();
    },
    { signal },
  );
  addEventListener(
    'scroll',
    () => {
      moved = Date.now();
      hover = null;
      sync();
      if (open && !raf) raf = requestAnimationFrame(() => place());
    },
    on,
  );
  let vw0 = innerWidth; // a new width (resize, rotation) places the bubble afresh; a new height alone (a phone's toolbar) does not
  addEventListener(
    'resize',
    () => {
      const fresh = innerWidth !== vw0;
      vw0 = innerWidth;
      if (open && (fresh || !raf)) {
        cancelAnimationFrame(raf);
        raf = requestAnimationFrame(() => place(fresh));
      }
    },
    on,
  );

  // Hints (declared here, used by sync above and the bubbles below)
  let hints = 0;
  const done = new Set<Element>(); // the pops that have had their say: hinted, or greeted
  let last: HTMLElement | null = null;
  const times = new Map<Element, number>(); // how often each pop has hinted
  let misses = 0; // tries in a row that found no pop to hint
  let gone = 0; // when the mouse last left the pops or the greeting
  let cur: HTMLElement | null = null;
  let timer = 0;
  let seen = false;
  let inView = false;
  let over = false;
  let onSay: HTMLElement | null = null; // the bubble the mouse is over
  let hintObserver: IntersectionObserver | null = null;
  // The greeting (declared here for cleanup, set up below)
  let greeted = false;
  let greeting = false;
  let auto: HTMLElement | null = null; // the greeted pop, while the bubble the greeting opened stays open
  let greetedAt = 0;
  let greetTimer = 0;

  function cleanup() {
    clearTimeout(rest);
    clearTimeout(timer);
    clearTimeout(greetTimer);
    cancelAnimationFrame(raf);
    hintObserver?.disconnect();
    document.querySelectorAll('.say').forEach((say) => {
      try {
        if (say.matches(':popover-open')) (say as HTMLElement).hidePopover();
      } catch {}
    });
    added.forEach((el) => el.remove());
    pops!.querySelectorAll('.peep').forEach((el) => el.remove());
    pops!.querySelectorAll('.up, .hush, .hint').forEach((el) => el.classList.remove('up', 'hush', 'hint'));
    pops!.classList.remove('has-up');
  }

  if (!talk) return cleanup;

  // A press outside a bubble closes it before the click lands (light dismiss), so note which one was open when the press began:
  // a click in that same column then leaves it closed instead of opening it again.
  document.addEventListener(
    'pointerdown',
    (e) => {
      down = open;
      if (e.target instanceof Element && e.target.closest('.pops')) greeted = true; // the visitor got there first
    },
    { capture: true, signal },
  );
  pops.addEventListener(
    'click',
    (e) => {
      const li = e.target instanceof Element ? e.target.closest<HTMLElement>('.pops > li') : null;
      if (!li) return;
      e.preventDefault();
      const b = button(li);
      const say = bubble(li);
      const was = e.detail ? down : open; // detail 0: Enter or Space on the ball
      down = null;
      if (was === li) {
        if (say.matches(':popover-open')) say.hidePopover();
        return;
      }
      speak = !!e.detail;
      // source: Tab goes from the ball into its bubble, as with popovertarget
      (say.showPopover as (options?: { source?: HTMLElement }) => void)({ source: b });
      place(true);
    },
    { signal },
  );
  document.querySelectorAll<HTMLElement>('.say').forEach((say) => {
    const b = pops.querySelector<HTMLButtonElement>('[aria-controls="' + say.id + '"]')!;
    const li = b.parentNode as HTMLElement;
    let back = false;
    const hi = say.querySelector('.say__hi');
    say.style.setProperty('--t', getComputedStyle(li).getPropertyValue('--t'));
    // A named group (its greeting). Its words, as one sentence, are the ×'s description, so Tab from the ball to the × reads them
    // all; the same sentence goes to the live region when a pointer opens it.
    say.setAttribute('role', 'group');
    if (hi) {
      hi.id = hi.id || say.id + '-hi';
      say.setAttribute('aria-labelledby', hi.id);
    }
    const desc = document.createElement('span');
    const cross = say.querySelector('.say__x');
    desc.id = say.id + '-words';
    desc.hidden = true;
    say.appendChild(desc);
    added.push(desc);
    if (cross) cross.setAttribute('aria-describedby', desc.id);
    say.addEventListener(
      'focusin',
      () => {
        live.textContent = '';
        if (auto === li) unhint(); // the visitor is reading the greeting: as at its ball
      },
      { signal },
    );
    say.addEventListener(
      'pointerenter',
      (e) => {
        if (e.pointerType !== 'mouse') return;
        onSay = say;
        if (auto === li) unhint();
      },
      { signal },
    );
    say.addEventListener(
      'pointerleave',
      (e) => {
        if (e.pointerType !== 'mouse') return;
        if (onSay === say) onSay = null;
        gone = Date.now();
      },
      { signal },
    );
    say.addEventListener(
      'beforetoggle',
      (e) => {
        const state = (e as ToggleEvent).newState;
        live.textContent = '';
        if (state === 'open') {
          open = li;
          auto = greeting ? li : null;
          desc.textContent = words(say);
          if (!greeting) found();
        } else {
          back = say.contains(document.activeElement);
          if (open === li) open = null;
          if (auto === li) auto = null;
          pops.querySelectorAll('.hush').forEach((l) => l.classList.remove('hush'));
        }
        b.setAttribute('aria-expanded', String(state === 'open'));
        sync();
      },
      { signal },
    );
    say.addEventListener(
      'toggle',
      (e) => {
        const state = (e as ToggleEvent).newState;
        if (state === 'open' && speak) live.textContent = desc.textContent;
        else if (state === 'closed' && back) b.focus({ preventScroll: true });
      },
      { signal },
    );
  });

  /* Hints (see the CSS): now and then a pop hops and types • • • above its ball, to show that the pops talk.
     When: the first 1.2s after most of the guide is in view (most of the screen, on a phone, where the guide is taller than it),
     then one every 5-7s. While the greeting's bubble is open they go on beside it, the first only once it has been open 2.5s,
     so the two don't arrive together.
     Which: a pop whose ball is on screen and whose little bubble, with its tail, is on screen, at least 8px clear of every line of
     words (heading, intro, names, notes; line by line, so a short last line leaves room beside it), at least 12px clear of the
     greeting's bubble and its tail while that is open, and clear of the other pops' balls. The bubble goes above the ball where
     that fits; where it doesn't (on the stacked layouts, the narrow band under the notes of the row above; on a desktop, the
     intro over the middle pops) it tries the ball's shoulder (see the CSS), the side towards the middle of the pops first, then
     the other. Of the pops that fit and have not yet had their say (the greeted pop has had its say, its words were shown) it
     is the one nearest the top of the screen, the next to leave it as the page scrolls on, and at random between two in the
     same row. One that has already hinted stands in only when every pop yet to have its say has its ball on screen and is ruled
     out there; while one of them is only off screen (on a phone, further up or down the guide) the hints wait for the visitor
     to scroll to it instead. A stand-in is chosen at random, never the pop that hinted last, never the greeted pop while its
     greeting is open, and no pop hints more than twice. When no pop fits they look again 0.7s later; from the third miss in a
     row, 2.5s later, until one fits or the guide comes back into view.
     How many: five at most per page view, or until every pop has had its say, whichever comes first (after a greeting, the other
     five once each where they fit); fewer if nothing allowed fits.
     Pauses: none while the guide is out of view or the tab hidden, within 0.8s of a scroll (so never during a glide: the guide
     still arrives quiet; one already showing rides along with its pop), while the mouse is over the pops or the greeting's
     bubble or for 2.5s after it leaves them, while focus is in that bubble, or while the visitor has a pop up (lifted, reached
     from the keyboard or opened). None ever again once the visitor has opened a bubble (the greeting doesn't count), remembered
     on this device where storage allows, else for this page view. They lift nothing and dim nothing; a pop coming forward (the
     visitor's, or the greeting's as it opens), or the visitor reaching into the greeting, ends one at once. */
  try {
    seen = localStorage.getItem('pops-talked') === '1';
  } catch {}
  function found() {
    seen = true;
    clearTimeout(timer);
    unhint();
    try {
      localStorage.setItem('pops-talked', '1');
    } catch {}
  }
  function later(ms: number) {
    clearTimeout(timer);
    // five hints, or (spec) every flavour once: with six pops the five come first
    if (!seen && hints < 5 && done.size < pops!.children.length && inView) timer = window.setTimeout(hint, ms);
  }
  function hint() {
    // the visitor is at the pops, or in the greeting: give them a moment once they leave (the greeting's pop being up is not
    // the visitor)
    const say = auto && bubble(auto);
    const reading = say && (onSay === say || say.contains(document.activeElement));
    if (over || focused || (up && up !== auto) || reading) return later(2500);
    if (document.hidden || Date.now() - moved < 800) return later(700);
    // 2.5s after the greeting opened (while it is open) and after the mouse left the pops or the greeting
    const wait = Math.max(say ? greetedAt : 0, gone) + 2500 - Date.now();
    if (wait > 0) return later(wait);
    // which pop, and where (the Which paragraph above): each tried in place and measured with its tail before it shows
    const vw = document.documentElement.clientWidth;
    const vh = innerHeight;
    const ink = document.createRange();
    const keep: [DOMRect, number][] = []; // what a hint keeps clear of, and by how much
    const lis = Array.from(pops!.children) as HTMLElement[];
    let li: HTMLElement | null = null;
    let peep: HTMLElement | null = null;
    card.querySelectorAll('h2, .card__intro, .pops h3, .pops p').forEach((el) => {
      ink.selectNodeContents(el);
      for (const r of ink.getClientRects()) keep.push([r, 8]);
    });
    if (say) {
      // where place() put it (its box may still be growing in), and its tail: 30px wide, from the bubble's edge to its ball
      const x = parseFloat(say.style.left);
      const y = parseFloat(say.style.top);
      const h = say.offsetHeight;
      const reach = parseFloat(say.style.getPropertyValue('--reach')) || 0;
      const tx = x + parseFloat(say.style.getPropertyValue('--tail')) - (say.dataset.lean === 'l' ? 30 : 0);
      keep.push([new DOMRect(x, y, say.offsetWidth, h), 12]);
      keep.push([new DOMRect(tx, say.dataset.tail === 'top' ? y - reach : y + h, 30, reach), 12]);
    }
    for (let i = lis.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [lis[i], lis[j]] = [lis[j], lis[i]];
    }
    // new pops first, by row from the top of the screen (offsetTop: where they rest, whatever their rise), then the rest;
    // stable, so still random within a row and among the rest
    lis.sort((a, b) => Number(done.has(a)) - Number(done.has(b)) || (done.has(a) ? 0 : a.offsetTop - b.offsetTop));
    let away = false; // a pop yet to have its say has its ball off screen: wait for it rather than repeat one
    const balls = lis.map((l) => button(l).getBoundingClientRect());
    const row = pops!.getBoundingClientRect();
    const mid = row.left + row.width / 2;
    for (let i = 0; i < lis.length && !li; i++) {
      if (lis[i] === last || lis[i] === auto || (times.get(lis[i]) ?? 0) >= 2) continue;
      const fresh = !done.has(lis[i]);
      if (!fresh && away) break;
      const r = balls[i];
      if (r.top < 0 || r.bottom > vh) {
        away ||= fresh;
        continue;
      }
      // over the ball, else on its shoulder: the side towards the middle of the pops first (the gap between two columns), then
      // the other; clear of the other pops' balls as well
      const keepHere = keep.concat(balls.filter((_, j) => j !== i).map((b): [DOMRect, number] => [b, 0]));
      const toward = r.left + r.width / 2 < mid ? 'r' : 'l';
      for (const spot of ['', 'peep--' + toward, 'peep--' + (toward === 'r' ? 'l' : 'r')]) {
        const p = document.createElement('span');
        p.className = spot ? 'peep ' + spot : 'peep';
        p.setAttribute('aria-hidden', 'true');
        p.innerHTML = '<i></i><i></i><i></i>';
        p.style.animation = 'none';
        lis[i].appendChild(p);
        const q = p.getBoundingClientRect();
        const t = getComputedStyle(p, '::before');
        const tail = new DOMRect(q.left + parseFloat(t.left), q.top + parseFloat(t.top), parseFloat(t.width), parseFloat(t.height));
        const clear = ([k, gap]: [DOMRect, number]) =>
          [q, tail].every(
            (b) => b.right <= k.left - gap || b.left >= k.right + gap || b.bottom <= k.top - gap || b.top >= k.bottom + gap,
          );
        if (q.top >= 0 && q.left >= 0 && q.right <= vw && tail.bottom <= vh && keepHere.every(clear)) {
          li = lis[i];
          peep = p;
          break;
        }
        p.remove();
      }
    }
    if (!li || !peep) return later(++misses >= 3 ? 2500 : 700);
    misses = 0;
    peep.style.animation = '';
    if (motion) {
      const hop = li;
      hop.classList.add('hint');
      hop.querySelector('img')!.addEventListener('animationend', () => hop.classList.remove('hint'), { once: true });
    }
    const shown = peep;
    cur = shown;
    done.add(li);
    times.set(li, (times.get(li) ?? 0) + 1);
    last = li;
    hints++;
    window.setTimeout(() => {
      if (cur === shown) unhint();
    }, 2300); // in by 0.75s, as the pop lands; typing for about 1.6s
    later(5000 + Math.random() * 2000);
  }
  function unhint() {
    // the bubble shrinks back into its tail; a hop already under way just finishes (it adds to any lift)
    const p = cur;
    if (!p) return;
    cur = null;
    p.classList.add('out');
    window.setTimeout(() => p.remove(), 260);
  }
  pops.addEventListener(
    'pointerenter',
    (e) => {
      if (e.pointerType === 'mouse') over = true;
    },
    { signal },
  );
  pops.addEventListener(
    'pointerleave',
    (e) => {
      if (e.pointerType !== 'mouse') return;
      over = false;
      gone = Date.now();
    },
    { signal },
  );
  if (!seen && 'IntersectionObserver' in window) {
    hintObserver = new IntersectionObserver(
      (es) => {
        const e = es[0];
        const was = inView;
        inView = e.intersectionRect.height >= 0.6 * Math.min(e.boundingClientRect.height, innerHeight);
        if (inView && !was) {
          misses = 0;
          later(hints ? 2500 : 1200);
        }
        else if (!inView) {
          clearTimeout(timer);
          unhint();
        }
      },
      { threshold: Array.from({ length: 21 }, (_, i) => i / 20) },
    );
    hintObserver.observe(card);
  }

  /* The greeting: the first pop's bubble opens by itself, once per page view, so it is plain that the pops talk. It waits until
     most of the guide is in view (as the hints do), with that pop's ball wholly on screen and room for most of the bubble under
     it, and for the page to be still for 0.45s, so it never opens mid-glide or mid-swipe and is placed where the guide comes to
     rest. Not if a bubble is already open or the visitor has pressed on the pops, or reached a ball from the keyboard, first. It
     moves no focus, says nothing to the live region (a screen reader finds it from the ball, which reads as expanded), and doesn't
     count as the visitor finding the bubbles: the hints go on beside it, from the other pops. Once closed (or scrolled away) it
     stays closed. */
  function greet() {
    clearTimeout(greetTimer);
    if (greeted) return;
    if (open) {
      greeted = true;
      return;
    }
    const vh = innerHeight;
    const c = card.getBoundingClientRect();
    const first = pops!.firstElementChild as HTMLElement;
    const r = button(first).getBoundingClientRect();
    if (Math.min(c.bottom, vh) - Math.max(c.top, 0) < 0.6 * Math.min(c.height, vh) || r.top < 0 || r.bottom > vh) return;
    // and room under the ball for most of the bubble (measured unseen: it is fixed, so this moves nothing; the ball's lifted middle
    // and radius as in place()): its greeting and words on screen, at most the foot of its list below the fold
    const say = bubble(first);
    say.style.display = 'block';
    say.style.visibility = 'hidden';
    const h = say.offsetHeight;
    say.style.display = say.style.visibility = '';
    const lifted = r.top + r.width / 2 - (motion ? r.width * 0.16 : 0) + (r.width / 2) * (motion ? 1.07 : 1);
    if (lifted + 28 + 0.75 * h > vh) return;
    if (Date.now() - moved < 450) {
      greetTimer = window.setTimeout(greet, 450);
      return;
    }
    greeted = true;
    greeting = true;
    greetedAt = Date.now();
    speak = false;
    (say.showPopover as (options?: { source?: HTMLElement }) => void)({ source: button(first) });
    greeting = false;
    done.add(first); // its words are out: no hint for it
    place(true);
  }
  addEventListener(
    'scroll',
    () => {
      if (!greeted) {
        clearTimeout(greetTimer);
        greetTimer = window.setTimeout(greet, 450);
      }
    },
    on,
  );
  greet(); // a page opened at #flavours, or reloaded further down

  /* Hanging from the pop: under its ball (its middle and radius once lifted), so it never covers that ball and the pops beside it
     stay clickable. It goes over the ball instead only where that keeps it among the pops (never over the heading or off the top of
     the screen) and below would run off the screen or onto the next row's balls (the stacked layouts). It keeps its width whatever
     the copy, and may run past the card's lower edge: it is a floating layer, and widening it to stay inside would hide most of
     the names. The side is chosen as it opens and again when the width changes (fresh); while the page scrolls it only follows its
     ball, so it never flips, and it closes once half the ball has left the screen. It is centred under its pop, shifted only to
     stay inside the guide (so at the ends it leans inwards): that way it reaches no further than the next pop on either side. The
     tail's upright edge stands under the ball's middle, its tip 4px off the ball (it grows if the bubble has to drop to clear a
     neighbour's ball), and the bubble grows from that tip. The names and notes it lies over fade out (.hush). */
  function place(fresh?: boolean) {
    raf = 0;
    if (!open) return;
    const say = bubble(open);
    const r = button(open).getBoundingClientRect();
    const vw = document.documentElement.clientWidth;
    const vh = innerHeight;
    const m = 12;
    const gap = 28;
    const R = (r.width / 2) * (motion ? 1.07 : 1);
    const cx = r.left + r.width / 2;
    const cy = r.top + r.width / 2 - (motion ? r.width * 0.16 : 0);
    if (cy < 0 || cy > vh) {
      say.hidePopover();
      return;
    }
    const c = pops!.getBoundingClientRect();
    const w = say.offsetWidth;
    const h = say.offsetHeight;
    const lo = Math.max(m, c.left);
    const hi = Math.min(vw - m, c.right) - w;
    const x =
      hi < lo ? Math.max(m, Math.min(c.left + (c.width - w) / 2, vw - m - w)) : Math.max(lo, Math.min(cx - w / 2, hi));
    if (fresh === true) {
      const below = cy + R + gap;
      const above = cy - R - gap - h;
      let onBalls = false;
      pops!.querySelectorAll('.pops__btn').forEach((o) => {
        const q = o.getBoundingClientRect(); // a ball in a lower row, under where the bubble would hang
        if (q.top > r.bottom && q.left < x + w && q.right > x && q.top < below + h && q.top + q.width > below) onBalls = true;
      });
      say.dataset.tail = above >= Math.max(m, c.top) && (onBalls || below + h > vh - m) ? 'bottom' : 'top';
    }
    const tail = say.dataset.tail;
    let y = tail === 'top' ? cy + R + gap : cy - R - gap - h;
    pops!.querySelectorAll('.pops__btn').forEach((o) => {
      // a neighbour in the same row hangs lower (or higher): clear its ball by 6px
      const q = o.getBoundingClientRect();
      if (o.parentNode === open || q.left >= x + w || q.right <= x || q.top > r.bottom || q.bottom < r.top) return;
      if (tail === 'top') y = Math.max(y, q.top + q.width + 6);
      else y = Math.min(y, q.top - 6 - h);
    });
    const reach = tail === 'top' ? y - (cy + R + 4) : cy - R - 4 - (y + h); // the tail grows to keep its tip 4px off its own ball
    const t = Math.min(Math.max(cx - x, 12), w - 12);
    say.style.setProperty('--reach', reach + 'px');
    say.style.transformOrigin = t + 'px ' + (tail === 'top' ? -reach : h + reach) + 'px';
    say.dataset.lean = t < w / 2 ? 'r' : 'l';
    say.style.setProperty('--tail', t + 'px');
    say.style.left = x + 'px';
    say.style.top = y + 'px';
    const ink = document.createRange(); // a label counts where its words are (and its tick, above them), not its column-wide box
    pops!.querySelectorAll(':scope > li').forEach((li) => {
      let hit = false;
      li.querySelectorAll('h3, p').forEach((el) => {
        ink.selectNodeContents(el);
        const q = ink.getBoundingClientRect();
        const top = el.getBoundingClientRect().top;
        if (q.left < x + w && q.right > x && top < y + h && q.bottom > y) hit = true;
      });
      li.classList.toggle('hush', hit);
    });
  }

  return cleanup;
}

/* The saved box (pops-box, #29 item 15): where the site renders without Create your box (the hidden price mode: production before
   the prices are confirmed), any box left from when it had one is deleted, so the privacy notice's list of what is stored stays
   true. The server decides (the forgetBox prop, on the home and privacy pages), never the page's contents: a page without the
   section, like the privacy notice, must not delete the box the builder is keeping. Beside pops-talked (flavours, above), the
   site's other stored item; only the key is imported, none of the builder. */
function forgetBox() {
  try {
    localStorage.removeItem(SAVED_BOX_KEY);
  } catch {}
}

/* Craft: the pop opens with the scroll (see the CSS). As served the figure shows the pop cut open with its three callouts; this
   lays the whole pop's picture over it, clipped to the piece that comes away (decoration: no alt, hidden from screen readers),
   and writes one number on the figure, --p, from which the stylesheet draws everything: how far the lid has swung, how much of
   each callout is there.
   - The figure is pinned (.craft--pin, "Craft, pinned" in the CSS): once it has come up to the middle of the screen it stands
     still there, with its heading (side by side, or stacked where the two fit centred with CLEAR above and below) or on its
     own (a phone, a portrait tablet),
     while the page scrolls on under it for lib/craft.ts's CRAFT_RUNWAY (in the screen's height), then it scrolls away with the
     rest. That stretch is the opening's pace: the slicing plays over the approach and most of the stretch, so it is slow and
     even, and it is complete with the figure centred, every label clear of the screen's edges. Only what fits is pinned: if
     the figure, or the grid beside it, is taller than the screen the section scrolls as it always did (below). --craft-top,
     how far down the screen it stands, is written here. A new window part of the way through the stretch (a new width or
     small-viewport height: a rotation, a resize) keeps the visitor as far through it, whatever the stretch and the pinned box
     have become (a phone's toolbar, which leaves 100svh as it was, never scrolls the page); pinning or letting go
     later (the window no longer fits it, the scrub given up) keeps the pinned box where it stands on screen.
   - --p is where the page is scrolled to, nothing else. It leaves 0 once a good half of the ball has come up on to the
     screen (VISIBLE: enough to see the lid begin, long before the whole pop is there) and reaches 1 `done` of the way through
     the pinned stretch, which is where a link to #craft lands (the section's scroll-margin-top: that much of the stretch,
     less --craft-top), the open pop centred and nothing of the next section yet on screen. Between the two it follows the scroll, both ways; before and after it stays put. So a glide past the
     section leaves it open. Nothing is timed, and nothing holds back the wheel or a finger: the page always scrolls as the
     visitor scrolls it.
   - Once per visit: the first time --p comes up from below 1 to 1 the pop stays open (scrolling back up no longer closes it),
     and the visit remembers it (sessionStorage). The first time the scroll comes to rest after that, wherever the figure is,
     the pin lets go (keeping what is on screen where it is, so nothing moves), and the figure is as served for the rest of
     the page view: scrolling on, or back up, never stands still over it again; a page
     opened later in the visit (a reload, another link to the site in the same tab) starts with it as served, open and
     unpinned, so the visitor scrolls through the slicing only once.
   - Not pinned, --p reaches 1 once the visitor is in the section: beside the heading, the figure in the middle of the screen;
     stacked over the heading, all the figure shows (from the words over the ball down to the ball's foot or the last note
     beside it) in the middle of it. Never with the top label nearer the screen's top edge than TOP of its height, and never
     later than where a link to #craft lands. It takes about half a screen's height of scrolling (no less than SHORT of it, no
     more than LONG times the ball's own height). The screen's height is the small viewport's (a probe 100svh tall), so a
     phone's toolbar sliding away moves nothing.
   - It follows softly: --p is drawn towards its place like a weight on a spring that never overshoots, and has settled about
     a quarter of a second after the page stops. One softness for a wheel's notches, a trackpad and a finger.
   - It costs one read of the scroll position per frame while the page is moving (and the figure's box, until --p is first
     written), and only while the figure is within half a screen of the screen: an observer puts the listeners on and takes
     them off. The figure's place on the page is measured when they go on, and when the window or the page above it changes
     size.
   - The pictures are asked for once the page has loaded and the figure is within three screens: the whole pop only then (in
     time for a glide from the flavours to see it open), and the served one
     is made eager, since when a lazy picture is fetched is up to the browser. A figure still below the fold when this runs
     waits unseen until its own picture has decoded (.loading: pictures and callouts hidden, a disc holding the ball's place),
     so no callout ever points at an empty space; then it fades in.
   - --p is written once both pictures have decoded, and only where that changes nothing to see. A figure still waiting fades
     in at its place. One that is already showing as served, open (it was on screen from the start: a page opened at #craft,
     a reload part of the way in; or its own picture came well before the whole pop's) is left open until the scroll would
     have it open too, or it has left the screen: an open pop never closes by itself.
   - Once the figure has reached the screen the pictures have WAIT to be there, decoded. If they are not, or one fails, or
     motion is switched off, the lid, the pin and --p are taken away again: the figure is as served for the rest of the page
     view.
   With reduced motion none of this runs. */
function craft(): Cleanup | void {
  const fig = document.querySelector<HTMLElement>('.craft__fig');
  const open = fig?.querySelector<HTMLImageElement>('.craft__open');
  const parts = fig?.querySelector<HTMLElement>('.craft__parts');
  const last = parts?.querySelector<HTMLElement>('li:nth-child(2)');
  const section = fig?.closest<HTMLElement>('section');
  const heading = section?.querySelector<HTMLElement>('h2');
  const stage = section?.querySelector<HTMLElement>('.craft__in'); // the grid: pinned whole where it fits
  const runway = fig?.parentElement; // .craft__run: the figure's own stretch, where it is pinned alone
  const srcset = open?.parentElement?.dataset.whole;
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  if (!fig || !open || !parts || !last || !section || !heading || !stage || !runway || !srcset || still.matches) return;
  if (!('IntersectionObserver' in window) || !('ResizeObserver' in window)) return;
  if (!CSS.supports('clip-path', 'inset(1px 2px 3px 4px round 5px 0 0 5px)') || !CSS.supports('opacity', 'clamp(0, 1 / 2, 1)')) return;
  const visit = (performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined)?.type ?? 'navigate';
  const afresh = visit === 'navigate' || visit === 'prerender';
  if (craftOpenedBefore()) return craftUnpinned(afresh); // seen open once this visit: as served

  const VISIBLE = 0.55; // how much of the ball's height is on screen when --p leaves 0
  const TOP = 0.12; // the least the top label is from the screen's top edge when --p reaches 1, in the screen's height
  const SHORT = 0.3; // the way from 0 to 1 in the screen's height: no less than this (a short screen starts earlier),
  const LONG = 2; // and no more than this many times the ball's height (a tall screen starts later)
  const PULL = 1 / 50; // how firmly --p is drawn to its place, per millisecond: there in about a quarter of a second
  const REST = 200; // opened, the scroll has rested this long (ms): the pin lets go
  const LANDED = 3; // this close to where --p reaches 1 (px) counts as there: a browser may land a link to #craft a pixel or two short
  const WAIT = 3000; // how long the pictures have once the figure is on screen
  const CLEAR = 0.11; // stacked, the heading is pinned with the figure only where the two fit with this much clear above and
  // below, in the screen's height (a portrait tablet's heading is too tall for that, and the figure is pinned alone there)
  // stacked (the stylesheet's own query for the stacked craft section): the heading follows the figure, so the grid is pinned
  // whole only where it fits on the screen, the figure alone elsewhere
  const stacked = matchMedia('(max-width: 699px), (max-width: 899px) and (orientation: portrait)');
  const run = new AbortController(); // this run's listeners: over on unmount, or when the scrub is given up
  const vars = getComputedStyle(fig);
  const edge = parseFloat(vars.getPropertyValue('--edge'));
  const middle = parseFloat(vars.getPropertyValue('--ball-y'));
  const radius = parseFloat(vars.getPropertyValue('--ball')) / 2;
  let from = 0; // the scroll positions at which --p is 0 and 1,
  let to = 1;
  let near = false; // within half a screen of the screen: listening
  let ready = false; // both pictures are in, decoded
  let live = false; // --p is being written
  let p = 1; // --p as last written (unwritten, the stylesheet takes it for 1: the served state)
  let below = false; // --p has been written below 1 in this page view
  let opened = false; // and has since come up to 1: open for good (once per visit)
  let leaving = 0; // the timer that lets go once the scroll rests with the figure away from the screen
  let speed = 0; // how fast it is changing, per millisecond
  let then = 0; // when it was written
  let frame = 0;
  let clock = 0;
  let sizing = 0;
  let stale = false; // a new small-viewport height awaits its measure
  let span: [number, number] | null = null; // pinned: the scroll position it is pinned at, and the stretch
  let progress = NaN; // how far through the stretch the page was last scrolled (NaN: not in it)
  let wide = 0; // the window's width the measure is for,
  let small = 0; // and its small viewport's height (100svh, which a phone's toolbar does not change)

  const lid = document.createElement('img'); // its file is asked for in load()
  lid.className = 'craft__lid';
  lid.alt = '';
  lid.setAttribute('aria-hidden', 'true');
  lid.setAttribute('width', open.getAttribute('width') ?? '');
  lid.setAttribute('height', open.getAttribute('height') ?? '');
  lid.decoding = 'async';
  const probe = document.createElement('i'); // 100svh tall, to measure: the height a phone's toolbar does not change
  probe.className = 'craft__screen';
  const sized = new ResizeObserver(resized);

  /** An element's top edge on the page (not its box on screen: the scroll reveal may be moving that) */
  function down(el: HTMLElement) {
    let y = 0;
    for (let box: HTMLElement | null = el; box; box = box.offsetParent as HTMLElement | null) y += box.offsetTop;
    return y;
  }
  /** Pins the grid or the figure alone ('grid', 'figure': data-pin, see the CSS), or lets it go (null). Pinned, the section is
      the stretch taller. `keep`: hold what is on screen where it is, moving the page by the part of the stretch the visitor is
      already past (none above the section, all of it below it, and in it as much as keeps the pinned box where it stands,
      `stand` down the screen); the browser's own scroll anchoring is held off meanwhile, so nothing moves twice. Not on the
      first pin, as the page starts: a page opened part of the way down (a reload, back, forward) has the scroll position the
      browser kept, which was taken with the section pinned. */
  function pin(how: 'grid' | 'figure' | null, keep: boolean, stand: number) {
    const was = section!.classList.contains('craft--pin');
    const holder = (how ?? section!.dataset.pin) === 'figure' ? runway! : section!; // the box it is (or was) pinned in
    if (how) section!.dataset.pin = how;
    if (was === !!how) return;
    const root = document.documentElement;
    const before = section!.offsetHeight;
    const top = holder.getBoundingClientRect().top;
    const y = scrollY; // where the page was: a page that gets shorter under it is pulled up by the browser first
    root.style.overflowAnchor = 'none';
    section!.classList.toggle('craft--pin', !!how);
    if (!how) {
      section!.style.removeProperty('--craft-top');
      delete section!.dataset.pin;
    }
    const stretch = Math.abs(section!.offsetHeight - before);
    if (keep) scrollTo(0, y + Math.sign(section!.offsetHeight - before) * Math.min(Math.max(stand - top, 0), stretch));
    requestAnimationFrame(() => root.style.removeProperty('overflow-anchor'));
  }
  /** Where --p starts and ends, and whether, what and where it pins. `keep`: see pin() */
  function measure(keep = true) {
    const tall = probe.getBoundingClientRect().height;
    const box = fig!.getBoundingClientRect();
    const picture = open!.getBoundingClientRect();
    const width = picture.width / edge;
    const ball = picture.top - box.top + width * (middle - radius); // the ball's top edge, from the figure's
    const foot = ball + 2 * radius * width; // and its foot
    const zone = Math.max(last!.getBoundingClientRect().bottom - box.top, foot); // all the figure shows
    const height = fig!.offsetHeight;
    const start = tall - ball - VISIBLE * 2 * radius * width; // the figure's top edge on screen when --p leaves 0

    // Pinned, the figure's top edge stands `place` down the screen: side by side, centred with the top label clear of the edge,
    // the grid with it; stacked, at the top of the grid, the grid centred whole, where it fits with CLEAR above and below, else
    // the figure alone, what it shows centred. Only if the pinned box is no taller than the screen and all the figure shows fits
    // on it.
    const alone = stacked.matches;
    const grid = stage!.offsetHeight - (runway!.offsetHeight - height); // the grid without a stretch of the figure's own
    const whole = !alone || grid <= (1 - 2 * CLEAR) * tall;
    const held = whole ? stage! : fig!; // the pinned box
    const tallness = whole ? grid : height;
    const place = !whole ? Math.max((tall - zone) / 2, TOP * tall) : alone ? (tall - grid) / 2 : Math.max((tall - height) / 2, TOP * tall);
    // a new window since the last measure: a new width, or a new small-viewport height (a rotation, a resize, a window flipped
    // between upright and on its side). Not a phone's toolbar showing or hiding during a fling: that changes the window's
    // height but not 100svh, and a scroll then would stop the fling dead.
    const fresh = wide !== innerWidth || Math.abs(small - tall) > 1;
    const was = progress;
    wide = innerWidth;
    small = tall;
    stale = false;
    pin(tallness <= tall && place + zone <= tall ? (whole ? 'grid' : 'figure') : null, keep, place);
    if (section!.classList.contains('craft--pin')) {
      const holder = whole ? section! : runway!; // the box it is pinned in, the stretch after it
      const inside = whole ? fig!.offsetTop : 0; // the figure's top edge in the grid (its offsetParent: .craft__in is positioned)
      const stand = place - inside; // the pinned box's top edge on screen
      section!.style.setProperty('--craft-top', `${stand.toFixed(2)}px`);
      const rest = down(holder); // the pinned box's top edge on the page, where it rests before and after
      const stretch = holder.offsetHeight - held.offsetHeight;
      const pinned = rest - stand; // the scroll position at which it is pinned
      to = pinned + craftPin.done * stretch - 1; // where a link lands (a pixel early: it must land on 1, not .999)
      from = Math.min(rest + inside - start, to - SHORT * tall);
      span = [pinned, stretch];
      // a new window (a rotation, a resize) part of the way through the stretch: as far through the new one, whatever the
      // stretch and the pinned box have become
      if (keep && fresh && !Number.isNaN(was)) {
        scrollTo(0, pinned + was * stretch);
        progress = was;
      }
      return;
    }
    span = null;
    progress = NaN;

    const top = down(fig!);
    const land = parseFloat(getComputedStyle(section!).scrollMarginTop) + top - down(section!); // where a link lands it
    const beside = down(heading!) < top + height; // two columns: the heading stands next to the figure
    // The figure's top edge on screen when --p reaches 1: in the middle (the whole figure beside the heading, what it shows
    // where the heading follows it)
    const end = Math.max((tall - (beside ? height : zone)) / 2, TOP * tall, land);
    to = top - end - 1; // a pixel early: places on the page are whole pixels here, and a link must land on 1, not .999
    from = to - Math.max(Math.min(start - end, LONG * 2 * radius * width), SHORT * tall);
  }
  /** --p for where the page is (1 for good once it has been opened) */
  function aim() {
    if (opened || scrollY >= to - LANDED) return 1;
    return Math.min(1, Math.max(0, (scrollY - from) / (to - from)));
  }
  /** Is any of the figure on screen? (Asked only until --p is first written.) */
  function showing() {
    const box = fig!.getBoundingClientRect();
    return box.top < innerHeight && box.bottom > 0;
  }
  /** Writes --p. On a frame (`now` given) it is drawn towards where the page is like a weight on a spring that never
      overshoots (the exact step of one, so any frame length is safe): it gathers speed, follows, and settles about a quarter
      of a second after the page stops, whatever moved the page. Called outright it is exact at once.
      A figure that is showing as served is not touched until that changes nothing to see (see the top of craft). */
  function update(now?: number) {
    const target = aim();
    if (!live) {
      if (near && target < 1 && showing()) {
        frame = 0;
        return;
      }
      live = true;
      now = undefined;
    }
    const dt = now === undefined ? 0 : Math.max(0, Math.min(now - then, 50));
    const off = p - target;
    const drift = speed + PULL * off;
    const fade = Math.exp(-PULL * dt);
    p = target + (off + drift * dt) * fade;
    speed = (speed - PULL * drift * dt) * fade;
    const there = now === undefined || (Math.abs(p - target) < 0.002 && Math.abs(speed) < 0.0002);
    if (there) {
      p = target;
      speed = 0;
    }
    then = now ?? 0;
    frame = there ? 0 : requestAnimationFrame(update);
    fig!.style.setProperty('--p', p.toFixed(4));
    if (p < 1) below = true;
    else if (below && !opened) {
      opened = true;
      rememberCraftOpened();
      letGo();
    }
  }
  /** Open for good: as served once the scroll has rested (REST), on screen or not, so the pin never holds the page again. Only
      at rest, so letting go of the pin (a scroll that keeps the screen as it is) never stops a moving finger or a fling */
  function letGo() {
    clearTimeout(leaving);
    if (opened) leaving = window.setTimeout(stop, REST);
  }
  /** How far through the stretch the page is (only reading the scroll position; not while a new window awaits its measure:
      the resize listener below marks one) */
  function track() {
    if (!span || stale || wide !== innerWidth) return;
    const f = (scrollY - span[0]) / span[1];
    progress = f >= 0 && f <= 1 ? f : NaN;
  }
  function moved() {
    if (frame) return;
    then = performance.now() - 16;
    frame = requestAnimationFrame(update);
  }
  function resized() {
    measure();
    moved();
  }
  /** Listen while the figure is near the screen (the lid on its own layer meanwhile); either way, set what belongs to where
      the page is now */
  function watch() {
    removeEventListener('scroll', moved);
    removeEventListener('resize', resized);
    sized.disconnect();
    cancelAnimationFrame(frame);
    lid.style.willChange = near ? 'transform, opacity' : '';
    if (near) {
      addEventListener('scroll', moved, { passive: true });
      addEventListener('resize', resized, { passive: true });
      sized.observe(section!.parentElement ?? section!); // main: it changes height when anything above the figure does
    }
    measure(); // near or not: --p is set from the real ends, never from where they started (0 and 1)
    update();
  }
  /** As served, for the rest of the page view */
  function stop() {
    if (run.signal.aborted) return;
    run.abort();
    for (const observer of [ahead, seen, reached, sized]) observer.disconnect();
    removeEventListener('scroll', moved);
    removeEventListener('resize', resized);
    cancelAnimationFrame(frame);
    clearTimeout(clock);
    clearTimeout(leaving);
    ready = live = false;
    cancelAnimationFrame(sizing);
    pin(null, true, parseFloat(section!.style.getPropertyValue('--craft-top')) || 0);
    lid.remove();
    probe.remove();
    fig!.style.removeProperty('--p');
    show();
  }
  /** Out of .loading, if the figure was waiting: pictures and callouts fade in together */
  function show() {
    if (!fig!.classList.contains('loading')) return;
    fig!.classList.remove('loading');
    if (!still.matches) for (const el of [open!, lid, parts!]) el.animate({ opacity: 0, offset: 0 }, { duration: 250, easing: 'ease-out' });
  }
  /** Loaded and decoded; rejects for a picture that failed, before or after now */
  function arrived(img: HTMLImageElement) {
    return new Promise<void>((resolve, reject) => {
      if (img.complete) return img.naturalWidth ? resolve() : reject();
      img.addEventListener('load', () => resolve(), { once: true, signal: run.signal });
      img.addEventListener('error', () => reject(), { once: true, signal: run.signal });
    }).then(() => img.decode().catch(() => {})); // a decode the browser drops is no reason to hold anything back
  }
  /** The figure is three screens away (once the page has loaded, so as not to hold up the first screen, unless it is close
      already): both pictures are asked for now, well before a glide could reach them */
  const ahead = new IntersectionObserver(
    (entries) => {
      if (!entries.some((entry) => entry.isIntersecting)) return;
      ahead.disconnect();
      open.loading = 'eager';
      lid.sizes = open.sizes;
      lid.srcset = srcset;
      lid.src = srcset.split(' ')[0];
      open.after(lid);
      const pictured = arrived(open);
      pictured.then(() => {
        if (!lid.complete) show(); // the lid still on its way: as served meanwhile
      }, stop);
      Promise.all([pictured, arrived(lid)]).then(() => {
        if (run.signal.aborted) return;
        ready = true;
        clearTimeout(clock);
        live = fig.classList.contains('loading'); // never seen yet: taken over now; else when it changes nothing (update)
        watch();
        show();
      }, stop);
    },
    { rootMargin: '300% 0px' },
  );
  /** Half a screen away: listening */
  const seen = new IntersectionObserver(
    (entries) => {
      near = entries[entries.length - 1].isIntersecting;
      if (ready) watch();
      letGo();
    },
    { rootMargin: '50% 0px' },
  );
  /** On screen: from now the pictures have WAIT */
  const reached = new IntersectionObserver((entries) => {
    if (!entries.some((entry) => entry.isIntersecting)) return;
    reached.disconnect();
    if (!ready) clock = window.setTimeout(stop, WAIT);
  });

  if (fig.getBoundingClientRect().top >= innerHeight) fig.classList.add('loading');
  section.append(probe);
  // Pinned from now, where it fits, which makes the page a stretch taller: a page that starts part of the way down is put where
  // it belongs, now and again as it finishes loading and its fonts arrive (each a frame later, once laid out), unless the
  // visitor has moved it meanwhile (a wheel, a touch, a key, a press; for a #section also a scroll of more than a quarter of a
  // screen that is not one of these landings, a scrollbar drag).
  // - Opened afresh at a #section (this one or one after it: a link from elsewhere, an address typed): the browser scrolled to
  //   it, perhaps before the fonts and pictures above had settled, and before the pin; it is landed again (#craft: on to where
  //   the pop has opened).
  // - A reload, back or forward: where the page was left, which is kept in the history entry as the page is left (history.state,
  //   beside Next's own; no storage of any kind). Browsers restore a scroll position their own way around the pin's new height
  //   (WebKit adds it again, as anchoring would), so the kept one is put back exactly, for the same window width.
  // The kind of navigation tells the two apart (a distance from the section would not: a slow page moves a long way as its
  // fonts come in).
  const hashed = location.hash.length > 1 ? document.getElementById(decodeURIComponent(location.hash.slice(1))) : null;
  const later = (el: HTMLElement) => el === section || !!(section.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING);
  const keptY = craftKeptY(afresh);
  const target = afresh && hashed && later(hashed) ? () => landing(hashed) : keptY !== null ? () => keptY : null;
  measure(false);
  if (target && section.classList.contains('craft--pin')) scrollTo({ top: target(), behavior: 'instant' });
  if (target) {
    const watching = new AbortController(); // these listeners, until the page has loaded and its fonts have come
    run.signal.addEventListener('abort', () => watching.abort());
    const on = { passive: true, signal: watching.signal };
    let moved = false;
    let wrote = scrollY;
    const mine = () => (wrote = scrollY);
    for (const type of ['wheel', 'touchstart', 'keydown', 'pointerdown'] as const) addEventListener(type, () => (moved = true), { ...on, once: true });
    // (not for a kept place: there the browser's own restoring scrolls by a stretch, and is what is undone)
    if (keptY === null) addEventListener('scroll', () => Math.abs(scrollY - wrote) > innerHeight / 4 && (moved = true), on);
    const land = () =>
      new Promise<void>((resolve) =>
        requestAnimationFrame(() => {
          if (!watching.signal.aborted && !moved && (keptY !== null || location.hash === `#${hashed?.id}`)) {
            scrollTo({ top: target(), behavior: 'instant' });
            mine();
          }
          resolve();
        }),
      );
    mine();
    const loaded =
      document.readyState === 'complete'
        ? land()
        : new Promise<void>((resolve) => addEventListener('load', () => land().then(resolve), { once: true, signal: watching.signal }));
    // a browser restoring a reloaded page may do so again a little after its load: once more, a moment later
    const after = () => new Promise<void>((resolve) => window.setTimeout(() => land().then(resolve), 300));
    Promise.all([loaded.then(after), (document.fonts?.ready ?? Promise.resolve()).then(land)]).then(() => watching.abort());
  }
  // where the page is, kept in its history entry as it is left (for a reload, back or forward: see above), for the whole page
  // view, the scrub given up or not. Opened, the next page view starts unpinned (craftUnpinned): the pin lets go first, so the
  // place kept is the page without the stretch.
  const life = new AbortController();
  keepCraftPlace(life.signal, () => opened && stop());
  addEventListener('scroll', track, { passive: true, signal: run.signal });
  addEventListener('scroll', letGo, { passive: true, signal: run.signal });
  // the window's size decides the pin and its place even while the figure is far off (watch() takes over near it)
  addEventListener(
    'resize',
    () => {
      if (Math.abs(probe.getBoundingClientRect().height - small) > 1) stale = true; // until measured: no tracking
      if (near && ready) return;
      cancelAnimationFrame(sizing);
      sizing = requestAnimationFrame(() => measure());
    },
    { passive: true, signal: run.signal },
  );
  for (const observer of [seen, reached]) observer.observe(fig);
  // a figure already close (a page opened part of the way down) asks at once; the WAIT for its pictures may already be running
  const close = fig.getBoundingClientRect().top < 2 * innerHeight && fig.getBoundingClientRect().bottom > -innerHeight;
  if (close || document.readyState === 'complete') ahead.observe(fig);
  else addEventListener('load', () => ahead.observe(fig), { once: true, signal: run.signal });
  still.addEventListener('change', () => still.matches && stop(), { signal: run.signal });
  return () => {
    stop();
    life.abort();
  };
}

/* Hero: the bouquet drifts a few pixels against the pointer, eased a little each frame, and the loop stops once it has settled.
   It moves at most 3px towards the type, where the full stop sits just clear of the lit pop. */
function parallax(signal: AbortSignal): Cleanup | void {
  if (!matchMedia('(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)').matches) return;
  const hero = document.querySelector<HTMLElement>('.hero');
  const img = hero && hero.querySelector<HTMLElement>('.hero__photo img');
  if (!hero || !img) return;
  let tx = 0;
  let ty = 0;
  let x = 0;
  let y = 0;
  let raf = 0;
  function step() {
    x += (tx - x) * 0.07;
    y += (ty - y) * 0.07;
    img!.style.transform = 'translate3d(' + x.toFixed(2) + 'px,' + y.toFixed(2) + 'px,0)';
    raf = Math.abs(tx - x) + Math.abs(ty - y) > 0.02 ? requestAnimationFrame(step) : 0;
  }
  function aim(px: number, py: number) {
    tx = px;
    ty = py;
    if (!raf) raf = requestAnimationFrame(step);
  }
  const on = { passive: true, signal };
  hero.addEventListener(
    'pointermove',
    (e) => aim(2.5 - 5.5 * ((e.clientX / innerWidth) * 2 - 1), 6 - (12 * e.clientY) / innerHeight),
    on,
  );
  hero.addEventListener('pointerleave', () => aim(0, 0), on);
  return () => cancelAnimationFrame(raf);
}

/* The language switcher is a plain link to /bg or /en. A click also remembers the choice in the NEXT_LOCALE cookie, which `/`
   honours before the browser's languages (proxy.ts). The link then navigates as usual: the nav is not sticky, so the switcher is
   only ever clicked at the top of the page, and the other language opens at its top too. */
function languageSwitch(signal: AbortSignal) {
  document.addEventListener(
    'click',
    (e) => {
      const a = e.target instanceof Element ? e.target.closest<HTMLAnchorElement>('a.lang') : null;
      const locale = a?.getAttribute('hreflang');
      if (locale !== 'bg' && locale !== 'en') return;
      const secure = location.protocol === 'https:' ? '; Secure' : '';
      document.cookie = `${LOCALE_COOKIE}=${locale}; Path=/; Max-Age=31536000; SameSite=Lax${secure}`;
    },
    { signal },
  );
}

/** `forgetBox`: delete a leftover saved box (the hidden price mode; see forgetBox above) */
export function PageEffects({ forgetBox: forget = false }: { forgetBox?: boolean }) {
  useEffect(() => {
    const ac = new AbortController();
    const cleanups = [reveal(), flavours(ac.signal), craft(), parallax(ac.signal)];
    glide(ac.signal);
    languageSwitch(ac.signal);
    if (forget) forgetBox();
    return () => {
      ac.abort();
      cleanups.forEach((fn) => fn?.());
    };
  }, [forget]);
  return null;
}
