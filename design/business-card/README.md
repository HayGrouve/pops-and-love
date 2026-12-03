# Pops and Love business card

The card is in Bulgarian; the brand name stays English, as on the site.

- **Front:** the site's raspberry pop on the right; to its left, the wordmark on two lines and the site's Bulgarian hero line "Кейк попс по поръчка."
- **Back:** how to reach the bakery, the same details as the site's (`lib/site.ts`):
  - on the left, one line each, led by a small line icon in the rose accent: "Viber" and "WhatsApp" (each with its icon), under them the number that answers there, 0878 837 052, popsandlove@gmail.com, popsandlove.com, @popsandlovee on Instagram, @popsandlovee on TikTok. The icons are the website's own set (`components/Icon.tsx`); the globe is drawn to match it;
  - on the right, a QR code to the website. It has no tile: its modules are cream, knocked out of the dark, and it is as tall as the six lines (its top on the first line's cap height, its bottom on the last line's baseline). Its data modules are round dots; its corner squares stay square; the mascot from the site's logo stands in its middle.

In December 2026 the clients asked for the front's speech bubble ("Сладко ми е да се запознаем.") and the back's greeting ("Здравей, аз съм Мари.", "любител сладкар") to go, for WhatsApp and TikTok to be added, and for JPEG files; the mascot in the QR code and the apps' names came with the same update. The older layout is in git history. The first printed cards came out darker than intended, so the background was lightened from the site's `#1F0D17` to `#3B192C`, same hue. It is one value, `--bg` in `card-base.css`; `directions.html` and its pictures (`compare-a.png`, `compare-b.png`) are from before.

## Spec

| | |
|---|---|
| Trim size | 85 × 55 mm, landscape (EU standard) |
| Bleed | 3 mm on every side, so the artwork is 91 × 61 mm |
| Safe zone | 4 mm inside the trim. All type and the QR code sit 7 mm in or more, on both sides |
| QR code | On the back. `HTTPS://POPSANDLOVE.COM/` (in capitals: see below), version 3, error correction H, 29 × 29 modules of 0.895 mm (a 26 mm code), with the mascot in a round clearing 9 modules across. Data modules are dots 0.9 of a module across; the finder and alignment squares are solid. It is vector (inline SVG paths). **It is light on dark (inverted)**, with the card as its quiet zone (7 mm to the trim, where 4 modules, 3.6 mm, are needed): see "The QR code is inverted" below |
| PDF | `pops-and-love-card.pdf`: 2 pages (1 front, 2 back), MediaBox and BleedBox 91 × 61 mm, TrimBox 85 × 55 mm, RGB |
| JPEG | `print-front.jpg`, `print-back.jpg`: 91 × 61 mm with the bleed, 600 dpi (2150 × 1441 px), RGB (sRGB embedded) |
| Fonts | Fraunces Black and Black Italic, Sofia Sans Medium and SemiBold (Latin and Cyrillic). All are embedded as TrueType subsets, and the Bulgarian extracts from the PDF as real text. All are under the SIL Open Font License, fine for print |
| Cyrillic shapes | standard letterforms, not the Bulgarian `locl` ones, as on the site (the Bulgarian п т д read like Latin n m g). The Sofia Sans Cyrillic files have the standard shapes baked into their character map, so they need no feature switched on |
| Type sizes | details 9 pt, tagline 9 pt (light on dark), wordmark 30 pt (front only) |
| Lines | the icons' strokes are 0.69 pt |
| Photo | 700 × 900 px over 42 mm, about 420 ppi when printed. It has a soft alpha edge (PDF transparency) |
| Colours | black cherry `#3B192C` (lighter than the site's `#1F0D17`, which printed too dark), cream `#F4E6DF`, muted `#BBA8B0`, rose `#E1939C` (the back's icons) |

## Files

