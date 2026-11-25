# Photo-real pictures of a 6, 12 and 24 box filled with any mix of flavours

Research for [#22](https://github.com/HayGrouve/pops-and-love/issues/22), part of the "Create your box" map ([#20](https://github.com/HayGrouve/pops-and-love/issues/20)). It feeds the prototype ticket [#26](https://github.com/HayGrouve/pops-and-love/issues/26). Researched 2026-11-25 against `origin/main` at 43063d2 and `origin/feat/hero-smooth` at c539b09 (PR #19, still open).

Claims are tied to sources in square brackets, listed at the end. **[repo]** means read in this repository. **[measured]** means I ran it, with the command described. **[geometry]** means it follows from the camera set-up, not from a source.

## Answer in one paragraph

Pre-rendering whole boxes can't work: a 24-box has 118,755 different flavour mixes, even ignoring order. So every method except real-time 3D comes down to the same thing: a picture of the **empty box** (the "plate"), plus **one picture of a pop per flavour per slot**, stacked in the browser. Shoot the box **from straight above, or tilted up to about 20°**, and that gets cheap. A ball seen with a long lens is always a round disc. Neighbouring balls don't overlap, and every slot sees the same light. So **one sprite per flavour** serves all 42 slots of all three boxes, and one soft shadow sprite goes under each. `scripts/hero-bouquet.mjs` on `feat/hero-smooth` already draws exactly that sprite: a smooth, speckled flavour ball at any size, with the guide's lighting and a soft shadow. **Recommended first prototype:** a top-down plate with layered `<img>` sprites drawn by that code. The plate is ideally the bakery's own empty box, photographed from above; failing that, a simple Blender model with CC0 card textures. **Runner-up:** Blender pre-rendered per-slot layers at a three-quarter angle (about 35–45°). It looks more "3D", but needs about 252 renders, per-row occlusion and a foreground wall layer, and about 10× the page weight. Real-time three.js gives up the photo look and adds 160–270 KB of gzipped JS. AI generation can't hold 6 flavours × 42 slots consistent.

## Why every method ends up as per-slot layers

The number of distinct fills of an n-slot box with 6 flavours, ignoring order, is C(n+5, 5) [geometry]:

| Box | Slots | Mixes (order ignored) | Fills (order kept) |
|---|---|---|---|
| 6 | 6 (2×3) | 462 | 6⁶ = 46,656 |
| 12 | 12 (3×4) | 6,188 | 6¹² ≈ 2.2 × 10⁹ |
| 24 | 24 (4×6) | 118,755 | 6²⁴ ≈ 4.7 × 10¹⁸ |

Rendering whole boxes, at build time or with AI, is out. So `sharp` at build time can only make the parts: the plates, the flavour sprites and the shadow. The assembly happens live in the browser, as absolutely positioned `<img>` layers over the plate, or drawn into a `<canvas>`. That is cheap and needs nothing new in the CSP (`img-src 'self' data: blob:` [repo: `next.config.ts`]). Real-time 3D is the only method that avoids layers, because it renders the whole scene every time.

Note: the ticket says "44 slot positions". 6 + 12 + 24 = **42**.

## Camera angle: straight top-down vs three-quarter

**Straight top-down or near-top-down (long lens, tilt θ ≤ ~20° from vertical)**

- **Balls are discs.** Under orthographic projection a sphere always projects to a circle, wherever it sits and whatever the tilt. A long lens comes close to that [geometry]. So the sprite is the same in every slot. Only the insert's holes (circles at θ = 0, ellipses when tilted) and the box walls change, and those live in the plate.
- **No ball-on-ball occlusion while p·cos θ ≥ 2r**, where p is the slot pitch and r the ball radius. Adjacent rows' ball centres sit p·cos θ apart on screen [geometry]. The largest safe tilt is θ = acos(2r/p):

  | Pitch p | Max tilt with no overlap |
  |---|---|
  | 2.1 r (pops nearly touching) | 18° |
  | 2.3 r | 30° |
  | 2.5 r | 37° |

  Up to that tilt, each pop is one independent layer.
- **Light and shadow.** With a distant key light (softbox, window), every slot sees the same light, so one shaded sprite per flavour fits all slots. Each pop's shadow on the insert has the same shape in every slot, so one soft shadow sprite (multiply) goes under each ball. Where pops nearly touch, a shadow spills onto the neighbour's rim. Stacked multiply layers handle that, because shadows only ever land on the plate, never on a ball, while balls don't overlap.

  `hero-bouquet.mjs` already does the per-ball shadow as "a soft disc, a little lower" at 0.7 strength [repo: `git show origin/feat/hero-smooth:scripts/hero-bouquet.mjs`, `render()`]. In the browser the same thing is either an `<img>` with `mix-blend-mode: multiply` or a CSS radial gradient.
- **Stacking order:** plate → shadows → balls → nothing on top. Empty slots are simply the plate showing through.
- **Sticks.** Pops standing upright in an insert hide their sticks from above. That is the cheapest case, and it is how real cake-pop boxes with a "removable insert with pre-cut holes" hold them [6]. Pops lying flat would show the stick. That is still one sprite per flavour, rotated per slot, but a 24-box gets long.
- **Speckle repetition.** 24 copies of one flavour would show the same speckle pattern. `hero-bouquet.mjs` scatters speckles from a seeded random per ball [repo], so baking 2–3 variants per flavour is trivial. Don't CSS-rotate a sprite to fake variety: that rotates its highlight too.
- **Lens.** Use a long lens or orthographic camera. With a wide lens, the outer slots show the balls slightly from the side, and one sprite no longer fits [geometry].

**Three-quarter (θ ≈ 35–60°)**

- Rows overlap (p·cos θ < 2r for usual pitches): each front ball hides the lower part of the one behind. The box's front wall and lid hide the front row. Each row sees the ball and the light from a different angle [geometry].
- That means a sprite per row (or per slot) per flavour. Balls are painted back to front, and the front wall is a separate foreground layer with alpha. The shadows a ball casts onto the ball behind it can't be baked into the plate, so they come per slot.
- Doable with layered images (DOM order gives the z-order), but realistically only from a 3D render. A photograph can't be cut into clean per-slot layers.
- **Payoff:** it reads more "3D" and "in-your-face", which is in the owner's brief [#20]. **Cost:** see option 3.

## The options

### 1. Composite per-slot pop sprites onto a box plate (sharp at build time, layered in the browser)

**Reusable in the repo:**

- `scripts/hero-bouquet.mjs` (on `feat/hero-smooth`, PR #19 open) [repo]:
  - `guideShade()` fits each flavour's colour and lighting from its guide pop as a degree-4 polynomial in the surface normal (u, v). That is "a smooth function of the surface's direction, so it fits a ball of any size". Drizzle and speckles are left out of the fit.
  - `speckleStamps()` cuts about 120 real speckles out of `design/assets/img/pop-flavour-source-crop.jpg` (Pexels 29130415, Pexels licence [repo: `design/assets/img/SOURCES.txt`]). `speckles()` scatters them, seeded and foreshortened towards the rim.
  - The ball loop in `render()` draws ball + speckles + soft shadow + edge darkening in linear light.

  Those three pieces, lifted into a `scripts/box-pops.mjs`, output exactly the per-flavour top-down sprite. The fitted lighting comes from a front view of the guide pop, so the box plate's key light should come from the same side as the guide's (upper left).
- `scripts/hero-flavours.mjs` (main) [repo]: the measure-and-recolour method, which reads a flavour's colour at each brightness from its guide pop. It suits recolouring a *photographed* pop, for example a real pop in a real box, into the six flavours. Its seed-and-watershed segmentation is not needed when pops don't overlap.
- Flavour guide images [repo: `public/img/`]:
  - `pop-flavour-*-cut.webp`: 700×900, ball radius about 164 px [measured].
  - `pop-06-flavour-*-400.webp`: 400×514.

  Front-view pops on sticks, with chocolate drizzle. Cropped to the ball, they work as top-down sprites as they stand (a ball is a disc from any side). But the drizzle reads as decoration, and the 164 px radius caps them at about 330 px across. The `hero-bouquet` renderer has no drizzle and no size cap.
- `lib/flavours.ts`: the six flavour ids and their tick colours [repo]. `dictionaries/*`: copy already says "boxes of 6, 12 or 24" [repo: `dictionaries/en.ts`].
- `scripts/order-row-flavours.mjs`: an optional local Real-ESRGAN sharpening pass (BSD-3) if a photographed plate is soft [repo].

**Weight:**

- Six flavour sprites cropped from the guide pops, as AVIF q60: **44 KB at 256 px**, 25 KB at 160 px, 59 KB at 400 px. WebP q80 is 52 / 29 / 69 KB [measured: sharp crop + circle mask of `pop-flavour-*-cut.webp`, summed over the six].
- With 3 speckle variants: about 130 KB at 256 px.
- Plate: one per box size, loaded on choice. At about 1200 px wide, expect roughly 60–120 KB AVIF. That is an estimate, by comparison with the 1200-wide hero at 70 KB AVIF [repo: `public/img/pop-10-hero-flavours-1200.avif`].
- Shadow: one tiny PNG, or a CSS gradient at 0 KB.
- **Total for one box: about 150–250 KB of images, 0 KB of JS libraries.**

**Live update:** instant. Adding a pop toggles one `<img>`'s `src` or visibility. "Drop into slot" motion is a CSS transform: scale from about 1.15 to 1, with the shadow tightening.

**Look:** as photo-real as the plate and the sprite. The sprite is the same rendering the hero uses in PR #19, so pops match the hero and the flavour guide. A top-down flat-lay is a standard food-photography view, but it reads flatter than three-quarter. Tilting up to the no-overlap limit (18–30°) brings back depth for free.

**Effort (rough):** sprites 0.5–1 day (lifting existing code). Plates 0.5 day if photographed, 1–2 days if modelled. Browser layering 0.5–1 day.

**Licensing:** inherits the guide's sources (Pexels licence: free, modification allowed, no attribution [7]) plus the plate's source.

### 2. Real-time 3D in the browser (three.js / React Three Fiber)

- **Bundle** [measured: esbuild `--bundle --minify`, gzip -9, three 0.187.0, @react-three/fiber 9.8.2, React 19.2]:
  - A minimal three.js scene (WebGLRenderer, MeshPhysicalMaterial sphere, lights, soft shadows, GLTFLoader): **158 KB gzip**, 625 KB minified.
  - The same through R3F: 326 KB gzip. React alone is 60 KB gzip and is already on the page, so R3F costs **about 266 KB gzip extra**. R3F pulls in all of three.
  - three 0.187 no longer ships prebuilt `.min.js` builds; it is bundled [measured: package contents].
- **Assets on top:**
  - A box `.glb` with textures (card textures: ambientCG Cardboard001–004 and Paper001–006, CC0 [9][10]).
  - An environment map for PBR. Poly Haven has 96 studio HDRIs under CC0 [8][11]. A small one, or three's procedural RoomEnvironment, keeps this down.
  - Speckle textures per flavour.
- **Phones:** `MeshPhysicalMaterial` "has a higher performance cost, per pixel, than other three.js materials … always specify an environment map" [12]. Constant rendering "drains batteries the most"; R3F's `frameloop="demand"` renders only on change, and the DPR can be lowered adaptively [13]. A box that changes on click is a good fit for on-demand rendering. The real cost is the JS download, parse and shader compile before the first frame (not measured here).
- **CSP** (`next.config.ts`: `script-src 'self' 'unsafe-inline'`, `worker-src 'self'`, `connect-src 'self'`, `img-src 'self' data: blob:`) [repo]:
  - A plain WebGL scene with `.gltf` + separate texture files from `/` works as is.
  - **Draco- or KTX2-compressed assets would break.** Both loaders spawn workers from `URL.createObjectURL(new Blob(...))` [measured: `DRACOLoader.js` l.430/444, `KTX2Loader.js` l.342/347 in three 0.187.0]. CSP 3 says `'self'` never matches a `blob:` URL [14], so `worker-src` would need `blob:`. WebAssembly is blocked unless `script-src` has `'wasm-unsafe-eval'` [15].
  - **Textures embedded in a `.glb` are a likely trap.** GLTFLoader turns them into `blob:` URLs [measured: `GLTFLoader.js` l.3443–3445]. Where `createImageBitmap` exists (Chrome; Safari ≥ 17; Firefox ≥ 98 [measured: l.2707]), it loads them with `ImageBitmapLoader`, which calls `fetch()` [measured: `ImageBitmapLoader.js` l.175]. `fetch` is governed by `connect-src`, which is `'self'` only and therefore doesn't match `blob:` [14].
  - So either ship `.gltf` with external textures or add `blob:` to `connect-src`. **Not verified in a browser: this is read from the code and the spec.**
- **Look:** clean PBR spheres with a speckle texture can look good, but paper and card at a size where you see every fold usually read as "CG product configurator", not photograph. It would be the one non-photographic image on a page of photographs. That is the risk the owner flagged with the hand-drawn box.
- **Live update:** trivial (change a material, add a mesh); free camera motion.
- **Effort:** 4–7 days to get anywhere near photo-real, and the result is uncertain.

### 3. Pre-rendered layers from Blender (headless)

- **Scriptable:** `blender --background file.blend --python make.py --render-output //out/slot_#### --render-frame 1` renders without a UI [1]. Film → Transparent "renders the background transparent, for compositing the image over another background" [2]. A Shadow Catcher object "only receives shadow rays", for compositing shadows onto other images [3]. Holdout objects render "a hole in the image with zero alpha" [4]. Together these split a scene into plate / per-slot ball / per-slot shadow / front-wall layers. Renders are yours: "GPL only applies to the Blender application and not the artwork you create with it" [5].
- **Count and weight.** Assume a picture about 1200 px wide at 2×, so ball sprites of about 300 / 220 / 160 px for the 6 / 12 / 24 box.

  | Approach | Images | Weight, all three boxes | Weight, one box |
  |---|---|---|---|
  | Top-down, orthographic | 6 flavours (+ variants) + 1 shadow + 3 plates | as option 1 | ~150–250 KB |
  | Three-quarter, every slot × flavour | 6 × 42 = **252** balls, + 42 shadows + 3 plates + 3 front walls | ~1.5 MB | 6-box ~330 KB, 12-box ~500 KB, 24-box ~650 KB |
  | Three-quarter, mask + tint | 42 neutral (luminance + alpha) balls, coloured in the browser with a per-flavour brightness→colour table (the `hero-flavours.mjs` method) | ~1/6 of the above | ~60–110 KB |
  | Sprite sheets | one sheet per flavour per box size (18) | same bytes | fewer requests |

  The three-quarter weights take the measured per-sprite sizes from option 1: about 9 / 7 / 4.5 KB AVIF.

  The tinting runs in a `<canvas>` (getImageData) or a tiny shader. It is no CSP issue, but the speckles have to stay dark under the pale flavours, so a plain CSS multiply or `hue-rotate` won't do.
- **Look:** the best realism available for three-quarter. Real light, real occlusion, the insert's soft shadows. The box can be any material: matte black card would sit on the black-cherry page.
- **Effort:** 3–5 days (model, look-dev, render script, layering). **Blender isn't installed on this machine** (`which blender`: not found), so CPU Cycles render time for 252 frames is unknown.
- **Licensing:** clean if the textures and HDRI are CC0 (ambientCG, Poly Haven [8][9]).

### 4. Sourcing an empty cake-pop gift box with an insert

- **Stock:** searches of Pexels and Unsplash for "cake pop box" and "empty chocolate box" found **no empty cake-pop box with an insert, and none top-down**. The closest were full boxes of other sweets, or partly empty chocolate boxes at unknown angles [16][17][18][19]. Nothing comes in three matching sizes (6/12/24). Paid stock (Adobe) has cake pops with gift boxes, but not empty inserts [20].
- **Licences:**
  - Pexels: free, modification allowed, no attribution; no selling unaltered copies, no implied endorsement [7].
  - Unsplash: free, modification allowed; no selling without significant modification, no "compiling images … to replicate a similar or competing service" [21]. Unsplash+ images are a separate paid licence [21].
- **3D models:**
  - Sketchfab's downloadable results for "cake pop box" were one Halloween promo box (CC-BY), and "chocolate box insert" returned nothing [22].
  - Poly Haven's 522 CC0 models include a generic `cardboard_box_01`, no confectionery box [11].
  - Modelling one is easy anyway: a tray, an insert board with a grid of holes, a lid. CC0 card and paper textures exist (ambientCG Cardboard001–004, Paper001–006 [10]).
- **The best plate is the bakery's own box.** The site already uses a client photo with no third-party licence (`pop-07-craft-cakesicle`) [repo: `SOURCES.txt`]. Three empty boxes shot from straight above on a dark surface, in soft window light from the upper left, plus one shot with a real pop in a slot as the lighting reference, give an authentic plate and exact slot coordinates. **Unconfirmed: whether Pops and Love has 6/12/24 boxes with upright inserts.** Ask the owner.

### 5. AI image generation

- **Consistency:** OpenAI's own guide lists as limitations that the model "may occasionally struggle to maintain visual consistency for recurring characters or brand elements" and "may have difficulty placing elements precisely in structured or layout-sensitive compositions". Masked edits are "entirely prompt-based": the model "may not follow [the mask's] exact shape with complete precision" [23]. 252 flavour-in-slot images, or 118,755 whole 24-boxes, can't be kept consistent or registered to a fixed slot grid, and generating live per click is out (latency, cost, a server call the CSP doesn't allow).
- **Possible narrow use:** generate one empty plate per size, measure its slots by hand, then composite the sprites as in option 1. Three sizes from separate generations may not look like the same box family. AI output with only prompts as human input isn't copyrightable in the US: the Copyright Office's Part 2 report (29 Jan 2025) concludes prompts alone are not sufficient human control [24][25]. The site wouldn't own the plate. Better to photograph or model.
- **Transparent output** is supported (`background: "transparent"`, PNG/WebP) [23], which helps only for single sprites. The repo already has better ones.

## Comparison

| | 1. Top-down sprites on a plate | 2. Real-time 3D (three/R3F) | 3. Blender three-quarter layers | 4. Stock box | 5. AI generation |
|---|---|---|---|---|---|
| Effort | **2–3 days** (code exists) | 4–7 days, uncertain result | 3–5 days + Blender set-up | plate only; none found | plate only |
| Page weight, one box | **~150–250 KB images, 0 JS** | +158 KB gz (three) / +266 KB gz (R3F) JS + model + env map | 6-box ~330 KB … 24-box ~650 KB (mask+tint: ~60–110 KB) | as option 1 | as option 1 |
| Look | photo plate + the hero's own pop rendering; flatter angle | clean but "CG configurator" risk | most 3D, real occlusion and shadows | depends on photo | inconsistent across slots |
| Live update | instant (`<img>` toggles, CSS motion) | instant | instant once loaded | n/a | not feasible |
| CSP | fits as is | fits if `.gltf` + external textures; Draco/KTX2/embedded `.glb` textures need `blob:` / `'wasm-unsafe-eval'` | fits as is | n/a | n/a |
| Licensing | Pexels source + own photo, or CC0 textures | CC0 textures/HDRIs | own renders, CC0 assets | Pexels/Unsplash OK, but nothing suitable | output not copyrightable (US) |

## Recommendation

**Try first:** option 1, a **top-down** box with layered sprites.

1. **Plate.** Ask the owner for a top-down photo of their empty 6/12/24 boxes (one size is enough for #26). Without that, model a matte black or cream card box in Blender with CC0 textures, rendered orthographic.
2. **Sprites.** Lift `guideShade()`, `speckleStamps()`/`speckles()` and the ball + shadow loop out of `scripts/hero-bouquet.mjs` into a build script that writes one ball per flavour (2–3 speckle seeds each) and one shadow sprite, as AVIF/WebP at about 256–400 px. Light them from the plate's key-light side.
3. **Browser.** Plate `<img>`, slot coordinates as percentages per box size, `<img>` shadow + ball per filled slot. CSS scale-in for the "drop".
4. **Tilt.** If flat reads too graphic, re-shoot or re-render the plate tilted up to acos(2r/p) (about 18° for nearly touching pops, 30° at p = 2.3r) and keep the same sprites.

Why: it reuses code that already matches the hero and the flavour guide. It is the lightest, needs no new JS or CSP changes, updates instantly, and stays photographic.

**Runner-up:** option 3, **Blender three-quarter pre-renders** (about 35–45°), with mask + tint to cut the 252 renders' weight. Go there if the top-down prototype looks too flat next to the hero. It is the only route to real per-slot occlusion and depth without leaving photo-realism.

**Not recommended:** real-time 3D (weight, the CG look, CSP caveats) and AI generation (inconsistency, ownership). Stock is only a plate source, and nothing suitable turned up.

## Unconfirmed / to check

- Whether the bakery owns 6/12/24 boxes with upright inserts, and what they look like (owner question).
- The `connect-src` / embedded-texture blocking for `.glb` in three.js is read from the code and the CSP 3 spec, not tested in a browser.
- Plate weights (60–120 KB) are estimates by comparison with the hero. Sprite weights are measured from guide crops, not from the `hero-bouquet` renderer's output.
- Blender render times (Blender isn't installed here).
- Phone first-frame cost for three.js (download size measured; parse and shader compile not measured).

## Sources

1. Blender Manual, Command Line Arguments (`--background`, `--python`, `--render-output`, `--render-frame`): https://docs.blender.org/manual/en/latest/advanced/command_line/arguments.html
2. Blender Manual, Cycles Film (Transparent): https://docs.blender.org/manual/en/latest/render/cycles/render_settings/film.html
3. Blender Manual, Cycles Object Settings (Shadow Catcher): https://docs.blender.org/manual/en/latest/render/cycles/object_settings/object_data.html
4. Blender Manual, Object Visibility (Holdout): https://docs.blender.org/manual/en/latest/scene_layout/object/properties/visibility.html
5. Blender Manual, About Free Software and the GPL: https://docs.blender.org/manual/en/latest/getting_started/about/license.html
6. Example cake pop box with insert (search result summary, "sturdy removable insert with pre-cut holes"; the page itself returned HTTP 429): https://candylandcrafts.com/products/cake-pop-box-18-hole-12-2-x-8-4-inch
7. Pexels License: https://www.pexels.com/license/
8. Poly Haven License (CC0): https://polyhaven.com/license
9. ambientCG License (CC0 1.0): https://docs.ambientcg.com/license/
10. ambientCG API, materials matching "cardboard" / "paper": https://ambientcg.com/api/v2/full_json?type=Material&q=cardboard
11. Poly Haven API, models and studio HDRIs: https://api.polyhaven.com/assets?t=models, https://api.polyhaven.com/assets?t=hdris&c=studio
12. three.js docs, MeshPhysicalMaterial: https://threejs.org/docs/pages/MeshPhysicalMaterial.html
13. React Three Fiber, Scaling performance (`frameloop="demand"`, DPR): https://r3f.docs.pmnd.rs/advanced/scaling-performance
14. W3C Content Security Policy Level 3, matching `'self'` ("If url's scheme is "blob", return "Does Not Match""): https://www.w3.org/TR/CSP3/
15. MDN, CSP `script-src` (`'wasm-unsafe-eval'`): https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Content-Security-Policy/script-src
16. Pexels search "cake pop box": https://www.pexels.com/search/cake%20pop%20box/
17. Unsplash search "cake pop box": https://unsplash.com/s/photos/cake-pop-box
18. Pexels search "empty chocolate box": https://www.pexels.com/search/empty%20chocolate%20box/
19. Unsplash search "empty chocolate box": https://unsplash.com/s/photos/empty-chocolate-box
20. Adobe Stock, cake pops and gift (paid): https://stock.adobe.com/76401193
21. Unsplash License: https://unsplash.com/license
22. Sketchfab search API (downloadable models, licence labels): https://api.sketchfab.com/v3/search?type=models&downloadable=true&q=cake+pop+box
23. OpenAI, Image generation guide (masking, limitations, transparent output): https://developers.openai.com/api/docs/guides/image-generation
24. U.S. Copyright Office, Copyright and AI Part 2: Copyrightability (29 Jan 2025): https://www.copyright.gov/ai/Copyright-and-Artificial-Intelligence-Part-2-Copyrightability-Report.pdf
25. U.S. Copyright Office news release on Part 2: https://www.copyright.gov/newsnet/2025/1060.html
