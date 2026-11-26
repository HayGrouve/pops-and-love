/** The saved box's localStorage key (#29), on its own so the page's effects can delete a leftover box without bundling the
    builder's logic (components/PageEffects.tsx); lib/box-storage.ts re-exports it. */
export const SAVED_BOX_KEY = 'pops-box';