- `card.html`: the design. It shows both sides at 2×, with trim, safe-zone and bleed guides (switch them off with "Show guides"). It prints exactly one side per 91 × 61 mm page.
- `card-base.css`: shared geometry, colours, the guides, and the small "• • •" typing bubble that only `directions.html` still uses.
- `pops-and-love-card.pdf`: the print file.
- `print-front.jpg`, `print-back.jpg`: the same for a print shop that asks for JPEG (made by `print-jpeg.py`). They include the bleed, so they are not cut to size.
- `front.png`, `back.png`: trimmed previews, 1004 × 650 px at 300 dpi.
- `mockup.png` (from `mockup.html`): both sides on a stone surface, for presenting; `mockup.jpg` is the same, smaller, for sending in a chat.
- `directions.html`, `compare-a.png`, `compare-b.png`: the two directions explored. A is typographic: the wordmark in the inset hairline frame, with the typing bubble on "Love". B is photographic and is the one chosen; `compare-b.png` shows its first version.
- `img/pop-raspberry.png` (made by `img/bake_pop.py`): the site's raspberry cut-out, with its saturation eased and its stick faded out before the trim.
- `img/mascot.png`: the mascot in the QR code, a copy of the site's `assets/og/logo-mascot.png`.
- `fonts/` (made by `fonts/make-static.py`): static Sofia Sans instances, Latin and Cyrillic. Chrome writes the site's variable font into a PDF as a Type 3 font, which print preflight flags.
- `make-qr.py`: writes the QR code into `card.html` (see below).
- `render.sh`, `pdf-boxes.py`, `png-dpi.py`, `print-jpeg.py`: regenerate everything (see below).

## Editing the details

All the contact details live in one block in `card.html`, marked `EDIT THE DETAILS HERE`. Nothing else on the card repeats them. Keep them the same as the site's (`lib/site.ts`).

