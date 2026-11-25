import type { Locale } from '@/lib/i18n';

/** The switcher's flag (rounded by app/globals.css): Bulgaria, or the United Kingdom for English (the prototype's drawings) */
export function Flag({ locale }: { locale: Locale }) {
  if (locale === 'bg') {
    return (
      <svg className="lang__flag" viewBox="0 0 5 3" aria-hidden="true" focusable="false">
        <path fill="#fff" d="M0 0h5v1H0z" />
        <path fill="#00966E" d="M0 1h5v1H0z" />
        <path fill="#D62612" d="M0 2h5v1H0z" />
      </svg>
    );
  }
  return (
    <svg className="lang__flag" viewBox="0 0 50 30" aria-hidden="true" focusable="false">
      <clipPath id="flag-gb-half">
        <path d="M25 15h25v15zv15H0zH0V0zV0h25z" />
      </clipPath>
      <path fill="#012169" d="M0 0h50v30H0z" />
      <path stroke="#fff" strokeWidth="6" d="M0 0l50 30m0-30L0 30" />
      <path stroke="#C8102E" strokeWidth="4" clipPath="url(#flag-gb-half)" d="M0 0l50 30m0-30L0 30" />
      <path stroke="#fff" strokeWidth="10" d="M25 0v30M0 15h50" />
      <path stroke="#C8102E" strokeWidth="6" d="M25 0v30M0 15h50" />
    </svg>
  );
}
