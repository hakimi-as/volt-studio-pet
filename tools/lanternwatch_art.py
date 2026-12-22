"""Re-pixelate the Lanternwatch source art onto a true pixel grid (dev tool; needs Pillow + numpy).

The supplied Realms.png / Rivals.png are soft "pixel style" paintings: a ~3 px grid blurred by
resampling. Realms: sharpened and flattened at the 640x360 scene size. Bosses: sampled on their native
3 px grid. Drawn with nearest-neighbour they smear. This snaps them to real art pixels with a
small fixed palette and hard alpha, so the app can scale them by whole numbers and stay crisp.

    python -I tools/lanternwatch_art.py            (reads art-source/lanternwatch, writes assets/lanternwatch)
"""
import json, os, sys
import numpy as np
from PIL import Image, ImageFilter

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, 'art-source', 'lanternwatch')
OUT = os.path.join(ROOT, 'assets', 'lanternwatch')
REALM_SIZE = (640, 360)          # one art pixel per scene pixel: the app scales by whole numbers only
REALM_COLOURS = 128
# boss crops in Rivals.png (from the prototype's paint.js), native grid 3 source px
RIVAL_CROPS = [(18, 35, 576, 505), (638, 36, 611, 508), (10, 648, 580, 563), (620, 648, 624, 568)]
RIVAL_GRID = 3
RIVAL_COLOURS = 64


def quantize(rgb, colours):
    """Flat palette, no dithering: blur becomes clean pixel clusters."""
    return rgb.quantize(colours, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE).convert('RGB')


def clean(img):
    """3x3 majority: drops lone stray pixels left over from the blur."""
    a = np.asarray(img).astype(np.int32)
    key = (a[..., 0] << 16) | (a[..., 1] << 8) | a[..., 2]
    h, w = key.shape
    pad = np.pad(key, 1, mode='edge')
    out = key.copy()
    for y in range(h):
        for x in range(w):
            win = pad[y:y + 3, x:x + 3].ravel()
            c = key[y, x]
            if (win == c).sum() == 1:                       # nothing around agrees with it
                vals, n = np.unique(win, return_counts=True)
                if n.max() >= 4: out[y, x] = vals[n.argmax()]
    rgb = np.stack([(out >> 16) & 255, (out >> 8) & 255, out & 255], -1).astype(np.uint8)
    return Image.fromarray(rgb, 'RGB')


def realm(src, z):
    x, y = z % 2 * 836 + 3, z // 2 * 470 + 3
    crop = src.crop((x, y, x + 830, y + 464)).convert('RGB')
    small = crop.resize(REALM_SIZE, Image.LANCZOS).filter(ImageFilter.UnsharpMask(1.2, 120, 2))   # undo the source blur
    return quantize(small, REALM_COLOURS)          # no despeckle here: lone bright pixels are lit windows


def phase(gray, grid):
    """Grid offset whose cells are most uniform."""
    best, bo = None, (0, 0)
    for oy in range(grid):
        for ox in range(grid):
            g = gray[oy:, ox:]
            h, w = g.shape[0] // grid * grid, g.shape[1] // grid * grid
            cells = g[:h, :w].reshape(h // grid, grid, w // grid, grid)
            v = cells.var(axis=(1, 3)).mean()
            if best is None or v < best: best, bo = v, (ox, oy)
    return bo


def rival(src, c):
    x, y, w, h = c
    crop = np.asarray(src.crop((x, y, x + w, y + h)).convert('RGBA')).astype(np.float64)
    ox, oy = phase(crop[..., :3].mean(-1), RIVAL_GRID)
    g = crop[oy:, ox:]
    H, W = g.shape[0] // RIVAL_GRID, g.shape[1] // RIVAL_GRID
    cells = g[:H * RIVAL_GRID, :W * RIVAL_GRID].reshape(H, RIVAL_GRID, W, RIVAL_GRID, 4)
    alpha = cells[..., 3].mean(axis=(1, 3))
    centre = cells[:, RIVAL_GRID // 2, :, RIVAL_GRID // 2, :3]    # centre sample: least blur
    rgb = Image.fromarray(np.clip(centre, 0, 255).astype(np.uint8), 'RGB')
    rgb = np.asarray(quantize(rgb, RIVAL_COLOURS))
    a = np.where(alpha >= 128, 255, 0).astype(np.uint8)            # hard edges
    out = np.dstack([rgb, a])
    ys, xs = np.nonzero(a)
    out = out[ys.min():ys.max() + 1, xs.min():xs.max() + 1]        # trim to the creature
    return Image.fromarray(out, 'RGBA')


def main():
    os.makedirs(OUT, exist_ok=True)
    realms, rivals = Image.open(os.path.join(SRC, 'Realms.png')), Image.open(os.path.join(SRC, 'Rivals.png'))
    manifest = {'version': 1, 'realms': [], 'rivals': []}
    for z in range(4):
        im = realm(realms, z); name = f'realm-{z}.png'
        im.save(os.path.join(OUT, name), optimize=True)
        manifest['realms'].append({'file': name, 'w': im.width, 'h': im.height})
    for i, c in enumerate(RIVAL_CROPS):
        im = rival(rivals, c); name = f'rival-{i}.png'
        im.save(os.path.join(OUT, name), optimize=True)
        manifest['rivals'].append({'file': name, 'w': im.width, 'h': im.height})
    with open(os.path.join(OUT, 'art.json'), 'w') as f: json.dump(manifest, f, indent=1)
    print(json.dumps(manifest))


if __name__ == '__main__':
    sys.exit(main())
