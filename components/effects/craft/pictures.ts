import type { CraftParts } from './parts';

/** The whole pop's picture, laid over the open one and clipped to the piece that comes away. Decoration: no alt. */
function makeLid(open: HTMLImageElement) {
  const lid = document.createElement('img');
  lid.className = 'craft__lid';
  lid.alt = '';
  lid.setAttribute('aria-hidden', 'true');
  lid.setAttribute('width', open.getAttribute('width') ?? '');
  lid.setAttribute('height', open.getAttribute('height') ?? '');
  lid.decoding = 'async';
  return lid;
}

/** Loaded and decoded; rejects for a picture that failed, before or after now */
async function arrived(img: HTMLImageElement, signal: AbortSignal) {
  await new Promise<void>((resolve, reject) => {
    if (img.complete) return img.naturalWidth ? resolve() : reject();
    img.addEventListener('load', () => resolve(), { once: true, signal });
    img.addEventListener('error', () => reject(), { once: true, signal });
  });
  await img.decode().catch(() => {}); // a decode the browser drops is no reason to hold anything back
}

/**
 * The two pictures: when they are asked for, and what shows until they are here. A figure still below the fold waits unseen
 * (.loading) until its own picture has decoded, so that no callout points at an empty space.
 */
export class Pictures {
  private readonly lid: HTMLImageElement;

  constructor(
    private readonly parts: CraftParts,
    private readonly still: MediaQueryList,
  ) {
    this.lid = makeLid(parts.open);
    if (parts.fig.getBoundingClientRect().top >= innerHeight) parts.fig.classList.add('loading');
  }

  get waiting() {
    return this.parts.fig.classList.contains('loading');
  }

  /** Asks for both. The served one is made eager, since when a lazy picture is fetched is up to the browser. */
  ask(signal: AbortSignal, ready: () => void, failed: () => void) {
    const { open, wholeSrcset } = this.parts;
    open.loading = 'eager';
    this.lid.sizes = open.sizes;
    this.lid.srcset = wholeSrcset;
    this.lid.src = wholeSrcset.split(' ')[0];
    open.after(this.lid);
    const pictured = arrived(open, signal);
    pictured.then(() => {
      if (!this.lid.complete) this.show(); // the lid still on its way: as served meanwhile
    }, failed);
    Promise.all([pictured, arrived(this.lid, signal)]).then(ready, failed);
  }

  /** The lid is on its own layer while the pop follows the scroll */
  ownLayer(on: boolean) {
    this.lid.style.willChange = on ? 'transform, opacity' : '';
  }

  /** Out of waiting: pictures and callouts fade in together */
  show() {
    const { fig, open, callouts } = this.parts;
    if (!this.waiting) return;
    fig.classList.remove('loading');
    if (this.still.matches) return;
    for (const el of [open, this.lid, callouts]) el.animate({ opacity: 0, offset: 0 }, { duration: 250, easing: 'ease-out' });
  }

  /** As served */
  stop() {
    this.lid.remove();
    this.show();
  }
}
