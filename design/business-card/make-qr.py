"""Write the QR code into card.html, as vector: an inline SVG between the QR:BEGIN and QR:END markers (on the back).

The SVG carries shapes only, no colours and no ground: the modules are drawn in currentColor, and card.html decides what that is
(.back .qr). Today that is cream modules straight on the black cherry, so the card is the code's quiet zone: keep at least
4 modules of clear background on every side of it.

Its data modules are round dots; the three finder squares and the alignment square stay solid and square-cornered, because
those are what a scanner locks on to. The middle is a round clearing with the logo's mascot in it (img/mascot.png, a copy of the
site's assets/og/logo-mascot.png). The dots it takes are made up for by the strongest error correction, H; make the clearing
(HOLE) no larger without testing the scan again.

A bare address (nothing after the host) is written in capitals: capitals pack tighter (QR's alphanumeric mode), which buys a
stronger error correction, and scheme and host are case-insensitive.
A URL with a path or a query is left exactly as given. The module pitch is set in card.html (--qr-m), so a longer URL makes a
larger code, not smaller modules.

Needs segno (pip install segno). Usage: python3 make-qr.py [URL]   (default https://popsandlove.com/)"""
import re
import sys
from pathlib import Path
from urllib.parse import urlsplit

import segno
from segno import consts

URL = sys.argv[1] if len(sys.argv) > 1 else 'https://popsandlove.com/'
HOLE = 4.6  # the clearing's radius, in modules
MASCOT = 8  # the mascot's height, in modules
DOT = 0.9  # a dot's diameter, in modules: a hair of ground between neighbours, so a run reads as dots, not as a bar

parts = urlsplit(URL)
content = URL.upper() if parts.path in ('', '/') and not parts.query and not parts.fragment else URL

qr = segno.make(content, error='h', micro=False)
SOLID = {consts.TYPE_FINDER_PATTERN_DARK, consts.TYPE_ALIGNMENT_PATTERN_DARK}
rows = [list(r) for r in qr.matrix_iter(scale=1, border=0, verbose=True)]
n = len(rows)
dark = lambda v: v >> 8 > 0  # verbose module values: the dark ones are the constants above 255


def clear(x, y):
    return (x + .5 - n / 2) ** 2 + (y + .5 - n / 2) ** 2 < HOLE ** 2


def num(v):
    return f'{v:.3f}'.rstrip('0').rstrip('.')


squares, dots, r = [], [], DOT / 2
for y, row in enumerate(rows):
    x = 0
    while x < n:
        if row[x] in SOLID:  # one subpath per horizontal run of solid modules
            start = x
            while x < n and row[x] in SOLID:
                x += 1
            squares.append(f'M{start} {y}h{x - start}v1h-{x - start}z')
            continue
        if dark(row[x]) and not clear(x, y):  # a circle: two half-turn arcs from its left edge
            dots.append(f'M{num(x + .5 - r)} {y + .5}a{num(r)} {num(r)} 0 1 0 {num(2 * r)} 0a{num(r)} {num(r)} 0 1 0 -{num(2 * r)} 0z')
        x += 1
svg = (f'<svg class="qr" style="--qr-modules:{n}" viewBox="0 0 {n} {n}" role="img" '
       f'aria-label="QR code: {URL}" data-url="{content}">'
       f'<path fill="currentColor" shape-rendering="crispEdges" d="{"".join(squares)}"/>'
       f'<path fill="currentColor" d="{"".join(dots)}"/>'
       f'<image href="img/mascot.png" x="{num((n - MASCOT) / 2)}" y="{num((n - MASCOT) / 2)}" width="{MASCOT}" height="{MASCOT}"/></svg>')

card = Path(__file__).resolve().parent / 'card.html'
html = card.read_text()
new, count = re.subn(r'(<!-- QR:BEGIN[^>]*-->).*?(<!-- QR:END -->)', lambda m: m.group(1) + svg + m.group(2), html, flags=re.S)
if count != 1:
    sys.exit('card.html needs exactly one <!-- QR:BEGIN --> ... <!-- QR:END --> block')
card.write_text(new)
print(f'QR for {content}: version {qr.version}, error {qr.error}, {n} x {n} modules, no quiet zone of its own (the card around it is)')
