#!/usr/bin/env python3
"""Cairnlight logo generator.

Everything is drawn on a pixel grid, so every file stays crisp at any size and
can be regenerated. Run from the repo root:

    python3 scripts/brand/make_logo.py

Needs Pillow (for PNG output). SVG output has no dependencies.
"""
import os
from PIL import Image, ImageDraw, ImageFont

OUT = "web/public/brand"
DOCS = "docs"
TS_OUT = "web/src/brand/mark.ts"

# colours -------------------------------------------------------------------
NIGHT = {"bg": "#0e1116", "ink": "#e8e2d0", "amber": "#ffb340"}
DAY = {"bg": "#efe8d6", "ink": "#2b2a24", "amber": "#c4670a"}

# the mark: 16x16 grid ------------------------------------------------------
# '#' stone, 'A' light, 'a' faint glow around the light, '.' empty.
# The middle stone is pushed one cell to the right so the stack leans like
# something a person built, not a machine.
def _row(spans, ch, width=16):
    r = ["."] * width
    for a, b in spans:
        for x in range(a, b + 1):
            r[x] = ch
    return r


def mark_rows(kind="spark"):
    g = [["."] * 16 for _ in range(16)]

    def put(y, a, b, ch):
        for x in range(a, b + 1):
            g[y][x] = ch

    # light, centred over the top stone
    if kind == "spark":
        put(0, 6, 7, "A")
        put(1, 5, 8, "A")
        put(2, 6, 7, "A")
        g[1][3] = "a"
        g[1][10] = "a"
    elif kind == "check":
        # 5x3 check mark in the light colour
        for (y, x) in [(1, 4), (2, 5), (2, 6), (1, 7), (0, 8)]:
            g[y][x] = "A"
    # top stone: small, leans left
    put(4, 5, 8, "#")
    put(5, 4, 9, "#")
    put(6, 5, 8, "s")
    # middle stone: leans right
    put(8, 6, 11, "#")
    put(9, 4, 13, "#")
    put(10, 5, 12, "s")
    # bottom stone: widest, a little lopsided, four rows
    put(12, 4, 11, "#")
    put(13, 2, 13, "#")
    put(14, 1, 14, "#")
    put(15, 3, 12, "s")
    return ["".join(r) for r in g]


def bracketed(rows):
    """Put the mark between terminal-style brackets: [ mark ]"""
    w = 22
    g = [["."] * w for _ in range(16)]
    for y, r in enumerate(rows):
        for x, c in enumerate(r):
            g[y][x + 3] = c
    for y in range(0, 16):
        g[y][0] = "#"
        g[y][21] = "#"
    for x in (1, 2):
        g[0][x] = "#"
        g[15][x] = "#"
    for x in (19, 20):
        g[0][x] = "#"
        g[15][x] = "#"
    return ["".join(r) for r in g]


# bitmap letters for the wordmark (5 wide, rows 0-8: ascender, x-height, descender)
GLYPHS = {
    "c": [".....", ".....", ".XXX.", "X...X", "X....", "X...X", ".XXX.", ".....", "....."],
    "a": [".....", ".....", ".XXX.", "....X", ".XXXX", "X...X", ".XXXX", ".....", "....."],
    "i": ["X", ".", "X", "X", "X", "X", "X", ".", "."],
    "r": [".....", ".....", "X.XX.", "XX..X", "X....", "X....", "X....", ".....", "....."],
    "n": [".....", ".....", "X.XX.", "XX..X", "X...X", "X...X", "X...X", ".....", "....."],
    "l": ["X", "X", "X", "X", "X", "X", "X", ".", "."],
    "g": [".....", ".....", ".XXXX", "X...X", "X...X", ".XXXX", "....X", "X...X", ".XXX."],
    "h": ["X....", "X....", "X.XX.", "XX..X", "X...X", "X...X", "X...X", ".....", "....."],
    "t": [".X..", ".X..", "XXX.", ".X..", ".X..", ".X.X", "..X.", "....", "...."],
}
WORD = "cairnlight"
LIT_INDEX = 6  # the 'i' in "light": its dot is the light


def wordmark_rows():
    cols = []
    for idx, ch in enumerate(WORD):
        g = GLYPHS[ch]
        w = len(g[0])
        for x in range(w):
            col = []
            for y in range(9):
                c = g[y][x]
                if c == "X":
                    col.append("A" if (idx == LIT_INDEX and ch == "i" and y == 0) else "#")
                else:
                    col.append(".")
            cols.append(col)
        if idx != len(WORD) - 1:
            cols.append(["."] * 9)
    return ["".join(cols[x][y] for x in range(len(cols))) for y in range(9)]


def paste(dst_w, dst_h, items):
    g = [["."] * dst_w for _ in range(dst_h)]
    for rows, ox, oy in items:
        for y, r in enumerate(rows):
            for x, c in enumerate(r):
                if c != ".":
                    g[oy + y][ox + x] = c
    return ["".join(r) for r in g]


