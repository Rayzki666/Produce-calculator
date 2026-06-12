#!/usr/bin/env python3
"""Generate PWA icons (no dependencies — writes PNGs with zlib/struct).

Dark green tile with a white pixel-style "$" glyph.
Usage: python3 tools/gen_icons.py
"""
import os
import struct
import zlib

# 5x7 bitmap of '$'
GLYPH = [
    0b00100,
    0b01111,
    0b10100,
    0b01110,
    0b00101,
    0b11110,
    0b00100,
]

BG_TOP = (22, 101, 52)      # #166534
BG_BOT = (16, 73, 39)
FG = (255, 255, 255)


def write_png(path, size):
    cell = size // 11
    gw, gh = 5 * cell, 7 * cell
    ox, oy = (size - gw) // 2, (size - gh) // 2

    rows = []
    for y in range(size):
        t = y / (size - 1)
        bg = tuple(round(BG_TOP[i] + (BG_BOT[i] - BG_TOP[i]) * t) for i in range(3))
        row = bytearray(b"\x00")
        for x in range(size):
            px = bg
            cx, cy = (x - ox) // cell, (y - oy) // cell
            if 0 <= cx < 5 and 0 <= cy < 7 and (GLYPH[cy] >> (4 - cx)) & 1:
                px = FG
            row += bytes(px)
        rows.append(bytes(row))

    def chunk(tag, data):
        out = struct.pack(">I", len(data)) + tag + data
        return out + struct.pack(">I", zlib.crc32(tag + data) & 0xFFFFFFFF)

    ihdr = struct.pack(">IIBBBBB", size, size, 8, 2, 0, 0, 0)
    png = (b"\x89PNG\r\n\x1a\n"
           + chunk(b"IHDR", ihdr)
           + chunk(b"IDAT", zlib.compress(b"".join(rows), 9))
           + chunk(b"IEND", b""))
    with open(path, "wb") as f:
        f.write(png)
    print(f"wrote {path} ({size}x{size})")


if __name__ == "__main__":
    here = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    icons = os.path.join(here, "icons")
    os.makedirs(icons, exist_ok=True)
    write_png(os.path.join(icons, "icon-192.png"), 192)
    write_png(os.path.join(icons, "icon-512.png"), 512)
    write_png(os.path.join(icons, "apple-touch-icon.png"), 180)
