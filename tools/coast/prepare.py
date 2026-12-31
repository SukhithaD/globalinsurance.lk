"""Prepares the coast on the About Us page, so that scripts/coast.ts can bring it to life.
Usage: python tools/coast/prepare.py <picture> (needs pillow, numpy, opencv-python-headless). Outlines are traced by hand, in units of a
2000 pixel wide picture; a larger original of the same picture works as well.
The backdrop is brought to the page's own colour, so the model stands on the page without a frame.
Makes: coast.webp, the picture itself (TOP to END of it); parts.webp, the car and boats and what is behind them; data.webp, where there is
water (left half, half size) and what stands in front of the car (right half, full size)."""
import sys, numpy as np, cv2
from PIL import Image
im = Image.open(sys.argv[1]).convert('RGB'); W = 2000; im = im.resize((W, round(W * im.height / im.width)), Image.LANCZOS) if im.width != W else im
a = np.array(im); H = a.shape[0]; TOP, END, PAGE = 150, 800, np.float32([245, 248, 252])
def on_the_page(a):
    """Divides the studio's light out of the picture, as read off the empty backdrop, and puts the page's colour in its place."""
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32); x, y = xx / W * 2 - 1, yy / H * 2 - 1; terms = np.dstack([np.ones_like(x), x, y, x * x, x * y, y * y, x ** 3, x * x * y, x * y * y, y ** 3])
    empty = (yy < 185) & (abs(xx - 372) > 40) | ((xx < 60) | (xx > 1965)) & (yy < 640) | (yy > 800); empty[::, ::] &= (xx.astype(int) % 5 == 0) & (yy.astype(int) % 5 == 0)
    light = np.dstack([terms @ np.linalg.lstsq(terms[empty], a[..., c][empty].astype(np.float32), rcond=None)[0] for c in range(3)])
    out = a * (PAGE / light)
    top = out.max(2, keepdims=True); grey = out.mean(2, keepdims=True); warm = np.clip((0.15 - (top - out.min(2, keepdims=True)) / top) / 0.09, 0, 1) * (out[..., :1] > out[..., 2:]) * 0.72  # plaster is white, not cream
    out = out * (1 - warm) + grey * np.float32([0.985, 1.0, 1.015]) * warm
    sea = np.clip((out[..., 2:] - out[..., :1] - 14) / 30, 0, 1); out = out * (1 - sea * np.float32([0.055, 0.03, 0]))  # a little bluer, away from green
    around = 1 - poly([(20,720),(80,560),(190,380),(205,290),(330,290),(330,180),(420,180),(420,320),(530,320),(560,375),(940,375),(1060,220),(1100,220),(1290,340),(1420,290),(1560,270),(1560,320),(1760,290),(1860,420),(1990,620),(1990,760),(60,760)], blur=6)[..., None]
    calm = np.clip((13 - np.abs(out - PAGE).max(2, keepdims=True)) / 8, 0, 1) * around; out = out * (1 - calm) + PAGE * calm
    edge = np.clip(np.minimum.reduce([xx / 60, (W - xx) / 40, (yy - TOP) / 30, (END - yy) / 46]), 0, 1)[..., None]; edge = edge * edge * (3 - 2 * edge)
    return np.clip(PAGE * (1 - edge) + out * edge + 0.5, 0, 255).astype(np.uint8)
def poly(points, zoom=1, origin=(0, 0), blur=0.7):
    up = 8; m = np.zeros((H, W), np.uint8); p = np.array([[origin[0] + x / zoom, origin[1] + y / zoom] for x, y in points]); (x0, y0), (x1, y1) = np.floor(p.min(0) - 3).astype(int), np.ceil(p.max(0) + 3).astype(int)
    x0, y0 = max(x0, 0), max(y0, 0); t = np.zeros(((y1 - y0) * up, (x1 - x0) * up), np.uint8); cv2.fillPoly(t, [np.round((p - [x0, y0]) * up).astype(np.int32)], 255)
    t = cv2.resize(t, (x1 - x0, y1 - y0), interpolation=cv2.INTER_AREA); t = t[:H - y0, :W - x0]; m[y0:y0 + t.shape[0], x0:x0 + t.shape[1]] = t
    return cv2.GaussianBlur(m.astype(np.float32) / 255, (0, 0), blur)
