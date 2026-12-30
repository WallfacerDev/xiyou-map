#!/usr/bin/env python3
"""用思源宋体（SIL OFL 1.1）的「西」字生成网页、桌面和 Android 全套图标。

依赖：pip install pillow fonttools
字体：https://github.com/adobe-fonts/source-han-serif/raw/release/SubsetOTF/CN/SourceHanSerifCN-Bold.otf
用法：python scripts/make_icons.py <SourceHanSerifCN-Bold.otf>
"""
import sys
from pathlib import Path

from fontTools.misc.transform import Transform
from fontTools.pens.boundsPen import BoundsPen
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.ttLib import TTFont
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1]
RES = ROOT / "src-tauri/gen/android/app/src/main/res"
PAPER, RING, INK = "#f3eee4", "#b5452f", "#1b1611"
SS = 4


def draw_icon(font_path, size, ring=0.367, shape="square"):
    """ring 为圆环外半径占边长的比例；shape 为 square / rounded / round / none。"""
    n = size * SS
    img = Image.new("RGBA", (n, n), PAPER if shape == "square" else (243, 238, 228, 0))
    d = ImageDraw.Draw(img)
    if shape == "rounded":
        d.rounded_rectangle((0, 0, n - 1, n - 1), radius=n * 0.156, fill=PAPER)
    elif shape == "round":
        d.ellipse((0, 0, n - 1, n - 1), fill=PAPER)
    c, r = n / 2, n * ring
    d.ellipse((c - r, c - r, c + r, c + r), outline=RING, width=max(1, round(r * 0.128)))
    font = ImageFont.truetype(str(font_path), round(r * 1.02))
    x0, y0, x1, y1 = d.textbbox((0, 0), "西", font=font)
    d.text((c - (x0 + x1) / 2, c - (y0 + y1) / 2), "西", font=font, fill=INK)
    return img.resize((size, size), Image.LANCZOS)


def favicon(font_path):
    font = TTFont(font_path)
    glyphs = font.getGlyphSet()
    glyph = glyphs[font.getBestCmap()[ord("西")]]
    bounds = BoundsPen(glyphs)
    glyph.draw(bounds)
    x0, y0, x1, y1 = bounds.bounds
    k = 24 / font["head"].unitsPerEm
    pen = SVGPathPen(glyphs, ntos=lambda v: f"{v:.2f}".rstrip("0").rstrip("."))
    move = Transform(k, 0, 0, -k, 32 - k * (x0 + x1) / 2, 32 + k * (y0 + y1) / 2)
    glyph.draw(TransformPen(pen, move))
    return (
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" role="img" aria-label="西游取经路">\n'
        f'  <rect width="64" height="64" rx="10" fill="{PAPER}"/>\n'
        f'  <circle cx="32" cy="32" r="22" fill="none" stroke="{RING}" stroke-width="3"/>\n'
        f'  <path fill="{INK}" d="{pen.getCommands()}"/>\n'
        "</svg>\n"
    )


def main():
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    font = Path(sys.argv[1])
    assets, icons = ROOT / "assets", ROOT / "src-tauri/icons"

    (assets / "favicon.svg").write_text(favicon(font), encoding="utf-8")
    draw_icon(font, 180).save(assets / "apple-touch-icon.png", optimize=True)
    draw_icon(font, 192).save(assets / "icon-192.png", optimize=True)
    draw_icon(font, 512).save(assets / "icon-512.png", optimize=True)
    draw_icon(font, 512, ring=0.28).save(assets / "icon-512-maskable.png", optimize=True)

    for name, size in (("32x32", 32), ("128x128", 128), ("app-icon", 1024)):
        draw_icon(font, size, shape="rounded").save(icons / f"{name}.png", optimize=True)
    draw_icon(font, 1024, shape="rounded").save(icons / "icon.icns")
    sizes = [16, 24, 32, 48, 64, 256]
    frames = [draw_icon(font, s, shape="rounded") for s in sizes]
    frames[-1].save(icons / "icon.ico", sizes=[(s, s) for s in sizes], append_images=frames[:-1])

    for density, k in (("mdpi", 1), ("hdpi", 1.5), ("xhdpi", 2), ("xxhdpi", 3), ("xxxhdpi", 4)):
        out = RES / f"mipmap-{density}"
        draw_icon(font, int(48 * k), shape="rounded").save(out / "ic_launcher.png", optimize=True)
        draw_icon(font, int(48 * k), shape="round").save(out / "ic_launcher_round.png", optimize=True)
        # 自适应图标只保证中央 66/108 可见，圆环须落在其中
        draw_icon(font, int(108 * k), ring=0.27, shape="none").save(
            out / "ic_launcher_foreground.png", optimize=True
        )
    print("图标已生成")


if __name__ == "__main__":
    main()
