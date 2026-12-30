#!/usr/bin/env python3
"""程序绘制写意山水底图 assets/terrain_relief.webp。

笔墨由程序生成，不使用地形、海岸线或国界数据，不表示真实疆域。
构图取「平远」：远山淡、近山浓，云断山腰，水路留白，路线一带略提亮，便于针脚与字迹。
坐标使用 js/app.js 的 SVG 单位（VB = -80 -40 1160 780）。

依赖：pip install pillow numpy
用法：python scripts/make_terrain.py
"""
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parents[1]
VB_X, VB_Y, VB_W, VB_H = -80, -40, 1160, 780
PX = 2
W, H = VB_W * PX, VB_H * PX

PAPER = np.array([244, 236, 216], np.float32)
INK = np.array([46, 44, 40], np.float32)
INK_SOFT = np.array([92, 86, 76], np.float32)
AZURE = np.array([78, 108, 104], np.float32)
OCHRE = np.array([156, 118, 74], np.float32)
CINNABAR = np.array([168, 68, 42], np.float32)
WATER = np.array([168, 188, 184], np.float32)
MIST = np.array([246, 240, 226], np.float32)
GOLD = np.array([168, 138, 78], np.float32)

# 八十一难在画面上的大致走向，只用来给路线留白，不是实测坐标。
ROUTE = [
    (704, 430), (565, 398), (516, 388), (498, 375), (450, 327), (390, 297),
    (302, 276), (268, 270), (238, 278), (178, 300), (125, 329), (92, 348),
    (59, 363), (40, 372), (17, 390), (33, 408), (60, 431), (96, 458),
    (137, 491), (180, 513), (217, 525), (256, 536),
]
RIVERS = [
    ("流沙河", [(436, 150), (404, 215), (412, 262), (389, 298), (398, 345), (366, 400), (384, 470)], 11),
    ("通天河", [(150, 205), (108, 262), (118, 306), (93, 347), (106, 392), (150, 420), (214, 432)], 10),
    ("凌云渡", [(330, 455), (290, 492), (262, 512), (243, 535), (250, 580), (212, 640), (226, 745)], 9),
    ("洪江渡", [(600, 560), (640, 500), (690, 462), (704, 431), (752, 398), (770, 340), (838, 290)], 10),
]
FIRE = (42, 371)
LING = (256, 536)

rng = np.random.default_rng(27)


def px(x, y):
    return (x - VB_X) * PX, (y - VB_Y) * PX


def noise1(n, step, amp=1.0):
    k = max(2, int(n / step) + 3)
    return np.interp(np.arange(n) / step, np.arange(k), rng.uniform(-1, 1, k)) * amp


