import { DEV_GLOBAL_ERROR } from '@/lib/dev-error';

/*
 * Development only: a page that fails, to see the error pages.
 *   /en/dev-error                 ../error.tsx (the branded page inside the layout)
 *   /en/dev-error?scope=global    app/global-error.tsx (../error.tsx passes this one on)
 * The .dev.tsx extension is only a page extension under `next dev` (pageExtensions in next.config.ts), so production builds have
 * no such route: there it is a 404 like any other unknown path.
 */
export default async function DevError({ searchParams }: { searchParams: Promise<{ scope?: string }> }) {
  const { scope } = await searchParams;
  throw new Error(scope === 'global' ? DEV_GLOBAL_ERROR : 'dev-error: a test error from app/[locale]/dev-error');
}
