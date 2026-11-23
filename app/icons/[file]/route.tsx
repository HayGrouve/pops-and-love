import { markImage } from '@/lib/mark';
import { MANIFEST_ICONS } from '@/lib/manifest-icons';

/* The web app manifest's icons (app/manifest.ts), drawn at build like the favicon (lib/mark.tsx): /icons/icon-192.png,
   /icons/icon-512.png and /icons/icon-maskable-512.png. Their file names end in .png, which also keeps proxy.ts away from them. */

export function generateStaticParams() {
  return MANIFEST_ICONS.map(({ file }) => ({ file }));
}
export const dynamicParams = false;

export async function GET(_request: Request, { params }: RouteContext<'/icons/[file]'>) {
  const { file } = await params;
  const icon = MANIFEST_ICONS.find((i) => i.file === file);
  if (!icon) return new Response('Not Found', { status: 404 });
  return markImage(icon.size, { maskable: icon.purpose === 'maskable' });
}
