"""What stands around the office, measured from the air, for tools/office/model.py: the height of every building and every tree. Writes measured.json.
Trees: High Resolution Canopy Height Maps, Meta and World Resources Institute (1 m, CC BY 4.0). Buildings: Google Open Buildings 2.5D Temporal, 2023 (CC BY 4.0).
Both are estimates made from satellite pictures. Usage: GDAL_DISABLE_READDIR_ON_OPEN=EMPTY_DIR python tools/office/measure.py   (needs rasterio, numpy, opencv-python-headless)."""
import json, math, os, re, cv2, numpy as np, rasterio
from rasterio.warp import transform
from rasterio.windows import Window
LAT, LON = 6.91388669, 79.8815123; L, T, R, B = -640, -800, 640, 320; HERE = os.path.dirname(os.path.abspath(__file__)) # metres around the office, y to the south
with rasterio.open('/vsicurl/https://dataforgood-fb-data.s3.amazonaws.com/forests/v1/alsgedi_global_v6_float/chm/123330221.tif') as d:
    (x,), (y,) = transform('EPSG:4326', d.crs, [LON], [LAT]); m = 1 / d.res[0] / math.cos(math.radians(LAT)); c, r = (x - d.transform.c) / d.transform.a, (y - d.transform.f) / d.transform.e
    canopy = d.read(1, window=Window(c + L * m, r + T * m, (R - L) * m, (B - T) * m), out_shape=(B - T, R - L)).astype(np.float32)
with rasterio.open('/vsicurl/https://storage.googleapis.com/open-buildings-temporal-data/v1/geotiffs/3ae24_2023_06_30/tile_iYE6qc2sbg8.tif') as d:
    (x,), (y,) = transform('EPSG:4326', d.crs, [LON], [LAT]); high = d.read(2, window=Window((x + L - d.bounds.left) * 2, (d.bounds.top - y + T) * 2, (R - L) * 2, (B - T) * 2), out_shape=(B - T, R - L)).astype(np.float32)
def shapes(s):
    for q in re.finditer(r'M(-?[\d.]+)[ ,]?(-?[\d.]+)([^M]*)', s):
        x, y = float(q[1]), float(q[2]); p = [(x, y)]; n = [float(v) for v in re.findall(r'-?\d+(?:\.\d+)?', q[3])]
        for i in range(0, len(n) - 1, 2): x += n[i]; y += n[i + 1]; p.append((x, y))
        yield p
heights, built = [], np.zeros(canopy.shape, np.uint8)
for p in shapes(json.load(open(f'{HERE}/streets.json'))['homes']):
    k = np.zeros(canopy.shape, np.uint8); cv2.fillPoly(k, [np.int32([(a - L, b - T) for a, b in p])], 1) if all(L < a < R and T < b < B for a, b in p) else None
    heights.append(round(float(np.percentile(high[k > 0], 75)), 1) if k.any() else 0); built |= k
# trees, tallest first: each one takes the crown a tree of its height has, until everything green is covered
left = cv2.GaussianBlur(canopy, (0, 0), .8); left[(canopy < 3) | (built > 0) & (canopy < 6)] = 0; trees = []; yy, xx = np.mgrid[:B - T, :R - L]
while left.max() >= 3:
    i, j = np.unravel_index(left.argmax(), left.shape); h = float(left[i, j]); r = min(1.3 + .27 * h, 5.2); a, b = max(i - 9, 0), max(j - 9, 0); w = (slice(a, i + 10), slice(b, j + 10)); left[w][(yy[w] - i) ** 2 + (xx[w] - j) ** 2 < (1.25 * r) ** 2] = 0; trees.append([int(j) + L, int(i) + T, round(h, 1), round(r, 1)])
json.dump({'heights': heights, 'trees': trees}, open(f'{HERE}/measured.json', 'w'), separators=(',', ':')); print(len(heights), 'buildings', len(trees), 'trees')