def noise2(w, h, cell):
    small = rng.uniform(0, 255, (max(2, h // cell + 2), max(2, w // cell + 2))).astype(np.uint8)
    img = Image.fromarray(small).resize((w, h), Image.BICUBIC)
    return np.asarray(img, np.float32) / 255


def curve(points, n=48):
    p = np.array([points[0], *points, points[-1]], np.float32)
    t = np.linspace(0, 1, n, endpoint=False)[:, None]
    out = [
        0.5 * (2 * p[i] + (p[i + 1] - p[i - 1]) * t
               + (2 * p[i - 1] - 5 * p[i] + 4 * p[i + 1] - p[i + 2]) * t ** 2
               + (3 * p[i] - p[i - 1] - 3 * p[i + 1] + p[i + 2]) * t ** 3)
        for i in range(1, len(p) - 2)
    ]
    return np.vstack([*out, p[-1:]])


ROUTE_PTS = curve(ROUTE, 28)
RIVER_PTS = np.vstack([curve(p, 24) for _, p, _ in RIVERS])


def dist(points, x, y):
    return float(np.hypot(points[:, 0] - x, points[:, 1] - y).min())


def blend(canvas, box, color, alpha):
    x0, y0, x1, y1 = box
    a = np.clip(alpha, 0, 1)[..., None]
    canvas[y0:y1, x0:x1] = canvas[y0:y1, x0:x1] * (1 - a) + color * a


def paper_ground(canvas):
    fiber = (noise2(W, H, 3) - 0.5) * 7 + (noise2(W, H, 18) - 0.5) * 5
    canvas += fiber[..., None]
    stain = noise2(W, H, 90)
    blend(canvas, (0, 0, W, H), np.array([232, 214, 184], np.float32), np.clip((stain - 0.62) * 0.18, 0, 0.08))


def ridge_profile(n, kind):
    t = np.linspace(0, 1, n)
    if kind == "round":
        lobes = [(rng.uniform(0.2, 0.8), rng.uniform(0.55, 0.9), rng.uniform(0.22, 0.38))]
    elif kind == "twin":
        lobes = [
            (rng.uniform(0.22, 0.4), rng.uniform(0.7, 1.0), rng.uniform(0.16, 0.26)),
            (rng.uniform(0.58, 0.8), rng.uniform(0.55, 0.9), rng.uniform(0.16, 0.28)),
        ]
    elif kind == "ridge":
        lobes = [
            (rng.uniform(0.18, 0.34), rng.uniform(0.45, 0.7), rng.uniform(0.2, 0.32)),
            (rng.uniform(0.42, 0.62), rng.uniform(0.75, 1.05), rng.uniform(0.14, 0.24)),
            (rng.uniform(0.7, 0.86), rng.uniform(0.4, 0.68), rng.uniform(0.18, 0.3)),
        ]
    else:
        lobes = [(rng.uniform(0.38, 0.62), 1.0, rng.uniform(0.28, 0.42))]
    profile = np.zeros(n)
    for c, a, s in lobes:
        profile = np.maximum(profile, a * np.exp(-((t - c) / s) ** 2))
    rough = noise1(n, 28, 0.05) + noise1(n, 11, 0.03) + noise1(n, 4, 0.012)
    envelope = np.sin(np.pi * np.clip(t, 0, 1)) ** 0.55
    return np.clip(profile * envelope + rough * envelope, 0, 1.15)


def draw_peak(canvas, x, y, w, h, tone, tint, kind="peak", far=False):
    cx, base = px(x, y)
    n, tall = max(12, int(w * PX)), max(10, int(h * PX))
    profile = ridge_profile(n, kind)
    ridge = tall * 1.08 - profile * tall
    rows = np.arange(int(tall * 1.12))[:, None]
    depth = rows - ridge[None, :]
    inside = np.clip(depth + 0.6, 0, 1)
    fade = np.clip((tall * 1.12 - rows) / (tall * (0.78 if far else 0.58)), 0, 1) ** (1.05 if far else 1.35)
    side = np.sin(np.pi * np.linspace(0, 1, n))[None, :] ** 0.28
    slope = np.gradient(ridge)
    slope = np.convolve(slope, np.ones(11) / 11, "same")
    shade = 0.58 + 0.42 * np.clip(slope, -1, 1)[None, :]

    cols = np.arange(n)[None, :]
    drift = np.clip((cols - depth * 0.22).astype(int), 0, n - 1)
    streak = noise1(n, 2.6) * 0.55 + noise1(n, 7) * 0.45
    dry = noise2(n, len(rows), 5)
    texture = np.clip(streak[drift] * 1.35 - 0.2, 0, 1) * np.clip(dry * 1.6 - 0.45, 0, 1)
    if far:
        texture *= 0.35

    wash = np.exp(-np.maximum(depth, 0) / (tall * (0.5 if far else 0.30)))
    dark = tone * ((0.46 if far else 0.68) * wash * shade + (0.22 if far else 0.48) * texture * np.exp(-np.maximum(depth, 0) / (tall * 0.52)))
    line = np.exp(-(((depth - 1.0) / (1.9 if far else 1.15)) ** 2)) * tone * (0.55 if far else 0.95)

    left, top = int(cx - n / 2), int(base - tall * 1.08)
    x0, y0, x1, y1 = max(0, left), max(0, top), min(W, left + n), min(H, top + len(rows))
    if x1 <= x0 or y1 <= y0:
        return
    cut = np.s_[y0 - top:y1 - top, x0 - left:x1 - left]
    box = (x0, y0, x1, y1)
    paper_a = (inside * fade * side)[cut] * (0.78 if far else 0.94)
    blend(canvas, box, PAPER, paper_a)
    tint_w = 0.28 if far else (0.86 if tint is CINNABAR else 0.42)
    blend(canvas, box, tint, np.clip(inside * fade * side * wash * tone * tint_w, 0, 1)[cut])
    ink = INK_SOFT if far else (INK * 0.58 + tint * 0.42)
    blend(canvas, box, ink, np.clip(inside * fade * side * dark, 0, 0.92)[cut])
    blend(canvas, box, INK if not far else INK_SOFT, np.clip(line * fade * side, 0, 0.88)[cut])

    if far or h < 22:
        return
    # 皴笔：顺坡短线，疏而不乱
    strokes = Image.new("L", (x1 - x0, y1 - y0), 0)
    d = ImageDraw.Draw(strokes)
    count = int(np.clip(w / 7, 4, 16))
    for _ in range(count):
        u = rng.uniform(0.18, 0.82)
        col = int(u * (n - 1))
        top_y = ridge[col]
        length = rng.uniform(0.18, 0.42) * tall
        x_a = col + left - x0
        y_a = top_y + top - y0 + rng.uniform(2, 8)
        x_b = x_a + rng.uniform(-4, 5) + np.sign(u - 0.5) * rng.uniform(1, 5)
        y_b = y_a + length
        d.line((x_a, y_a, x_b, y_b), fill=int(110 + 80 * tone), width=1)
    a = np.asarray(strokes.filter(ImageFilter.GaussianBlur(0.35)), np.float32) / 255
    blend(canvas, box, INK, a * 0.38 * tone)


def draw_river(canvas, points, width):
    path = curve(points, 64)
    mask, veil = Image.new("L", (W, H), 0), Image.new("L", (W, H), 0)
    d, v = ImageDraw.Draw(mask), ImageDraw.Draw(veil)
    ends = np.clip(np.minimum(np.linspace(0, 1, len(path)), np.linspace(1, 0, len(path))) * 3.2, 0, 1)
    wobble = 1 + noise1(len(path), 18, 0.18)
    for (x, y), e, k in zip(path, ends, wobble):
        cx, cy = px(x, y)
        r = width * PX * 0.42 * k * (0.5 + 0.5 * e)
        d.ellipse((cx - r, cy - r, cx + r, cy + r), fill=255)
        v.ellipse((cx - r - 18, cy - r - 18, cx + r + 18, cy + r + 18), fill=int(230 * e))
    shape = np.asarray(mask.filter(ImageFilter.GaussianBlur(3.4)), np.float32) / 255
    fade = np.asarray(veil.filter(ImageFilter.GaussianBlur(10)), np.float32) / 255
    body = shape * fade
    inner = np.asarray(mask.filter(ImageFilter.GaussianBlur(12)), np.float32) / 255
    blend(canvas, (0, 0, W, H), WATER, body * (0.72 - 0.28 * inner))
    bank = np.clip(shape * (1 - shape) * 3.6, 0, 1) * fade
    blend(canvas, (0, 0, W, H), INK, bank * 0.34)

    waves = Image.new("L", (W, H), 0)
    d = ImageDraw.Draw(waves)
    for i in range(18, len(path) - 18, 14):
        x, y = path[i] + rng.uniform(-0.18, 0.18, 2) * width
        cx, cy = px(x, y)
        r = rng.uniform(5, 9)
        d.arc((cx - r, cy - r * 0.35, cx + r * 0.2, cy + r * 0.35), 200, 340, fill=90, width=1)
    blend(canvas, (0, 0, W, H), INK_SOFT, np.asarray(waves, np.float32) / 255 * 0.28 * body)


def draw_sea(canvas):
    """东侧淡墨水意，不作海岸线。"""
    yy, xx = np.mgrid[0:H, 0:W]
    # 花果山一带在画面右上，洪江渡在右中
    cx, cy = px(860, 360)
    field = np.exp(-(((xx - cx) / 280) ** 2 + ((yy - cy) / 340) ** 2))
    field *= 0.55 + 0.45 * noise2(W, H, 40)
    blend(canvas, (0, 0, W, H), WATER, np.clip(field * 0.28, 0, 0.28))
    ripples = Image.new("L", (W, H), 0)
    d = ImageDraw.Draw(ripples)
    for i in range(18):
        x = cx + rng.uniform(-180, 160)
        y = cy + rng.uniform(-220, 220)
        r = rng.uniform(10, 22)
        d.arc((x - r, y - r * 0.28, x + r, y + r * 0.28), 200, 340, fill=70, width=1)
    a = np.asarray(ripples.filter(ImageFilter.GaussianBlur(0.6)), np.float32) / 255
    blend(canvas, (0, 0, W, H), INK_SOFT, a * field * 0.35)


def draw_pines(canvas, spots):
    layer = Image.new("L", (W, H), 0)
    d = ImageDraw.Draw(layer)
    for x, y in spots:
        for _ in range(int(rng.integers(2, 5))):
            cx, cy = px(x + rng.uniform(-8, 8), y + rng.uniform(-2, 3))
            s = rng.uniform(5, 9)
            d.line((cx, cy, cx + rng.uniform(-0.6, 0.6), cy - s * 1.55), fill=150, width=1)
            for k in range(3):
                r = s * (0.7 - 0.16 * k)
                yy = cy - s * (0.7 + 0.42 * k)
                d.polygon([(cx, yy - r * 0.55), (cx - r, yy + r * 0.18), (cx + r, yy + r * 0.18)], fill=130)
    a = np.asarray(layer.filter(ImageFilter.GaussianBlur(0.6)), np.float32) / 255
    blend(canvas, (0, 0, W, H), INK * 0.55 + AZURE * 0.45, a * 0.55)


def draw_temple(canvas, x, y, scale=1.0):
    layer = Image.new("L", (W, H), 0)
    d = ImageDraw.Draw(layer)
    cx, cy = px(x, y)
    w, h = 16 * PX * scale, 10 * PX * scale
    d.polygon([(cx - w, cy), (cx, cy - h * 0.7), (cx + w, cy)], fill=140)
    d.rectangle((cx - w * 0.55, cy, cx + w * 0.55, cy + h * 0.7), fill=120)
    a = np.asarray(layer.filter(ImageFilter.GaussianBlur(0.5)), np.float32) / 255
    blend(canvas, (0, 0, W, H), INK, a * 0.35)


def cloud_band(canvas, y, amp, alpha, blur):
    layer = Image.new("L", (W, H), 0)
    d = ImageDraw.Draw(layer)
    path = []
    for x in range(-20, 1180, 18):
        yy = y + amp * np.sin(x / 70 + y) + rng.uniform(-6, 6)
        path.append(px(x, yy))
    if len(path) > 1:
        d.line(path, fill=255, width=int(18 * PX), joint="curve")
    a = np.asarray(layer.filter(ImageFilter.GaussianBlur(blur)), np.float32) / 255
    blend(canvas, (0, 0, W, H), MIST, a * alpha)


def mist(canvas):
    band = noise2(W, H, 160) * 0.55 + noise2(W, H, 55) * 0.45
    band = np.asarray(
        Image.fromarray((band * 255).astype(np.uint8)).resize((W, H // 4)).resize((W, H), Image.BICUBIC),
        np.float32,
    ) / 255
    alpha = np.clip((band - 0.52) * 2.2, 0, 0.42)

    line = Image.new("L", (W // 4, H // 4), 0)
    pts = [tuple(v / 4 for v in px(x, y)) for x, y in ROUTE_PTS]
    ImageDraw.Draw(line).line(pts, fill=255, width=13, joint="curve")
    glow = np.asarray(line.filter(ImageFilter.GaussianBlur(8)).resize((W, H), Image.BICUBIC), np.float32) / 255
    blend(canvas, (0, 0, W, H), PAPER, np.clip(alpha * 0.85 + glow * 0.32, 0, 0.68))

    x, y = np.arange(W)[None, :], np.arange(H)[:, None]
    edge = np.minimum(np.minimum(x, W - 1 - x) / 150, np.minimum(y, H - 1 - y) / 120)
    blend(canvas, (0, 0, W, H), PAPER, 1 - np.clip(edge, 0, 1) ** 0.75)


def far_ranges(canvas):
    """远山如眉，只作淡墨平远。"""
    for y, tone, h in ((18, 0.22, 34), (58, 0.28, 42), (108, 0.24, 30)):
        x = -70
        while x < 1100:
            w = rng.uniform(70, 130)
            draw_peak(canvas, x + w * 0.5, y + rng.uniform(-4, 6), w, h * rng.uniform(0.8, 1.15),
                      tone * rng.uniform(0.85, 1.1), AZURE, kind="ridge", far=True)
            x += w * rng.uniform(0.42, 0.62)


def place_peaks():
    peaks, pines = [], []
    # 中近景：沿山势疏密相间，避开路线与河道
    for gy in range(70, 740, 36):
        for gx in range(-70, 1080, 62):
            x, y = gx + rng.uniform(-22, 22), gy + rng.uniform(-12, 12)
            route, river = dist(ROUTE_PTS, x, y - 6), dist(RIVER_PTS, x, y - 6)
            if route < 22 or river < 20 or rng.random() < 0.38:
                continue
            east = np.clip((x - 620) / 400, 0, 1)
            if rng.random() < east * 0.62:
                continue
            south = np.clip((y - 430) / 220, 0, 1)
            near = np.clip((min(route, river * 1.25) - 16) / 90, 0, 1)
            big = 0.48 + 0.52 * near + 0.12 * south
            h = rng.uniform(42, 92) * big
            w = h * rng.uniform(1.25, 2.05)
            tone = rng.uniform(0.62, 1.0) * (1 - 0.42 * east) * (0.86 + 0.18 * south)
            tint = AZURE if rng.random() < 0.62 else OCHRE
            if np.hypot(x - FIRE[0], (y - FIRE[1]) * 1.15) < 70:
                tint, tone = CINNABAR, 1.0
            if np.hypot(x - LING[0], (y - LING[1]) * 1.1) < 48:
                tint, tone = GOLD, min(1.0, tone + 0.15)
            kind = rng.choice(["peak", "round", "twin", "ridge"], p=[0.34, 0.22, 0.22, 0.22])
            peaks.append((y, x, w, h, tone, tint, kind, False))
            if rng.random() < 0.55:
                s = rng.uniform(0.38, 0.62)
                peaks.append((y + rng.uniform(3, 10), x + rng.uniform(-0.5, 0.5) * w,
                              w * s, h * s, tone * 0.9, tint, "peak", False))
            if tint is not CINNABAR and rng.random() < 0.28 and east < 0.55:
                pines.append((x + rng.uniform(-0.25, 0.25) * w, y + 4))
    # 近景主山：南缘与西缘压住画面，避免满纸碎峰
    for x, y, w, h, kind, tint in (
        (90, 700, 150, 92, "ridge", AZURE),
        (250, 710, 170, 100, "twin", OCHRE),
        (430, 705, 140, 86, "ridge", AZURE),
        (620, 700, 130, 78, "round", OCHRE),
        (-20, 520, 120, 80, "peak", AZURE),
        (980, 180, 110, 64, "twin", AZURE),
    ):
        if dist(ROUTE_PTS, x, y) > 36:
            peaks.append((y, x, w, h, 0.92, tint, kind, False))
    # 火焰山主峰
    for dx, dy, w, h, kind in ((-28, -8, 72, 46, "twin"), (6, -14, 88, 64, "ridge"), (40, -6, 58, 40, "peak")):
        peaks.append((FIRE[1] + dy, FIRE[0] + dx, w, h, 1.0, CINNABAR, kind, False))
    # 灵山略高、略淡金
    for dx, dy, w, h, kind in ((-22, -6, 64, 52, "peak"), (10, -16, 78, 70, "ridge"), (36, -4, 50, 40, "round")):
        peaks.append((LING[1] + dy, LING[0] + dx, w, h, 0.78, GOLD, kind, False))
    return peaks, pines


def main():
    canvas = np.empty((H, W, 3), np.float32)
    canvas[:] = PAPER
    paper_ground(canvas)
    draw_sea(canvas)
    far_ranges(canvas)
    for _, points, width in RIVERS:
        draw_river(canvas, points, width)

    peaks, pines = place_peaks()
    for y, x, w, h, tone, tint, kind, far in sorted(peaks, key=lambda p: p[0]):
        draw_peak(canvas, x, y, w, h, tone, tint, kind=kind, far=far)
    draw_pines(canvas, [p for p in pines if dist(ROUTE_PTS, *p) > 16 and dist(RIVER_PTS, *p) > 14])
    draw_temple(canvas, 548, 372, 0.85)  # 长安一带
    draw_temple(canvas, 248, 518, 1.05)  # 灵山

    for y, amp, alpha, blur in ((142, 12, 0.48, 18), (246, 16, 0.40, 20), (404, 14, 0.38, 19), (548, 12, 0.34, 17)):
        cloud_band(canvas, y, amp, alpha, blur)
    mist(canvas)

    grain = (noise2(W, H, 2) - 0.5) * 4.2 + (noise2(W, H, 36) - 0.5) * 5
    canvas += grain[..., None]
    out = ROOT / "assets" / "terrain_relief.webp"
    Image.fromarray(np.clip(canvas + 0.5, 0, 255).astype(np.uint8)).save(out, quality=84, method=6)
    print(f"{out.relative_to(ROOT)} {W}x{H} {out.stat().st_size // 1024} KB")


if __name__ == "__main__":
    main()
