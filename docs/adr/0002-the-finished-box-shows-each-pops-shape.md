# The finished box shows each pop's shape

Supersedes [0001](0001-the-box-shows-one-look-the-menu-carries-the-shape.md).

On "Your box", the box picture draws every pop as its pop shape: a cake pop as the round pop in its hole, as before; a disc or a
cakesicle as its head from the menu's lineup (lib/shape-art.ts), lying face up over its hole, without its stick and without the
hole's lip over it. While filling, the box keeps the one round look of 0001: the slot taps, the drop and lift and the strip's small
copy are all built round it, and the menu beside the box already shows the shapes to scale.

0001 held that a top view can't show a disc or a cakesicle truthfully. The user decided that the finished box should show what is
in it after all: seeing two cakesicles drawn as round pops at the moment of sending reads as a mistake. A disc and a cakesicle seen
from straight above, lying flat, look as they do front-on, so the menu's pictures serve without new art.

## Consequences

- The shapes are fitted to the slots, not drawn to scale: a disc is 0.94 and a cakesicle 0.86 of the distance between the closest
  two slot centres (components/BoxPicture.tsx `SHAPE_FIT`), so a disc never meets its neighbour, nor two cakesicles in a honeycomb
  box. A disc reads a little larger than a cake pop, a cakesicle taller and narrower, which is the order of their real sizes.
- A flat shape carries the same `boxpic__pop` class, data-slot, data-flavour and data-pop-shape as a round pop, so tests and
  motion find every pop the same way.
- If the owners' photographs of real boxes show the pops another way (standing, or in a different tray), redraw the shapes for
  "Your box" from those, not the filling box.
