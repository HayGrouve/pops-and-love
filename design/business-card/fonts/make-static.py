"""Static instances of the site's variable Sofia Sans for print, Latin and Cyrillic subsets, weights 500 and 600.

Why static: Chrome writes a variable font into a PDF as a Type 3 font (glyphs as drawings), which print preflight flags.
A static instance is embedded as an ordinary TrueType subset, like Fraunces and Vollkorn (already static).

Why the Cyrillic cmap is rewritten: Sofia Sans draws the Bulgarian letterforms by default (в as a small B, д as g, п т и as
n m u) and keeps the standard Cyrillic shapes behind a Russian locl. The site asks for the standard shapes with
font-language-override:"RUS"; here they are baked into the cmap instead, so every renderer draws them with no feature
switched on, and the PDF's text layer still maps each glyph back to its own Unicode letter.

Needs fontTools and brotli. Usage: python3 make-static.py   (writes sofia-sans-{500,600}[-cyrillic].woff2 next to this script)"""
from pathlib import Path
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

here = Path(__file__).resolve().parent
fonts = here.parent.parent / 'assets/fonts'


def bake_russian_locl(font):
    """Point the cmap at the glyphs the cyrl/RUS locl feature would substitute. Returns how many code points moved."""
    gsub = font['GSUB'].table
    lookups = set()
    for sr in gsub.ScriptList.ScriptRecord:
        if sr.ScriptTag != 'cyrl':
            continue
        for ls in sr.Script.LangSysRecord:
            if ls.LangSysTag.strip() == 'RUS':
                for fi in ls.LangSys.FeatureIndex:
                    fr = gsub.FeatureList.FeatureRecord[fi]
                    if fr.FeatureTag == 'locl':
                        lookups.update(fr.Feature.LookupListIndex)
    swap = {}
    for li in lookups:
        lookup = gsub.LookupList.Lookup[li]
        for st in lookup.SubTable:
            st = getattr(st, 'ExtSubTable', st)
            swap.update(getattr(st, 'mapping', {}) or {})
    moved = 0
    for table in font['cmap'].tables:
        if not table.isUnicode():
            continue
        for cp, glyph in list(table.cmap.items()):
            if glyph in swap:
                table.cmap[cp] = swap[glyph]
                moved += 1
    return moved


for subset, suffix in (('latin', ''), ('cyrillic', '-cyrillic')):
    src = fonts / f'sofia-sans-normal-{subset}.woff2'
    for w, style in ((500, 'Medium'), (600, 'SemiBold')):
        f = instantiateVariableFont(TTFont(src), {'wght': w}, updateFontNames=False)
        f['OS/2'].usWeightClass = w
        names = {1: f'Sofia Sans {style}', 2: 'Regular', 4: f'Sofia Sans {style}', 6: f'SofiaSans-{style}', 16: 'Sofia Sans', 17: style}
        for rec in f['name'].names:
            if rec.nameID in names:
                rec.string = names[rec.nameID]
        note = f', {bake_russian_locl(f)} cmap entries moved to the standard Cyrillic shapes' if subset == 'cyrillic' else ''
        f.flavor = 'woff2'
        out = here / f'sofia-sans-{w}{suffix}.woff2'
        f.save(out)
        print(f'{out.name}: {out.stat().st_size} bytes{note}')
