"""Prepares the artwork for the site. Usage: python3 tools/make-service-pictures.py <folder with model.webp and six service pictures>
- model: the pale blue backdrop is removed (the soft shadow is kept) -> src/assets/model.png
- services: the six backdrops are matched to one identical blue -> src/assets/services/*.webp, and cut out -> src/assets/lineup/*.webp"""
import sys
import numpy as np
from PIL import Image
from scipy import ndimage as nd

src = sys.argv[1]
load = lambda n: np.asarray(Image.open(f'{src}/{n}.webp').convert('RGB')).astype(float)

def backdrop(a, order=2):
    """Smooth estimate of the plain backdrop from the border of the picture."""
    h, w, _ = a.shape
    y, x = np.mgrid[0:h, 0:w] / max(h, w)
    terms = np.stack([x**i * y**j for i in range(order + 1) for j in range(order + 1 - i)], -1)
    edge = np.zeros((h, w), bool); m = int(h * .07)
    edge[:m] = edge[-m // 2:] = edge[:, :m] = edge[:, -m:] = True
    return np.stack([terms @ np.linalg.lstsq(terms[edge], a[edge][:, c], rcond=None)[0] for c in range(3)], -1)

blue = lambda p: (p[..., 2] - p[..., 0]) / np.maximum(p[..., 2], 1)

def cut_out(a, gaps, glass=None):
    """Removes the backdrop but keeps the soft shadow. Gaps above the line `gaps` (crane, scaffolding, trees) are opened too."""
    B = backdrop(a)
    t = np.clip(nd.gaussian_filter(blue(a), .7) / blue(B), 0, 1)              # 1 = backdrop, 0 = model
    label, n = nd.label(t > .55)
    border = np.unique(np.r_[label[0], label[-1], label[:, 0], label[:, -1]])
    out = np.isin(label, border[border > 0])
    same = np.abs(nd.gaussian_filter(a, (1, 1, 0)) - B).max(-1) < 7            # gaps in the crane, scaffolding and trees
    sizes = nd.sum(same, label, range(n + 1)) / np.maximum(np.bincount(label.ravel(), minlength=n + 1), 1)
    gap = (sizes > .5); gap[0] = False
    gap = gap[label] & (np.arange(a.shape[0])[:, None] < a.shape[0] * gaps)
    if glass: gap[glass] = False
    out |= gap
    near = nd.binary_dilation(out, iterations=2)
    clear = np.where(out, np.where(t > .85, 1, t), np.where(near, np.clip((t - .15) / .7, 0, 1), 0))
    alpha = 1 - clear
    # drop faint specks: keep only what touches the model, and nothing loose beside the base
    parts, _ = nd.label(alpha > .14, np.ones((3, 3))); main = np.bincount(parts[parts > 0]).argmax()
    solid = nd.distance_transform_edt(out) < 3
    low = np.arange(a.shape[0])[:, None] > a.shape[0] * .4
    alpha = np.where((parts == main) & (solid | ~low), alpha, 0); clear = 1 - alpha
    colour = np.where(alpha[..., None] > .05, (a - B * clear[..., None]) / np.maximum(alpha[..., None], .05), 0)
    colour = np.clip(colour, 0, 255)
    # soft shadow, only beside and below the base
    k = nd.gaussian_filter(np.where(out, a.mean(-1) / B.mean(-1), 1), 2.5)
    ramp = np.clip((np.arange(a.shape[0])[:, None] / a.shape[0] - .5) / .08, 0, 1)
    navy = np.array([38., 84, 138]); shade = np.clip((1 - k - .02) / (1 - navy.mean() / B.mean()), 0, 1) * ramp * clear
    ys, xs = np.where(alpha > .5); pad = 6
    box = (xs.min() - pad, ys.min() - pad, min(xs.max() + 90, a.shape[1]), min(ys.max() + 70, a.shape[0]))
    fade = lambda size, end, length: np.clip((end - np.arange(size)) / length, 0, 1) ** 1.5   # the shadow is gone before the picture ends
    shade *= fade(a.shape[1], box[2] - 2, 84)[None] * fade(a.shape[0], box[3] - 2, 60)[:, None]
    total = alpha + shade
    rgb = (colour * alpha[..., None] + navy * shade[..., None]) / np.maximum(total, 1e-3)[..., None]
    return Image.fromarray(np.dstack([rgb, np.clip(total, 0, 1) * 255]).round().astype('uint8'), 'RGBA'), alpha, box

# The homepage model
img, alpha, box = cut_out(load('model'), .47, np.s_[300:640, 900:1280])   # never open the office glass
img.crop(box).save('src/assets/model.png', optimize=True); print('model', img.crop(box).size)

# The six service pictures
target = np.array([221., 235, 253])
for name in ['motor', 'property', 'engineering', 'personal', 'group', 'liability']:
    p = load(name); q = p * target / backdrop(p, 1)
    flat = np.clip(np.abs(nd.gaussian_filter(q, (3, 3, 0)) - target).max(-1, keepdims=True) - 1.5, 0, 3) / 3  # leave the plain area perfectly plain
    q = target * (1 - flat) + q * flat
    Image.fromarray(np.clip(q, 0, 255).round().astype('uint8')).save(f'src/assets/services/{name}.webp', quality=95, method=6)
    # For the line-up: cut out, all bases the same width and standing on the same line
    img, alpha, box = cut_out(p, .56)
    ys, xs = np.where(alpha > .5); low = ys > ys.max() - (ys.max() - ys.min()) * .3
    left, right, bottom = xs[low].min(), xs[low].max(), ys.max()
    k = (right - left) / 640; mid = (left + right) / 2
    img.transform((720, 780), Image.AFFINE, (k, 0, mid - 360 * k, 0, k, bottom - 740 * k), Image.BICUBIC).save(f'src/assets/lineup/{name}.webp', quality=95, method=6)
