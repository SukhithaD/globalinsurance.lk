"""The streets around the office as a white scale model, for the Contact page. Real buildings, roads and canals from streets.json
(© OpenStreetMap contributors, Overture Maps), at their measured heights, and the trees that really stand there (measured.json, see measure.py).
Usage: python tools/office/model.py <out.png> [width] [samples]   (needs bpy, numpy, shapely, opencv-python-headless). Prints where things are in the picture."""
from shapely.geometry import Polygon
import bpy, json, math, random, re, sys, os, numpy as np, cv2
from mathutils import Vector
from bpy_extras.object_utils import world_to_camera_view
sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..', 'building')); import kit
OUT = sys.argv[1]; W = int(sys.argv[2]) if len(sys.argv) > 2 else 1200; N = int(sys.argv[3]) if len(sys.argv) > 3 else 24; RATIO = 2400 / 1100
random.seed(7); city = json.load(open(os.path.join(os.path.dirname(__file__), 'streets.json'))); measured = json.load(open(os.path.join(os.path.dirname(__file__), 'measured.json')))
def shapes(s):
    out = []
    for m in re.finditer(r'M(-?[\d.]+)[ ,]?(-?[\d.]+)([^M]*)', s):
        x, y = float(m[1]), float(m[2]); p = [(x, y)]; n = [float(v) for v in re.findall(r'-?\d+(?:\.\d+)?', m[3])]
        for i in range(0, len(n) - 1, 2): x += n[i]; y += n[i + 1]; p.append((x, y))
        out.append(p)
    return out
L, T, R, B, K = -620, -780, 620, 300, 5  # metres shown, and points per metre of the ground's picture
s = kit.reset(); kit.mats(); s.cycles.samples = N; s.render.resolution_x = W; s.render.resolution_y = round(W / RATIO)
def raster(kind, metres):
    m = np.zeros(((B - T) * K, (R - L) * K), np.uint8)
    for p in shapes(city[kind]): cv2.polylines(m, [np.int32([[(x - L) * K * 16, (y - T) * K * 16] for x, y in p])], False, 255, max(1, round(metres * K)), cv2.LINE_AA, 4)
    return m.astype(np.float32) / 255
def area(kind):
    m = np.zeros(((B - T) * K, (R - L) * K), np.uint8)
    for p in shapes(city[kind]): cv2.fillPoly(m, [np.int32([[(x - L) * K, (y - T) * K] for x, y in p])], 255, cv2.LINE_AA)
    return m.astype(np.float32) / 255
road = np.maximum.reduce([raster('main', 12), raster('middle', 9), raster('small', 6), raster('lane', 3.4)]); kerb = np.maximum.reduce([raster('main', 16.5), raster('middle', 12.5), raster('small', 8.6), raster('lane', 5)])
rail = raster('rail', 4); water = np.maximum(raster('canal', 11), area('sea')); green = cv2.GaussianBlur(area('green'), (0, 0), 6)
def lay(base, colour, mask): return base * (1 - mask[..., None]) + np.float32(colour) * mask[..., None]
g = np.ones((*road.shape, 3), np.float32) * np.float32([.785, .80, .825]); g = lay(g, [.74, .785, .77], green * .7); g = lay(g, [.86, .87, .885], kerb); g = lay(g, [.60, .635, .69], road); g = lay(g, [.68, .70, .74], rail * .8); g = lay(g, [.30, .55, .74], water)
rgb = np.dstack([g, np.ones(road.shape, np.float32)])[::-1].astype(np.float32); im = bpy.data.images.new('ground', rgb.shape[1], rgb.shape[0], float_buffer=True); im.colorspace_settings.name = 'Linear Rec.709'; im.pixels.foreach_set(rgb.ravel())
m = bpy.data.materials.new('ground'); m.use_nodes = True; n = m.node_tree; t = n.nodes.new('ShaderNodeTexImage'); t.image = im; t.interpolation = 'Cubic'; p = n.nodes['Principled BSDF']; p.inputs['Roughness'].default_value = .75; n.links.new(t.outputs[0], p.inputs['Base Color'])
me = bpy.data.meshes.new('g'); me.from_pydata([(L, -B, 0), (R, -B, 0), (R, -T, 0), (L, -T, 0)], [], [(0, 1, 2, 3)]); uv = me.uv_layers.new(); [setattr(uv.data[i], 'uv', v) for i, v in enumerate([(0, 0), (1, 0), (1, 1), (0, 1)])]; me.materials.append(m); bpy.context.collection.objects.link(bpy.data.objects.new('g', me))
OFFICE = json.loads(os.environ.get('OFFICE', '[-14, -8]'))
def inside(p, x, y):
    c = False
    for (x0, y0), (x1, y1) in zip(p, p[1:] + p[:1]):
        if (y0 > y) != (y1 > y) and x < (x1 - x0) * (y - y0) / (y1 - y0) + x0: c = not c
    return c
