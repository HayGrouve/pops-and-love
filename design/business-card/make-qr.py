"""Write the front's QR code into card.html, as vector: an inline SVG between the QR:BEGIN and QR:END markers.

Dark modules in black cherry on a square cream tile (the speech bubbles' cream), never inverted: light-on-dark codes fail in
some Android scanners. The tile carries a 2-module quiet zone (the spec asks for 4; 2 scans fine in practice, and the dark card
around the tile is not part of the code). Error correction M at the smallest version that fits, raised to Q if that version
still has room. The module pitch is set in card.html (--qr-m), so a longer URL makes a larger tile, not smaller modules.

Needs segno (pip install segno). Usage: python3 make-qr.py [URL]   (default https://popsandlove.com/)"""
import re
import sys
from pathlib import Path

import segno

URL = sys.argv[1] if len(sys.argv) > 1 else 'https://popsandlove.com/'
QUIET = 2
DARK, LIGHT = '#1F0D17', '#F4E6DF'

qr = segno.make(URL, error='m', micro=False, boost_error=True)
rows = [list(r) for r in qr.matrix]
n = len(rows)
size = n + 2 * QUIET
# one subpath per horizontal run of dark modules, in module units
d = []
for y, row in enumerate(rows):
    x = 0
    while x < n:
        if row[x]:
            start = x
            while x < n and row[x]:
                x += 1
            d.append(f'M{start + QUIET} {y + QUIET}h{x - start}v1h-{x - start}z')
        else:
            x += 1
svg = (f'<svg class="qr" style="--qr-modules:{size}" viewBox="0 0 {size} {size}" shape-rendering="crispEdges" '
       f'role="img" aria-label="QR code: {URL}" data-url="{URL}">'
       f'<rect width="{size}" height="{size}" fill="{LIGHT}"/><path fill="{DARK}" d="{"".join(d)}"/></svg>')

card = Path(__file__).resolve().parent / 'card.html'
html = card.read_text()
new, count = re.subn(r'(<!-- QR:BEGIN[^>]*-->).*?(<!-- QR:END -->)', lambda m: m.group(1) + svg + m.group(2), html, flags=re.S)
if count != 1:
    sys.exit('card.html needs exactly one <!-- QR:BEGIN --> ... <!-- QR:END --> block')
card.write_text(new)
print(f'QR for {URL}: version {qr.version}, error {qr.error}, {n} x {n} modules + {QUIET}-module quiet zone = {size} modules a side')
