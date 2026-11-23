"""Bake the card's pop: the site's raspberry cut-out, saturation eased to 0.8 (as the site's --sat .78 does in CSS),
and the stick's fade finished earlier (by y=800 of 900), so on the card it has melted into the dark before the trim."""
import sys
from PIL import Image, ImageEnhance
src, dst = sys.argv[1], sys.argv[2]
im = Image.open(src).convert('RGBA')
r, g, b, a = im.split()
rgb = ImageEnhance.Color(Image.merge('RGB', (r, g, b))).enhance(0.8)
y0, y1 = 620, 800
def k(y):
    if y <= y0: return 1.0
    if y >= y1: return 0.0
    t = (y - y0) / (y1 - y0); return 1 - t * t * (3 - 2 * t)
ap = a.load()
for y in range(im.height):
    f = k(y)
    if f < 1:
        for x in range(im.width): ap[x, y] = int(ap[x, y] * f + .5)
out = Image.merge('RGBA', (*rgb.split(), a))
out.save(dst, optimize=True)
print(out.size, out.getbbox())
