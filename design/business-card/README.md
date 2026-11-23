# Pops and Love business card

The card is in Bulgarian; the brand name stays English, as on the site.

- **Front:** the site's raspberry pop, about to speak (the little "• • •" typing bubble from the website). Beside it is a column of a QR code to the website, the wordmark, and the site's Bulgarian hero line "Кейк попс по поръчка."
- **Back:** what the pop says. The cream speech bubble from the flavour guide, "*Здравей, аз съм Мари.*", holds the title "любител сладкар" and four contact lines:
  - 0878 837 052 and popsandlove@gmail.com;
  - popsandlove.com and Instagram @popsandlovee.

## Spec

| | |
|---|---|
| Trim size | 85 × 55 mm, landscape (EU standard) |
| Bleed | 3 mm on every side, so the artwork is 91 × 61 mm |
| Safe zone | 4 mm inside the trim. All type and the QR tile sit at least 7 mm in; the typing bubble sits 4.5 mm in |
| QR code | `https://popsandlove.com/`, version 2, error correction M, 25 × 25 modules of 0.68 mm (a 17 mm code) on a 19.7 mm square cream tile with a 2-module quiet zone. It is vector (an inline SVG path), dark on light, never inverted. It decodes from the 300 dpi preview and from a real-size (96 dpi) downscale |
| PDF | `pops-and-love-card.pdf`: 2 pages (1 front, 2 back), MediaBox and BleedBox 91 × 61 mm, TrimBox 85 × 55 mm, RGB |
| Fonts | Fraunces Black and Black Italic, Vollkorn Black Italic (the Cyrillic of the greeting: Fraunces has none, so it falls back as on the site), Sofia Sans Medium and SemiBold (Latin and Cyrillic). All are embedded as TrueType subsets, and the Bulgarian extracts from the PDF as real text. All are under the SIL Open Font License, fine for print |
| Cyrillic shapes | standard letterforms, not the Bulgarian `locl` ones, as on the site (the Bulgarian п т д read like Latin n m g). Vollkorn gets `font-feature-settings:"locl" 0`; the Sofia Sans Cyrillic files have the standard shapes baked into their character map, so they need no feature switched on |
| Type sizes | details 7.5 pt (dark on cream), tagline 8 pt (light on dark), greeting 11.5 pt, wordmark 18 pt on the front and 12 pt on the back |
| Lines | the bubble's divider is 0.4 pt, in a solid colour (no tints) |
| Photo | 700 × 900 px over 42 mm, about 420 ppi when printed. It has a soft alpha edge (PDF transparency) |
| Colours | black cherry `#1F0D17`, cream `#F4E6DF`, muted `#BBA8B0`, rose `#E1939C` (the bubble's top strip and the typing bubble's strip) |

## Files

- `card.html`: the design. It shows both sides at 2×, with trim, safe-zone and bleed guides (switch them off with "Show guides"). It prints exactly one side per 91 × 61 mm page.
- `card-base.css`: shared geometry, colours, the typing bubble and the guides.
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

The lines flow two to a row in the order written: first phone and email, then website and Instagram. Add or remove `<li>`s and the bubble grows or shrinks. The bubble measures 61 mm inside, and today's columns take 20 + 31 mm plus a 7 mm gap. If a line gets longer, check with the guides on that the widest pair still fits.

### Changing the QR code's URL

```bash
python3 business-card/make-qr.py https://popsandlove.com/   # or any other URL
business-card/render.sh
```

`make-qr.py` needs `segno` (`pip install segno`). It replaces the SVG between `<!-- QR:BEGIN -->` and `<!-- QR:END -->` in `card.html` and picks the smallest QR version that fits. Each module stays 0.68 mm, so a longer URL makes the tile larger and moves its bottom edge down. Check the gap to the wordmark, and test the printed proof with a couple of phones. To check a render: `cv2.QRCodeDetector().detectAndDecode(cv2.imread("business-card/front.png"))` (from `opencv-python-headless`) should return the URL.

## Regenerating the PDF and the PNGs

```bash
business-card/render.sh
```

This needs `python3`, `agent-browser` (whose bundled Chrome also makes the PDF) and `pypdf`. Without `pypdf` the script still runs, but the PDF keeps Chrome's rounded page size (91.02 × 61.04 mm) and has no TrimBox. To get `pypdf`, run `python3 -m venv .venv && .venv/bin/pip install pypdf`, then run the script with that Python on `PATH`, or put pypdf on `PYTHONPATH`. The script serves the project root on port 8481 if nothing is already serving it, prints the PDF on a 91 × 61 mm page (from the `@page` rule), fixes the PDF's page boxes, captures `front.png` and `back.png` at 300 dpi, and redraws `mockup.png`.

To check the design by eye, run `python3 -m http.server 8481` from the project root and open `http://localhost:8481/business-card/card.html`.

## Notes for the printer

- **The PDF is RGB.** Ask the printer to convert it to CMYK with their press profile, and to send a hard proof or a press proof before the run. A screen proof is not enough.
- **Black cherry needs proofing.** Dark purples often print muddy or brown-black from CMYK. Two ways to handle it:
  - a rich black built towards plum, with the total ink kept within the printer's limit. As a starting point to proof against, something like C60 M85 Y50 K80.
  - better, a Pantone spot colour for the background. Pantone Black 5 C or a deep plum such as 5185 C are candidates to match against a swatch book under daylight, not against a screen.
- **Small type on dark:** the front's tagline (8 pt) knocks out of the dark background, so ask for tight registration. On the back, the details are dark type on cream and print crisply.
- **QR code:** it is vector and sized for reliable scanning, so ask for it not to be scaled down. Test-scan the press proof.
- **Transparency:** the pop photo has a soft alpha edge. Modern RIPs (Adobe PDF Print Engine) handle that natively; older workflows should flatten at high resolution.
- **Stock:** a coated or silk board, 400 gsm or heavier, with **soft-touch matte lamination** on both sides is recommended. It deepens the black cherry, feels premium in the hand, and keeps the cream bubble clean. Uncoated stock gives a lovely tactile feel, but dark solids soak in, going flatter and lighter, so choose uncoated only if the background is printed as a Pantone spot (or the card is letterpressed). Soft-touch on dark shows scuffs over time; a sample is worth seeing.
- **Optional finishes**, in order of restraint:
  - spot gloss UV on the front wordmark (or on the pop, so the coating glistens against the matte);
  - rose-gold or copper foil on the front wordmark. Fraunces Black holds foil well at this size, but keep the back wordmark printed;
  - rose painted edges, on a duplexed 600 gsm or heavier board.

## Still for the client to decide

- The finish: soft-touch only, or with spot gloss, foil or painted edges. Also the stock, and whether to pay for a Pantone background.
- Whether to swap the pop for one of the client's own photographs. The raspberry pop is a recoloured stock image (Pexels, free for commercial use; see `assets/img/SOURCES.txt`), the same one the website uses.
