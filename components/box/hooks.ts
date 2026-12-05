import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type RefObject } from 'react';
import { flavourIds } from '@/dictionaries';
import { popSrc } from '@/lib/box-art';
import { shapeSrc } from '@/lib/shape-art';
import { loadBox, SAVED_BOX_KEY, type RestoredBox, type StorageLike } from '@/lib/box-storage';
import { copyText } from '@/lib/copy-text';
import { viberChatUrl } from '@/lib/site';
import { reducedMotion } from './motion';

/* The builder's effects: each hook owns its listeners, observers and timers, and tears them down */

/** #box-live speaks only the last message within this window */
export const ANNOUNCE_MS = 400;
/** Send: nothing took focus or hid the page this long, so Viber didn't open */
export const DIDNT_OPEN_MS = 2000;
/** Send: focus back this soon, the page never hidden, was a dismissed prompt (Viber didn't open); later, Viber had the visitor.
    To check on real devices. */
export const FOCUS_BACK_MS = 3000;
/** The stacked layout (phones, portrait tablets), with the pinned strip and button */
export const STACKED = '(max-width: 899px)';

let stackedQuery: MediaQueryList | null = null;
const stackedList = () => (stackedQuery ??= matchMedia(STACKED));

/** The slider's id, if it had focus when the layout switched (the switch moves it in the page) */
let focusToRestore: string | null = null;
/** Steps.tsx takes it, to focus the slider again in its new place */
export function takeFocusToRestore(): string | null {
  const id = focusToRestore;
  focusToRestore = null;
  return id;
}

const subscribeStacked = (change: () => void) => {
  const query = stackedList();
  const switched = () => {
    // before React moves the slider, which loses focus
    const id = document.activeElement?.id;
    focusToRestore = id === 'box-size' ? id : null;
    change();
  };
  query.addEventListener('change', switched);
  return () => query.removeEventListener('change', switched);
};

/** Whether STACKED applies, following the window */
export function useStacked() {
  return useSyncExternalStore(
    subscribeStacked,
    () => stackedList().matches,
    () => false,
  );
}

/** null where localStorage throws (blocked site data) */
export function storage(): StorageLike | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

/** The polite live region: emptied at once and set once presses stop for ANNOUNCE_MS, so a burst says only its last message (a
    repeat is heard again). An empty text cancels one about to be said. */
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

/** The saved box: read once (`onRestore`), and again when another tab changes it (`onRemote`, null once it's gone) */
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

/** The pop and shape pictures, fetched as the section nears, so no tap shows an empty hole and a flavour opens on its lineup */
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
 * The page's `data-rise` reveal (globals.css .wait/.in) for the builder's blocks, which mounting renders afresh. As elsewhere, a
 * block waits only while the section is below the fold and about to come in, rises once inside, and a timer shows it anyway;
 * nothing on screen is touched, and with reduced motion nothing waits. Returns each block's class suffix.
 */
export type Rise = '' | ' wait' | ' wait in';
export function useRise(root: RefObject<HTMLElement | null>) {
  const [rise, setRise] = useState<Rise>('');
  useEffect(() => {
    const section = root.current?.closest('section');
    if (!section || !('IntersectionObserver' in window) || reducedMotion()) return;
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
      // never left hidden
      setRise((now) => (now === ' wait' ? ' wait in' : now));
    };
  }, [root]);
  return rise;
}

interface StripRefs {
  stage: RefObject<HTMLElement | null>;
  panel: RefObject<HTMLElement | null>;
  strip: RefObject<HTMLElement | null>;
}

/**
 * The phone's pinned strip, filling, stacked: shown once less than a third of the big box is on screen (its top above the
 * screen's), hidden once more than half is back or the flavours have gone; the gap stops flicker. `noteAway`: the box-full note
 * is copied into the strip only while it is out of sight. The strip's height is `--box-strip-h`, for the scroll padding that keeps
 * focus clear of it (WCAG 2.4.11), only while the builder is on screen (`data-box-near`), so in-page links land true elsewhere.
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
      // in sight: half of it clear of the strip and the pinned button
      const inFlow = list.querySelector('.box__note--full');
      let gone = false;
      if (inFlow && on) {
        const n = inFlow.getBoundingClientRect();
        // its height, not its edge, which is higher while it slides in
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
 * Send and Copy. Send copies inside the tap, opens Viber with the summary as its draft (on the clipboard too, for an app that
 * drops it), and watches: the page hidden or left means Viber opened; focus lost and back within FOCUS_BACK_MS, or neither within
 * DIDNT_OPEN_MS, means it didn't (`didntOpen`, never after a failed copy). `cancel` (a new Send, Copy, step change, unmount) ends
 * it all; a call overtaken while copying stops there.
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

  /** Whether it copied; null when overtaken */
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
