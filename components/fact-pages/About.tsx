import { FactPageShell, Section } from '@/components/FactPage';
import { factPageWords } from '@/dictionaries/fact-pages';
import { answer } from '@/lib/fact';
import { answersInUse } from '@/lib/facts-use';
import { htmlLang, type Locale } from '@/lib/i18n';

/* The owners' story in their words, then the reviews customers allowed us to show, each in its own language, and the Google profile.
   It exists once the story is known. No photo yet: there is no answer for one (question 23's photos are of the pops); a portrait would
   go above the story, from its own answer. */

export function AboutPage({ locale }: { locale: Locale }) {
  const all = answersInUse();
  const w = factPageWords[locale].about;
  const story = answer(all.about)!;
  const reviews = answer(all.reviews) ?? [];
  const google = answer(all.googleProfile);
  return (
    <FactPageShell locale={locale} page="/about" title={w.title} fit={{ en: 3.85, bg: 3.15 }}>
      <Section title={w.story}>
        {story.map((paragraph, i) => (
          <p key={i}>{paragraph[locale]}</p>
        ))}
      </Section>
      {reviews.length > 0 && (
        <Section title={w.reviews}>
          <p>{w.reviewsNote}</p>
          {reviews.map((review, i) => (
            <figure key={i} className="legal__quote">
              <blockquote lang={htmlLang[review.locale]}>
                <p>{review.text}</p>
              </blockquote>
              <figcaption>{review.name}</figcaption>
            </figure>
          ))}
        </Section>
      )}
      {google && google !== 'none' && (
        <Section title={w.google}>
          <p>
            <a href={google} rel="noopener">
              {w.googleLink}
            </a>
          </p>
        </Section>
      )}
    </FactPageShell>
  );
}
