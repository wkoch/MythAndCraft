#!/usr/bin/env python3
"""Gera os atlases de web/assets/ a partir das artes originais em docs/art/.

Uso: python3 tools/build_atlases.py   (precisa de Pillow)
"""
from collections import deque
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
SRC, OUT = ROOT / "docs/art", ROOT / "web/assets"
CELL = 32

# --- tiles: a arte original nao segue a grade de 32 px; estas sao as bordas
# reais das celulas, medidas na imagem.
COLS = [0, 32, 63, 93, 123, 155, 192]
ROWS = [0, 31, 63, 94, 128]
USED = 21


def build_tiles():
    src = Image.open(SRC / "tiles-original.png").convert("RGB")
    out = Image.new("RGBA", (CELL * 6, CELL * 4))
    for i in range(USED):
        c, r = i % 6, i // 6
        # 1 px para dentro: descarta a coluna misturada com a celula vizinha.
        box = (COLS[c] + (c > 0), ROWS[r] + (r > 0), COLS[c + 1] - 1, ROWS[r + 1] - 1)
        cell = src.crop(box).resize((CELL, CELL), Image.Resampling.NEAREST)
        out.paste(cell, (c * CELL, r * CELL))
    out.save(OUT / "tiles.png")


# --- mobs: o "fundo transparente" veio pintado como xadrez cinza.
def is_checker(p):
    return min(p) >= 196 and max(p) - min(p) <= 5


# Vaos pequenos demais para a regra geral: (x0, y0, x1, y1) na arte original.
EXTRA_HOLES = [(698, 508, 714, 540), (353, 564, 365, 597)]  # braco do ogro, pata do lobo


def clear_enclosed(px, w, h, bg):
    """Marca como fundo o xadrez preso dentro do contorno (entre as pernas etc).

    Distingue do branco da propria criatura exigindo os dois tons do xadrez.
    """
    for x0, y0, x1, y1 in EXTRA_HOLES:
        for y in range(y0, y1 + 1):
            for x in range(x0, x1 + 1):
                if is_checker(px[x, y]):
                    bg[y * w + x] = 1
    seen = bytearray(bg)
    for sy in range(h):
        for sx in range(w):
            if seen[sy * w + sx] or not is_checker(px[sx, sy]):
                continue
            comp, q = [], deque([(sx, sy)])
            seen[sy * w + sx] = 1
            while q:
                x, y = q.popleft()
                comp.append((x, y))
                for nx, ny in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
                    if 0 <= nx < w and 0 <= ny < h and not seen[ny * w + nx] and is_checker(px[nx, ny]):
                        seen[ny * w + nx] = 1
                        q.append((nx, ny))
            dark = sum(1 for p in comp if 200 <= px[p][0] <= 214)
            light = sum(1 for p in comp if px[p][0] >= 240)
            if len(comp) >= 60 and min(dark, light) >= 0.1 * len(comp) and dark + light >= 0.75 * len(comp):
                for x, y in comp:
                    bg[y * w + x] = 1


