#!/usr/bin/env python3
"""Zero-dependency PNG launcher icon generator for TIRO MART Android APK.

Renders the navy badge, red/cream striped awning, cyan robot visor, and
golden shopping cart at 384x384, then box-downsamples into mdpi..xxxhdpi
square (rounded-rect) and round launcher mipmap PNGs.
"""

from pathlib import Path
import math
import struct
import zlib

ROOT = Path(__file__).resolve().parent.parent
RES_DIR = ROOT / "android" / "app" / "src" / "main" / "res"

DENSITIES = [
    ("mipmap-mdpi", 48),
    ("mipmap-hdpi", 72),
    ("mipmap-xhdpi", 96),
    ("mipmap-xxhdpi", 144),
    ("mipmap-xxxhdpi", 192),
]

SIZE = 384  # Master canvas size (exact 2x xxxhdpi)


def hex_rgba(h, a=255):
    h = h.lstrip("#")
    return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16), a)


NAVY_TOP = hex_rgba("#18305a")
NAVY_BOT = hex_rgba("#0f172a")
BLUE_LINE = hex_rgba("#2563eb")
RED_AWNING = hex_rgba("#dc2626")
RED_DARK = hex_rgba("#b91c1c")
CREAM = hex_rgba("#fef3c7")
GOLD = hex_rgba("#fde047")
CYAN = hex_rgba("#38bdf8")


def dist_to_segment(px, py, ax, ay, bx, by):
    vx, vy = bx - ax, by - ay
    wx, wy = px - ax, py - ay
    c1 = vx * wx + vy * wy
    if c1 <= 0.0:
        return math.hypot(px - ax, py - ay)
    c2 = vx * vx + vy * vy
    if c2 <= c1:
        return math.hypot(px - bx, py - by)
    t = c1 / c2
    return math.hypot(px - (ax + t * vx), py - (ay + t * vy))


def blend(dst, src, alpha):
    if alpha <= 0.0:
        return dst
    if alpha >= 1.0:
        return src
    dr, dg, db, da = dst
    sr, sg, sb, sa = src
    ia = 1.0 - alpha
    return (
        int(dr * ia + sr * alpha + 0.5),
        int(dg * ia + sg * alpha + 0.5),
        int(db * ia + sb * alpha + 0.5),
        int(max(da, sa * alpha + da * ia)),
    )


def rounded_rect_alpha(px, py, cx, cy, hw, hh, rad):
    dx = abs(px - cx) - (hw - rad)
    dy = abs(py - cy) - (hh - rad)
    outside = math.hypot(max(dx, 0.0), max(dy, 0.0)) + min(max(dx, dy), 0.0) - rad
    return max(0.0, min(1.0, 0.5 - outside))


def circle_alpha(px, py, cx, cy, r):
    return max(0.0, min(1.0, 0.5 + (r - math.hypot(px - cx, py - cy))))