The lines sit one under another in the order written, with the QR code to their right. The measure is 71 mm: the code takes 26 mm, so a line with its icon can grow to about 41 mm (today's longest is 40 mm) before it crowds the code.

Each line starts with its icon: `<use href="#i-phone"/>`, `#i-envelope`, `#i-globe`, `#i-instagram` or `#i-tiktok`. The apps that answer on the phone number are the line above it, `.apps`, icon and name each: `#i-viber`, `#i-whatsapp`. They are drawn once, at the end of `card.html`; a new kind of line needs a new `<symbol>` there, on the same 24-unit grid.

Six lines (the apps' one included) is what the layout is tuned for: the code is exactly as tall as they are. If the count changes, rebalance the list's row gap and the code's `--qr-m` in `card.html`, and check with the guides on.

### Changing the QR code's URL

```bash
python3 business-card/make-qr.py https://popsandlove.com/   # or any other URL
business-card/render.sh
```

`make-qr.py` needs `segno` (`pip install segno`). It replaces the SVG between `<!-- QR:BEGIN -->` and `<!-- QR:END -->` in `card.html` and picks the smallest QR version that fits.

The code uses the strongest error correction, H, because the mascot takes the place of the dots in its middle. A bare address (nothing after the host) is encoded in capitals, `HTTPS://POPSANDLOVE.COM/`. Capitals pack tighter in a QR code, and phones open it exactly like the lowercase address, because the scheme and the host are case-insensitive. A URL with a path or a query is encoded as written.

Each module stays 0.895 mm, so a longer URL makes the code larger (version 4 is 29.5 mm) and it no longer lines up with the contact lines: rebalance as described above, and keep 4 modules of clear background around it.

### The QR code is inverted

Cream modules on the dark card is the reverse of what the QR standard describes. Recent iPhone and Android cameras generally read inverted codes (not yet checked here on real phones), but not every scanner does: of the two decoders the render was tested with, ZXing reads it only with its "try inverted" option (on by default), and OpenCV's decoder does not read it at all. With ZXing it decodes from `print-back.jpg`, from a real-size (96 dpi) downscale of it, turned, tilted, and with ink spread. To check a render: `zxingcpp.read_barcodes(cv2.imread("business-card/back.png"))` (from `zxing-cpp` and `opencv-python-headless`) should return the address.

So test the printed proof with several phones, including an older Android one, before the run. If any of them fails, put the code back on a cream tile, dark on light, with one rule in `card.html`:

```css
.back .qr{box-sizing:border-box;width:26mm;padding:1.7mm;background:var(--text);color:var(--bg)}
```

That keeps the alignment with the lines (a 22.6 mm code inside a 26 mm tile). The mascot's clearing becomes cream too.

## Regenerating the PDF and the PNGs

```bash
business-card/render.sh
```

This needs `python3`, `agent-browser` (whose bundled Chrome also makes the PDF) and `pypdf`; the JPEGs also need `pymupdf` and `pillow` (without them they are not redrawn). Without `pypdf` the script still runs, but the PDF keeps Chrome's rounded page size (91.02 × 61.04 mm) and has no TrimBox. To get `pypdf`, run `python3 -m venv .venv && .venv/bin/pip install pypdf pymupdf pillow`, then run the script with that Python on `PATH`, or put pypdf on `PYTHONPATH`. The script serves the project root on port 8481 if nothing is already serving it (set `PORT=8500` or similar if another program holds that port), prints the PDF on a 91 × 61 mm page (from the `@page` rule), fixes the PDF's page boxes, captures `front.png` and `back.png` at 300 dpi, redraws `mockup.png`, and writes the JPEGs.

To check the design by eye, run `python3 -m http.server 8481` from the project root and open `http://localhost:8481/business-card/card.html`.

## Notes for the printer

- **The PDF is the better file.** Its type and QR code are vector; send the JPEGs only if the shop takes nothing else.
- **The PDF and the JPEGs are RGB.** Ask the printer to convert it to CMYK with their press profile, and to send a hard proof or a press proof before the run. A screen proof is not enough.
- **Black cherry needs proofing.** Dark purples often print muddy or brown-black from CMYK. Two ways to handle it:
  - a rich black built towards plum, with the total ink kept within the printer's limit. As a starting point to proof against, something like C50 M85 Y45 K65.
  - better, a Pantone spot colour for the background. a deep plum such as Pantone 5185 C is a candidate to match against a swatch book under daylight, not against a screen.
- **Small type on dark:** the tagline and the details (all 9 pt) and the 0.69 pt rose icons knock out of, or sit on, the dark background, so ask for tight registration. A Pantone spot background removes the registration risk altogether.
- **QR code:** it is vector and sized for scanning, so ask for it not to be scaled down. Its dots are 0.81 mm across and knock out of the dark: ink spreading into them makes them smaller, so they must stay open and separate. Test-scan the press proof (see "The QR code is inverted").
- **Transparency:** the pop photo has a soft alpha edge. Modern RIPs (Adobe PDF Print Engine) handle that natively; older workflows should flatten at high resolution.
- **Stock:** a coated or silk board, 400 gsm or heavier, with **soft-touch matte lamination** on both sides is recommended. It deepens the black cherry and feels premium in the hand. Uncoated stock gives a lovely tactile feel, but dark solids soak in, going flatter and lighter, so choose uncoated only if the background is printed as a Pantone spot (or the card is letterpressed). Soft-touch on dark shows scuffs over time; a sample is worth seeing.
- **Optional finishes**, in order of restraint:
  - spot gloss UV on the front wordmark (or on the pop, so the coating glistens against the matte);
  - rose-gold or copper foil on the front wordmark. Fraunces Black holds foil well at this size;
  - rose painted edges, on a duplexed 600 gsm or heavier board.

## Still for the client to decide

- The finish: soft-touch only, or with spot gloss, foil or painted edges. Also the stock, and whether to pay for a Pantone background.
- Whether to swap the pop for one of the client's own photographs. The raspberry pop is a recoloured stock image (Pexels, free for commercial use; see `assets/img/SOURCES.txt`), the same one the website uses.
