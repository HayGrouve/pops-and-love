# The box shows one look; the menu carries the shape

Status: superseded by [0002](0002-the-finished-box-shows-each-pops-shape.md) for "Your box"; the filling box keeps the one look.

Pops come in three pop shapes, the round cake pop, the disc and the cakesicle (#54), but the box picture in Create your box draws
every pop the same: the round pop at the old Classic size, in its flavour's colour, in every slot, on both steps (#52). The shape
is shown where it can be shown truthfully: in the menu beside the box, where an open flavour lines its three shapes up to scale
(#51; built in #58 slice 3), and in the words (the picture's screen-reader label, the counts, the box summary). A pop's shape also
sets its size, but the box is seen from straight above, where a bigger ball would read as a big round pop and a cakesicle is not
one; drawing sizes without the shapes would tell the visitor something untrue, and drawing each shape in the box would need a new
picture set per box size for a view where a disc or a cakesicle barely reads. So the Mini rim, the Large cast and the per-size
motion of the pop sizes go, and nobody should "fix" the box by giving it per-shape pictures.

## Consequences

- The box picture (components/BoxPicture.tsx) takes one layer set for every pop; its pop shape only reaches the DOM as data.
- If the owner wants a hint in the box after all, the cheapest truthful one is a small shape mark on a slot when it is hovered or
  focused (#52), not a different pop picture.
