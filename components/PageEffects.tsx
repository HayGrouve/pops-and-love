'use client';

/*
 * The page's behaviour. It renders nothing: once the page has hydrated, one effect wires up the server-rendered markup, which is
 * complete and usable without it. Each part is a module in components/effects/ and tears itself down on unmount (React runs
 * effects twice in development).
 */

import { useEffect } from 'react';
import { craft } from './effects/craft';
import { flavours } from './effects/flavours';
import { glide } from './effects/glide';
import { languageSwitch } from './effects/language';
import { parallax } from './effects/parallax';
import { reveal } from './effects/reveal';
import { SAVED_BOX_KEY } from '@/lib/saved-box-key';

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
