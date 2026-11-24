'use client';

/*
 * The page's behaviour, ported from the prototype's scripts (design/07-midnight-pop.html). It renders nothing: once the page has
 * hydrated, one effect wires up the server-rendered markup, which is complete and usable without it.
 *   - scroll reveal ([data-rise])
 *   - in-page links that glide, with focus management
 *   - the flavour guide: pops that lift, talking speech bubbles (popovers), a live region, the first pop's greeting, the
 *     first-visit hint
 *   - hero parallax
 *   - the language switcher remembering a choice (the NEXT_LOCALE cookie)
 * Every listener, observer and timer is torn down on unmount (React runs effects twice in development).
 */

import { useEffect } from 'react';
import { LOCALE_COOKIE } from '@/lib/i18n';

type Cleanup = () => void;

const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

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
  document.querySelectorAll('[data-rise]').forEach((el) => near.observe(el));
  return () => {
    near.disconnect();
    inside.disconnect();
    timers.forEach(clearTimeout);
    document.querySelectorAll('.wait:not(.in)').forEach((el) => el.classList.remove('wait'));
  };
}

/* In-page links glide to their section (and jump when motion is reduced), landing where scroll-margin-top says, and put the
   #section in the address so back, forward and copied links work. Only clicks glide: a link opened with a #section, or Tab to
   something off screen, lands at once. Focus moves to the section too, so a keyboard or screen reader user carries on from there;
   preventScroll keeps it from jumping ahead of the glide. */
function glide(signal: AbortSignal) {
  document.addEventListener(
    'click',
    (e) => {
      const a = e.target instanceof Element ? e.target.closest<HTMLAnchorElement>('a[href^="#"]') : null;
      if (!a || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const t = document.getElementById(decodeURIComponent(a.hash.slice(1)));
      if (!t) return;
      e.preventDefault();
      t.scrollIntoView({ behavior: reducedMotion() ? 'auto' : 'smooth' });
      if (location.hash !== a.hash) history.pushState(history.state, '', a.hash);
      if (!t.hasAttribute('tabindex')) t.setAttribute('tabindex', '-1');
      t.focus({ preventScroll: true });
    },
    { signal },
  );
}

/* Flavours: which pop is up, and its speech bubble (see the CSS). A pop is up while its bubble is open, else while the keyboard
   has focused its ball, else while the mouse is over its column (ball, stick, name or note). The mouse counts only by moving
   there: a page scrolling or gliding under a still pointer lifts nothing, and a scroll lets a hovered pop down, so the guide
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
  let last: HTMLElement | null = null;
  let cur: HTMLElement | null = null;
  let timer = 0;
  let seen = false;
  let inView = false;
  let over = false;
  let hintObserver: IntersectionObserver | null = null;
  // The greeting (declared here for cleanup, set up below)
  let greeted = false;
  let greeting = false;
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
          desc.textContent = words(say);
          if (!greeting) found();
        } else {
          back = say.contains(document.activeElement);
          if (open === li) open = null;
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

  /* Hints (see the CSS): now and then a pop hops and types • • • above its ball, to show that the pops talk. The first comes 1.2s
     after most of the guide is in view (most of the screen, on a phone, where the guide is taller than it), then one every 5-7s,
     never the same pop twice running, and only one whose ball is on screen and whose little bubble has room above it without
     covering any words (on phones that rules out a pop whose bubble would sit on the notes above it), four at most per page view.
     None while the guide is out of view or the tab hidden, within 0.8s of a scroll (so never during a glide: the guide still
     arrives quiet), while the mouse is over the pops or while a pop is up; and none ever again once a bubble has been opened
     (remembered on this device where storage allows, else for this page view). They lift nothing and dim nothing; a pop coming
     forward ends one at once. */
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
    if (!seen && hints < 4 && inView) timer = window.setTimeout(hint, ms);
  }
  function hint() {
    if (up || over) return later(2500); // the visitor is at the pops: give them a moment once they leave
    if (document.hidden || Date.now() - moved < 800) return later(700);
    // A pop whose ball is on screen and whose little bubble, tried in place and measured (with its tail, before it shows), lands
    // on screen and over no words (heading, intro, names, notes); tried in random order.
    const vh = innerHeight;
    const ink = document.createRange();
    const text: DOMRect[] = [];
    const lis = Array.from(pops!.children) as HTMLElement[];
    let li: HTMLElement | null = null;
    let peep: HTMLElement | null = null;
    card.querySelectorAll('h2, .card__intro, .pops h3, .pops p').forEach((el) => {
      ink.selectNodeContents(el);
      text.push(ink.getBoundingClientRect());
    });
    for (let i = lis.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [lis[i], lis[j]] = [lis[j], lis[i]];
    }
    for (let i = 0; i < lis.length && !li; i++) {
      if (lis[i] === last || button(lis[i]).getBoundingClientRect().bottom > vh) continue;
      const p = document.createElement('span');
      p.className = 'peep';
      p.setAttribute('aria-hidden', 'true');
      p.innerHTML = '<i></i><i></i><i></i>';
      p.style.animation = 'none';
      lis[i].appendChild(p);
      const q = p.getBoundingClientRect();
      const foot = q.bottom + 16;
      if (q.top > 0 && text.every((t) => t.right <= q.left || t.left >= q.right || t.bottom <= q.top || t.top >= foot)) {
        li = lis[i];
        peep = p;
      } else p.remove();
    }
    if (!li || !peep) return later(700);
    peep.style.animation = '';
    if (motion) {
      const hop = li;
      hop.classList.add('hint');
      hop.querySelector('img')!.addEventListener('animationend', () => hop.classList.remove('hint'), { once: true });
    }
    const shown = peep;
    cur = shown;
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
      if (e.pointerType === 'mouse') over = false;
    },
    { signal },
  );
  if (!seen && 'IntersectionObserver' in window) {
    hintObserver = new IntersectionObserver(
      (es) => {
        const e = es[0];
        const was = inView;
        inView = e.intersectionRect.height >= 0.6 * Math.min(e.boundingClientRect.height, innerHeight);
        if (inView && !was) later(hints ? 2500 : 1200);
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
     rest. Not if a bubble is already open or the visitor has pressed on the pops first. It moves no focus, says nothing to the
     live region (a screen reader finds it from the ball, which reads as expanded), and doesn't count as the visitor finding the
     bubbles, so the hints may still follow once it is closed. Once closed (or scrolled away) it stays closed. */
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
    speak = false;
    (say.showPopover as (options?: { source?: HTMLElement }) => void)({ source: button(first) });
    greeting = false;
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

export function PageEffects() {
  useEffect(() => {
    const ac = new AbortController();
    const cleanups = [reveal(), flavours(ac.signal), parallax(ac.signal)];
    glide(ac.signal);
    languageSwitch(ac.signal);
    return () => {
      ac.abort();
      cleanups.forEach((fn) => fn?.());
    };
  }, []);
  return null;
}
