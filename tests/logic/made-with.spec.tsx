import { expect, test } from '@playwright/test';
import { renderToStaticMarkup } from 'react-dom/server';
import { MadeWith } from '../../components/Home';

/* A bubble's "Made with" (components/Home.tsx): nothing while a flavour's `made` is empty, as every one is until the owners give the
   ingredients; the label and the list once it isn't. The page itself is checked in tests/smoke-flavours.spec.ts. */

test('an empty list draws nothing: no label, no list', () => {
  expect(renderToStaticMarkup(<MadeWith id="cocoa" label="Made with" made={[]} />)).toBe('');
});

test('a list draws the label and the list it names', () => {
  const html = renderToStaticMarkup(<MadeWith id="oreo" label="Съставки" made={['какао', 'захар']} />);
  expect(html).toBe(
    '<p class="say__label" id="say-oreo-made">Съставки</p>' +
      '<ul class="say__made" role="list" aria-labelledby="say-oreo-made"><li>какао</li> <li>захар</li></ul>',
  );
});
