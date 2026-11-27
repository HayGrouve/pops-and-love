import { flavourLooks } from './flavours';

/**
 * The craft section's cake pop, measured on its picture (public/img/pop-09-craft-{whole,open}-{500,1000}.webp, one 5:8 canvas
 * for all four), as fractions of that canvas: x of its width, y of its height. These numbers are the only place the layout
 * learns where things are in the photograph; change them here when the photograph changes and every line follows
 * (see "3. Craft" in app/globals.css).
 *   ball     its middle, and its radius as a fraction of the canvas width
 *   cut      the seam the front of the left half comes away along (x), and the neck it comes away above (y)
 *   core, shell, drizzle
 *            where each callout's ring sits: the middle of the centre in the cut face, the band of chocolate round the cut
 *            face's rim, a drizzle stroke on the half left whole
 *   outline  where each callout's line comes onto the pop, read from the picture itself (where it turns half opaque) because the
 *            ball is not quite the circle above: the x of the pop's left edge on core's row and on shell's, the y of its top
 *            edge on drizzle's column. `node scripts/craft-cutaway.mjs` prints all of these ("ball", "seam", "anchors",
 *            "outline").
 */
export const craftPop = {
  ball: { x: 0.5, y: 0.3125, r: 0.402 },
  cut: { x: 0.545, y: 0.56 },
  core: { x: 0.3, y: 0.3 },
  shell: { x: 0.152, y: 0.414 },
  drizzle: { x: 0.653, y: 0.187 },
  outline: { core: 0.0914, shell: 0.1347, drizzle: 0.0793 },
} as const;

/**
 * The opening, over --p: the number components/PageEffects.tsx writes on the figure as the section is scrolled into (0 where the
 * closed pop has come on screen, 1 where the visitor is in the section), and "Craft" under Motion in app/globals.css draws from.
 * Everything is a share of that way unless it says otherwise.
 *   lid       it swings from 0 to `until`; of that swing it is solid up to `solid` and has faded out by `gone`; fully swung it
 *             has moved by `shift` (in the picture's width) and turned by `turn` degrees about the neck
 *   callouts  each takes `span` from `from`, in the order of the work. Rolled starts while the lid is still on its way out,
 *             once the lid's edge is well clear of the core; the others after the lid has gone. They end a little short of 1,
 *             so that stopping a few pixels early still shows all of it.
 *   ring, line, words
 *             inside a callout's own span: its ring has landed by `ring`, its line draws from `line` to the end, its words
 *             fade in from `words` to the end
 * tests/craft-motion.spec.ts checks these numbers against the pop's geometry: nothing of a callout is ever drawn on the lid.
 */
export const craftMotion = {
  lid: { until: 0.62, solid: 0.55, gone: 0.87, shift: { x: -0.36, y: 0.02 }, turn: -32 },
  callouts: [
    { from: 0.38, span: 0.26 },
    { from: 0.55, span: 0.25 },
    { from: 0.7, span: 0.27 },
  ],
  ring: 0.2,
  line: 0.3,
  words: 0.62,
} as const;

/**
 * The pace of the opening: how much scrolling it takes. While the pop opens, the figure is pinned in the middle of the screen
 * (components/PageEffects.tsx, "Craft, pinned" in app/globals.css) and the page scrolls on under it for CRAFT_RUNWAY: the larger
 * this is, the slower the slicing plays against the scroll.
 *   runway  the stretch of scroll the figure stays pinned for, in the screen's height (svh): 130 is 1.3 screens
 *   done    how far along it the opening is complete (--p reaches 1), and where a link to #craft lands; it rests open, still
 *           centred, for the rest of it
 *   glide   how long the guide button's glide down through the opening takes over it, in milliseconds: slow enough to watch
 *           it. Every other glide (the nav's, the footer's, anything going up) keeps the browser's own pace
 */
export const CRAFT_RUNWAY = 130;
export const craftPin = { runway: CRAFT_RUNWAY, done: 0.8, glide: 2600 } as const;

/** The canvas's height over its width */
const ASPECT = 8 / 5;

const round = (n: number) => Math.round(n * 1e4) / 1e4;

/**
 * The same, as the custom properties the stylesheet positions everything with. Lengths are plain numbers in units of the
 * picture's width (the stylesheet multiplies them by --pop), so one size scales picture, lines and rings together.
 *   --edge                 the ball's right-hand edge: the picture stands with it on the figure's right edge
 *   --ball, --ball-y       the ball's width, and how far down the picture its middle is
 *   --cut-x, --cut-y       the seam and the neck: with the ball, the piece that comes away, and the point it turns on
 *   --{part}-x, --{part}-y a part: where its ring sits
 *   --{part}-in            how much of the part's line lies over the pop, where the line is drawn dark instead of in the
 *                          flavour's colour: from the pop's own outline (above) to the part
 *   --t                    the flavour's colour, as on its tick in the flavour guide
 *   --lid-*, --ring-by, --line-from, --words-from
 *                          the opening (craftMotion, above); each callout's own --from and --span come from craftPartVars
 *   --runway, --done       the pinned stretch of scroll, in svh, and how far through it a link lands (craftPin, above)
 */
export function craftVars(): Record<`--${string}`, string | number> {
  const { ball, cut, core, shell, drizzle, outline } = craftPop;
  const y = (p: { y: number }) => p.y * ASPECT;
  return {
    '--edge': round(ball.x + ball.r),
    '--ball': round(2 * ball.r),
    '--ball-y': round(y(ball)),
    '--cut-x': round(cut.x),
    '--cut-y': round(y(cut)),
    '--core-x': round(core.x),
    '--core-y': round(y(core)),
    '--core-in': round(Math.max(0, core.x - outline.core)),
    '--shell-x': round(shell.x),
    '--shell-y': round(y(shell)),
    '--shell-in': round(Math.max(0, shell.x - outline.shell)),
    '--drizzle-x': round(drizzle.x),
    '--drizzle-y': round(y(drizzle)),
    '--drizzle-in': round(Math.max(0, (drizzle.y - outline.drizzle) * ASPECT)),
    '--t': flavourLooks.strawberry.tick,
    '--lid-until': craftMotion.lid.until,
    '--lid-solid': craftMotion.lid.solid,
    '--lid-gone': craftMotion.lid.gone,
    '--lid-x': craftMotion.lid.shift.x,
    '--lid-y': craftMotion.lid.shift.y,
    '--lid-turn': `${craftMotion.lid.turn}deg`,
    '--ring-by': craftMotion.ring,
    '--line-from': craftMotion.line,
    '--words-from': craftMotion.words,
    '--runway': craftPin.runway,
    '--done': craftPin.done,
  };
}

/** The stretch of --p one callout takes, as custom properties on its list item (0: Rolled, 1: Dipped, 2: Finished) */
export function craftPartVars(index: number): Record<`--${string}`, number> {
  const { from, span } = craftMotion.callouts[index];
  return { '--from': from, '--span': span };
}
