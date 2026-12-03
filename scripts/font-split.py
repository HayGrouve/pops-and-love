"""Cuts the webfonts in public/fonts down to what the pages use, without changing how anything is drawn.

    python3 scripts/font-split.py <folder of the full fonts> public/fonts     (needs: pip install fonttools==4.69.1 brotli==1.2.1)

<folder> holds Google Fonts' subset files, as they are (git show d423059:public/fonts/... has them). From each this writes
  <name>-core.woff2   the characters the pages are written in (CORE)
  <name>-more.woff2   every other character of the file, fetched only by a page that uses one
with every OpenType feature kept, and the two unicode-ranges for app/fonts.css (printed). Sofia Sans's weight axis is cut to 400-700,
all the stylesheets use. /fonts is cached for a year: a changed file needs a new name here, in app/fonts.css, in
app/[locale]/layout.tsx and in public/sw.js.
"""
import io
import sys
from pathlib import Path

from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer

CORE = {
    'latin': [*range(0x20, 0x7F), 0xA0, 0xA9, 0xAB, 0xB7, 0xBB, 0xD7, 0xE9, *range(0x2009, 0x200E), 0x2010, 0x2011, 0x2013, 0x2014,
              0x2018, 0x2019, 0x201A, 0x201C, 0x201D, 0x201E, 0x2022, 0x2026, 0x202F, 0x20AC, 0x2192, 0x2212],
    'cyrillic': [*range(0x410, 0x450), 0x40D, 0x45D, 0x301, 0x2116],
}
# Google's own ranges for these subsets: the split stays inside them, whatever else a file holds
WHOLE = {
    'latin': {*range(0x00, 0x100), 0x131, 0x152, 0x153, 0x2BB, 0x2BC, 0x2C6, 0x2DA, 0x2DC, 0x304, 0x308, 0x329, *range(0x2000, 0x2070),
              0x20AC, 0x2122, 0x2191, 0x2193, 0x2212, 0x2215},
    'cyrillic': {0x301, *range(0x400, 0x460), 0x490, 0x491, 0x4B0, 0x4B1, 0x2116},
}
FONTS = ['fraunces-normal-latin', 'fraunces-italic-latin', 'vollkorn-normal-cyrillic', 'vollkorn-italic-cyrillic',
         *(f'{family}-normal-{script}' for family in ('sofia-sans', 'sofia-sans-extra-condensed') for script in ('latin', 'cyrillic'))]
EXT = [f'{family}-normal-{script}-ext' for family in ('sofia-sans', 'sofia-sans-extra-condensed') for script in ('latin', 'cyrillic')]
WGHT = (400, 400, 700)


def opened(path):
    """The font, Sofia's weights already cut; through bytes, as the subsetter wants a font read from a file"""
    font = TTFont(path, recalcTimestamp=False)  # the same source gives the same file, whenever this runs
    if 'fvar' not in font:
        return font
    font = instancer.instantiateVariableFont(font, {'wght': WGHT}, optimize=True)
    font.flavor = None
    data = io.BytesIO()
    font.save(data)
    data.seek(0)
    return TTFont(data, recalcTimestamp=False)


def ranges(codes):
    runs = []
    for c in sorted(codes):
        if runs and c == runs[-1][1] + 1:
            runs[-1][1] = c
        else:
            runs.append([c, c])
    return ', '.join(f'U+{a:04X}' if a == b else f'U+{a:04X}-{b:04X}' for a, b in runs)


def named(name):
    return name.replace('-normal-', '-400-700-') if name.startswith('sofia') else name


def main(source, target):
    for name in FONTS:
        script = name.rsplit('-', 1)[1]
        have = set(opened(source / f'{name}.woff2').getBestCmap()) & WHOLE[script] - {0x00, 0x0D}
        core = have & set(CORE[script])
        for part, codes in (('core', core), ('more', have - core)):
            font = opened(source / f'{name}.woff2')
            options = subset.Options(layout_features=['*'], notdef_outline=True, name_IDs=['*'], flavor='woff2')
            cut = subset.Subsetter(options)
            cut.populate(unicodes=codes)
            cut.subset(font)
            out = target / f'{named(name)}-{part}.woff2'
            font.flavor = 'woff2'
            font.save(out)
            print(out.name, out.stat().st_size, ranges(codes), sep='\t')
    for name in EXT:
        font = opened(source / f'{name}.woff2')
        font.flavor = 'woff2'
        font.save(target / f'{named(name)}.woff2')


main(*map(Path, sys.argv[1:3]))