def lines(segments, width):
    m = np.zeros((H, W), np.uint8)
    for x0, y0, x1, y1 in segments: cv2.line(m, (round(x0 * 16), round(y0 * 16)), (round(x1 * 16), round(y1 * 16)), 255, width, cv2.LINE_AA, 4)
    return m
CABLES = [(1007.1,440,974.3,506.4), (1026.4,440,1006,494.6), (1047.5,440,1037,480.7), (987.1,440,942.6,519.4), (967.1,440,910.9,532.4), (947,440,879.2,545.4)]
CAR, BOAT = (14, (960, 440)), (6, (1425, 385))
shapes = {
 'car': poly([(235,540),(262,480),(330,410),(420,350),(490,330),(560,333),(640,345),(740,335),(800,345),(845,385),(862,440),(858,500),(835,540),(800,548),(760,545),(690,565),(560,610),(540,650),(510,672),(470,680),(400,668),(340,650),(290,615),(250,585)], *CAR, 0.5),
 'white': poly([(70,505),(85,470),(150,260),(195,55),(212,50),(225,90),(265,250),(290,370),(310,378),(300,390),(290,412),(350,432),(335,460),(280,495),(200,525),(100,542),(80,530)], *BOAT),
 'blue': poly([(692,905),(715,880),(760,850),(905,530),(915,512),(925,520),(930,610),(1028,970),(1038,995),(1030,1020),(1005,1035),(950,1022),(850,995),(760,960),(700,925)], *BOAT),
 'last': poly([(1090,765),(1115,735),(1150,705),(1215,575),(1325,370),(1333,370),(1335,520),(1365,545),(1450,815),(1460,830),(1445,860),(1400,885),(1290,860),(1180,830),(1105,790)], *BOAT),
}
# the picture came with meaningless lettering on the hulls: it goes
for l, t, r, b in ((1451, 459, 1471, 466), (1558, 538, 1574, 546), (1626, 513, 1642, 520)):
    part = a[t:b, l:r].astype(int).sum(2); dark = np.zeros((H, W), np.uint8); dark[t:b, l:r] = (part < 560) * 255
    a = cv2.inpaint(a, cv2.dilate(dark, np.ones((3, 3), np.uint8)), 3, cv2.INPAINT_TELEA)
before = a
a = on_the_page(a)
# what is behind the boats is only ever seen as a sliver, so filling in is enough; behind the car it is the deck a little further along
clean = a.copy()
for n in ('white', 'blue', 'last'): clean = cv2.inpaint(clean, cv2.dilate((shapes[n] > 0.02).astype(np.uint8) * 255, np.ones((5, 5), np.uint8)), 4, cv2.INPAINT_TELEA)
cover = cv2.GaussianBlur(cv2.dilate((cv2.dilate(shapes['car'], np.ones((9, 13), np.uint8)) > 0.05).astype(np.float32), np.ones((3, 3), np.uint8)), (0, 0), 1.6)[..., None]
dx, dy = -63, 26  # two railing posts back along the deck
shifted = cv2.warpAffine(a, np.float32([[1, 0, -dx], [0, 1, -dy]]), (W, H)); borrowed = [(x0 - dx, y0 - dy, x1 - dx, y1 - dy) for x0, y0, x1, y1 in CABLES]
shifted = cv2.inpaint(shifted, cv2.dilate(lines(borrowed, 3), np.ones((2, 3), np.uint8)), 2, cv2.INPAINT_TELEA); own = (lines(CABLES, 2) / 255 * 0.9)[..., None]; shifted = (shifted * (1 - own) + np.float32([228, 231, 234]) * own).astype(np.uint8); clean = (clean * (1 - cover) + shifted * cover).astype(np.uint8)
# the cables that cross the car in the picture come off it; it gets them back, in the right place, while it moves
car = a.astype(np.float32)
for x0, y0, x1, y1 in ((1007.1, 440, 974.3, 506.4), (1026.4, 440, 1006, 494.6)):  # each row is bridged along the car's own length, from one side of the cable to the other
    for y in range(462, 492):
        at = x0 + (x1 - x0) * (y + 0.5 - y0) / (y1 - y0); l, r = int(at - 3.4), int(at + 3.6); rise = round((r - l) * 0.2)
        for x in range(l + 1, r): t = (x - l) / (r - l); car[y, x] = a[min(y + rise, H - 1), l] * (1 - t) + a[y - rise, r] * t
