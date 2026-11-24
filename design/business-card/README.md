# Pops and Love business card

The card is in Bulgarian; the brand name stays English, as on the site.

- **Front:** the site's raspberry pop, talking. To its left, the cream speech bubble from the site's flavour guide says "*Сладко ми е да се запознаем.*" ("sweet to meet you", a play on "приятно ми е да се запознаем"), its tail pointing at the pop. Under it, the wordmark and the site's Bulgarian hero line "Кейк попс по поръчка."
- **Back:** who is behind it, set straight onto the black cherry (no bubble): top left, "*Здравей, аз съм Мари.*" with the title "любител сладкар" under it; along the bottom, under a hairline, how to reach her:
  - on the left, one line each, led by a small line icon in the rose accent (phone, envelope, globe, Instagram): 0878 837 052, popsandlove@gmail.com, popsandlove.com, @popsandlovee. The icons are the website's own set (`components/Icon.tsx`), the phone being its classic handset; the globe is drawn to match it;
  - on the right, a QR code to the website. It has no tile: its modules are cream, knocked out of the dark, and it is as tall as the four lines (its top on the first line's cap height, its bottom on the last line's baseline). Its data modules are round dots; its corner squares stay square.

## Spec

| | |
|---|---|
| Trim size | 85 × 55 mm, landscape (EU standard) |
| Bleed | 3 mm on every side, so the artwork is 91 × 61 mm |
| Safe zone | 4 mm inside the trim. All type, the speech bubble and the QR code sit 7 mm in or more, on both sides; the bubble's tail ends 2 mm short of the pop |
| QR code | On the back. `HTTPS://POPSANDLOVE.COM/` (in capitals: see below), version 2, error correction Q, 25 × 25 modules of 0.58 mm (a 14.5 mm code). Data modules are dots 0.9 of a module across; the finder and alignment squares are solid. It is vector (inline SVG paths). **It is light on dark (inverted)**, with the card as its quiet zone (7 mm to the trim, where 4 modules, 2.3 mm, are needed): see "The QR code is inverted" below |
| PDF | `pops-and-love-card.pdf`: 2 pages (1 front, 2 back), MediaBox and BleedBox 91 × 61 mm, TrimBox 85 × 55 mm, RGB |
| Fonts | Fraunces Black and Black Italic, Vollkorn Black Italic (the Cyrillic of the greeting: Fraunces has none, so it falls back as on the site), Sofia Sans Medium and SemiBold (Latin and Cyrillic). All are embedded as TrueType subsets, and the Bulgarian extracts from the PDF as real text. All are under the SIL Open Font License, fine for print |
| Cyrillic shapes | standard letterforms, not the Bulgarian `locl` ones, as on the site (the Bulgarian п т д read like Latin n m g). Vollkorn gets `font-feature-settings:"locl" 0`; the Sofia Sans Cyrillic files have the standard shapes baked into their character map, so they need no feature switched on |
| Type sizes | details 8 pt and title 8 pt (light on dark), tagline 8 pt (light on dark), greeting 13 pt, the pop's line 10.5 pt (dark on cream), wordmark 20.5 pt (front only) |
| Lines | the back's divider is 0.4 pt, in a solid colour (no tints); the icons' strokes are 0.61 pt |
| Photo | 700 × 900 px over 42 mm, about 420 ppi when printed. It has a soft alpha edge (PDF transparency) |
| Colours | black cherry `#1F0D17`, cream `#F4E6DF`, muted `#BBA8B0`, hairline `#5A4650`, rose `#E1939C` (the strip along the top of the front's speech bubble, and the back's four icons) |

## Files

- `card.html`: the design. It shows both sides at 2×, with trim, safe-zone and bleed guides (switch them off with "Show guides"). It prints exactly one side per 91 × 61 mm page.
- `card-base.css`: shared geometry, colours, the guides, and the small "• • •" typing bubble that only `directions.html` still uses.
- `pops-and-love-card.pdf`: the print file.
- `front.png`, `back.png`: trimmed previews, 1004 × 650 px at 300 dpi.
- `mockup.png` (from `mockup.html`): both sides on a stone surface, for presenting.
- `directions.html`, `compare-a.png`, `compare-b.png`: the two directions explored. A is typographic: the wordmark in the inset hairline frame, with the typing bubble on "Love". B is photographic and is the one chosen; `compare-b.png` shows it as finished.
- `img/pop-raspberry.png` (made by `img/bake_pop.py`): the site's raspberry cut-out, with its saturation eased and its stick faded out before the trim.
- `fonts/` (made by `fonts/make-static.py`): static Sofia Sans instances, Latin and Cyrillic. Chrome writes the site's variable font into a PDF as a Type 3 font, which print preflight flags.
- `make-qr.py`: writes the QR code into `card.html` (see below).
- `render.sh`, `pdf-boxes.py`, `png-dpi.py`: regenerate everything (see below).

## Editing the details

All the contact details live in one block in `card.html`, marked `EDIT THE DETAILS HERE`: the greeting with the name, the title, and the contact lines. Nothing else repeats them.