def lockup_h():
    wm = wordmark_rows()
    return paste(20 + len(wm[0]), 16, [(mark_rows(), 0, 0), (wm, 20, 4)])


def lockup_v():
    wm = wordmark_rows()
    w = len(wm[0])
    return paste(w, 16 + 4 + 9, [(mark_rows(), (w - 16) // 2, 0), (wm, 0, 20)])


# SVG ------------------------------------------------------------------------
def _runs(rows, kinds):
    for y, r in enumerate(rows):
        x = 0
        while x < len(r):
            if r[x] in kinds:
                x0 = x
                while x < len(r) and r[x] == r[x0]:
                    x += 1
                yield x0, y, x - x0, r[x0]
            else:
                x += 1


def svg(rows, pal, dots=False, scale=10, mono=None, animated=False, pad=0, bg=False):
    w, h = len(rows[0]), len(rows)
    ink = mono or pal["ink"]
    amber = mono or pal["amber"]
    out = [f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{-pad} {-pad} {w+2*pad} {h+2*pad}" '
           f'width="{(w+2*pad)*scale}" height="{(h+2*pad)*scale}" shape-rendering="{"geometricPrecision" if dots else "crispEdges"}" '
           f'role="img" aria-label="Cairnlight">']
    if animated:
        out.append("<style>"
                   "@keyframes cl-flicker{0%,18%,60%,100%{opacity:1}38%{opacity:.45}}"
                   "@keyframes cl-glow{0%,100%{opacity:.12}50%{opacity:.55}}"
                   ".cl-lit{animation:cl-flicker 4.2s ease-in-out infinite}"
                   ".cl-glow{animation:cl-glow 2.6s ease-in-out infinite}"
                   "@media (prefers-reduced-motion:reduce){.cl-lit,.cl-glow{animation:none}}"
                   "</style>")
    if bg:
        out.append(f'<rect x="{-pad}" y="{-pad}" width="{w+2*pad}" height="{h+2*pad}" fill="{pal["bg"]}"/>')
    if dots:
        for y, r in enumerate(rows):
            for x, c in enumerate(r):
                if c == ".":
                    continue
                fill = ink if c in "#s" else amber
                op = ' fill-opacity="0.4"' if c == "a" else (' fill-opacity="0.6"' if c == "s" else "")
                cls = ' class="cl-lit"' if (animated and c == "A") else (' class="cl-glow"' if (animated and c == "a") else "")
                out.append(f'<circle cx="{x+0.5}" cy="{y+0.5}" r="0.46" fill="{fill}"{op}{cls}/>')
    else:
        for x, y, n, c in _runs(rows, "#Aas"):
            fill = ink if c in "#s" else amber
            op = ' fill-opacity="0.4"' if c == "a" else (' fill-opacity="0.6"' if c == "s" else "")
            cls = ' class="cl-lit"' if (animated and c == "A") else (' class="cl-glow"' if (animated and c == "a") else "")
            out.append(f'<rect x="{x}" y="{y}" width="{n}" height="{1}" fill="{fill}"{op}{cls}/>')
    out.append("</svg>")
    return "\n".join(out) + "\n"


# PNG ------------------------------------------------------------------------
def _rgb(hexs):
    return tuple(int(hexs[i:i + 2], 16) for i in (1, 3, 5))


def png(rows, pal, scale, dots=False, bg=True, margin=0, size=None):
    w, h = len(rows[0]), len(rows)
    W, H = (w + 2 * margin) * scale, (h + 2 * margin) * scale
    if size:
        W = H = size
    ss = 4 if dots else 1
    im = Image.new("RGBA", (W * ss, H * ss), _rgb(pal["bg"]) + (255,) if bg else (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    ox = (W - w * scale) // 2 * ss
    oy = (H - h * scale) // 2 * ss
    for y, r in enumerate(rows):
        for x, c in enumerate(r):
            if c == ".":
                continue
            col = _rgb(pal["ink"] if c in "#s" else pal["amber"])
            a = 102 if c == "a" else (153 if c == "s" else 255)
            x0, y0 = ox + x * scale * ss, oy + y * scale * ss
            if dots:
                pad = int(scale * ss * 0.04)
                d.ellipse([x0 + pad, y0 + pad, x0 + scale * ss - pad - 1, y0 + scale * ss - pad - 1], fill=col + (a,))
            else:
                d.rectangle([x0, y0, x0 + scale * ss - 1, y0 + scale * ss - 1], fill=col + (a,))
    if ss > 1:
        im = im.resize((W, H), Image.LANCZOS)
    return im


def write(path, text):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "w") as f:
        f.write(text)


def main():
    spark, check = mark_rows("spark"), mark_rows("check")
    wm, lh, lv = wordmark_rows(), lockup_h(), lockup_v()

    # B (dots) is the primary mark. The square version is kept for sizes where
    # a dot can't render round (favicons, 16 to 32 px).
    for name, pal in (("night", NIGHT), ("day", DAY)):
        write(f"{OUT}/mark-{name}.svg", svg(spark, pal, dots=True))
        write(f"{OUT}/mark-pixel-{name}.svg", svg(spark, pal))
        write(f"{OUT}/mark-proven-{name}.svg", svg(check, pal, dots=True))
        write(f"{OUT}/wordmark-{name}.svg", svg(wm, pal, dots=True, scale=8))
        write(f"{OUT}/lockup-horizontal-{name}.svg", svg(lh, pal, dots=True, scale=8))
        write(f"{OUT}/lockup-stacked-{name}.svg", svg(lv, pal, dots=True, scale=8))
    write(f"{OUT}/mark-mono-black.svg", svg(spark, NIGHT, dots=True, mono="#000000"))
    write(f"{OUT}/mark-mono-white.svg", svg(spark, NIGHT, dots=True, mono="#ffffff"))
    write(f"{OUT}/mark-animated.svg", svg(spark, NIGHT, dots=True, animated=True))

    # favicon.svg follows the browser's light/dark setting
    fav = svg(spark, DAY, scale=4).replace(
        f'fill="{DAY["ink"]}"', 'class="s"').replace(
        f'fill="{DAY["amber"]}"', 'class="l"')
    style = ('<style>.s{fill:%s}.l{fill:%s}@media (prefers-color-scheme:dark){.s{fill:%s}.l{fill:%s}}</style>'
             % (DAY["ink"], DAY["amber"], NIGHT["ink"], NIGHT["amber"]))
    fav = fav.replace('role="img" aria-label="Cairnlight">', 'role="img" aria-label="Cairnlight">' + style, 1)
    write(f"{OUT}/favicon.svg", fav)

    png(spark, NIGHT, 1).save(f"{OUT}/favicon-16.png")
    png(spark, NIGHT, 2).save(f"{OUT}/favicon-32.png")
    png(spark, NIGHT, 8, dots=True, margin=0, size=180).save(f"{OUT}/apple-touch-icon.png")
    png(spark, NIGHT, 24, dots=True, margin=0, size=512).save(f"{OUT}/icon-512.png")

    # the same grid for the web app (the boot screen draws it), so there is one source
    rows_ts = ",\n".join(f'  "{r}"' for r in spark)
    write(TS_OUT, "// Generated by scripts/brand/make_logo.py. Do not edit.\n"
          "// The Cairnlight mark, one string per row: # stone, s shaded underside,\n"
          "// A light, a glow around the light, . empty.\n"
          f"export const MARK_ROWS: readonly string[] = [\n{rows_ts},\n]\n")

    # concept sheet -----------------------------------------------------------
    brk = bracketed(spark)
    try:
        font = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf", 18)
        small = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf", 14)
    except Exception:
        font = small = ImageFont.load_default()
    items = [
        ("A  cairn + spark, square (favicons)", spark, False),
        ("B  same, as dots (PRIMARY)", spark, True),
        ("C  in brackets", brk, False),
        ("D  cairn + check (proven)", check, False),
    ]
    cellw, W, H = 380, 1520, 1010
    sheet = Image.new("RGB", (W, H), "#888888")
    for ri, pal in enumerate((NIGHT, DAY)):
        y0 = ri * 505
        d = ImageDraw.Draw(sheet)
        d.rectangle([0, y0, W, y0 + 505], fill=_rgb(pal["bg"]))
        for ci, (label, rows, dots) in enumerate(items):
            s = 14 if len(rows[0]) == 16 else 10
            im = png(rows, pal, s, dots=dots, bg=False)
            sheet.paste(im, (ci * cellw + (cellw - im.width) // 2, y0 + 30), im)
            d.text((ci * cellw + 20, y0 + 275), label, fill=_rgb(pal["ink"]), font=small)
        # lockup and small sizes
        lk = png(lh, pal, 6, dots=True, bg=False)
        sheet.paste(lk, (30, y0 + 320), lk)
        x = 30 + lk.width + 60
        for s, tag in ((1, "16"), (2, "32"), (4, "64")):
            im = png(spark, pal, s, dots=(s >= 3), bg=False)
            sheet.paste(im, (x, y0 + 330), im)
            d.text((x, y0 + 330 + im.height + 6), tag + "px", fill=_rgb(pal["ink"]), font=small)
            x += im.width + 50
        d.text((30, y0 + 470), "night" if ri == 0 else "day", fill=_rgb(pal["amber"]), font=font)
    os.makedirs(DOCS, exist_ok=True)
    sheet.save(f"{DOCS}/brand-concepts.png")
    print("wrote brand files to", OUT)


if __name__ == "__main__":
    main()