def block(p, h, name, bevel=.35, z=0):
    p = [q for i, q in enumerate(p) if q != p[i - 1]]
    if len(p) < 3: return
    if sum(x0 * y1 - x1 * y0 for (x0, y0), (x1, y1) in zip(p, p[1:] + p[:1])) > 0: p = p[::-1]
    k = len(p); v = [(x, -y, z) for x, y in p] + [(x, -y, z + h) for x, y in p]; f = [tuple(range(k, 2 * k))] + [(i, (i + 1) % k, k + (i + 1) % k, k + i) for i in range(k)]
    me = bpy.data.meshes.new('b'); me.from_pydata(v, [], f); me.validate(); o = kit.add(bpy.data.objects.new('b', me), name)
    if bevel: b = o.modifiers.new('b', 'BEVEL'); b.width = bevel; b.segments = 2; b.limit_method = 'ANGLE'
    return o
kit.mat('wall', (.82, .835, .86), .7); homes = []
for p, tall in zip(shapes(city['homes']), measured['heights']):
    cx, cy = sum(a for a, _ in p) / len(p), sum(b for _, b in p) / len(p)
    if not (L < cx < R and T < cy < B): continue
    size = abs(sum(x0 * y1 - x1 * y0 for (x0, y0), (x1, y1) in zip(p, p[1:] + p[:1]))) / 2; mine = inside(p, *OFFICE)
    h = max(tall, 3.2); homes.append((p, cx, cy, h, mine, size))
def grown(p, by):
    """The same outline, a little larger or smaller on every side."""
    g = Polygon(p).buffer(0).buffer(by, join_style=2); g = max(g.geoms, key=lambda q: q.area) if hasattr(g, 'geoms') and len(g.geoms) else g
    return [] if g.is_empty or g.area < 6 else [tuple(q) for q in g.simplify(.3).exterior.coords[:-1]]
kit.mat('glazing', (.40, .47, .58), .25); kit.mat('slab', (.88, .89, .905), .55)
for p, cx, cy, h, mine, size in homes:
    close = abs(cx - OFFICE[0] + 40) < 260 and -330 < cy < 170
    if mine or close and size > 70: # storeys: glass set back between white floors
        floors = max(1, round(h / 3.4)); high = h / floors; lift = 0 if mine else random.uniform(0, .3) # never two roofs at exactly one height
        for f in range(floors):
            block(grown(p, -.75), high, 'blue' if mine else ('glazing' if random.random() < .55 else 'wall'), 0, f * high + lift); block(grown(p, .25), .55, 'slab', .08, (f + 1) * high - .3 + lift)
        top = floors * high + .2 + lift; block(grown(p, -2.6), 1.5, 'blue' if mine else 'wall', .15, top)
        for _ in range(random.randint(1, 3)): # tanks and air conditioners
            x, y = cx + random.uniform(-3, 3), cy + random.uniform(-3, 3); q = random.uniform(.6, 1.2); block([(x - q, y - q), (x + q, y - q), (x + q, y + q), (x - q, y + q)], random.uniform(.8, 1.5), 'slab', .08, top + 1.4)
    else:
        block(p, h, 'wall')
        if size > 140: block(grown(p, -1.2), .7, 'wall', .12, h - .05)
def vehicle(x, y, turn, name, k=1.0):
    o = bpy.data.objects.new('v', None); bpy.context.collection.objects.link(o); o.location = (x, -y, .1); o.rotation_euler = (0, 0, turn); o.scale = (k, k, k)
    for (l, w_, h_, z, dx, m_) in ((4.5, 1.9, .75, .35, 0, name), (2.5, 1.65, .62, 1.05, -.2, 'navy'), (2.2, 1.6, .12, 1.62, -.2, name)):
        me = bpy.data.meshes.new('v'); t_ = .82 if h_ == .62 else 1; q = [(-l / 2, -w_ / 2), (l / 2, -w_ / 2), (l / 2, w_ / 2), (-l / 2, w_ / 2)]
        me.from_pydata([(dx + a_, b_, z) for a_, b_ in q] + [(dx + a_ * t_, b_ * t_, z + h_) for a_, b_ in q], [], [(3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)])
        c_ = kit.add(bpy.data.objects.new('v', me), name if m_ == name else m_); c_.parent = o; bv = c_.modifiers.new('b', 'BEVEL'); bv.width = .16 if h_ != .12 else .05; bv.segments = 3
    for sx in (-1.4, 1.4):
        for sy in (-.9, .9):
            bpy.ops.mesh.primitive_cylinder_add(radius=.36, depth=.26, location=(sx, sy, .36), rotation=(math.pi / 2, 0, 0)); c_ = bpy.context.object; c_.data.materials.append(kit.MATS['dark']); c_.parent = o
    return o