car = car.astype(np.uint8)

rects = {'car': (972, 458, 1028, 494), 'white': (1430, 386, 1490, 482), 'blue': (1534, 464, 1604, 564), 'last': (1600, 440, 1674, 540)}
M = 4; AW, AH = 300, 220; atlas = np.zeros((AH, AW, 4), np.uint8); atlas[..., :3] = PAGE; x = M; print('// from tools/coast/prepare.py: left, top, width and height in the picture, and where the part lies in parts.webp')
for n, (l, t, r, b) in rects.items():  # each with a margin, so neighbours never bleed into each other
    w, h = r - l, b - t; o = (slice(t - M, b + M), slice(l - M, r + M)); atlas[0:h + 2 * M, x - M:x + w + M] = np.dstack([(car if n == 'car' else a)[o], (shapes[n][o] * 255).round().astype(np.uint8)])
    atlas[110:110 + h + 2 * M, x - M:x + w + M] = np.dstack([clean[o], np.full((h + 2 * M, w + 2 * M), 255, np.uint8)]); print(f"  {n}: [{l}, {t}, {w}, {h}, {x}],"); x += w + 2 * M
Image.fromarray(atlas, 'RGBA').save('src/assets/coast/parts.webp', quality=94, alpha_quality=100, exact=True, method=6)

f = cv2.GaussianBlur(np.where(np.abs(clean.astype(int) - a).sum(2, keepdims=True) > 24, clean, before), (0, 0), 0.8).astype(np.float32); blue = np.clip((f[..., 2] - f[..., 0] - 14) / 16, 0, 1)
slab = poly([(230,387),(1080,387),(1290,352),(1560,352),(1790,386),(1880,572),(1912,655),(1880,661),(90,661),(118,592),(180,470)], blur=1)
water = cv2.morphologyEx((blue * slab * 255).astype(np.uint8), cv2.MORPH_OPEN, np.ones((3, 3), np.uint8)); water = cv2.GaussianBlur(cv2.erode(water, np.ones((3, 3), np.uint8)), (0, 0), 1.4)
back = np.clip((np.arange(H) - 388) / 10, 0, 1)[:, None]; low = np.clip((658 - np.arange(H)) / 14, 0, 1)[:, None]; fan = 1 - poly([(790,556),(935,384),(1066,384),(1046,452)], blur=5)  # behind the cables the water stands still, or they would waver with it
water = (water * back * low * fan).astype(np.uint8)
front = np.maximum(poly([(245,480),(260,300),(300,130),(310,420),(375,880),(410,1180),(405,1370),(320,1370),(315,1250),(300,1050),(285,880),(262,640)], 5, (1030, 225), 0.6) * 255, lines(CABLES + [(1093,320,1142.5,437.5), (1092,305,1165,425), (1091,291,1192.5,416), (1090.5,279,1214,406.5), (1090,268,1232.5,397.5), (1090,260,1252.5,387.5)], 2) * 0.85)
tree = np.zeros((H, W), np.float32); lum = before[545:632, 794:864].astype(np.float32).mean(2); tree[545:632, 794:864] = np.clip((216 - lum) / 26, 0, 1)
tree = cv2.GaussianBlur(tree, (0, 0), 0.6) * poly([(797,590),(797,566),(806,553),(824,547),(842,551),(857,562),(862,578),(858,597),(846,606),(832,609),(832,632),(822,632),(824,608),(806,604)], blur=1)
l, t, r, b = 790, 225, 1262, 640; data = np.zeros((b - t, 1000 + r - l), np.uint8); data[:(END - TOP) // 2, :1000] = cv2.resize(water[TOP:END], (1000, (END - TOP) // 2), interpolation=cv2.INTER_AREA)
data[:, 1000:] = np.maximum(front, tree * 255).clip(0, 255)[t:b, l:r]; Image.fromarray(data).save('src/assets/coast/data.webp', quality=80, method=6)
Image.fromarray(a[TOP:END]).save('src/assets/coast/coast.webp', quality=93, method=6)
