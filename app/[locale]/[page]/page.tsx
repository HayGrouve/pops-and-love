import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import type { ComponentType } from 'react';
import { AboutPage } from '@/components/fact-pages/About';
import { allergensHead, AllergensPage } from '@/components/fact-pages/Allergens';
import { OrderingPage } from '@/components/fact-pages/Ordering';
import { TermsPage } from '@/components/fact-pages/Terms';
import { factPageWords } from '@/dictionaries/fact-pages';
import { livePages } from '@/lib/fact-pages';
import { isLocale, type FactPagePath, type Locale } from '@/lib/i18n';
import { pageMetadata } from '@/lib/seo';

/* The pages that show the owners' answers, /bg/allergens, /en/terms and the rest (lib/fact-pages.ts). Only those whose answers are
   in are built; any other address here is the same 404 as an unknown one, so until the answers arrive the site is as it was. */

const pages: Record<FactPagePath, { Page: ComponentType<{ locale: Locale }>; words: 'allergens' | 'ordering' | 'terms' | 'about' }> = {
  '/allergens': { Page: AllergensPage, words: 'allergens' },
  '/ordering': { Page: OrderingPage, words: 'ordering' },
  '/terms': { Page: TermsPage, words: 'terms' },
  '/about': { Page: AboutPage, words: 'about' },
};

export const dynamicParams = false;

export function generateStaticParams() {
  return livePages().map((path) => ({ page: path.slice(1) }));
}

function pathOf(page: string): FactPagePath | undefined {
  return livePages().find((path) => path === `/${page}`);
}

export async function generateMetadata({ params }: PageProps<'/[locale]/[page]'>): Promise<Metadata> {
  const { locale, page } = await params;
  const path = pathOf(page);
  if (!isLocale(locale) || !path) return {};
  const { meta } = path === '/allergens' ? allergensHead(locale) : factPageWords[locale][pages[path].words];
  return pageMetadata({ locale, path, title: meta.title, description: meta.description });
}

export default async function AnsweredPage({ params }: PageProps<'/[locale]/[page]'>) {
  const { locale, page } = await params;
  const path = pathOf(page);
  if (!isLocale(locale) || !path) notFound();
  const { Page } = pages[path];
  return <Page locale={locale} />;
}
