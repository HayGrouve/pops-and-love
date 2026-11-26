import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Home } from '@/components/Home';
import { JsonLd } from '@/components/JsonLd';
import { PageEffects } from '@/components/PageEffects';
import { buildPriceMode } from '@/lib/prices';
import { isLocale } from '@/lib/i18n';
import { pageDictionary } from '@/lib/page-copy';
import { pageMetadata } from '@/lib/seo';

export async function generateMetadata({ params }: PageProps<'/[locale]'>): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  // the description follows the price mode (lib/page-copy.ts)
  const t = pageDictionary(locale);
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
      {/* in hidden price mode, a box saved while the section existed is deleted (#29 item 15) */}
      <PageEffects forgetBox={buildPriceMode() === 'hidden'} />
    </>
  );
}
