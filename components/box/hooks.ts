import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type RefObject } from 'react';
import { flavourIds } from '@/dictionaries';
import { popSrc } from '@/lib/box-art';
import { shapeSrc } from '@/lib/shape-art';
import { loadBox, SAVED_BOX_KEY, type RestoredBox, type StorageLike } from '@/lib/box-storage';
import { copyText } from '@/lib/copy-text';
import { viberChatUrl } from '@/lib/site';
import { reducedMotion } from './motion';

/* The builder's effects (components/BoxBuilder.tsx): each hook owns its listeners, observers and timers and tears them down. */

/** #box-live: only the last message within this window is spoken; the region is emptied at once, so a repeat is heard again */
export const ANNOUNCE_MS = 400;
/** Send on Viber: nothing took focus or hid the page this long after the tap, so Viber didn't open */
export const DIDNT_OPEN_MS = 2000;
/** Send on Viber: focus that comes back within this long, the page never hidden, was a prompt dismissed (Viber didn't open): that's
    quick. Later, Viber had the visitor's attention (opened, a message pasted), and nothing is said. To check on real devices (slice 7). */
export const FOCUS_BACK_MS = 3000;
/** The layout that stacks the fill step (phones and portrait tablets): the pinned strip and bottom button belong to it */
export const STACKED = '(max-width: 899px)';

/** The stacked layout's media query list: one for the page, made on first use (on the client) */
let stackedQuery: MediaQueryList | null = null;
const stackedList = () => (stackedQuery ??= matchMedia(STACKED));

/** The id of the control that had focus when the layout last switched, if it is one the switch moves in the page (the slider) */
let focusToRestore: string | null = null;
/** Takes (and forgets) that id: components/box/Steps.tsx puts focus back on it once the moved control is in its new place */
export function takeFocusToRestore(): string | null {
  const id = focusToRestore;
  focusToRestore = null;
  return id;
}

const subscribeStacked = (change: () => void) => {
  const query = stackedList();
  const switched = () => {
    // read before React moves the slider (useSyncExternalStore re-renders at once): a moved element loses focus
    const id = document.activeElement?.id;
    focusToRestore = id === 'box-size' ? id : null;
    change();
  };
  query.addEventListener('change', switched);
  return () => query.removeEventListener('change', switched);
};

/** Whether the stacked layout (STACKED) applies now, following the window as it changes; false on the server (the builder renders
    only after hydration) */
export function useStacked() {
  return useSyncExternalStore(
    subscribeStacked,
    () => stackedList().matches,
    () => false,
  );
}

/** localStorage, or null where touching it throws (blocked site data) */
export function storage(): StorageLike | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

/** Hydrated: false while the server's HTML is still what's on screen (and without scripts), true from the first client render after */
const subscribeNothing = () => () => {};
export function useHydrated() {
  return useSyncExternalStore(
    subscribeNothing,
    () => true,
    () => false,
  );
}

/** One polite live region (#27 item 10): emptied at once, set once the presses stop for ANNOUNCE_MS, so a burst says only its last
    message, and every message carries the whole state. An empty text only empties it, cancelling a message about to be said. */
export function useAnnouncer() {
  const timer = useRef(0);
  useEffect(() => () => clearTimeout(timer.current), []);
  return useCallback((text: string) => {
    const region = document.getElementById('box-live');
    if (!region) return;
    region.textContent = '';
    clearTimeout(timer.current);
    if (!text) return;
    timer.current = window.setTimeout(() => {
      region.textContent = text;
    }, ANNOUNCE_MS);
  }, []);
}

/**
 * The saved box (#29): read once after hydration (`onRestore`), and again whenever another tab changes it (`onRemote`, with the
 * record as it now is, or null once it's gone). Both callbacks may change between renders.
 */
export function useSavedBox(onRestore: (saved: RestoredBox) => void, onRemote: (saved: RestoredBox | null) => void) {
  const restore = useRef(onRestore);
  const remote = useRef(onRemote);
  useEffect(() => {
    restore.current = onRestore;
    remote.current = onRemote;
  });
  useEffect(() => {
    const store = storage();
    const saved = store && loadBox(store, Date.now());
    if (saved) restore.current(saved);
    function changed(e: StorageEvent) {
      if (e.key !== null && e.key !== SAVED_BOX_KEY) return;
      const now = storage();
      remote.current(now && loadBox(now, Date.now()));
    }
    addEventListener('storage', changed);
    return () => removeEventListener('storage', changed);
  }, []);
}

/** The pop pictures, fetched while the section is near the screen, so the first tap never shows an empty hole (#26); and the
    menu's shape pictures with them (lazy in the page, as most of them sit in closed flavours), so a flavour opens on its lineup
    already drawn */
