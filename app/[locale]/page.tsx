import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Home } from '@/components/Home';
import { JsonLd } from '@/components/JsonLd';
import { PageEffects } from '@/components/PageEffects';
import { getDictionary } from '@/dictionaries';
import { isLocale } from '@/lib/i18n';
import { pageMetadata } from '@/lib/seo';

export async function generateMetadata({ params }: PageProps<'/[locale]'>): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const t = getDictionary(locale);
  // canonical, hreflang, Open Graph (with this language's preview image) and the Twitter card: lib/seo.ts
  return pageMetadata({ locale, path: '', title: t.meta.title, description: t.meta.description });
}

export default async function Page({ params }: PageProps<'/[locale]'>) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  return (
    <>
      <JsonLd locale={locale} />
      <Home locale={locale} />
      <PageEffects />
    </>
  );
}
