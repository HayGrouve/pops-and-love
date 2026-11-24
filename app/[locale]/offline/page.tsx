import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Icon } from '@/components/Icon';
import { RetryLink } from '@/components/RetryLink';
import { StatusPage } from '@/components/StatusPage';
import { getDictionary } from '@/dictionaries';
import { isLocale } from '@/lib/i18n';
import { statusChrome } from '@/lib/status';

/* The offline page, prerendered in both languages. The service worker (public/sw.js) keeps both and shows one when a page cannot be
   loaded and has no saved copy: the language of the address, else the browser's. Not for search engines (noindex, not in the
   sitemap). */

export async function generateMetadata({ params }: PageProps<'/[locale]/offline'>): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  return { title: getDictionary(locale).status.offline.title, robots: { index: false, follow: false } };
}

export default async function Offline({ params }: PageProps<'/[locale]/offline'>) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const chrome = statusChrome(locale);
  return (
    <StatusPage
      chrome={chrome}
      kind="offline"
      actions={
        <>
          <RetryLink href={`/${locale}`}>
            <Icon name="retry" />
            {chrome.status.offline.retry}
          </RetryLink>
          <a className="link" href={`/${locale}`}>
            <Icon name="arrow-left" />
            {chrome.status.home}
          </a>
        </>
      }
    />
  );
}
