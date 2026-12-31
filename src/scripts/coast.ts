// The coast on About Us: one picture in three parts, one for each of our promises. The lighthouse looks ahead (vision), the bridge
// carries a car across (mission) and the harbour keeps its boats safe (commitment). It moves by itself, quietly; pointing at a part,
// or at its words, brings that part forward. On phones the picture stays under the menu and glides along as the words pass below it.
// All measures are in points of the picture, which is 2000 wide; tools/coast/prepare.py makes the files and prints BOXES.
import { easel, pace, type Easel } from './gl';

const TOP = 150, TALL = 650, WIDE = 2000, AT = [505, 1050, 1500]; // AT: the middle of each part, for phones
const BOXES = [[972, 458, 56, 36, 4], [1430, 386, 60, 96, 68], [1534, 464, 70, 100, 136], [1600, 440, 74, 100, 214]]; // the car, then the boats
const ROAD = [[662, 640], [830, 556], [1000, 482], [1240, 382], [1306, 353]]; // the middle of the road, from the near edge of the model to the far one
const FRAGMENT = /* glsl */ `#version 300 es
precision highp float; in vec2 uv; uniform sampler2D coast, parts, data; uniform vec4 view, box[4], car; uniform float shelf[4], time, light, turn, swell; uniform vec3 boat[3]; out vec4 colour;
const vec2 LAMP = vec2(374.0, 247.0), FOOT = vec2(384.0, 448.0);
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
/** The coast without its car and boats. */
vec3 bare(vec2 p) {
  for (int i = 0; i < 4; i++) { vec2 q = p - box[i].xy; if (q.x > 0.0 && q.y > 0.0 && q.x < box[i].z && q.y < box[i].w) return texture(parts, (q + vec2(shelf[i], 114.0)) / vec2(300.0, 220.0)).rgb; }
  return texture(coast, (p - vec2(0.0, ${TOP}.0)) / vec2(${WIDE}.0, ${TALL}.0)).rgb;
}
float water(vec2 p) { return p.x < 2.0 || p.x > 1998.0 ? 0.0 : texture(data, vec2(p.x * 0.5, (p.y - ${TOP}.0) * 0.5) / vec2(1472.0, 415.0)).r * step(p.y, 798.0); }
void main() {
  vec2 p = view.xy + uv * view.zw; float wet = water(p);
  // the sea: what lies in it wavers, and light runs over it; inside the breakwater it is always calmer
  float open = smoothstep(0.92, 1.12, length((p - vec2(1546.0, 492.0)) / vec2(196.0, 84.0))), rough = mix(0.55, 1.0 + swell * 1.5, open);
  vec2 q = p;
  if (wet > 0.0) {
    float n = noise(vec2(p.x * 0.017 + time * 0.10, p.y * 0.085 - time * 0.16)) + noise(vec2(p.x * 0.031 - time * 0.13, p.y * 0.19 + time * 0.21)) - 1.0;
    vec2 go = p + vec2(n * 4.4, n * 1.5) * rough * wet; if (water(go) > 0.35) q = go;
  }
  vec3 c = bare(q);
  float crest = noise(vec2(p.x * 0.030 + time * 0.34, p.y * 0.21 + time * 0.12)) * 0.6 + noise(vec2(p.x * 0.074 - time * 0.27, p.y * 0.52 + time * 0.08)) * 0.4 - 0.5;
  c *= 1.0 + crest * wet * vec3(0.17, 0.13, 0.10) * rough;
  // the light: it sweeps over the sea, and the sea deepens for it
  vec2 g = (p - FOOT) / vec2(1.0, 0.42); float far = length(g), aim = atan(g.y, g.x) - turn, sea = smoothstep(0.045, 0.17, c.b - c.r) * smoothstep(10.0, -10.0, p.x - 1802.0 - (p.y - 386.0) * 0.46) * smoothstep(712.0, 700.0, p.y);
  c = mix(c, c * vec3(0.46, 0.63, 0.84), sea * light * 0.78);
  float pool = exp(-aim * aim * 70.0) * smoothstep(60.0, 240.0, far) * (1.0 - smoothstep(850.0, 1450.0, far));
  c = mix(c, mix(c, vec3(0.93, 0.965, 0.985), 0.62), pool * clamp(sea * 1.4, 0.0, 1.0) * (0.24 + 0.76 * light));
  vec2 way = FOOT + vec2(cos(turn), sin(turn) * 0.42) * 900.0 - LAMP, off = p - LAMP; float along = dot(off, way) / dot(way, way), side = length(off - way * along);
  if (along > 0.0) c = mix(c, vec3(1.0, 0.985, 0.94), exp(-pow(side / (5.0 + 74.0 * along), 2.0) * 2.2) * (1.0 - smoothstep(0.05, 1.05, along)) * (0.10 + 0.42 * light));
  c = mix(c, vec3(1.0, 0.86, 0.50), exp(-dot(off, off) / 150.0) * (0.35 + 0.5 * light));
  // the boats ride the water, the car passes behind the mast, the cables and the tree
  for (int i = 0; i < 3; i++) {
    vec4 b = box[i + 1]; vec2 keel = b.xy + b.zw * vec2(0.5, 0.88), d = p - keel - boat[i].xy; float s = sin(boat[i].z), k = cos(boat[i].z);
    vec2 r = vec2(d.x * k + d.y * s, d.y * k - d.x * s) + b.zw * vec2(0.5, 0.88);
    if (r.x > -3.0 && r.y > -3.0 && r.x < b.z + 3.0 && r.y < b.w + 3.0) { vec4 t = texture(parts, (r + vec2(shelf[i + 1], 4.0)) / vec2(300.0, 220.0)); c = mix(c, t.rgb, t.a); }
  }
  vec2 r = (p - car.xy) / car.z + vec2(28.0, 24.0);
  if (car.w > 0.0 && r.x > -3.0 && r.y > -3.0 && r.x < 59.0 && r.y < 39.0) {
    vec4 t = texture(parts, (r + 4.0) / vec2(300.0, 220.0)); vec2 f = p - vec2(790.0, 225.0);
    float front = f.x > 0.0 && f.y > 0.0 && f.x < 471.0 && f.y < 414.0 ? texture(data, (f + vec2(1000.0, 0.0)) / vec2(1472.0, 415.0)).r : 0.0; c = mix(c, t.rgb, t.a * car.w * (1.0 - front));
  }
  colour = vec4(c, 1.0);
}`;

