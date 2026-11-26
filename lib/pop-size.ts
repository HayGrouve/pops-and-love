export const popSizes = ['mini', 'classic', 'large'] as const;
export type PopSize = (typeof popSizes)[number];