# traffic keeps to the left here
for x, y, turn, name in ((-150, 14, 3.02, 'white'), (52, 24, 3.09, 'grey'), (-92, 16.5, 3.05, 'white'), (118, 14.5, -.05, 'white'), (150, 27, 3.09, 'white'), (-196, -9.5, -.18, 'grey')): vehicle(x, y, turn, name, 1.25)
kit.mat('leaf', (.40, .53, .40), .85); kit.mat('bark', (.55, .50, .45), .9); crowns_m = []
for k in range(5): # a crown is some hundred small leaves around a few boughs
    v, f = [], []; boughs = [(random.gauss(0, .42), random.gauss(0, .42), random.uniform(-.3, .5), random.uniform(.42, .68)) for _ in range(7)]
    for _ in range(760):
        bx, by_, bz, r = random.choice(boughs); d = Vector((random.gauss(0, 1), random.gauss(0, 1), random.gauss(0, 1))).normalized(); q = Vector((bx, by_, bz)) + d * r * random.uniform(.72, 1); u = d.orthogonal().normalized(); u.rotate(__import__('mathutils').Quaternion(d, random.uniform(0, 6))); w_ = d.cross(u); d2 = d * random.uniform(-.05, .05); z = random.uniform(.10, .17); i = len(v)
        v += [tuple(q + u * z), tuple(q + w_ * z * .6 + d2), tuple(q - u * z), tuple(q - w_ * z * .6 - d2)]; f.append((i, i + 1, i + 2, i + 3))
    me = bpy.data.meshes.new('crown'); me.from_pydata(v, [], f); me.materials.append(kit.MATS['leaf']); crowns_m.append(me)
trunk = bpy.data.meshes.new('tr'); r = .22; trunk.from_pydata([(r * math.cos(a), r * math.sin(a), z) for z in (0, 3) for a in [i * math.pi / 3 for i in range(6)]], [], [(i, (i + 1) % 6, 6 + (i + 1) % 6, 6 + i) for i in range(6)]); trunk.materials.append(kit.MATS['bark'])
for x, y, h, r in measured['trees']: # a crown of leaves on a trunk, as tall and as wide as the real one
    if not (L < x < R and T < y < B): continue
    o = bpy.data.objects.new('c', random.choice(crowns_m)); o.location = (x, -y, h - r * .95); o.scale = (r * .92, r * .92, r * .85); o.rotation_euler = (0, 0, random.uniform(0, 6.3)); bpy.context.collection.objects.link(o)
    o = bpy.data.objects.new('t', trunk); o.location = (x, -y, 0); o.scale = (h / 9, h / 9, max(h - r, 1) / 3); bpy.context.collection.objects.link(o)
w = bpy.data.worlds.new('w'); s.world = w; w.use_nodes = True; b = w.node_tree.nodes['Background']; b.inputs[0].default_value = (.84, .91, 1, 1); b.inputs[1].default_value = .72
l = bpy.data.lights.new('sun', 'SUN'); l.energy = 2.85; l.angle = math.radians(5); l.color = (1, .965, .915); o = bpy.data.objects.new('sun', l); o.rotation_euler = Vector((.62, -.42, -.62)).to_track_quat('-Z', 'Y').to_euler(); bpy.context.collection.objects.link(o)
c = bpy.data.cameras.new('c'); cam = bpy.data.objects.new('c', c); bpy.context.collection.objects.link(cam); s.camera = cam; aim = Vector((OFFICE[0] + float(os.environ.get('SIDE', '-52')), -OFFICE[1] + 4, 0)); D = 560; tilt = math.radians(44)
cam.location = aim + Vector((0, -D * math.cos(tilt), D * math.sin(tilt))); cam.rotation_euler = (aim - cam.location).to_track_quat('-Z', 'Y').to_euler(); c.sensor_width = 36; c.lens = 36 * D / 330; c.clip_end = 3000
bpy.context.view_layer.update()
at = lambda x, y, z=0: [round(v, 4) for v in (lambda q: (q.x, 1 - q.y))(world_to_camera_view(s, cam, Vector((x, -y, z))))]
ROUTE = [(-300, -26.5), (-250, -17.5), (-200, -8.3), (-139, 3), (-90, 6), (-60, 7.6), (-36, 8.7), (-13, 9.6)] # along Cotta Road from the west, to the door
print('OFFICE', at(*OFFICE, next(h for *_, h, mine, _ in homes if mine) + 1.7)); print('ROUTE', [at(*q) for q in ROUTE])
def seen(x, y):
    a = Vector((x, -y, .4)); d = a - cam.location; hit, q, *_ = s.ray_cast(bpy.context.evaluated_depsgraph_get(), cam.location, d.normalized()); return not hit or (q - a).length < 2.5
road_ = [(x0 + (x1 - x0) * k / 10, y0 + (y1 - y0) * k / 10) for (x0, y0), (x1, y1) in zip(ROUTE, ROUTE[1:]) for k in range(10)]; print('HIDDEN', [at(*q)[0] for q in road_ if not seen(*q)])
if 'CAR' in os.environ: # only the car, for the page to move
    for o in bpy.data.objects:
        if o.type == 'MESH': o.visible_camera = False
    v_ = vehicle(-60, 7.6, -.045, 'blue', 1.5); s.render.film_transparent = True; s.render.image_settings.color_mode = 'RGBA'; bpy.context.view_layer.update(); print('CAR', at(-60, 7.6))
s.render.filepath = OUT; bpy.ops.render.render(write_still=True)
