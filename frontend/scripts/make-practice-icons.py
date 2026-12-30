"""Builds assets/fonts/practice-icons.ttf: the few Material Community icons the app uses, exactly centred.

Run from the frontend folder after changing ICONS, and keep src/components/PracticeIcon.ts in step:
    pip install fonttools
    python scripts/make-practice-icons.py
"""
from fontTools import subset
from fontTools.misc.transform import Offset
from fontTools.pens.boundsPen import BoundsPen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.ttLib import TTFont

SOURCE = "node_modules/@expo/vector-icons/build/vendor/react-native-vector-icons/Fonts/MaterialCommunityIcons.ttf"
TARGET = "assets/fonts/practice-icons.ttf"
ICONS = {
    "meditation": 0xF117B,
    "hand-front-left-outline": 0xF182E,
    "weather-night": 0xF0594,
    "comment-question-outline": 0xF0186,
}


def middle(font, code):
    glyphs, pen = font.getGlyphSet(), BoundsPen(None)
    glyphs[font.getBestCmap()[code]].draw(pen)
    left, bottom, right, top = pen.bounds
    return (left + right) / 2, (bottom + top) / 2


font = TTFont(SOURCE)
subsetter = subset.Subsetter(subset.Options(layout_features=[], hinting=False))
subsetter.populate(unicodes=ICONS.values())
subsetter.subset(font)

# The source places its outlines through the side bearing, which subsetting resets: that moved every
# icon to the left. So move the outlines themselves to the middle of the advance width and line height.
line_middle = (font["hhea"].ascent + font["hhea"].descent) / 2
for code in ICONS.values():
    name = font.getBestCmap()[code]
    width = font["hmtx"][name][0]
    x, y = middle(font, code)
    pen = TTGlyphPen(None)
    font.getGlyphSet()[name].draw(TransformPen(pen, Offset(round(width / 2 - x), round(line_middle - y))))
    glyph = pen.glyph()
    glyph.recalcBounds(font["glyf"])
    font["glyf"][name] = glyph
    font["hmtx"][name] = (width, glyph.xMin)
font.save(TARGET)

font = TTFont(TARGET)
for icon, code in ICONS.items():
    x, y = middle(font, code)
    width = font["hmtx"][font.getBestCmap()[code]][0]
    assert abs(x - width / 2) <= 1 and abs(y - line_middle) <= 1, f"{icon} is off centre"
    print(f"{icon}: centred at {x}, {y}")
