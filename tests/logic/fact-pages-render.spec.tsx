import { expect, test } from '@playwright/test';
import { renderToStaticMarkup } from 'react-dom/server';
import { TermsPage } from '../../components/fact-pages/Terms';
import { factPageWords } from '../../dictionaries/fact-pages';
import { unknown } from '../../lib/fact';
import { answersInUse } from '../../lib/facts-use';
import { sampleTermsChecked } from '../fixtures/sample-facts';

/* The terms as a draft: only a preview with FACTS=terms-draft shows them, and no build here has the answers for it, so they are
   rendered here, with the sample's answers and no check. */

const sample = answersInUse({ FACTS: 'sample' });

test('the draft terms say so at the top, with today’s date; checked ones don’t, with the check’s', () => {
  for (const locale of ['bg', 'en'] as const) {
    const draft = renderToStaticMarkup(<TermsPage locale={locale} all={{ ...sample, termsChecked: unknown, termsDraft: true }} />);
    expect(draft).toContain(`<p class="legal__draft" role="note"><strong>${factPageWords[locale].terms.draft}</strong></p>`);
    expect(draft).toContain(`<time dateTime="${new Date().toISOString().slice(0, 10)}">`);
    const checked = renderToStaticMarkup(<TermsPage locale={locale} all={{ ...sample, termsChecked: sampleTermsChecked, termsDraft: false }} />);
    expect(checked).not.toContain('legal__draft');
    expect(checked).toContain('<time dateTime="2026-12-01">');
  }
});