def build_mobs():
    src = Image.open(SRC / "mobs-original.png").convert("RGB")
    w, h = src.size
    px = src.load()
    bg = bytearray(w * h)
    q = deque()
    for x in range(w):
        q.extend(((x, 0), (x, h - 1)))
    for y in range(h):
        q.extend(((0, y), (w - 1, y)))
    while q:  # tudo que o xadrez alcanca a partir da borda e fundo
        x, y = q.popleft()
        if not (0 <= x < w and 0 <= y < h) or bg[y * w + x] or not is_checker(px[x, y]):
            continue
        bg[y * w + x] = 1
        q.extend(((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)))
    clear_enclosed(px, w, h, bg)
    rgba = src.convert("RGBA")
    rp = rgba.load()
    for y in range(h):
        for x in range(w):
            if bg[y * w + x]:
                rp[x, y] = (0, 0, 0, 0)
    # Colunas vazias separam as criaturas.
    alpha = rgba.getchannel("A")
    filled = [alpha.crop((x, 0, x + 1, h)).getbbox() is not None for x in range(w)]
    runs, start = [], None
    for x, f in enumerate(filled + [False]):
        if f and start is None:
            start = x
        elif not f and start is not None:
            if x - start > 40:
                runs.append((start, x))
            start = None
    print("mobs encontrados:", runs)
    assert len(runs) == 7, "esperava 7 criaturas"
    out = Image.new("RGBA", (CELL * 7, CELL))
    for i, (x0, x1) in enumerate(runs):
        part = rgba.crop((x0, 0, x1, h))
        part = part.crop(part.getbbox())
        s = min((CELL - 1) / part.width, (CELL - 1) / part.height)
        size = (max(1, round(part.width * s)), max(1, round(part.height * s)))
        small = part.convert("RGBa").resize(size, Image.Resampling.BOX).convert("RGBA")
        small.putalpha(small.getchannel("A").point(lambda a: 255 if a >= 120 else 0))
        out.paste(small, (i * CELL + (CELL - size[0]) // 2, CELL - size[1]))
    out.save(OUT / "mobs.png")


# --- jogador, NPC e animais: pixel art 16x16 desenhada aqui, ampliada 2x.
PAL = {
    "k": "#2b1d1a", "h": "#7a4524", "H": "#9c5f33", "s": "#f0c39a", "S": "#d79a70",
    "b": "#4f9fd6", "B": "#33739f", "p": "#4a5580", "P": "#353d60", "o": "#5b3a22",
    "v": "#8a6fd1", "V": "#6650a6", "g": "#d8d3dc", "G": "#aaa3b3", "y": "#f0c24a",
    "w": "#fbf6ea", "W": "#d9cfbb", "r": "#d8433b", "n": "#c08a55", "N": "#8d5f38",
    "m": "#eab0a4", "c": "#5a3a28",
}
PLAYER = """
................
.....kkkkkk.....
....kHHHHHhk....
...kHHHHHhhhk...
...kHhsssshhk...
...khsksskshk...
...kssssssssk...
....ksSssSsk....
....kkbbbbkk....
...kbbbbbbBBk...
...ksbbbbbBsk...
...kskppppksk...
....kkppPPkk....
.....kpkkPk.....
.....kokkok.....
.....kk..kk.....
"""
NPC = """
................
.....kkkkkk.....
....kggggGGk....
...kgggggGGGk...
...kgGssssGGk...
...kGsksskSGk...
...kssssssssk...
....ksSssSsk....
....kkvyyvkk....
...kvvvvvvVVk...
...ksvvvvvVsk...
...kskyyyyksk...
....kvvvvVVk....
....kvvvvVVk....
....kvvvVVVk....
....kkkkkkkk....
"""
CHICKEN = """
................
................
................
................
.........rr.....
........kwwk....
........kwkwk...
..kk....kwwyyk..
..kwk..kwwwrk...
..kwwkkwwwwwk...
..kwwwwwWWwwk...
...kwwwWWWwk....
....kwwwwwk.....
.....kykyk......
.....y.y........
................
"""
COW = """
................
................
................
..........k..k..
.........kWkkWk.
..kkkkkkkkwwwwk.
.kwwnnwwwwwkwkk.
.kwnnnnwwnwwwwk.
kkwnnnnwnnnmmmmk
k.kwnnwwnnnmkmkk
k.kwwwwwwnwkmmk.
..kwwwwwwwwwkk..
..kWkmmkkWkWk...
..kWk..kWkkWk...
..kck..kckkck...
..kkk..kkkkkk...
"""


def sprite(art):
    rows = art.strip("\n").split("\n")
    assert len(rows) == 16 and all(len(r) == 16 for r in rows), [len(r) for r in rows]
    im = Image.new("RGBA", (16, 16))
    for y, row in enumerate(rows):
        for x, ch in enumerate(row):
            if ch != ".":
                c = PAL[ch]
                im.putpixel((x, y), tuple(int(c[i:i + 2], 16) for i in (1, 3, 5)) + (255,))
    return im.resize((CELL, CELL), Image.Resampling.NEAREST)


def build_row(name, cols, arts):
    out = Image.new("RGBA", (CELL * cols, CELL))
    for i, art in enumerate(arts):
        out.paste(sprite(art), (i * CELL, 0))
    out.save(OUT / name)


if __name__ == "__main__":
    build_tiles()
    build_mobs()
    build_row("entities.png", 4, [PLAYER, NPC])
    build_row("animals.png", 2, [CHICKEN, COW])
