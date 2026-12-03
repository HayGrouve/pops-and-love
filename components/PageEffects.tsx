'use client';

/* The page's behaviour: wires up the server-rendered markup, which is complete without it. Each part tears itself down. */

import { useEffect } from 'react';
import { craft } from './effects/craft';
import { flavours } from './effects/flavours';
import { glide } from './effects/glide';
import { openedLanding } from './effects/landing';
import { languageSwitch } from './effects/language';
import { parallax } from './effects/parallax';
import { reveal } from './effects/reveal';

export function PageEffects() {
  useEffect(() => {
    const ac = new AbortController();
    const cleanups = [reveal(), flavours(ac.signal), craft(), parallax(ac.signal)];
    glide(ac.signal);
    openedLanding(ac.signal); // once the craft pin has made the page its height
    languageSwitch(ac.signal);
    return () => {
      ac.abort();
      cleanups.forEach((fn) => fn?.());
    };
  }, []);
  return null;
}