def render_master(shape):
    """Return RGBA bytearray of SIZE x SIZE for 'square' or 'round'."""
    buf = bytearray(SIZE * SIZE * 4)
    scale = SIZE / 108.0

    # Cart polyline points in 108x108 icon coordinate space
    cart_segs = [
        (27.0, 55.0, 36.5, 55.0),
        (36.5, 55.0, 42.0, 74.0),
        (42.0, 74.0, 69.0, 74.0),
        (69.0, 74.0, 75.5, 60.0),
        (75.5, 60.0, 39.5, 60.0),
    ]
    cart_bar = (41.0, 67.0, 71.5, 67.0)

    for y in range(SIZE):
        vy = (y + 0.5) / scale
        for x in range(SIZE):
            vx = (x + 0.5) / scale

            if shape == "round":
                mask = circle_alpha(vx, vy, 54.0, 54.0, 50.0)
            else:
                mask = rounded_rect_alpha(vx, vy, 54.0, 54.0, 50.0, 50.0, 14.0)

            if mask <= 0.0:
                continue

            # Background badge
            col = NAVY_BOT if vy >= 75.0 else NAVY_TOP
            if 71.5 <= vy <= 75.5:
                col = BLUE_LINE

            # Subtle inner rim highlight
            if shape == "round":
                d_edge = abs(math.hypot(vx - 54.0, vy - 54.0) - 48.2)
            else:
                dx = abs(vx - 54.0) - (48.2 - 12.2)
                dy = abs(vy - 54.0) - (48.2 - 12.2)
                d_edge = abs(math.hypot(max(dx, 0.0), max(dy, 0.0)) + min(max(dx, dy), 0.0) - 12.2)
            if d_edge < 1.2:
                col = blend(col, (255, 255, 255, 255), 0.16 * (1.0 - d_edge / 1.2))

            # Awning trapezoid (y 24..40)
            if 23.0 <= vy <= 41.0:
                t = max(0.0, min(1.0, (vy - 24.0) / 16.0))
                half_w = 34.0 + t * 7.0
                if abs(vx - 54.0) <= half_w and 24.0 <= vy <= 40.0:
                    # 7 stripes across the awning
                    u = (vx - (54.0 - half_w)) / (2.0 * half_w)
                    stripe_idx = int(u * 7.0)
                    col = CREAM if (stripe_idx % 2 == 1) else RED_AWNING

            # Scalloped awning rim
            if 39.5 <= vy <= 47.0 and 13.0 <= vx <= 95.0:
                for i in range(7):
                    scx = 18.8 + i * 11.73
                    sa = circle_alpha(vx, vy, scx, 40.2, 5.9)
                    if sa > 0.0:
                        col = blend(col, RED_DARK, sa)

            # Robot visor sparkle under awning
            va = rounded_rect_alpha(vx, vy, 59.5, 53.0, 9.5, 4.4, 3.2)
            if va > 0.0:
                col = blend(col, CYAN, va)

            # Golden shopping cart strokes
            min_d = 999.0
            for ax, ay, bx, by in cart_segs:
                d = dist_to_segment(vx, vy, ax, ay, bx, by)
                if d < min_d:
                    min_d = d
            ca = max(0.0, min(1.0, 0.5 + (2.7 - min_d)))
            if ca > 0.0:
                col = blend(col, GOLD, ca)

            bd = dist_to_segment(vx, vy, *cart_bar)
            ba = max(0.0, min(1.0, 0.5 + (1.6 - bd)))
            if ba > 0.0:
                col = blend(col, GOLD, ba)

            # Cart wheels
            for wcx in (44.5, 67.0):
                wa = circle_alpha(vx, vy, wcx, 82.0, 4.5)
                if wa > 0.0:
                    col = blend(col, GOLD, wa)

            idx = (y * SIZE + x) * 4
            buf[idx] = col[0]
            buf[idx + 1] = col[1]
            buf[idx + 2] = col[2]
            buf[idx + 3] = int(255 * mask + 0.5)

    return buf


def downsample_box(src, src_size, dst_size):
    out = bytearray(dst_size * dst_size * 4)
    ratio = src_size / dst_size
    for dy in range(dst_size):
        sy0 = int(dy * ratio)
        sy1 = min(src_size, max(sy0 + 1, int((dy + 1) * ratio)))
        for dx in range(dst_size):
            sx0 = int(dx * ratio)
            sx1 = min(src_size, max(sx0 + 1, int((dx + 1) * ratio)))
            ra = ga = ba = aa = 0.0
            count = 0
            for sy in range(sy0, sy1):
                row_off = sy * src_size * 4
                for sx in range(sx0, sx1):
                    p = row_off + sx * 4
                    a = src[p + 3] / 255.0
                    ra += src[p] * a
                    ga += src[p + 1] * a
                    ba += src[p + 2] * a
                    aa += a
                    count += 1
            di = (dy * dst_size + dx) * 4
            if aa > 1e-6:
                out[di] = int(min(255, round(ra / aa)))
                out[di + 1] = int(min(255, round(ga / aa)))
                out[di + 2] = int(min(255, round(ba / aa)))
                out[di + 3] = int(min(255, round((aa / count) * 255.0)))
    return out


def write_png(path, width, height, rgba):
    def chunk(tag, data):
        crc = zlib.crc32(tag + data) & 0xFFFFFFFF
        return struct.pack(">I", len(data)) + tag + data + struct.pack(">I", crc)

    raw = bytearray()
    stride = width * 4
    for y in range(height):
        raw.append(0)
        start = y * stride
        raw.extend(rgba[start : start + stride])

    ihdr = struct.pack(">IIBBBBB", width, height, 8, 6, 0, 0, 0)
    png = b"\x89PNG\r\n\x1a\n"
    png += chunk(b"IHDR", ihdr)
    png += chunk(b"IDAT", zlib.compress(bytes(raw), level=9))
    png += chunk(b"IEND", b"")
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(png)


def main():
    square_master = render_master("square")
    round_master = render_master("round")
    for folder, px in DENSITIES:
        out_dir = RES_DIR / folder
        write_png(out_dir / "ic_launcher.png", px, px, downsample_box(square_master, SIZE, px))
        write_png(out_dir / "ic_launcher_round.png", px, px, downsample_box(round_master, SIZE, px))
    print(f"Generated {len(DENSITIES) * 2} Android launcher PNG icons in {RES_DIR}")


if __name__ == "__main__":
    main()
