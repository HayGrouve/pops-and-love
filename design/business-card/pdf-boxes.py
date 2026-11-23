"""Give the print PDF exact page boxes. Chrome rounds the page to whole CSS pixels (258.00 x 173.04 pt instead of 91 x 61 mm)
and writes no TrimBox, so a printer's preflight would read the page as a 91 x 61 mm card. This sets, on every page:
MediaBox = BleedBox = 91 x 61 mm (anchored at the top left, where Chrome draws the side), TrimBox = 85 x 55 mm, 3 mm in.
Needs pypdf. Usage: python3 pdf-boxes.py card.pdf"""
import sys
from pypdf import PdfReader, PdfWriter
from pypdf.generic import RectangleObject

MM = 72 / 25.4
W, H, BLEED = 91 * MM, 61 * MM, 3 * MM
path = sys.argv[1]
reader = PdfReader(path)
writer = PdfWriter(clone_from=reader)
for page in writer.pages:
    top = float(page.mediabox.top)
    box = RectangleObject([0, top - H, W, top])
    page.mediabox = box
    page.cropbox = box
    page.bleedbox = box
    page.trimbox = RectangleObject([BLEED, top - H + BLEED, W - BLEED, top - BLEED])
writer.add_metadata({'/Title': 'Pops and Love business card', '/Subject': '85 x 55 mm, 3 mm bleed, 2 pages (front, back)'})
writer.write(path)
p = writer.pages[0]
print(f'{len(writer.pages)} pages; media {float(p.mediabox.width) / MM:.2f} x {float(p.mediabox.height) / MM:.2f} mm, '
      f'trim {float(p.trimbox.width) / MM:.2f} x {float(p.trimbox.height) / MM:.2f} mm')