const smooth = (a: number, b: number, v: number) => { const t = Math.min(Math.max((v - a) / (b - a), 0), 1); return t * t * (3 - 2 * t); };
const road = (x: number) => { const i = Math.max(1, ROAD.findIndex(([at]) => at >= x)), [x0, y0] = ROAD[i - 1], [x1, y1] = ROAD[i]; return y0 + ((y1 - y0) * (x - x0)) / (x1 - x0); };

export function openCoast(still: boolean) {
  const box = document.querySelector<HTMLElement>('.ab-coast')!, picture = box.querySelector('img')!, words = [...document.querySelectorAll<HTMLElement>('.ab-trio article')], small = matchMedia('(max-width: 600px)');
  let made: Easel | null = null, inView = false, frame = 0, last = 0, clock = 0, chosen = -1, middle = AT[0], coarse = false, carX = 1000, rest = 0;
  const now = [0, 0, 0]; // how far each part has come forward, 0 to 1

  function choose(n: number) { if (n === chosen) return; chosen = n; words.forEach((w, i) => w.toggleAttribute('data-on', i === n)); if (n === 1 && (carX > 1130 || rest > 0)) { carX = 672; rest = 0; } wake(); }
  /** On phones the words that are being read decide which part of the coast is in view. */
  function follow() {
    if (!small.matches) return; const line = box.getBoundingClientRect().bottom + innerHeight * 0.2, at = words.map((w) => { const r = w.getBoundingClientRect(); return r.top + r.height / 2; });
    const t = line <= at[0] ? 0 : line >= at[2] ? 2 : line < at[1] ? (line - at[0]) / (at[1] - at[0]) : 1 + (line - at[1]) / (at[2] - at[1]), i = Math.min(Math.floor(t), 1);
    middle = AT[i] + (AT[i + 1] - AT[i]) * smooth(0.12, 0.88, t - i); choose(Math.round(t));
    picture.style.objectPosition = `${((left() / (WIDE - across())) * 100).toFixed(2)}% 0`;
  }
  const across = () => Math.min(WIDE, (TALL * box.offsetWidth) / box.offsetHeight), left = () => Math.min(Math.max(middle - across() / 2, 0), WIDE - across());
  function size() { if (!made) return; const { canvas, gl } = made, k = Math.min(devicePixelRatio, coarse ? 1 : 2), w = Math.round(box.offsetWidth * k), h = Math.round(box.offsetHeight * k); if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; gl.viewport(0, 0, w, h); } }
  function draw() {
    if (!made) return; const { gl, u } = made, t = clock, wide = small.matches ? across() : WIDE, from = small.matches ? left() : 0, start = smooth(0, 3, t), sway = (0.6 + 0.7 * now[2]) * start;
    gl.uniform4f(u.view, from, TOP, wide, TALL); gl.uniform1f(u.time, t); gl.uniform1f(u.light, now[0]); gl.uniform1f(u.swell, now[2]); gl.uniform1f(u.turn, 0.3 + 0.62 * Math.sin(t * 0.5 - 0.5));
    gl.uniform3fv(u.boat, [0, 1, 2].flatMap((i) => [Math.sin(t * 0.43 + i * 2.1) * 1.6 * sway, Math.sin(t * 1.25 + i * 1.7) * 1.5 * sway, (Math.sin(t * 0.92 + i * 2.4) + 0.4 * Math.sin(t * 1.7 + i)) * 0.036 * sway]));
    gl.uniform4f(u.car, carX, road(carX), 1 - (carX - 1000) * 0.00062, rest > 0 ? 0 : smooth(672, 716, carX) * (1 - smooth(1262, 1300, carX))); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
  const keepUp = pace((level) => { coarse = true; size(); if (level === 2 && made) { made.canvas.remove(); made.gl.getExtension('WEBGL_lose_context')?.loseContext(); made = null; } });
  function tick(at: number) {
    const gone = Math.max(0, Math.min((at - last) / 1000, 0.05)), runs = document.documentElement.dataset.motion !== 'paused'; keepUp(at - last); last = at; if (!made) { frame = 0; return; }
    if (runs) { clock += gone; if (rest > 0) { if ((rest -= gone) <= 0) carX = 672; } else { carX += gone * (44 + 16 * now[1]) * (1 - (carX - 1000) * 0.00062); if (carX >= 1300) rest = 2.4; } }
    let busy = runs; now.forEach((v, i) => { const to = chosen === i ? 1 : 0; now[i] = Math.abs(to - v) < 0.002 ? to : v + (to - v) * (1 - Math.exp(-gone * 2.6)); busy ||= now[i] !== to; });
    draw(); frame = busy && inView && !document.hidden ? requestAnimationFrame(tick) : 0;
  }
  function wake() { if (made && inView && !frame) { last = performance.now(); frame = requestAnimationFrame(tick); } }

  words.forEach((w, i) => { w.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') choose(i); }); w.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') choose(-1); }); });
  box.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') { const x = (e.clientX - box.getBoundingClientRect().left) / box.offsetWidth; choose(x < 0.38 ? 0 : x < 0.655 ? 1 : 2); } });
  box.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') choose(-1); });
  addEventListener('scroll', () => { if (small.matches && inView) { follow(); if (!frame) draw(); } }, { passive: true });
  addEventListener('resize', () => { if (!small.matches) picture.style.objectPosition = ''; size(); follow(); draw(); }); document.addEventListener('visibilitychange', wake);
  new MutationObserver(wake).observe(document.documentElement, { attributeFilter: ['data-motion'] }); follow();
  new IntersectionObserver((all) => { inView = all.at(-1)!.isIntersecting; if (inView) { follow(); wake(); } }).observe(box);
  if (still) return;
  const near = new IntersectionObserver(async (all) => {
    if (!all.some((e) => e.isIntersecting)) return; near.disconnect();
    try {
      const [coast, parts, data] = [picture, new Image(), new Image()]; coast.loading = 'eager'; parts.src = box.dataset.parts!; data.src = box.dataset.data!; await Promise.all([coast, parts, data].map((i) => i.decode()));
      made = easel('ab-live', FRAGMENT, { coast, parts, data }, ['view', 'box', 'shelf', 'car', 'boat', 'time', 'light', 'turn', 'swell']); if (!made) return; const { gl, u, canvas } = made;
      gl.uniform4fv(u.box, BOXES.flatMap((b) => b.slice(0, 4))); gl.uniform1fv(u.shelf, BOXES.map((b) => b[4])); canvas.addEventListener('webglcontextlost', () => { made = null; canvas.remove(); });
      size(); draw(); box.append(canvas); wake();
    } catch { /* the plain picture stays */ }
  }, { rootMargin: '60% 0px' });
  near.observe(box);
}
