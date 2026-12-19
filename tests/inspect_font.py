"""Independent reconstruction of a Gridglyph project from a downloaded TTF.
Optional dependencies: fonttools and Pillow with FreeType support.
"""
import json, sys
from pathlib import Path
from fontTools.ttLib import TTFont
from PIL import ImageFont, Image, ImageDraw

def verify(file, source):
    obj = json.loads(source.read_text(encoding="utf-8"))
    raster = ImageFont.truetype(str(file), 16, layout_engine=ImageFont.Layout.BASIC)
    with TTFont(file, checkChecksums=2) as f:
        f.ensureDecompiled()
        upm = f["head"].unitsPerEm
        assert upm == 1024
        cm = f.getBestCmap()
        assert set(cm) == {g["cp"] for g in obj["glyphs"]} | {32}
        assert f["maxp"].numGlyphs == len(cm) + 1
        assert f["name"].getDebugName(1) == obj["family"]
        assert f["hhea"].ascent == obj["baseline"] * 64
        assert f["hhea"].descent == (obj["baseline"] - 16) * 64
        assert f["post"].isFixedPitch == int(obj["mono"])
        for ch, gid in cm.items():
            if ch == 32:
                expected = 16 + obj["gap"] if obj["mono"] else obj["space"]
                assert f["hmtx"][gid] == (expected * 64, 0)
        count = 0
        for g in obj["glyphs"]:
            cp, bits = g["cp"], g["bits"]
            rows = [int(bits[j:j+4], 16) for j in range(0,64,4)]
            ink = {(x,y) for y,row in enumerate(rows) for x in range(16) if row & (1 << x)}
            left = min((x for x, y in ink), default=0)
            right = max((x+1 for x, y in ink), default=0)
            shift = obj["gap"]//2 - (0 if obj["mono"] else left)
            expect = {(x+shift,y) for x,y in ink}
            width = (16 + obj["gap"]) if obj["mono"] else (right-left+obj["gap"]) if ink else obj["space"]
            lsb = (left + shift) * 64 if ink else 0
            glyph_name = cm[cp]
            assert f["hmtx"][glyph_name] == (width * 64, lsb)
            out = Image.new("L", (32,24))
            ImageDraw.Draw(out).text((2,2+obj["baseline"]),chr(cp), font=raster, anchor="ls", fill=255)
            pixels = {(x-2,y-2) for y in range(24) for x in range(32) if out.getpixel((x,y))>127}
            assert pixels==expect, (hex(cp),sorted(pixels ^ expect)[:8])
            assert {color for n,color in out.getcolors()} <= {0,255}, hex(cp)
            count += 1
    print(f"{count} glyph masks match at 16 ppem; exact FreeType pixels, metrics, cmap and table checksums.")

if __name__=="__main__":
    if not __debug__:
        raise RuntimeError("Do not disable assertions")
    verify(Path(sys.argv[1]),Path(sys.argv[2]))
