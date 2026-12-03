"""Write the JPEGs a print shop that does not take PDF asks for, from the print PDF: print-front.jpg and print-back.jpg, each
91 x 61 mm (85 x 55 mm card + 3 mm bleed all round) at 600 dpi, RGB with the sRGB profile embedded, no chroma subsampling
(so the rose icons stay sharp on the dark). Also mockup.jpg, the presentation picture, for sending in a chat.
Needs pymupdf and pillow. Run it after pdf-boxes.py (render.sh does). Usage: python3 print-jpeg.py"""
from pathlib import Path

import pymupdf
from PIL import Image, ImageCms

here = Path(__file__).resolve().parent
DPI, W, H = 600, 2150, 1441  # 91 x 61 mm
srgb = ImageCms.ImageCmsProfile(ImageCms.createProfile('sRGB')).tobytes()
with pymupdf.open(here / 'pops-and-love-card.pdf') as pdf:
    for page, side in zip(pdf, ('front', 'back'), strict=True):
        mm = tuple(round(v / 72 * 25.4, 1) for v in (page.rect.width, page.rect.height))
        if mm != (91.0, 61.0):
            raise SystemExit(f'the PDF page is {mm[0]} x {mm[1]} mm, not 91 x 61: run pdf-boxes.py first')
        zoom = pymupdf.Matrix(W / page.rect.width, H / page.rect.height)
        pix = page.get_pixmap(matrix=zoom, colorspace=pymupdf.csRGB, alpha=False)
        # the page's origin may not be whole, which can add a pixel row or column: keep exactly W x H
        img = Image.frombytes('RGB', (pix.width, pix.height), pix.samples).crop((0, 0, W, H))
        img.save(here / f'print-{side}.jpg', quality=96, subsampling=0, dpi=(DPI, DPI), icc_profile=srgb)
        print(f'print-{side}.jpg: {W} x {H} px at {DPI} dpi')
Image.open(here / 'mockup.png').convert('RGB').save(here / 'mockup.jpg', quality=92, icc_profile=srgb)
print('mockup.jpg')
