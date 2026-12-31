"""Draws the street map around the office (tools/office/streets.json).
  python3 tools/make-street-map.py <folder with seg, bld, wat, use, land .pkl>
Data: Overture Maps 2026-12-16 (OpenStreetMap contributors, ODbL). Needs numpy and shapely."""
import json, math, pickle, sys
from pathlib import Path
import numpy as np
from shapely import wkb, affinity
from shapely.geometry import box
from shapely.ops import unary_union, linemerge
SRC = Path(sys.argv[1]); OUT = Path('src/assets')

# ---------- streets, in metres from the office, y pointing down ----------
LON, LAT, M = 79.8815144, 6.9138854, 111195; K = M * math.cos(math.radians(LAT))
load = lambda n: pickle.load(open(SRC / f'{n}.pkl', 'rb'))
flat = lambda r: affinity.affine_transform(wkb.loads(r['geometry']), [K, 0, 0, -M, -LON * K, LAT * M])
name = lambda r: (r.get('names') or {}).get('primary')
far, near, blocks = box(-15000, -11000, 15000, 11000), box(-1700, -1250, 1700, 1250), box(-1350, -720, 1350, 720)
def path(geoms, tol, step=1):
    out = []
    def line(c, close):
        pts = [(round(x / step) * step, round(y / step) * step) for x, y in c]; s = f'M{pts[0][0]} {pts[0][1]}l'; q = pts[0]; bits = []
        for p in pts[1:-1] if close else pts[1:]:
            if p != q: bits.append(f'{p[0] - q[0]} {p[1] - q[1]}'); q = p
        if bits: out.append((s + ' '.join(bits)).replace(' -', '-') + ('z' if close else ''))
    for g in geoms:
        g = g.simplify(tol)
        for p in getattr(g, 'geoms', [g]):
            if p.is_empty: continue
            if p.geom_type == 'Polygon': [line(r.coords, True) for r in (p.exterior, *p.interiors)]
            elif p.geom_type == 'LineString': line(p.coords, False)
    return ''.join(out)
def merged(rows, clip):
    m = unary_union([g for g in (flat(r).intersection(clip) for r in rows) if not g.is_empty]); m = linemerge(m) if m.geom_type == 'MultiLineString' else m; return list(getattr(m, 'geoms', [m]))
seg = load('seg'); road = [r for r in seg if r['subtype'] == 'road']; of = lambda *c: [r for r in road if r['class'] in c]
wat = [(r, flat(r)) for r in load('wat')]; use = [(r, flat(r)) for r in load('use')]; woods = [(r, flat(r)) for r in load('land')]
poly = lambda g: g.geom_type.endswith('Polygon')
sea = unary_union([g.buffer(0) for r, g in wat if poly(g) and g.area > 3000]).intersection(box(-60000, -60000, 60000, 60000))
green = unary_union([g.buffer(0) for r, g in use if poly(g) and r['subtype'] in ('park', 'recreation', 'horticulture') or poly(g) and r['class'] in ('grass', 'meadow')] + [g.buffer(0) for r, g in woods if poly(g) and r['subtype'] in ('forest', 'grass', 'shrub') and abs(g.centroid.x) < 1700 and abs(g.centroid.y) < 1300]).intersection(near)
bld = [flat(r) for r in load('bld')]; bld = [g for g in bld if g.area > 45 and blocks.contains(g.centroid)]
city = {
  'sea': path([sea], 2, 1), 'green': path([green], 1.5), 'canal': path(merged([r for r, g in wat if g.geom_type.endswith('LineString') and r['class'] in ('canal', 'river')], far), 8, 2),
  'main': path(merged(of('motorway', 'trunk', 'primary'), far), 5, 1), 'middle': path(merged(of('secondary', 'tertiary'), box(-6000, -4500, 6000, 4500)), 3), 'small': path(merged(of('residential', 'unclassified', 'living_street'), near), 1.5),
  'lane': path(merged(of('service', 'pedestrian'), blocks), 1.5), 'rail': path(merged([r for r in seg if r['subtype'] == 'rail'], far), 5, 2),
  'homes': path(bld, 1.2),
  'trees': [round(v) for r, g in woods if r['class'] == 'tree' and blocks.contains(g) for v in (g.x, g.y)],
}
# street names sit on the straightest long stretch of each street
SHORT = {'Dr. N. M. Perera Mawatha (Cotta Road)': 'Cotta Road'}; labels = []; streets = {}
for r in road:
    if name(r) and r['class'] in ('primary', 'trunk', 'secondary', 'tertiary', 'residential'): streets.setdefault(name(r), []).append(r)
for n, rows in streets.items():
    best = None
    for g in merged(rows, box(-900, -340, 900, 285)):
        if g.geom_type != 'LineString' or g.length < 90: continue
        want = 26 + len(SHORT.get(n, n)) * 7.4
        for at in np.arange(want / 2, g.length - want / 2, 20):
            a, m, b = g.interpolate(at - want / 2), g.interpolate(at), g.interpolate(at + want / 2); bend = m.distance(affinity.translate(m, (a.x + b.x) / 2 - m.x, (a.y + b.y) / 2 - m.y))
            if bend < 3 and (best is None or math.hypot(m.x, m.y) < best[0]) and math.hypot(m.x, m.y) > 85: best = (math.hypot(m.x, m.y), round(m.x), round(m.y), round(math.atan2(b.y - a.y, b.x - a.x), 2), want)
    if best: labels.append((rows[0]['class'] not in ('primary', 'trunk', 'secondary'), best[0], SHORT.get(n, n), *best[1:]))
kept = []
for minor, dist, n, x, y, t, want in sorted(labels):
    if minor and len(n) > 20: continue
    if all(math.hypot(x - k[1], y - k[2]) > (want + k[4]) / 2 + 12 for k in kept): kept.append((n, x, y, t if abs(t) < 1.5708 else t - math.copysign(math.pi, t), want, int(not minor)))
city['names'] = [[n, x, y, round(t, 2), big] for n, x, y, t, w, big in kept]
places = [(name(r), g) for r, g in use if name(r) and poly(g) and r['subtype'] in ('park', 'medical', 'education', 'recreation') and abs(g.centroid.x) < 900 and abs(g.centroid.y) < 420 and g.area > 5000]
city['places'] = [[n, round(g.representative_point().x), round(g.representative_point().y)] for n, g in places]
text = json.dumps(city, separators=(',', ':'), ensure_ascii=False); (Path(__file__).parent / 'office/streets.json').write_text(text)
import gzip; print('streets.json', len(text) // 1024, 'KB,', len(gzip.compress(text.encode())) // 1024, 'KB sent;', len(bld), 'buildings', len(city['trees']) // 2, 'trees', {k: len(v) // 1024 for k, v in city.items()})
print(city['places']); print([k[0] for k in kept])
