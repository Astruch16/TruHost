#!/usr/bin/env python3
"""
TruHost 3D toy icons: clean up Flora exports for the app.

Usage:
    pip install pillow numpy
    python process_icons.py raw src/assets/icons            # white-tile mode (default)
    python process_icons.py raw src/assets/icons --alpha    # transparent background

Input files are named like the app paths with "__" for "/":
    raw/rooms__kitchen.png  ->  src/assets/icons/rooms/kitchen@1x.webp, @2x, @3x (+ @3x.png)

Modes
  default  The icons sit on white tiles (like the reference), so the studio
           background is simply snapped to pure #FFFFFF. Safest: nothing on the
           object can go see-through.
  --alpha  Transparent PNG/WebP for use off a white tile. The background is
           found by flood-filling from the image edges through light, neutral
           pixels; the object stays fully opaque and only the background and
           the soft contact shadow fade out (the shadow becomes translucent).
           Spot-check light objects (bathtub, receipt) in this mode.

Every icon is trimmed and re-centred on a square with even padding so they
all read at the same optical size.
"""
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

BASE = 96          # 1x size in px
PAD = 0.10         # padding around the object, fraction of the canvas
SCALES = (1, 2, 3)


def snap_white(rgb: np.ndarray) -> np.ndarray:
    near = rgb.min(axis=2) > 0.955
    rgb = rgb.copy()
    rgb[near] = 1.0
    return rgb


def background_mask(rgb: np.ndarray) -> np.ndarray:
    """True where a pixel is background or shadow connected to the image edge."""
    mx, mn = rgb.max(axis=2), rgb.min(axis=2)
    neutral = (mx - mn) < 0.06          # greys and whites only
    light = mn > 0.45                   # shadows are soft, never near-black
    cand = Image.fromarray(((neutral & light) * 255).astype(np.uint8), "L").copy()
    h, w = rgb.shape[:2]
    for seed in [(0, 0), (w - 1, 0), (0, h - 1), (w - 1, h - 1),
                 (w // 2, 0), (0, h // 2), (w - 1, h // 2), (w // 2, h - 1)]:
        if cand.getpixel(seed) == 255:
            ImageDraw.floodfill(cand, seed, 128)
    return np.asarray(cand) == 128


def to_rgba(img: Image.Image, alpha_mode: bool) -> Image.Image:
    rgb = snap_white(np.asarray(img.convert("RGB")).astype(np.float32) / 255.0)
    if not alpha_mode:
        a = np.ones(rgb.shape[:2], np.float32)
        return Image.fromarray((np.dstack([rgb, a]) * 255).round().astype(np.uint8), "RGBA")

    bg = background_mask(rgb)
    # Background/shadow: colour-to-alpha against white (shadow -> translucent dark).
    shadow_a = np.max(1.0 - rgb, axis=2)
    alpha = np.where(bg, shadow_a, 1.0)
    # Soften the 1px seam between object and background.
    soft = np.asarray(Image.fromarray((alpha * 255).astype(np.uint8)).filter(
        ImageFilter.GaussianBlur(0.6))).astype(np.float32) / 255.0
    alpha = np.where(bg, alpha, np.maximum(alpha, soft))
    safe = np.maximum(alpha, 1e-6)[..., None]
    colour = np.where(bg[..., None], (rgb - (1.0 - alpha[..., None])) / safe, rgb)
    out = np.dstack([np.clip(colour, 0, 1), alpha])
    return Image.fromarray((out * 255).round().astype(np.uint8), "RGBA")


def fit_square(img: Image.Image, alpha_mode: bool) -> Image.Image:
    arr = np.asarray(img).astype(np.int16)
    ink = (arr[..., 3] > 6) if alpha_mode else ((255 - arr[..., :3]).max(axis=2) > 8)
    ys, xs = np.where(ink)
    if len(xs) == 0:
        return img
    crop = img.crop((xs.min(), ys.min(), xs.max() + 1, ys.max() + 1))
    side = int(max(crop.size) / (1 - 2 * PAD))
    fill = (0, 0, 0, 0) if alpha_mode else (255, 255, 255, 255)
    canvas = Image.new("RGBA", (side, side), fill)
    canvas.paste(crop, ((side - crop.width) // 2, (side - crop.height) // 2), crop)
    return canvas


def main(src_dir: str, out_dir: str, alpha_mode: bool) -> None:
    src, out = Path(src_dir), Path(out_dir)
    files = sorted(p for ext in ("png", "jpg", "webp") for p in src.glob(f"*.{ext}"))
    if not files:
        sys.exit(f"No images found in {src}")
    for f in files:
        rel = f.stem.replace("__", "/")
        target = out / rel
        target.parent.mkdir(parents=True, exist_ok=True)
        icon = fit_square(to_rgba(Image.open(f), alpha_mode), alpha_mode)
        if not alpha_mode:
            icon = icon.convert("RGB")
        for s in SCALES:
            px = BASE * s
            icon.resize((px, px), Image.LANCZOS).save(
                f"{target}@{s}x.webp", "WEBP", quality=90, method=6)
        icon.resize((BASE * 3, BASE * 3), Image.LANCZOS).save(f"{target}@3x.png", optimize=True)
        print(f"ok  {rel}")


if __name__ == "__main__":
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    if len(args) != 2:
        sys.exit(__doc__)
    main(args[0], args[1], "--alpha" in sys.argv)
