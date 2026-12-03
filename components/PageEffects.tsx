'use client';

/* The page's behaviour: wires up the server-rendered markup, which is complete without it. Each part tears itself down. */

import { useEffect } from 'react';
import { craft } from './effects/craft';
import { flavours } from './effects/flavours';
import { glide } from './effects/glide';
import { languageSwitch } from './effects/language';
import { parallax } from './effects/parallax';
import { reveal } from './effects/reveal';
import { SAVED_BOX_KEY } from '@/lib/saved-box-key';

/** Where the site has no Create your box, a box saved before is deleted (the privacy notice lists what is stored) */
function forgetBox() {
  try {
    localStorage.removeItem(SAVED_BOX_KEY);
  } catch {}
}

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
