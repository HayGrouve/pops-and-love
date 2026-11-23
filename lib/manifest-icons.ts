/** The web app manifest's icons, served by app/icons/[file]/route.tsx: the two sizes Android asks for, and one maskable */
export const MANIFEST_ICONS = [
  { file: 'icon-192.png', size: 192, purpose: 'any' },
  { file: 'icon-512.png', size: 512, purpose: 'any' },
  { file: 'icon-maskable-512.png', size: 512, purpose: 'maskable' },
] as const;

export const iconUrl = (file: (typeof MANIFEST_ICONS)[number]['file']) => `/icons/${file}`;
