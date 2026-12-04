import { expect, test } from '@playwright/test';
import { renderToStaticMarkup } from 'react-dom/server';
import { TermsPage } from '../../components/fact-pages/Terms';
import { factPageWords } from '../../dictionaries/fact-pages';
import { answer, known, unknown } from '../../lib/fact';
import { answersInUse } from '../../lib/facts-use';
import { sampleTermsChecked } from '../fixtures/sample-facts';

/* The terms as a draft: only a preview with FACTS=terms-draft shows them, and no build here has the answers for it, so they are
   rendered here, with the sample's answers and no check. */

const sample = answersInUse({ FACTS: 'sample' });

test('the draft terms say so at the top, with today’s date, a stale check too; checked ones don’t, with the check’s', () => {
  for (const locale of ['bg', 'en'] as const) {
    const draft = renderToStaticMarkup(<TermsPage locale={locale} all={{ ...sample, termsChecked: unknown, termsDraft: true }} />);
    expect(draft).toContain(`<p class="legal__draft" role="note"><strong>${factPageWords[locale].terms.draft}</strong></p>`);
    expect(draft).toContain(`<time dateTime="${new Date().toISOString().slice(0, 10)}">`);
    // a check of other answers is no check: still a draft, today's date, not the old check's
    const stale = { ...sample, company: known({ ...answer(sample.company)!, eik: '123456786' }), termsChecked: sampleTermsChecked, termsDraft: true };
    const staleDraft = renderToStaticMarkup(<TermsPage locale={locale} all={stale} />);
    expect(staleDraft).toContain(factPageWords[locale].terms.draft);
    expect(staleDraft).toContain(`<time dateTime="${new Date().toISOString().slice(0, 10)}">`);
    expect(staleDraft).not.toContain('2026-12-01');
    const checked = renderToStaticMarkup(<TermsPage locale={locale} all={{ ...sample, termsChecked: sampleTermsChecked, termsDraft: false }} />);
    expect(checked).not.toContain('legal__draft');
    expect(checked).toContain('<time dateTime="2026-12-01">');
  }
});
