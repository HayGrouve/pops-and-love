import { markImage } from '@/lib/mark';

/** The home-screen icon (lib/mark.tsx) at 180px; iOS rounds the corners itself */
export const size = { width: 180, height: 180 };
export const contentType = 'image/png';

export default function AppleIcon() {
  return markImage(size.width);
}
