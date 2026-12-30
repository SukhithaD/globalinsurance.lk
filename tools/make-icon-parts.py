"""Cuts the six service icons into the parts that move on hover. The parts together are
exactly the original icon. Run: python3 tools/make-icon-parts.py (needs Pillow and SciPy)."""
import math
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage

SRC = Path('Assets/icons'); OUT = SRC / 'parts'; OUT.mkdir(exist_ok=True)

def load(name): return np.array(Image.open(SRC / f'{name}.webp').convert('RGBA'))[..., 3]
def poly(points):
    im = Image.new('L', (768, 768)); ImageDraw.Draw(im).polygon([(x * 7.68, y * 7.68) for x, y in points], fill=255)
    return (np.array(im.resize((192, 192), Image.LANCZOS)) > 127) * 1.0
def piece(alpha, x, y):
    """The separate shape nearest to a point given in percent."""
    lab, n = ndimage.label(alpha > 40, np.ones((3, 3)))
    ys, xs = np.nonzero(lab); i = np.argmin((xs - x * 1.92) ** 2 + (ys - y * 1.92) ** 2)
    return ndimage.binary_dilation(lab == lab[ys[i], xs[i]], iterations=2) * 1.0
def save(name, alpha, parts):
    rest = alpha.astype(float)
    for key, mask in parts:
        got = rest * mask; rest = rest - got; write(name, key, got)
    write(name, 'base', rest)
def write(name, key, a):
    im = np.zeros((192, 192, 4), 'uint8'); im[..., 3] = a.round(); Image.fromarray(im).save(OUT / f'{name}-{key}.webp', lossless=True)
    print(name, key, int((a > 40).sum()))

a = load('engineering')
gear = [(75 + r * math.cos(math.radians(t)), 43.6 + r * math.sin(math.radians(t))) for k in range(8) for r, t in ((19.5, k * 45 - 21), (25, k * 45 - 16.5), (25, k * 45 + 16.5), (19.5, k * 45 + 21))]
save('engineering', a, [('gear', poly(gear))] + [(f'bar{i + 1}', piece(a, x, 30)) for i, x in enumerate((7, 21.5, 36))])
a = load('group'); save('group', a, [('umbrella', poly([(0, 0), (100, 0), (100, 53), (55, 53), (55, 56.5), (45, 56.5), (45, 53), (0, 53)]))] + [(k, np.clip(piece(a, x, 67) + piece(a, x, 92), 0, 1)) for k, x in (('left', 25), ('right', 75))])
a = load('personal'); heart = piece(a, 38, 15)
save('personal', a, [('pulse', heart * poly([(43.5, 30.5), (52, 30.5), (55, 13), (61, 13), (64, 20), (73, 20), (75, 13), (81, 13), (83, 30.5), (95, 30.5), (95, 36), (84, 36), (81, 49.5), (56, 49.5), (51, 40), (43.5, 36)])), ('heart', heart)])
a = load('property'); save('property', a, [('house', piece(a, 41, 2))])
a = load('motor'); shield = [(48.5, -1), (72, 9), (71, 18), (66, 31), (59, 42), (48.5, 51), (38, 42), (31, 31), (26, 18), (25, 9)]
save('motor', a, [('check', piece(a, 48.5, 25)), ('shield', poly(shield))])
a = load('liability'); coin = [(53.3 + 15.6 * math.cos(math.radians(t)), 80 + 15.6 * math.sin(math.radians(t))) for t in range(0, 360, 6)]
save('liability', a, [('coin', poly(coin)), ('notes', poly([(20.3, 60), (23.5, 60), (23.5, 50), (101, 50), (101, 101), (20.3, 101)]))])
