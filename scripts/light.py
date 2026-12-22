# /// script
# requires-python = ">=3.12"
# dependencies = ["pillow"]
# ///
"""Draws the shade around the window light (web/public/window*.webp).

Transparent where the sun falls, blue-grey where it does not. The edges are full shade, so that sections join without
a seam. Soft shapes need few pixels: the page enlarges them. Run: uv run scripts/light.py

The paper grain, web/public/grain.webp, is scripts/grain.svg drawn once by a browser at 320 px: as an image it is
cheap to repeat over a long page, as a filter it is not.
"""
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter

OUT = Path(__file__).parent.parent / 'web' / 'public'
WIDTH, HEIGHT = 1600, 1500
SHADE, ALPHA = (44, 69, 79), 77  # over the desk this gives the same tone as shade.svg on the first screen


def window(name: str, top: tuple[int, int], bottom: tuple[int, int], columns: int, rows: int) -> None:
    """A window whose light leans to the left as it falls. `top` and `bottom` are the first and last x of its edges."""
    y0, y1, bar = 70, HEIGHT - 70, 30
    x = lambda side, y: top[side] + (bottom[side] - top[side]) * (y - y0) / (y1 - y0)
    mask = Image.new('L', (WIDTH, HEIGHT), ALPHA)
    draw = ImageDraw.Draw(mask)
    for r in range(rows):
        a = y0 + (y1 - y0) * r / rows + (bar / 2 if r else 0)
        b = y0 + (y1 - y0) * (r + 1) / rows - (bar / 2 if r < rows - 1 else 0)
        for c in range(columns):
            def at(y: float, part: float) -> float:
                left, right = x(0, y), x(1, y)
                return left + (right - left) * part
            left, right = c / columns, (c + 1) / columns
            draw.polygon([(at(a, left) + (bar / 2 if c else 0), a), (at(a, right) - (bar / 2 if c < columns - 1 else 0), a),
                          (at(b, right) - (bar / 2 if c < columns - 1 else 0), b), (at(b, left) + (bar / 2 if c else 0), b)], fill=0)
    mask = mask.filter(ImageFilter.GaussianBlur(12)).resize((WIDTH // 2, HEIGHT // 2), Image.LANCZOS)
    image = Image.new('RGBA', mask.size, SHADE + (0,))
    image.putalpha(mask)
    image.save(OUT / name, quality=80, alpha_quality=90, method=6)


window('window.webp', (300, 1500), (-60, 1240), 3, 3)
window('window-open.webp', (230, 1760), (-120, 1470), 1, 1)
