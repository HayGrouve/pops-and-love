'use client';

/* The page's behaviour: wires up the server-rendered markup, which is complete without it. Each part tears itself down. */

import { useEffect } from 'react';
import { craft } from './effects/craft';
import { flavours } from './effects/flavours';
import { glide } from './effects/glide';
import { opened } from './effects/landing';
import { languageSwitch } from './effects/language';
import { parallax } from './effects/parallax';
import { restore } from './effects/restore';
import { reveal } from './effects/reveal';

export function PageEffects() {
  useEffect(() => {
    const ac = new AbortController();
    const cleanups = [reveal(), flavours(ac.signal), opened(craft, ac.signal), parallax(ac.signal)];
    restore(ac.signal); // after the craft pin, which the page's places are measured with
    glide(ac.signal);
    languageSwitch(ac.signal);
    return () => {
      ac.abort();
      cleanups.forEach((fn) => fn?.());
    };
  }, []);
  return null;
}
