import { markImage } from '@/lib/mark';

/** The favicon (lib/mark.tsx): 96px, a multiple of 48 as search engines like; the browser scales it down for the tab */
export const size = { width: 96, height: 96 };
export const contentType = 'image/png';

export default function Icon() {
  return markImage(size.width);
}
