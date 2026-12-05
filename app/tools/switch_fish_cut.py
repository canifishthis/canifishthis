"""
(T1428 review) THE SWITCH FISH'S PICTURES, FROM THEIR ORIGINALS: `python tools/switch_fish_cut.py` (run by
`node tools/build-switch-fish.mjs --cut`, `pnpm switch-fish:cut`) rebuilds `switch-fish/game.png` and `salmon.png` from the two
USFWS paintings in `switch-fish/originals/` (hashes and links in `originals/SOURCES.txt`):

  1. the background: the paper colour (the median of the four corners) is made transparent where it touches the border,
     flood-filled outward from the picture's edge so a pale belly inside the fish stays; a soft edge over `SOFT` colour steps;
  2. cropped to the fish; the sockeye is mirrored to face left like the trout;
  3. shrunk to `WIDTH` px wide (2x what the switch draws, 32 px), LANCZOS on premultiplied colour, then optimised.

The result is deterministic for a given Pillow; `build-switch-fish.mjs` checks the PNGs against the generated module, not against
this script, so a Pillow upgrade never fails the check by itself.
"""
from collections import deque
from pathlib import Path
from PIL import Image

HERE = Path(__file__).resolve().parent.parent / "packages" / "ui-native" / "src" / "switch-fish"
WIDTH = 64
HARD, SOFT = 28, 60     # colour distance (sum of channel differences) under HARD: all background; over HARD + SOFT: all fish
FISH = {"game": ("trout.jpg", False), "salmon": ("sockeye.jpg", True)}


def cut(src: Path, mirror: bool) -> Image.Image:
    im = Image.open(src).convert("RGB")
    w, h = im.size
    px = im.load()
    corners = [px[0, 0], px[w - 1, 0], px[0, h - 1], px[w - 1, h - 1]]
    bg = tuple(sorted(c[i] for c in corners)[2] for i in range(3))
    dist = lambda p: abs(p[0] - bg[0]) + abs(p[1] - bg[1]) + abs(p[2] - bg[2])
    out = bytearray(w * h)          # 1 = background reached from the edge
    q = deque()
    for x in range(w):
        for y in (0, h - 1):
            q.append((x, y))
    for y in range(h):
        for x in (0, w - 1):
            q.append((x, y))
    while q:
        x, y = q.popleft()
        if not (0 <= x < w and 0 <= y < h) or out[y * w + x] or dist(px[x, y]) > HARD + SOFT:
            continue
        out[y * w + x] = 1
        q.extend(((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)))
    rgba = Image.new("RGBA", (w, h))
    rp = rgba.load()
    for y in range(h):
        for x in range(w):
            d = dist(px[x, y])
            a = 255 if not out[y * w + x] else max(0, min(255, round(255 * (d - HARD) / SOFT)))
            rp[x, y] = (*px[x, y], a)
    rgba = rgba.crop(rgba.getchannel("A").point(lambda v: 255 if v > 40 else 0).getbbox())
    if mirror:
        rgba = rgba.transpose(Image.FLIP_LEFT_RIGHT)
    return rgba


def main() -> None:
    for name, (file, mirror) in FISH.items():
        im = cut(HERE / "originals" / file, mirror)
        h = round(im.height * WIDTH / im.width)
        small = im.convert("RGBa").resize((WIDTH, h), Image.LANCZOS).convert("RGBA")
        small.save(HERE / f"{name}.png", optimize=True)
        print(f"{name}.png {WIDTH}x{h}")


if __name__ == "__main__":
    main()
