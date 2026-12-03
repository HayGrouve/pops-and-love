# Taking in the owners' photographs

1. Put the original files in `scripts/photos/drop/`. Git ignores that folder: the originals can hold the place they were taken.
2. Rename them (below).
3. `pnpm photos --check` says what is wrong and writes nothing.
4. `pnpm photos` writes the web versions to `public/img/photo-*` and lists them in `lib/photo-manifest.json`. Commit both.
5. Look at every picture it wrote, and compare its colours with the original.

## Names

Small letters, words joined by `-`, a number at the end (`1`, not `01`). `1` is the best photo of that thing.

| What | Name | Example |
| --- | --- | --- |
| One flavour | `flavour-<flavour>-<number>` | `flavour-lemon-1.jpg` |
| One flavour in a shape | `flavour-<flavour>-<shape>-<number>` | `flavour-lemon-disc-1.jpg` |
| A shape, any flavour | `shape-<shape>-<number>` | `shape-cakesicle-1.jpg` |
| The three shapes side by side | `shapes-<number>` | `shapes-1.jpg` |
| Cut open | `cut-<flavour>-<number>` or `cut-<flavour>-<shape>-<number>` | `cut-raspberry-1.jpg` |
| A filled box | `box-<how many pops>-<number>` | `box-12-1.jpg` |
| The big first picture | `hero-<number>` | `hero-1.jpg` |
| Making them | `process-<step>-<number>` | `process-dipped-1.jpg` |

Flavours: `raspberry` `blueberry` `caramel` `strawberry` `vanilla` `lemon`.
Shapes: `cakepop` `disc` `cakesicle` (no shape in the name means a cake pop).
Steps: `rolled` `dipped` `finished`.
Boxes: the sizes the site can draw, `6` to `24`, even numbers.

## What is checked

- **Size.** The shorter side must be at least 1200 px, 1600 px for a box, 1800 px for the hero. A smaller photo is refused.
- **Which way up.** Photos are turned upright. One pop on its stick should be taller than wide; if not, you get a warning.
- **Colour.** Every photo becomes sRGB. Print files (CMYK) are refused.
- **Format.** JPEG, PNG, WebP, TIFF or AVIF, and the file must really be what its ending says. Every file is read to the end: a damaged one
  is refused, and the rest go on.
- **See-through parts** take the page's colour, with a warning.
- **iPhone.** HEIC has to be exported as JPEG first.
- **Metadata.** All of it is removed, the location too. The script reads each written file back to be sure.

A photo already on the site stays until a new one with the same name replaces it. To take one off:
`pnpm photos --remove flavour-lemon-1`.

The site never shows a photo by itself: a page has to use it (`lib/photos.ts`), with its alt text in the dictionaries.
