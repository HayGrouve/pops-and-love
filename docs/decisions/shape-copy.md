# Shape copy: every line that names a pop shape

Draft answer to #56 "What does every line that names a shape say, in English and Bulgarian?". It builds on #54 (names, genders,
glossary), #55 (ids, saved boxes: Mini and Large dropped with the off-the-menu note), #53 (prices; the empty box quotes the cake
pop's range) and #52 (the box picture shows one round pop; its label names each pop's shape). Read from `main` at 689721c
(`dictionaries/en.ts`, `dictionaries/bg.ts`, `dictionaries/types.ts`, `lib/box-text.ts`, and the components that render them).

## What is fixed

| Shape (small → large) | id (#55) | en label | en 1 / 2+ | bg label | bg 1 / 2+ | bg gender |
|---|---|---|---|---|---|---|
| round | `cakepop` | Cake pop | cake pop / cake pops | Кейк поп | кейк поп / кейк попс | m |
| disc | `disc` | Disc | disc / discs | Близалка | близалка / близалки | f |
| cakesicle | `cakesicle` | Cakesicle | cakesicle / cakesicles | Ескимо | ескимо / ескимота | n |

Fill and Mix default to Cake pop, and the empty box quotes the cake pop's range. Bulgarian is informal „ти“, sentence case.

## How the code counts, and what that means for Bulgarian

- Every count is written in **digits** (`{count}`, `{n}`), never as a word, so „един/една/едно“ and „два/две“ never come out of a
  template. The only spelled-out „един“ in the box copy is the generic „Извади един кейк поп“ in the box-full note, which doesn't
  count a shape (see C).
- `sizeWord(size, count)` picks `one` for exactly 1 and `many` for everything else, 0 included (`noneInBox` asks for the plural on
  purpose). Boxes hold at most 24, so the only counts that end in 1 are 1 and 21. Bulgarian takes the plural after 21 („21 близалки“,
  „21 ескимота“, „21 кейк попс“), so the 1-vs-rest rule is right for all three genders, and English "21 discs" is right too.
- Masculine nouns in Bulgarian take a count form after a number („2 стола“). #54 settled „2 кейк попс“, the borrowed English
  plural the site already prints after numbers („8 кейк попс“, „от 6 до 24 кейк попс“), so there is no „кейк попа“. Близалки and
  ескимота have no separate count form.
- With nouns in place of adjectives, the plain count templates (`{count} {shape}`) need no agreement at all. Agreement only matters
  where another word points at a single pop: „Последният/Последната/Последното е…“, „последния … който / последната … която /
  последното … което“, „единствения/единствената/единственото“. Those three templates become a **per-shape form**
  (`Record<PopShape, string>`). English gets the same record so the type stays shared.
- Preposition „с“ becomes „със“ before с/з. None of the three names starts with one (с кейк поп, с близалка, с ескимо), so a plain
  „с“ is right. A fourth shape starting with с/з would need „със“.
- English templates that write "a" before a flavour ("a Lemon disc") rely on all six flavour names starting with a consonant. They
  all do. A future vowel-initial flavour would need "an".

## A. Strings that name a pop size today: before → after

The proposed key renames follow #55 (code and dictionary use the same words); the build can pick other key names. `{shape}` is the
new placeholder (today `{size}`), filled from `popShapes[shape].one` or `.many` exactly as `sizeWord` does today.

| # | Key (proposed new key) | Where it shows | Current en | New en | Current bg | New bg | Note |
|---|---|---|---|---|---|---|---|
| 1 | `popSizes.mini` | size row, Fill-and-mix radio | Mini / Mini / Mini | *(removed)* | Мини / мини / мини | *(removed)* | Mini is no longer made (#53, #55). |
| 2 | `popSizes.classic` → `popShapes.cakepop` | size row, radio, every count | Classic / Classic / Classic | Cake pop / cake pop / cake pops | Класически / класически / класически | Кейк поп / кейк поп / кейк попс | label / one / many. en gets a real plural now (today en keeps the names unchanged: "2 Large"). |
| 3 | `popSizes.large` | size row, radio | Large / Large / Large | *(removed)* | Голям / голям / големи | *(removed)* | Not mapped to cakesicle (#55). |
| 4 | `popShapes.disc` *(new)* | size row, radio, every count | — | Disc / disc / discs | — | Близалка / близалка / близалки | |
| 5 | `popShapes.cakesicle` *(new)* | size row, radio, every count | — | Cakesicle / cakesicle / cakesicles | — | Ескимо / ескимо / ескимота | |
| 6 | `inClassic` → `inShape` | tally under an empty box | `{price} in Classic` → "€15.00–17.40 in Classic" | `{price} with {shape}` → "€15.00–17.40 with cake pops" | `{price} в класически размер` | `{price} с {shape}` → „15,00–17,40 € с кейк попс“ | Structure: `{shape}` is the default shape's `many` form, passed by `tallyParts`, so the line follows the range's shape if the default ever changes. "with" over "in": "in cake pops" reads like a currency. |
| 7 | `sizesGroup` → `shapesGroup` | aria-label of a flavour's open rows | `{flavour} sizes` | `{flavour} shapes` | `Размери – {flavour}` | `Форми – {flavour}` | |
| 8 | `sizeCount` → `shapeCount` | collapsed flavour line, picture label, summary | `{count} {size}` → "2 Classic · 1 Large" | `{count} {shape}` → "2 cake pops · 1 cakesicle" | `{count} {size}` → „2 класически · 1 голям“ | `{count} {shape}` → „2 кейк попс · 1 ескимо“ | Template text unchanged apart from the placeholder; output changes through #2–5. |
| 9 | `flavourSizes` → `flavourShapes` | box picture label | `{flavour}: {sizes}` → "Raspberry: 1 Mini, 3 Classic" | `{flavour}: {shapes}` → "Raspberry: 3 cake pops, 1 disc" | `{flavour}: {sizes}` | `{flavour}: {shapes}` → „Малина: 3 кейк попс, 1 близалка“ | Placeholder rename only. |
| 10 | `label.pops` (+ `flavourJoin`, `label.empty`) | box picture's screen-reader label | "Box of 12. Raspberry: 3 Classic; Lemon: 2 Mini; 7 empty" | "Box of 12. Raspberry: 3 cake pops, 1 cakesicle; Lemon: 2 discs; 6 empty" | „Кутия с 12 броя. Малина: 3 класически; Лимон: 2 мини; 7 празни“ | „Кутия с 12 броя. Малина: 3 кейк попс, 1 ескимо; Лимон: 2 близалки; 6 празни“ | Templates unchanged (`{name}. {parts}`, `; `, `{n} empty` / `{n} празни`); output changes through #8–9. „празни“/„1 празно“ count slots (място, n), not pops, so they don't agree with a shape. |
| 11 | `summary.line` | one line per flavour in the box summary to the owners | `{flavour}: {sizes}` → "Raspberry: 1 Mini, 3 Classic" | `{flavour}: {shapes}` → "Raspberry: 3 cake pops, 1 disc" | `{flavour}: {sizes}` | `{flavour}: {shapes}` → „Малина: 3 кейк попс, 1 близалка“ | Placeholder rename only. Pops are listed small → large: cake pop, disc, cakesicle. |
| 12 | `add` | + button's aria-label | `Add a {size} {flavour}` → "Add a Classic Raspberry" | `Add a {flavour} {shape}` → "Add a Raspberry disc" | `Добави {size} кейк поп {flavour}` → „Добави голям кейк поп Малина“ | `Добави {shape} {flavour}` → „Добави близалка Малина“ | en word order changes (flavour now modifies the noun). bg: the adjective and the fixed „кейк поп“ go; the shape noun takes their place (`one` form). No agreeing word left. |
| 13 | `takeOut` | − button's aria-label | `Take out a {size} {flavour}` | `Take out a {flavour} {shape}` → "Take out a Raspberry disc" | `Извади {size} кейк поп {flavour}` | `Извади {shape} {flavour}` → „Извади ескимо Малина“ | Same as #12. |
| 14 | `shortcuts.fillLast` | the Fill chooser's line (labels its group) | `Fill the last {n} with {size}` → "Fill the last 5 with Classic" | `Fill the last {n} with {shape}` → "Fill the last 5 with discs" | `Напълни последните {n} с {size}` → „… с класически“ | `Напълни последните {n} с {shape}` → „Напълни последните 5 с близалки“ | `many` form. „последните“ (plural) counts slots and has no gender. |
| 15 | `shortcuts.fillLastOne` | the same line, one slot left | `Fill the last one with {size}` | `Fill the last one with a {shape}` → "Fill the last one with a cakesicle" | `Напълни последното място с {size}` | `Напълни последното място с {shape}` → „… с ескимо“ | en gains "a" (all three names start with a consonant). bg: „последното място“ is the slot, neuter whatever the shape. |
| 16 | `shortcuts.size` → `shortcuts.shape` | legend over the Cake pop / Disc / Cakesicle radios | `Fill and mix with` | `Fill and mix with` *(unchanged)* | `Пълни и смесвай с размер` | `Пълни и смесвай с` | bg drops „размер“ (avoid "size" for the shape, #54); the radios finish the phrase („… с Кейк поп“). Flagged. |
| 17 | `live.inBox` | #box-live after + or − | `{flavour}: {count} {size} in the box.` → "Raspberry: 2 Classic in the box." | `{flavour}: {count} {shape} in the box.` → "Raspberry: 2 discs in the box." | `{flavour}: {count} {size} в кутията.` | `{flavour}: {count} {shape} в кутията.` → „Малина: 1 близалка в кутията.“ | Placeholder rename only. |
| 18 | `live.noneInBox` | #box-live after the last one of a shape is taken out | `{flavour}: no {size} in the box.` | `{flavour}: no {shape} in the box.` → "Raspberry: no discs in the box." | `{flavour}: няма {size} в кутията.` | `{flavour}: няма {shape} в кутията.` → „Малина: няма ескимота в кутията.“ | `many` form (the code already passes 2). |
| 19 | `live.filled` | #box-live after Fill | `The last {n} are {flavour}, {size}.` → "The last 5 are Lemon, Classic." | `The last {n} are {flavour} {shape}.` → "The last 5 are Lemon cakesicles." | `Последните {n} са {flavour}, {size}.` | `Последните {n} са {shape} {flavour}.` → „Последните 5 са близалки Лимон.“ | Comma dropped, noun after the flavour (en) / before it (bg, as in #12). Plural: no gender. |
| 20 | `live.filledOne` | #box-live after Fill or Mix with one slot left | `The last one is {flavour}, {size}.` | **per shape**: cakepop `The last one is a {flavour} cake pop.` · disc `The last one is a {flavour} disc.` · cakesicle `The last one is a {flavour} cakesicle.` | `Последният е {flavour}, {size}.` (masculine, for кейк поп) | **per shape**: cakepop `Последният е кейк поп {flavour}.` · disc `Последната е близалка {flavour}.` · cakesicle `Последното е ескимо {flavour}.` | **Structure change**: `string` → `Record<PopShape, string>`; `lastOne()` picks `filledOne[pop.shape]`; no `{shape}` placeholder. |
| 21 | `live.mixed` | #box-live after Mix | `The last {n} are mixed evenly, all {size}.` | `The last {n} are mixed evenly, all {shape}.` → "…, all cake pops." | `Последните {n} са смесени поравно, всички {size}.` | `Последните {n} са смесени поравно, всички {shape}.` → „…, всички ескимота.“ | `many` form; plural, no gender. |
| 22 | `live.sizeDownOne` | #box-live when a smaller box takes out exactly one pop | `A box of {size} holds {size}, so your newest pop came out: {flavour}, {pop}.` | **per shape**: `A box of {size} holds {size}, so your newest pop, a {flavour} cake pop, came out.` · `…, a {flavour} disc, came out.` · `…, a {flavour} cakesicle, came out.` | `В кутия с {size} броя влизат {size}, затова извадихме последния, който добави: {flavour}, {pop}.` | **per shape**: `В кутия с {size} броя влизат {size}, затова извадихме последния кейк поп, който добави: {flavour}.` · `… последната близалка, която добави: {flavour}.` · `… последното ескимо, което добави: {flavour}.` | **Structure change**: `string` → `Record<PopShape, string>`, `{pop}` placeholder dropped; `sizeDownMessage` picks by the removed pop's shape. (`{size}` here is the box size and stays.) |
| 23 | `offMenu.sizes` | restored line when a saved box held Mini or Large pops | `Some pop sizes aren’t on the menu any more, so those pops came out of your box.` | `The Mini and Large sizes aren’t on the menu any more, so those pops came out of your box.` | `Някои размери вече не са в менюто, затова извадихме тези кейк попс от кутията ти.` | `Размерите „Мини“ и „Голям“ вече не са в менюто, затова извадихме тези кейк попс от кутията ти.` | Names the two old labels the visitor actually picked, in the words they saw, so they know what went. `droppedSizes` is a boolean, so the line names both even if the box held only one of them; still true. "sizes" is right here: they were sizes. Lives about 24 h after the release (saved boxes expire). |
| 24 | `sizesLine` | before hydration and without scripts | `A box holds any even number of cake pops from 6 to 24, in any mix of flavours and sizes.` | `A box holds any even number of pops from 6 to 24, in any mix of flavours and shapes.` | `В една кутия събираш от 6 до 24 кейк попс (четен брой), с каквито искаш вкусове и размери.` | `В една кутия събираш четен брой от 6 до 24, с каквито искаш вкусове и форми.` | "sizes" here meant pop sizes. "cake pops in any mix of shapes" would contradict "cake pop = the round one", so en says "pops" and bg drops the noun. Flagged. Keep the ` ` before 24. |
| 25 | `how.stepsBox[0].body` | How to order, step 1, once the builder shows | `Choose 6 to 24 cake pops in any mix of flavours and sizes. You see the price as you go.` | `Choose 6 to 24 pops in any mix of flavours and shapes. You see the price as you go.` | `Избери от 6 до 24 кейк попс с каквито искаш вкусове и размери. Цената виждаш, докато избираш.` | `Избери от 6 до 24 броя с каквито искаш вкусове и форми. Цената виждаш, докато избираш.` | Same reason as #24. Flagged (keeping „кейк попс“ is the other option, as a marketing line). |
| 26 | `privacy.box.storage.item.body` (pops-box) | privacy notice, once the builder shows | `…its size and the flavour and size of each pop in it…` | `…its size and the flavour and shape of each pop in it…` | `…размерът ѝ и вкусът и размерът на всеки кейк поп в нея…` | `…размерът ѝ и вкусът и формата на всичко в нея…` | Rest of the paragraph unchanged. A privacy text change should bump `CONTENT_UPDATED.privacy` in `lib/site.ts`. Flagged. |

## B. lib/box-text.ts: what changes in each function

| Function | Today | After | Code change |
|---|---|---|---|
| `popSizeName` → `popShapeName` | "Classic", „Голям“ | "Cake pop", „Близалка“ | Rename only (`popShapes[shape].label`). |
| `sizeWord` → `shapeWord` | "Large", „голям“ / „големи“ | "disc" / "discs", „ескимо“ / „ескимота“ | Rename only; still 1 → `one`, else `many`. |
| `sizeCount` → `shapeCount` | "2 Classic", „1 голям“ | "2 cake pops", „1 близалка“ | Rename only. |
| `flavourParts` | "Raspberry: 1 Mini, 3 Classic" | "Raspberry: 3 cake pops, 1 disc" | Iterate `popShapes` (cake pop, disc, cakesicle). |
| `flavourButtonName` | "Raspberry, 3 in the box" | unchanged | Sums over `popShapes`; no shape word. |
| `sizeCountLine` → `shapeCountLine` | "2 Classic · 1 Large" | "2 cake pops · 1 cakesicle", „2 кейк попс · 1 ескимо“ | Rename only. |
| `sizesGroupLabel` → `shapesGroupLabel` | "Raspberry sizes" | "Raspberry shapes", „Форми – Малина“ | Rename only. |
| `addLabel` / `takeOutLabel` | "Add a Classic Raspberry", „Добави голям кейк поп Малина“ | "Add a Raspberry disc", „Добави близалка Малина“ | None beyond renames: `fill` takes placeholders in any order. |
| `boxLabel` | "Box of 12. Raspberry: 3 Classic; Lemon: 2 Mini; 7 empty" | "Box of 12. Raspberry: 3 cake pops, 1 cakesicle; Lemon: 2 discs; 6 empty" | None (through `flavourParts`). |
| `tally` / `tallyParts` (empty box) | "€15.00–17.40 in Classic" | "€15.00–17.40 with cake pops", „15,00–17,40 € с кейк попс“ | Fill `{shape}` with the default shape's `many` form; `classicBoxRange` → the cake pop range (#54 glossary "Cake pop range"). |
| `fillLastLabel` | "Fill the last 5 with Classic" | "Fill the last 5 with discs", "Fill the last one with a disc" | Rename only. |
| `popMessage` | "Raspberry: 2 Classic in the box. …" | "Raspberry: 2 discs in the box. …" | Rename only. |
| `lastOne` (used by Fill and Mix) | "The last one is Lemon, Classic." / „Последният е Лимон, класически.“ | "The last one is a Lemon disc." / „Последната е близалка Лимон.“ | **Per-shape**: `t.box.live.filledOne[pop.shape]`, filled with `{flavour}` only. |
| `fillRestMessage` | "The last 5 are Lemon, Classic. …" | "The last 5 are Lemon discs. …" | None beyond renames. |
| `mixRestMessage` | "The last 5 are mixed evenly, all Classic. …" | "…, all cake pops. …" | None beyond renames. |
| `sizeDownMessage` (one pop) | "… came out: Lemon, Classic." | "…, so your newest pop, a Lemon disc, came out." / „… извадихме последната близалка, която добави: Лимон.“ | **Per-shape**: `t.box.live.sizeDownOne[pop.shape]`, `{pop}` gone. |
| `clearNote` (one pop) | "Your box is empty: the only pop came out." | see C2 | **Per-shape** only if C2 is taken: read the one pop's shape from `before`. |
| `sizeDownNote` | "1 pop came out", „Извадихме 1 кейк поп“ | see C3 | None. |
| `boxFullNote` / `boxFullMessage` | "Take a pop out…", „Извади един кейк поп…“ | see C4 | None. |
| `boxSummary` | "Box of 12 cake pops" / "Raspberry: 1 Mini, 3 Classic" | "Raspberry: 3 cake pops, 1 disc" (and C1) | None beyond renames. |
| `offMenuLine` | flavours only | unchanged | The size note (#23) is chosen in `components/BoxBuilder.tsx`, not here. |

## C. Generic „кейк поп“ in Bulgarian that will now read as the round shape

English uses the neutral "pop" for any pop; Bulgarian used „кейк поп“, which is now the round shape's name. #54 keeps marketing
lines, but where the pop in question may be a disc or a cakesicle, these read as if only round pops were meant. English needs no
change in this group except C1. Each is a recommendation; leaving them as they are is the fallback.

| # | Key | Current en | New en | Current bg | New bg | Note |
|---|---|---|---|---|---|---|
| C1 | `summary.size` (box summary, line 1) | `Box of {size} cake pops` | `Box of {size}` | `Кутия с {size} броя кейк попс` | `Кутия с {size} броя` | The owners would read "Box of 12 cake pops" and then "Lemon: 2 discs". Same words as the slider (`sizeName`). |
| C2 | `live.clearedOne` (#box-live after Clear with one pop in) | `Your box is empty: the only pop came out.` | unchanged ×3 (same string for every shape) | `Кутията е празна – извадихме единствения кейк поп.` | **per shape**: `… извадихме единствения кейк поп.` · `… извадихме единствената близалка.` · `… извадихме единственото ескимо.` | **Structure change** to `Record<PopShape, string>`. Neutral alternative with no code change: `Кутията е празна.` |
| C3 | `live.sizeDownNote` (undo note under the slider) | `1 pop came out` / `{n} pops came out` | unchanged | `Извадихме 1 кейк поп` / `Извадихме {n} кейк попс` | `Извадихме 1 брой` / `Извадихме {n} броя` | „брой/броя“ is the site's own neutral count word („Кутия с 12 броя“). Flagged. |
| C4 | `boxFull.said`, `boxFull.last` (box-full note, #box-live) | `…Take a pop out to make room…` | unchanged | `Кутията е пълна. Извади един кейк поп, за да освободиш място[, или я направи с {size} броя].` | `Кутията е пълна. Извади един, за да освободиш място[, или я направи с {size} броя].` | „един“ alone, masculine, as the generic "one (of them)". Flagged. |

Left as they are (round pops, or marketing lines #54 keeps): `meta.*`, `hero.*`, `flavours.items.*.alt` („малинов кейк поп“, the
photos are round pops), `craft.alt`, `how.alt`, `privacy.sections` (`Pops and Love прави кейк попс на ръка`), `privacy.meta.title`.

## D. Checked and unchanged

These name no pop size and stay as they are: `sampleMark.price` / `.total` ("sample price", "includes sample prices"; the marker
now shows beside the disc and cakesicle prices, #53), `sample`, `live.sampleSuffix`, `summary.sampleNote`, `priceNote.*`,
`sizeName` and `sizeLabel` (box size), `steps.*`, `tally.*`, `toGo*`, `flavourInBox`, `label.empty` / `emptyOne` (slots),
`live.sizeDown` (plural: „последните {n}, които добави“, no gender), `live.cleared`, `live.soFar` / `full` / `nowFull` / `nowEmpty` /
`nowSize`, `boxFull.offer` / `button`, `restored`, `offMenu.one` / `many` / `names` (flavours), `shortcuts.fillRest` / `mixRest` /
`mixRestName` / `clear`.

JSON-LD (`components/JsonLd.tsx`, `lib/seo.ts`): each flavour's MenuItem carries one Offer with the Classic price and **no text**,
so nothing visible to search engines says "Classic". The Offer keeps the round cake pop's price (€2.90 / €2.50, owner prices,
#53); only code names change (`classicPrices` → e.g. `cakePopPrices`) and the comments. No copy change.

Code comments and JSDoc that say Mini/Classic/Large (`dictionaries/types.ts` on `popSizes`, `sizeCount`, `add`, `label`,
`live.inBox`, `shortcuts`; the header of `lib/box-text.ts`; `lib/prices.ts`; `components/box/parts.tsx` "Classic, 2 of 3") follow
the build, as do the tests that assert these strings (`tests/logic/box-text.spec.ts` most of all).

## E. Every Bulgarian count, rendered

`shapeCount` (collapsed line, picture label, summary, `live.inBox`):

| Shape | 1 | 2 | 5 | 21 |
|---|---|---|---|---|
| Кейк поп (m) | 1 кейк поп | 2 кейк попс | 5 кейк попс | 21 кейк попс |
| Близалка (f) | 1 близалка | 2 близалки | 5 близалки | 21 близалки |
| Ескимо (n) | 1 ескимо | 2 ескимота | 5 ескимота | 21 ескимота |
| en | 1 cake pop / 1 disc / 1 cakesicle | 2 cake pops / 2 discs / 2 cakesicles | 5 … | 21 … |

The other plural templates for each shape (`many` form):

| Template | Кейк поп | Близалка | Ескимо |
|---|---|---|---|
| `inShape` (only the default shape) | 15,00–17,40 € с кейк попс | — | — |
| `fillLast` (n = 5) | Напълни последните 5 с кейк попс | … с близалки | … с ескимота |
| `noneInBox` | Малина: няма кейк попс в кутията. | Малина: няма близалки в кутията. | Малина: няма ескимота в кутията. |
| `filled` (n = 5) | Последните 5 са кейк попс Лимон. | Последните 5 са близалки Лимон. | Последните 5 са ескимота Лимон. |
| `mixed` (n = 5) | …, всички кейк попс. | …, всички близалки. | …, всички ескимота. |

The singular templates (`one` form, and the per-shape forms):

| Template | Кейк поп (m) | Близалка (f) | Ескимо (n) |
|---|---|---|---|
| `add` | Добави кейк поп Малина | Добави близалка Малина | Добави ескимо Малина |
| `takeOut` | Извади кейк поп Малина | Извади близалка Малина | Извади ескимо Малина |
| `fillLastOne` | Напълни последното място с кейк поп | … с близалка | … с ескимо |
| `filledOne` | Последният е кейк поп Лимон. | Последната е близалка Лимон. | Последното е ескимо Лимон. |
| `sizeDownOne` | … извадихме последния кейк поп, който добави: Лимон. | … извадихме последната близалка, която добави: Лимон. | … извадихме последното ескимо, което добави: Лимон. |
| `clearedOne` (C2) | … извадихме единствения кейк поп. | … извадихме единствената близалка. | … извадихме единственото ескимо. |

Articles: „последния“ / „единствения“ take the short masculine article (object); „Последният“ the full one (subject).

## Flagged for a native speaker

1. **„кейк попс“ after numbers** („2 кейк попс“) instead of the count form „2 кейк попа“. #54 settled it and the site already
   writes it; only noting that it is the borrowed plural, not the Bulgarian count form.
2. **Noun before the flavour**: „Добави близалка Малина“, „Последните 5 са близалки Лимон“, „Последната е близалка Лимон“. It
   follows today's „кейк поп Малина“; the longer „близалка с вкус Малина“ is the alternative if the bare name reads oddly.
3. **The legend „Пълни и смесвай с“** ending on a preposition, finished by the radio label („Кейк поп“, capitalised). Alternative:
   „Форма за пълнене и смесване“.
4. **„Форми“ for shapes** (#7 „Форми – Малина“, #24–26 „вкусове и форми“, „вкусът и формата“). „Вид“ is the other candidate.
5. **#20 / #22 per-shape forms**: „Последната е близалка Лимон.“; „извадихме последната близалка, която добави: Лимон.“ A neutral
   „извадихме последното, което добави: близалка Лимон“ would avoid the three forms, if it reads naturally.
6. **#23** „Размерите „Мини“ и „Голям“ вече не са в менюто…“: nested „“ inside a sentence, and naming both sizes when the box may
   have held one.
7. **#24 / #25 without „кейк попс“**: „В една кутия събираш четен брой от 6 до 24…“, „Избери от 6 до 24 броя…“. Or keep „кейк попс“
   there as marketing lines.
8. **#26** „вкусът и формата на всичко в нея“ in the privacy notice.
9. **C3** „Извадихме 1 брой“ / „Извадихме {n} броя“, and **C4** „Извади един, за да освободиш място“.
10. **en "with cake pops"** for the empty range (#6), over "in cake pops".

## Count

26 strings in A (5 shape-word entries, each with label / one / many, and 21 templates or lines), 4 in C (C4 is two keys:
`boxFull.said` and `boxFull.last`), each with its en and bg: **30 rows**, 31 dictionary keys. Of these, 3 change structure to a
per-shape form (`live.filledOne`, `live.sizeDownOne`, and `live.clearedOne` if C2 is taken), 1 gains a placeholder the code must
fill (`inShape`), and 2 are removed (`popSizes.mini`, `popSizes.large`).