export function usePreloadPops(root: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const section = root.current?.closest('section');
    if (!section) return;
    const kept: HTMLImageElement[] = [];
    const load = () => {
      for (const id of flavourIds)
        for (const src of [...popSrc[id], ...Object.values(shapeSrc).map((shape) => shape[id])]) {
          const img = new Image();
          img.decoding = 'async';
          img.src = src;
          kept.push(img);
        }
    };
    if (!('IntersectionObserver' in window)) return load();
    const io = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        io.disconnect();
        load();
      },
      { rootMargin: '100% 0px' },
    );
    io.observe(section);
    return () => io.disconnect();
  }, [root]);
}

/**
 * The section's first appearance (#30 item 8): the site's timed `data-rise` reveal (app/globals.css .wait/.in, the rule
 * components/effects/reveal.ts applies to [data-rise]), here for the builder's own blocks, which hydration and the restored box
 * render afresh: the heading, then the slider and the box, then the flavours (or, reopening on "Your box", the box and the summary)
 * with the 70 ms stagger (the blocks carry data-rise; PageEffects leaves the section's to this hook). As on the rest of the page, a
 * block is hidden only while the section is still below the fold and about to scroll in, rises once it is inside, and a timer shows
 * it anyway; nothing on screen is touched, and with reduced motion nothing waits.
 * Returns the class suffix for each block: '' (no reveal), ' wait', ' wait in'.
 */
export type Rise = '' | ' wait' | ' wait in';
export function useRise(root: RefObject<HTMLElement | null>, hydrated: boolean) {
  const [rise, setRise] = useState<Rise>('');
  useEffect(() => {
    const section = root.current?.closest('section');
    if (!hydrated || !section || !('IntersectionObserver' in window) || reducedMotion()) return;
    let timer = 0;
    const show = () => setRise(' wait in');
    const inside = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        inside.disconnect();
        show();
      },
      { rootMargin: '0px 0px -12% 0px' },
    );
    const near = new IntersectionObserver(
      (entries) => {
        const entry = entries.find((e) => e.isIntersecting);
        if (!entry) return;
        near.disconnect();
        if (entry.boundingClientRect.top < innerHeight) return;
        setRise(' wait');
        inside.observe(section);
        timer = window.setTimeout(show, 1500);
      },
      { rootMargin: '0px 0px 160px 0px' },
    );
    near.observe(section);
    return () => {
      near.disconnect();
      inside.disconnect();
      clearTimeout(timer);
      // never left hidden by an effect that was torn down mid-way
      setRise((now) => (now === ' wait' ? ' wait in' : now));
    };
  }, [hydrated, root]);
  return rise;
}

interface StripRefs {
  stage: RefObject<HTMLElement | null>;
  panel: RefObject<HTMLElement | null>;
  strip: RefObject<HTMLElement | null>;
}

/**
 * The phone's pinned strip (#25, #27 items 12, 15, 16), on the fill step of the stacked layout:
 * - shown once less than a third of the big box is on screen (its top above the screen's), hidden again once more than half is
 *   back or the flavours have left the screen; the gap between keeps it from flickering;
 * - `noteAway`: the box-full note's copy belongs in the strip only while the note itself is out of sight (under the strip, under the
 *   pinned button or off screen), never both at once;
 * - the strip's height, measured as it changes, is `--box-strip-h` on the root, which the stylesheet's scroll padding uses, so a
 *   focused control never hides under it (WCAG 2.4.11). The padding holds only while the builder is on screen (`data-box-near`
 *   on the root): the whole page's in-page links (the nav, the hero's button, a #section opened from outside) land where they should
 *   everywhere else, not a strip's height short of it.
 * `active` is the fill step; `note` changes whenever the box-full note comes or goes.
 */
