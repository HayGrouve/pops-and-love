import { expect, test } from '@playwright/test';
import { craftMotion, craftPop } from '../lib/craft';

/*
 * The craft pop's opening as numbers (lib/craft.ts), held against its geometry: nothing of a callout, ring, line or words, is
 * ever drawn on the lid. No browser needed; the formulas below are the ones "Craft" under Motion in app/globals.css draws with.
 * Everything is in the picture's width: x across, y down (the canvas is 1.6 widths tall).
 */
test.skip(({ browserName, isMobile }) => browserName !== 'chromium' || isMobile, 'pure arithmetic: once is enough');

const TALL = 8 / 5;
const clamp = (value: number) => Math.min(1, Math.max(0, value));
const { ball, cut, core, shell, drizzle } = craftPop;
const { lid, callouts, line, words } = craftMotion;

/** The lid at rest: the ball's box left of the seam (and a pixel over it), its two outer corners rounded (--piece) */
const pivot = { x: cut.x, y: cut.y * TALL };
const reach = ball.r + 0.02;
const box = { left: ball.x - reach, right: cut.x + 0.005, top: ball.y * TALL - reach, bottom: cut.y * TALL };
const corner = reach * Math.min(1, (box.bottom - box.top) / (2 * reach)); // CSS scales radii that do not fit
function inPiece(x: number, y: number) {
  if (x < box.left || x > box.right || y < box.top || y > box.bottom) return false;
  if (x < box.left + corner && y < box.top + corner) return Math.hypot(x - box.left - corner, y - box.top - corner) <= corner;
  if (x < box.left + corner && y > box.bottom - corner) return Math.hypot(x - box.left - corner, y - box.bottom + corner) <= corner;
  return true;
}

/** The lid at --p: how far it has swung (eased), how solid it is, and whether it lies over a point */
function lidAt(p: number) {
  const share = clamp(p / lid.until); // --lid
  const swing = share ** 3 * (share * (6 * share - 15) + 10); // --swing
  const opacity = clamp((lid.gone - share) / (lid.gone - lid.solid));
  const angle = (-lid.turn * swing * Math.PI) / 180; // back from the screen to the lid at rest
  const covers = (x: number, y: number) => {
    const dx = x - pivot.x - lid.shift.x * swing;
    const dy = y - pivot.y - lid.shift.y * swing;
    return inPiece(pivot.x + dx * Math.cos(angle) - dy * Math.sin(angle), pivot.y + dx * Math.sin(angle) + dy * Math.cos(angle));
  };
  return { swing, opacity, covers };
}

/** Each callout: its part, the way its line runs from there, and the longest that line gets in any layout */
const RING = 0.02; // the ring's radius with its rim, on the smallest picture
const parts = [
  { name: 'Rolled', at: { x: core.x, y: core.y * TALL }, towards: [-1, 0], length: 0.83 },
  { name: 'Dipped', at: { x: shell.x, y: shell.y * TALL }, towards: [-1, 0], length: 0.68 },
  { name: 'Finished', at: { x: drizzle.x, y: drizzle.y * TALL }, towards: [0, -1], length: 0.35 },
] as const;

test('nothing of a callout is ever drawn on the lid', () => {
  const drawnOnLid: string[] = [];
  for (let step = 0; step <= 2000; step++) {
    const p = step / 2000;
    const { opacity, covers } = lidAt(p);
    if (opacity === 0) continue; // the lid has gone
    parts.forEach((part, index) => {
      const { from, span } = callouts[index];
      const q = clamp((p - from) / span);
      if (q === 0) return; // not begun
      const at = `${part.name} at p ${p}`;
      // its ring, all the way round
      for (let turn = 0; turn < 8; turn++) {
        const a = (turn * Math.PI) / 4;
        if (covers(part.at.x + RING * Math.cos(a), part.at.y + RING * Math.sin(a))) drawnOnLid.push(`${at}: ring`);
      }
      // its line, as far as it has been drawn
      const drawn = clamp((q - line) / (1 - line)) * part.length;
      for (let along = RING; along <= drawn; along += 0.004) {
        if (covers(part.at.x + part.towards[0] * along, part.at.y + part.towards[1] * along)) {
          drawnOnLid.push(`${at}: line`);
          break;
        }
      }
      // its words stand where the lid passes: they wait until it has gone altogether
      if (q > words) drawnOnLid.push(`${at}: words`);
    });
  }
  expect(drawnOnLid).toEqual([]);
});

test('the lid waits for nothing but the scroll, and Rolled for the lid to clear the core', () => {
  // closed at 0: over the core and the shell, fully solid
  const closed = lidAt(0);
  expect(closed.opacity).toBe(1);
  expect(closed.covers(core.x, core.y * TALL)).toBe(true);
  expect(closed.covers(shell.x, shell.y * TALL)).toBe(true);
  // Rolled begins during the lid's swing (that is what makes room for a slow lid), with the core already uncovered
  expect(callouts[0].from).toBeLessThan(lid.until);
  expect(lidAt(callouts[0].from).covers(core.x, core.y * TALL)).toBe(false);
  // by the time the lid has swung all the way it has faded out, and the callouts come in the order of the work, done by 1
  expect(lid.gone).toBeLessThanOrEqual(1);
  expect(lidAt(lid.until).opacity).toBe(0);
  for (let index = 1; index < callouts.length; index++) expect(callouts[index].from).toBeGreaterThan(callouts[index - 1].from);
  for (const { from, span } of callouts) expect(from + span).toBeLessThanOrEqual(1);
});
