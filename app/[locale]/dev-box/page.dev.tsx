import { BoxPicture, boxVars } from '@/components/BoxPicture';
import { flavourIds } from '@/dictionaries';
import { boxSizes, isBoxSize, staggerDelays } from '@/lib/box';
import type { PopShape } from '@/lib/pop-shape';
import '@/components/box/box.css';

/*
 * Development only (a .dev.tsx page: `next dev` builds it, production builds leave it out, see app/[locale]/dev-error): every box
 * picture, empty or filled with a mix of flavours and pop shapes, to look at the pictures of lib/box-art.ts.
 *   /en/dev-box                          every size, empty and filled
 *   /en/dev-box?size=14&fill=cds         one size; fill: a letter per slot, cycled (c cake pop, d disc, s cakesicle, . empty)
 *   &flavour=raspberry                   one flavour throughout (else the six in turn)
 *   &drop=1                              every pop drops in on load, with the Fill stagger (to watch the drop frame by frame)
 *   &paused=1                            and every layer's animation held at its start: set document.getAnimations()'s currentTime
 */
const LETTER: Record<string, PopShape> = { c: 'cakepop', d: 'disc', s: 'cakesicle' };

export default async function DevBox({ searchParams }: { searchParams: Promise<{ size?: string; fill?: string; flavour?: string; drop?: string; paused?: string }> }) {
  const { size: s, fill = 'cds', flavour, drop, paused } = await searchParams;
  const one = Number(s);
  const sizes = isBoxSize(one) ? [one] : boxSizes;
  const slotsFor = (size: number, pattern: string) =>
    Array.from({ length: size }, (_, i) => {
      const shape = LETTER[pattern[i % pattern.length]];
      const f = flavourIds.find((id) => id === flavour) ?? flavourIds[(i * 7 + 3) % flavourIds.length];
      return shape ? { flavour: f, shape } : null;
    });
  const dropsFor = (slots: readonly unknown[]) => {
    const filled = slots.flatMap((p, i) => (p ? [i] : []));
    const delays = staggerDelays(filled.length, 'drop');
    return new Map(filled.map((slot, i) => [slot, delays[i]]));
  };
  return (
    <main style={{ padding: '24px 16px 80px', display: 'grid', gap: 48, overflowX: 'clip' }}>
      {paused ? <style>{'.boxpic img{animation-play-state:paused!important}'}</style> : null}
      {sizes.map((size) =>
        (isBoxSize(one) ? [fill] : ['.', fill]).map((pattern) => (
          <section key={`${size}-${pattern}`} data-dev-box={`${size}-${pattern === '.' ? 'empty' : 'filled'}`}>
            <p style={{ marginBottom: 12, color: 'var(--muted)' }}>
              {size} {pattern === '.' ? 'empty' : `filled (${pattern})`}
            </p>
            <div
              style={{
                ...boxVars(size),
                width: 'min(100%, var(--cols) * 150px, var(--ratio) * 56vh)',
                margin: '0 auto',
              }}
            >
              <BoxPicture size={size} slots={slotsFor(size, pattern)} drops={drop ? dropsFor(slotsFor(size, pattern)) : undefined} />
            </div>
          </section>
        )),
      )}
    </main>
  );
}