What the pop says on the front is one line just above, marked `EDIT WHAT THE POP SAYS HERE`: two short lines split by a `<br>`. The bubble fits itself to the words and grows to the right, towards the pop, so keep each line to about 16 letters (today's longer line leaves the tail 2 mm from the pop) and check with the guides on.

The lines sit one under another in the order written, with the QR code to their right. The measure is 71 mm: the code takes 14.5 mm, so a line with its icon can grow to about 50 mm (today's longest is 38 mm) before it crowds the code.

Each line starts with its icon: `<use href="#i-phone"/>`, `#i-envelope`, `#i-globe` or `#i-instagram`. They are drawn once, at the end of `card.html`; a new kind of line needs a new `<symbol>` there, on the same 24-unit grid.

Four lines is what the layout is tuned for: the code is exactly as tall as four lines, and the block stands on the bottom margin, so a fifth line grows it upwards towards the greeting and breaks the code's alignment. If the count changes, rebalance the list's row gap (the numbers are explained beside `.back .qr` in `card.html`) and check with the guides on.

### Changing the QR code's URL

```bash
python3 business-card/make-qr.py https://popsandlove.com/   # or any other URL
business-card/render.sh
```

`make-qr.py` needs `segno` (`pip install segno`). It replaces the SVG between `<!-- QR:BEGIN -->` and `<!-- QR:END -->` in `card.html` and picks the smallest QR version that fits.

A bare address (nothing after the host) is encoded in capitals, `HTTPS://POPSANDLOVE.COM/`. Capitals pack tighter in a QR code, which buys a stronger error correction (Q instead of M) at the same size, and phones open it exactly like the lowercase address, because the scheme and the host are case-insensitive. A URL with a path or a query is encoded as written.

Each module stays 0.58 mm, so a longer URL makes the code larger (version 3 is 16.8 mm) and it no longer lines up with the four contact lines: rebalance as described above, and keep 4 modules of clear background around it.

### The QR code is inverted

Cream modules on the dark card is the reverse of what the QR standard describes. Recent iPhone and Android cameras generally read inverted codes (not yet checked here on real phones), but not every scanner does: of the two decoders the render was tested with, ZXing reads it only with its "try inverted" option (on by default), and OpenCV's decoder does not read it at all. With ZXing it decodes from the 300 dpi preview, from a real-size (96 dpi) downscale, blurred, tilted, and with a pixel of ink gain. To check a render: `zxingcpp.read_barcodes(cv2.imread("business-card/back.png"))` (from `zxing-cpp` and `opencv-python-headless`) should return the address.

So test the printed proof with several phones, including an older Android one, before the run. If any of them fails, put the code back on a cream tile, dark on light, with one rule in `card.html`:

```css
.back .qr{box-sizing:border-box;width:14.5mm;padding:1mm;background:var(--text);color:var(--bg)}
```

That keeps the alignment with the four lines (a 12.5 mm code of 0.5 mm modules inside a 14.5 mm tile), and both decoders read it.

## Regenerating the PDF and the PNGs

```bash
business-card/render.sh
```

This needs `python3`, `agent-browser` (whose bundled Chrome also makes the PDF) and `pypdf`. Without `pypdf` the script still runs, but the PDF keeps Chrome's rounded page size (91.02 × 61.04 mm) and has no TrimBox. To get `pypdf`, run `python3 -m venv .venv && .venv/bin/pip install pypdf`, then run the script with that Python on `PATH`, or put pypdf on `PYTHONPATH`. The script serves the project root on port 8481 if nothing is already serving it (set `PORT=8500` or similar if another program holds that port), prints the PDF on a 91 × 61 mm page (from the `@page` rule), fixes the PDF's page boxes, captures `front.png` and `back.png` at 300 dpi, and redraws `mockup.png`.

To check the design by eye, run `python3 -m http.server 8481` from the project root and open `http://localhost:8481/business-card/card.html`.

## Notes for the printer

- **The PDF is RGB.** Ask the printer to convert it to CMYK with their press profile, and to send a hard proof or a press proof before the run. A screen proof is not enough.
- **Black cherry needs proofing.** Dark purples often print muddy or brown-black from CMYK. Two ways to handle it:
  - a rich black built towards plum, with the total ink kept within the printer's limit. As a starting point to proof against, something like C60 M85 Y50 K80.
  - better, a Pantone spot colour for the background. Pantone Black 5 C or a deep plum such as 5185 C are candidates to match against a swatch book under daylight, not against a screen.
- **Small type on dark:** the tagline, the title and the details (all 8 pt), the back's 0.4 pt hairline and the 0.61 pt rose icons knock out of, or sit on, the dark background, so ask for tight registration. A Pantone spot background removes the registration risk altogether.
- **QR code:** it is vector and sized for scanning, so ask for it not to be scaled down. Its dots are 0.52 mm across and knock out of the dark: ink spreading into them makes them smaller, so they must stay open and separate. Test-scan the press proof (see "The QR code is inverted").
- **Transparency:** the pop photo has a soft alpha edge. Modern RIPs (Adobe PDF Print Engine) handle that natively; older workflows should flatten at high resolution.
- **Stock:** a coated or silk board, 400 gsm or heavier, with **soft-touch matte lamination** on both sides is recommended. It deepens the black cherry and feels premium in the hand. Uncoated stock gives a lovely tactile feel, but dark solids soak in, going flatter and lighter, so choose uncoated only if the background is printed as a Pantone spot (or the card is letterpressed). Soft-touch on dark shows scuffs over time; a sample is worth seeing.
- **Optional finishes**, in order of restraint:
  - spot gloss UV on the front wordmark (or on the pop, so the coating glistens against the matte);
  - rose-gold or copper foil on the front wordmark. Fraunces Black holds foil well at this size;
  - rose painted edges, on a duplexed 600 gsm or heavier board.

## Still for the client to decide

- The finish: soft-touch only, or with spot gloss, foil or painted edges. Also the stock, and whether to pay for a Pantone background.
- Whether to swap the pop for one of the client's own photographs. The raspberry pop is a recoloured stock image (Pexels, free for commercial use; see `assets/img/SOURCES.txt`), the same one the website uses.
