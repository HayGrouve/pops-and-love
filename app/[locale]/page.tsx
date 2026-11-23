import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Home } from '@/components/Home';
import { JsonLd } from '@/components/JsonLd';
import { PageEffects } from '@/components/PageEffects';
import { getDictionary } from '@/dictionaries';
import { isLocale, ogLocale, otherLocale } from '@/lib/i18n';
import { SITE_NAME } from '@/lib/site';

export async function generateMetadata({ params }: PageProps<'/[locale]'>): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const t = getDictionary(locale);
  return {
    title: t.meta.title,
    description: t.meta.description,
    alternates: {
      canonical: `/${locale}`,
      languages: { bg: '/bg', en: '/en', 'x-default': '/' },
    },
    openGraph: {
      type: 'website',
      url: `/${locale}`,
      siteName: SITE_NAME,
      title: t.meta.title,
      description: t.meta.description,
      locale: ogLocale[locale],
      alternateLocale: [ogLocale[otherLocale(locale)]],
      // the image comes from ./opengraph-image.tsx
    },
    twitter: {
      card: 'summary_large_image',
      title: t.meta.title,
      description: t.meta.description,
    },
  };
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
