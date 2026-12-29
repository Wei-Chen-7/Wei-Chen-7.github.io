"""Cuts the site's typeface out of Zalando Sans, as published by Google Fonts.

    pip install fonttools brotli
    python scripts/cut-font.py <folder holding the original>

The original (github.com/google/fonts, ofl/zalandosans) covers weights 200 to
900, widths 75 to 125 and several alphabets. The site needs weights 400 to 600,
widths 100 to 112.5 and Latin letters, which is a tenth of the download. The
share card is drawn outside a browser, by a program that can only read plain
files with one weight each, so it gets three small ones of its own.

The licence, OFL.txt beside every cut, reserves the name "Zalando" for the
original, so the cuts go by another one.
"""

import shutil
import sys
from io import BytesIO
from pathlib import Path

from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer

NAME = "Ring Sans"
ROOT = Path(__file__).resolve().parents[1]
source = next(Path(sys.argv[1]).glob("ZalandoSans*.ttf"))
licence = next(Path(sys.argv[1]).glob("OFL.txt"))

ASCII = [*range(0x20, 0x7F)]
LATIN = [*ASCII, *range(0xA0, 0x100), 0x131, 0x152, 0x153, 0x2C6, 0x2DA, 0x2DC, *range(0x2010, 0x2027)]
SIGNS = [ord(c) for c in "‹›⁄€™−×÷±≈≠≤≥∞√∂∑∏∫πΔΩµ→←↑↓↗′″"]


def cut(out: Path, weight, width, letters, flavor=None):
    font = TTFont(source)
    instancer.instantiateVariableFont(font, {"wght": weight, "wdth": width}, inplace=True)
    narrowed = BytesIO()
    font.save(narrowed)
    font = TTFont(BytesIO(narrowed.getvalue()))

    options = subset.Options()
    # Its tabular figures are left out: they come with a slashed zero and a space as wide as a digit.
    options.layout_features = ["kern", "mark", "mkmk", "ccmp", "locl", "calt", "liga", "case", "rvrn"]
    options.name_IDs = [0, 1, 2, 3, 4, 5, 6, 13, 14]
    options.notdef_outline = True
    cutter = subset.Subsetter(options)
    cutter.populate(unicodes=letters)
    cutter.subset(font)

    for record in list(font["name"].names):
        if record.nameID in (0, 13, 14):
            continue  # whose work it is, and under which licence
        text = {1: NAME, 3: f"{NAME} 1.0", 4: NAME}.get(record.nameID, str(record).replace("ZalandoSans", "RingSans"))
        font["name"].setName(text, record.nameID, record.platformID, record.platEncID, record.langID)

    font.flavor = flavor
    out.parent.mkdir(exist_ok=True)
    font.save(out)
    shutil.copyfile(licence, out.parent / "OFL.txt")
    print(f"{out.relative_to(ROOT).as_posix()}: {out.stat().st_size / 1024:.1f} KB, {len(font.getGlyphOrder())} glyphs")


cut(ROOT / "app/fonts/ring-sans.woff2", (400, 600), (100, 112.5), LATIN + SIGNS, "woff2")
cut(ROOT / "scripts/card-fonts/wide-410.ttf", 410, 112, ASCII)  # the name
cut(ROOT / "scripts/card-fonts/text-400.ttf", 400, 100, ASCII)  # the line under it
cut(ROOT / "scripts/card-fonts/text-500.ttf", 500, 100, ASCII)  # the numbers
