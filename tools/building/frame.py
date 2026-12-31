# The oak picture frame of the About Us page: four mitred lengths of moulding round a white mount, seen straight on.
# Usage: python frame.py <out.png>   The page cuts it in nine (border-image), so one picture fits every size.
import sys, math; from kit import *
OUT = sys.argv[-1]; HALF, DEEP = 2.0, .30           # half the frame's width; how far it stands off the wall
#            in from the edge, forward from the wall
PROFILE = [(0, 0), (0, .25), (.012, .282), (.04, .30), (.20, .30), (.225, .29), (.262, .225), (.30, .205), (.318, .185), (.32, .06)]
s = reset(); mats(); mat('oak', (.56, .375, .22), .46, wood='x'); mat('mount', (.90, .905, .915), .9, bump=.04, scale=120)
for side in range(4):
    a = side * math.pi / 2; v = []; f = []
    for u, d in PROFILE:
        for end in (-1, 1): v.append((end * (HALF - u), -d, HALF - u))
    for i in range(len(PROFILE) - 1): f.append((2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2))
    me = D.meshes.new('side'); me.from_pydata(v, [], f); o = add(D.objects.new('side', me), 'oak'); o.rotation_euler = (0, a, 0)
    o.data.transform(__import__('mathutils').Matrix.Translation((side * 7.3, 0, 0))); o.location = (-side * 7.3 * math.cos(a), 0, side * 7.3 * math.sin(a))  # its own piece of wood
box(0, -.03, -HALF + .1, 2 * HALF - .2, .06, 2 * HALF - .2, 'mount', b=0)
light(); s.render.film_transparent = True
c = D.cameras.new('c'); c.type = 'ORTHO'; c.ortho_scale = 2 * HALF; o = D.objects.new('c', c); bpy.context.collection.objects.link(o); s.camera = o; o.location = (0, -9, 0); o.rotation_euler = (math.pi / 2, 0, 0)
s.render.resolution_x = s.render.resolution_y = 600; render(OUT, 96)