export function useStrip(active: boolean, note: unknown, { stage, panel, strip }: StripRefs) {
  const [shown, setShown] = useState(false);
  const [noteAway, setNoteAway] = useState(false);
  useEffect(() => {
    if (!active) return;
    const query = matchMedia(STACKED);
    const root = document.documentElement;
    let raf = 0;
    let on = false;
    let away = false;
    function measure() {
      raf = 0;
      const box = stage.current?.querySelector('.boxpic');
      const list = panel.current;
      const builder = stage.current?.closest('.box__in')?.getBoundingClientRect();
      root.toggleAttribute('data-box-near', !!builder && query.matches && builder.top < innerHeight && builder.bottom > 0);
      if (!query.matches || !box || !list) {
        if (on) setShown((on = false));
        return;
      }
      const r = box.getBoundingClientRect();
      const seen = Math.max(0, Math.min(r.bottom, innerHeight) - Math.max(r.top, 0)) / r.height;
      const flavoursOn = list.getBoundingClientRect().bottom > 180;
      if (!on && r.top < 0 && seen < 1 / 3 && flavoursOn) setShown((on = true));
      else if (on && (seen > 1 / 2 || !flavoursOn)) setShown((on = false));
      // the in-flow note: in sight when half of it is clear of the strip (if shown) and the pinned button
      const inFlow = list.querySelector('.box__note--full');
      let gone = false;
      if (inFlow && on) {
        const n = inFlow.getBoundingClientRect();
        // the strip's height, not its drawn edge: sliding in, it is drawn higher than where it comes to rest (it's pinned at the top)
        const top = strip.current?.offsetHeight ?? 0;
        const bottom = list.querySelector('.box__next')?.getBoundingClientRect().top ?? innerHeight;
        gone = Math.max(0, Math.min(n.bottom, bottom) - Math.max(n.top, top)) < n.height / 2;
      }
      if (gone !== away) setNoteAway((away = gone));
    }
    const schedule = () => {
      if (!raf) raf = requestAnimationFrame(measure);
    };
    const sized = new ResizeObserver(() => {
      const height = strip.current?.offsetHeight;
      if (height) root.style.setProperty('--box-strip-h', `${height}px`);
    });
    if (strip.current) sized.observe(strip.current);
    addEventListener('scroll', schedule, { passive: true });
    addEventListener('resize', schedule, { passive: true });
    measure();
    return () => {
      removeEventListener('scroll', schedule);
      removeEventListener('resize', schedule);
      cancelAnimationFrame(raf);
      sized.disconnect();
      root.style.removeProperty('--box-strip-h');
      root.removeAttribute('data-box-near');
      setShown(false);
      setNoteAway(false);
    };
  }, [active, note, stage, panel, strip]);
  return { shown, noteAway };
}

/**
 * Send on Viber and Copy (#24, #27). Send copies inside the tap, then opens Viber's chat with the summary as its draft (an app
 * that ignores the draft opens it empty, and the summary is on the clipboard), and watches:
 * - the page hidden (or left) at any point: Viber opened, nothing more;
 * - focus lost and given back within FOCUS_BACK_MS (3 s), the page never hidden: a prompt ("Open Viber?") was dismissed, or Viber
 *   isn't there; `didntOpen` as focus returns;
 * - focus lost and not back within that time: Viber had the visitor's attention, nothing more;
 * - neither for DIDNT_OPEN_MS (2 s): `didntOpen`.
 * A failed copy never leads to `didntOpen` (its line, with the summary selected, is the way on). Every listener and timer goes with
 * `cancel`, which a new Send, a Copy, a step change and unmounting call. Each call is numbered: one that a later call (or a cancel)
 * overtook while it was copying stops there, so it never reports, opens Viber or leaves listeners behind.
 */
export function useSend(didntOpen: () => void) {
  const missed = useRef(didntOpen);
  useEffect(() => {
    missed.current = didntOpen;
  });
  const stop = useRef<() => void>(() => {});
  const run = useRef(0);
  const cancel = useCallback(() => {
    run.current += 1;
    stop.current();
    stop.current = () => {};
  }, []);
  useEffect(() => cancel, [cancel]);

  /** Copies, then reports whether it worked; null when overtaken while copying (nothing reported) */
  const copy = useCallback(
    async (text: string, report: (ok: boolean) => void): Promise<boolean | null> => {
      cancel();
      const mine = run.current;
      const ok = await copyText(text);
      if (mine !== run.current) return null;
      report(ok);
      return ok;
    },
    [cancel],
  );

  const send = useCallback(
    async (text: string, report: (ok: boolean) => void) => {
      const ok = await copy(text, report);
      if (ok === null) return;
      let blurred = false;
      let done = false;
      const timers: number[] = [];
      const didntOpenNow = () => missed.current();
      const finish = (notOpened: boolean) => {
        if (done) return;
        done = true;
        cancel();
        if (notOpened && ok) didntOpenNow();
      };
      const visibility = () => {
        if (document.hidden) finish(false);
      };
      const left = () => finish(false);
      const blur = () => {
        blurred = true;
      };
      const focus = () => {
        if (blurred) finish(true);
      };
      document.addEventListener('visibilitychange', visibility);
      addEventListener('pagehide', left);
      addEventListener('blur', blur);
      addEventListener('focus', focus);
      timers.push(
        window.setTimeout(() => {
          if (!blurred) finish(true);
        }, DIDNT_OPEN_MS),
        window.setTimeout(() => finish(false), FOCUS_BACK_MS),
      );
      stop.current = () => {
        done = true;
        timers.forEach(clearTimeout);
        document.removeEventListener('visibilitychange', visibility);
        removeEventListener('pagehide', left);
        removeEventListener('blur', blur);
        removeEventListener('focus', focus);
      };
      location.href = viberChatUrl(text);
    },
    [cancel, copy],
  );

  return { send, copy, cancel };
}
