// The hero globe: a relief map of the real earth, painted by the graphics chip (WebGL), with a
// light canvas on top for the routes and, once you fly in, the streets around the office.
// Heights: AWS Terrain Tiles. Coasts: Natural Earth. Streets: OpenStreetMap contributors, via Overture Maps.
import worldMap from '../assets/globe-world.webp';
import lankaMap from '../assets/globe-lanka.webp';
import worldRelief from '../assets/globe-relief.webp';
import depthMap from '../assets/globe-depth.webp';
import lankaRelief from '../assets/lanka-relief.webp';
import cityFile from '../assets/colombo.json?url';

type Vec = [number, number, number];
const RAD = Math.PI / 180;
const HOME = { lon: 79.8815144, lat: 6.9138854 };
const EARTH = 6371000; // metres
const REST = { yaw: 66, pitch: 14 }; // where the globe settles, with Sri Lanka in view
// [longitude, latitude], nearest first, so the network grows outwards from Colombo
const CITIES = [[72.9, 19.1], [55.3, 25.2], [103.8, 1.35], [36.8, -1.3], [114.2, 22.3], [28, -26.2], [139.7, 35.7], [8.7, 50.1], [-0.1, 51.5], [151.2, -33.9], [-46.6, -23.5], [-74, 40.7]];

const vec = (lon: number, lat: number): Vec => [Math.cos(lat * RAD) * Math.sin(lon * RAD), Math.sin(lat * RAD), Math.cos(lat * RAD) * Math.cos(lon * RAD)];
const dot = (a: Vec, b: Vec) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const smooth = (t: number) => t * t * (3 - 2 * t);
const easeOut = (t: number) => 1 - (1 - t) ** 3;

const home = vec(HOME.lon, HOME.lat);
const STEPS = 64;
const routes = CITIES.map(([lon, lat], i) => {
  const end = vec(lon, lat), angle = Math.acos(dot(home, end)), lift = 0.015 + 0.05 * angle;
  const points = Array.from({ length: STEPS + 1 }, (_, n) => {
    const t = n / STEPS, a = Math.sin((1 - t) * angle) / Math.sin(angle), b = Math.sin(t * angle) / Math.sin(angle), r = 1 + Math.sin(Math.PI * t) * lift;
    return home.map((h, k) => (h * a + end[k] * b) * r) as Vec;
  });
  return { points, start: 0.5 + i * 0.16, grow: 0.9 + angle * 0.55 };
});

const VERTEX = `#version 300 es
in vec2 p; void main(){ gl_Position = vec4(p, 0., 1.); }`;
const FRAGMENT = `#version 300 es
precision highp float;
uniform vec2 size, center; uniform float radius, zoom; uniform mat3 turn; uniform sampler2D world, lanka, relief, depth, hills;
out vec4 color;
const float DEG = 57.29577951;
void main(){
  vec2 p = (vec2(gl_FragCoord.x, size.y - gl_FragCoord.y) - center) / radius; p.y = -p.y;
  float r = length(p), edge = 1.2 / radius;
  if (r > 1. + edge) { color = vec4(0.); return; }
  float z = sqrt(max(0., 1. - r * r)); vec3 n = vec3(p, z), e = turn * n;
  float lat = asin(clamp(e.y, -1., 1.)) * DEG, lon = atan(e.x, e.z) * DEG;
  vec2 g = vec2(lon / 360. + .5, .5 - lat / 180.), q = vec2((lon - 76.) / 9., (11.5 - lat) / 7.5);
  vec2 inside = smoothstep(vec2(0.), vec2(.06), q) * smoothstep(vec2(0.), vec2(.06), 1. - q);
  float near = inside.x * inside.y * smoothstep(1500., 2600., radius);
  float coast = (textureLod(world, g, 0.).r - .5) * 4.2188, form = textureLod(relief, g, 0.).r - .5, deep = textureLod(depth, g, 0.).r;
  if (near > 0.) { coast = mix(coast, (textureLod(lanka, q, 0.).r - .5) * .75, near); form = mix(form, textureLod(hills, q, 0.).r - .5, near); }
  deep = mix(deep, .3, smoothstep(6000., 26000., radius)); form *= 1. - .85 * smoothstep(26000., 110000., radius); // past the detail of the map
  float px = DEG / radius / max(z, .12), land = smoothstep(-px * .7, px * .7, coast);
  vec3 sea = mix(vec3(.80, .885, .965), vec3(.60, .735, .91), smoothstep(.12, .95, deep)) * (1. + form * .2);
  vec3 ground = mix(vec3(.955, .958, .95), vec3(.60, .665, .76), clamp(-form * 1.5, 0., 1.)) + max(form, 0.) * .08;
  vec3 c = mix(sea, ground, land);
  c *= 1. - .16 * exp(-abs(coast) / (px * 1.6)) * step(coast, 0.); // a fine shoreline
  float day = mix(clamp(dot(n, normalize(vec3(-.42, .5, .76))), 0., 1.), .92, smoothstep(0., .35, zoom));
  c = mix(c * vec3(.70, .77, .89), c, smoothstep(-.05, .75, day)); // soft daylight, no shine
  color = vec4(c, 1.) * (1. - smoothstep(1. - edge, 1. + edge, r));
}`;

interface City { sea: string; green: string; canal: string; main: string; middle: string; small: string; lane: string; rail: string; homes: string; trees: number[]; names: [string, number, number, number, number][]; places: [string, number, number][] }
/** Prepares the street map. Everything in it is measured in metres from the office. */
function readCity(data: City) {
  const p = Object.fromEntries((['sea', 'green', 'canal', 'main', 'middle', 'small', 'lane', 'rail', 'homes'] as const).map((k) => [k, new Path2D(data[k])])) as Record<string, Path2D>;
  const trees = new Path2D();
  for (let i = 0; i < data.trees.length; i += 2) { const [x, y] = [data.trees[i], data.trees[i + 1]]; trees.moveTo(x + 4, y); trees.arc(x, y, 4, 0, 7); }
  return (ctx: CanvasRenderingContext2D, x: number, y: number, scale: number, alpha: number, w: number, h: number) => {
    const base = ctx.getTransform(), show = (from: number) => smooth(clamp(Math.log2(scale / from), 0, 1)) * alpha;
    const fill = (path: Path2D, color: string, a = alpha) => { if (a) { ctx.globalAlpha = a; ctx.fillStyle = color; ctx.fill(path); } };
    // roads keep their true width, but never get thinner than a hairline
    const line = (path: Path2D, color: string, metres: number, min: number, a = alpha) => { if (a) { ctx.globalAlpha = a; ctx.strokeStyle = color; ctx.lineWidth = Math.max(metres, min / scale); ctx.stroke(path); } };
    ctx.globalAlpha = alpha; ctx.fillStyle = '#f0f2f3'; ctx.fillRect(0, 0, w, h);
    ctx.translate(x, y); ctx.scale(scale, scale); ctx.lineCap = ctx.lineJoin = 'round';
    fill(p.sea, '#b9d2ee'); line(p.canal, '#b9d2ee', 9, 0.6);
    const near = show(0.12), close = show(0.3);
    fill(p.green, '#d9e6d6', near); fill(trees, '#c3d6c1', close);
    fill(p.homes, '#dfe3ea', close); line(p.homes, '#cfd5df', 0, 0.6, close);
    line(p.rail, '#b4bccb', 3, 0.7, near);
    line(p.lane, '#ffffff', 4, 0.6, close);
    line(p.small, '#d3d9e3', 8.5, 1, close); line(p.middle, '#ccd4e0', 13, 1, near); line(p.main, '#bcc7d8', 18.5, 1.3);
    line(p.small, '#ffffff', 7, 0.7, near); line(p.middle, '#ffffff', 11, 0.8, near); line(p.main, '#ffffff', 16, 1);
    const words = smooth(clamp((scale - 0.55) / 0.2, 0, 1)) * alpha;
    if (words) {
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.strokeStyle = '#fff'; ctx.lineWidth = 3.5; ctx.globalAlpha = words;
      const write = (text: string, mx: number, my: number, turn: number, font: string, color: string) => { ctx.setTransform(base); ctx.translate(x + mx * scale, y + my * scale); ctx.rotate(turn); ctx.font = font; ctx.strokeText(text, 0, 0.5); ctx.fillStyle = color; ctx.fillText(text, 0, 0.5); };
      for (const [n, mx, my] of data.places) { ctx.strokeStyle = '#eef3ee'; write(n, mx, my, 0, '400 12px Poppins', '#4d6652'); }
      ctx.strokeStyle = '#fff';
      for (const [n, mx, my, turn, big] of data.names) write(n, mx, my, turn, big ? '600 12.5px Poppins' : '400 11px Poppins', big ? '#33415f' : '#66718a');
    }
    ctx.setTransform(base); ctx.globalAlpha = 1;
  };
}

export interface GlobeParts { stage: HTMLElement; earth: HTMLCanvasElement; lines: HTMLCanvasElement; pin: HTMLElement; onZoom: (close: boolean) => void }
export interface GlobeControl { zoom: (close: boolean) => void; destroy: () => void }

const loadImage = async (src: string) => { const i = new Image(); i.src = src; await i.decode(); return i; };

export async function createGlobe({ stage, earth, lines, pin, onZoom }: GlobeParts): Promise<GlobeControl | null> {
  const gl = earth.getContext('webgl2', { alpha: true, antialias: false, powerPreference: 'low-power' });
  const ctx = lines.getContext('2d');
  if (!gl || !ctx) return null;
  const maps = await Promise.all([worldMap, lankaMap, worldRelief, depthMap, lankaRelief].map((m) => loadImage(m.src)));
  let city: ReturnType<typeof readCity> | null = null;

  const program = gl.createProgram()!;
  for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]] as const) { const s = gl.createShader(type)!; gl.shaderSource(s, source); gl.compileShader(s); gl.attachShader(program, s); }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.bindAttribLocation(program, 0, 'p'); gl.vertexAttribPointer(gl.getAttribLocation(program, 'p'), 2, gl.FLOAT, false, 0, 0);
  const at = (name: string) => gl.getUniformLocation(program, name);
  const u = { size: at('size'), center: at('center'), radius: at('radius'), zoom: at('zoom'), turn: at('turn') };
  maps.forEach((image, i) => {
    gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, image);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, i % 2 || i === 4 ? gl.CLAMP_TO_EDGE : gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.uniform1i(at(['world', 'lanka', 'relief', 'depth', 'hills'][i]), i);
  });

  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const off = new AbortController(), on = { signal: off.signal };
  let w = 0, h = 0, dpr = 1, base = { x: 0, y: 0, r: 0 }, close = { x: 0, y: 0, r: 0 };
  let yaw = REST.yaw, pitch = REST.pitch, vYaw = 0, vPitch = 0; // degrees, degrees per second
  let zoom = 0, tween: { from: number; to: number; start: number } | null = null, isClose = false;
  let clock = 0, idle = 0, sway = 0, last = 0, frame = 0, visible = true, dirty = true;
  const paused = () => document.documentElement.dataset.motion === 'paused' || still.matches;

  const measure = () => {
    w = stage.clientWidth; h = stage.clientHeight; dpr = Math.min(devicePixelRatio || 1, 1.75);
    for (const c of [earth, lines]) { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); }
    if (w > 860) {
      const r = Math.min(h * 0.44, w * 0.25);
      const right = Math.max((w - 1200) / 2, w * 0.0833);
      base = { x: w - right - r, y: h * 0.505, r };
      close = { x: w * 0.4, y: h * 0.52, r: EARTH * 1.05 }; // pixels per metre on the ground
    } else {
      const r = Math.min(w * 0.42, 190);
      base = { x: w * 0.54, y: h - r - 62, r };
      close = { x: w * 0.5, y: h * 0.33, r: EARTH * 0.8 };
    }
    dirty = true;
  };

  /** The camera for this moment: which way the globe faces, how large it is and where it sits. */
  const camera = () => {
    const pull = smooth(clamp(zoom * 2.6, 0, 1));
    const from = ((((yaw + sway - HOME.lon) % 360) + 540) % 360) - 180;
    const lon = (HOME.lon + from * (1 - pull)) * RAD, lat = mix(pitch, HOME.lat, pull) * RAD;
    const right: Vec = [Math.cos(lon), 0, -Math.sin(lon)], front: Vec = [Math.cos(lat) * Math.sin(lon), Math.sin(lat), Math.cos(lat) * Math.cos(lon)];
    const up: Vec = [-Math.sin(lat) * Math.sin(lon), Math.cos(lat), -Math.sin(lat) * Math.cos(lon)];
    return { right, up, front, x: mix(base.x, close.x, pull), y: mix(base.y, close.y, pull), r: base.r * (close.r / base.r) ** clamp(zoom, 0, 1) };
  };
  type Camera = ReturnType<typeof camera>;
  const place = (c: Camera, v: Vec) => { const x = dot(v, c.right), y = dot(v, c.up); return { x: c.x + x * c.r, y: c.y - y * c.r, seen: dot(v, c.front) > 0 || x * x + y * y > 1 }; };

  const draw = () => {
    const c = camera(), z = clamp(zoom, 0, 1), scale = c.r / EARTH;
    const streets = city ? smooth(clamp(Math.log2(scale / 0.045), 0, 1)) : 0;
    if (streets < 1) {
    gl.viewport(0, 0, earth.width, earth.height);
    gl.uniform2f(u.size, earth.width, earth.height); gl.uniform2f(u.center, c.x * dpr, c.y * dpr); gl.uniform1f(u.radius, c.r * dpr); gl.uniform1f(u.zoom, z);
    gl.uniformMatrix3fv(u.turn, false, [...c.right, ...c.up, ...c.front]);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    }

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, w, h);
    const fade = 1 - smooth(clamp(z * 5, 0, 1));
    if (fade > 0) {
      ctx.lineCap = ctx.lineJoin = 'round';
      const thick = clamp(c.r / 260, 1, 1.5);
      for (const route of routes) {
        const grown = still.matches ? 1 : easeOut(clamp((clock - route.start) / route.grow, 0, 1));
        if (!grown) continue;
        const dots = route.points.map((v) => ({ ...place(c, v), seen: dot(v, c.front) > 0.03 })), tip = grown * STEPS;
        const stroke = (from: number, to: number, alpha: number, width: number) => {
          if (to <= from) return;
          const point = (t: number) => { const i = Math.min(STEPS - 1, Math.floor(t)), a = dots[i], b = dots[i + 1], k = t - i; return { x: mix(a.x, b.x, k), y: mix(a.y, b.y, k), seen: a.seen && b.seen }; };
          ctx.beginPath(); let pen = false;
          for (let t = from; ; t = Math.min(to, Math.floor(t) + 1)) { const p = point(t); if (p.seen) { if (pen) ctx.lineTo(p.x, p.y); else ctx.moveTo(p.x, p.y); } pen = p.seen; if (t >= to) break; }
          ctx.globalAlpha = alpha * fade; ctx.lineWidth = width; ctx.stroke();
        };
        ctx.strokeStyle = '#092df0'; stroke(0, tip, 0.8, thick);
        const arrived = still.matches ? 1 : clamp((clock - route.start - route.grow * 0.72) / 0.4, 0, 1), end = dots[STEPS];
        if (arrived && end.seen) { ctx.globalAlpha = arrived * fade; ctx.fillStyle = '#092df0'; ctx.beginPath(); ctx.arc(end.x, end.y, thick * 2, 0, 7); ctx.fill(); }
      }
      ctx.globalAlpha = 1;
    }
    if (streets) city!(ctx, c.x, c.y, scale, streets, w, h);
    const spot = place(c, home);
    pin.style.transform = `translate(${spot.x.toFixed(1)}px, ${spot.y.toFixed(1)}px)`;
    pin.toggleAttribute('data-hidden', !spot.seen);
  };

  const setClose = (value: boolean) => { if (value !== isClose) { isClose = value; onZoom(value); } };
  const zoomTo = (value: boolean) => {
    fetchCity();
    setClose(value); vYaw = vPitch = 0;
    if (still.matches) { zoom = Number(value); tween = null; } else tween = { from: zoom, to: Number(value), start: performance.now() };
    wake();
  };

  const tick = (now: number) => {
    // Drifting on its own it moves under a pixel per frame, so half the frames look the same and cost half as much.
    const drifting = !tween && !fingers.size && !dirty && Math.abs(vYaw) < 0.5 && Math.abs(vPitch) < 0.5;
    if (drifting && now - last < 30) { frame = visible ? requestAnimationFrame(tick) : 0; return; }
    const dt = Math.min(now - last, 50) / 1000; last = now;
    const moving = !paused();
    if (tween) { const t = clamp((now - tween.start) / 3200, 0, 1); zoom = mix(tween.from, tween.to, t * t * (3 - 2 * t)); dirty = true; if (t === 1) tween = null; }
    if (!fingers.size) {
      if (Math.abs(vYaw) > 0.5 || Math.abs(vPitch) > 0.5) { yaw += vYaw * dt; pitch = clamp(pitch + vPitch * dt, -55, 60); const slow = Math.exp(-dt * 2.1); vYaw *= slow; vPitch *= slow; idle = 0; dirty = true; }
      else {
        idle += dt;
        if (idle > 5 && moving && zoom < 0.05) { // left alone, it drifts back until Sri Lanka is in view
          const far = ((((yaw - REST.yaw) % 360) + 540) % 360) - 180, k = 1 - Math.exp(-dt * 0.7);
          if (Math.abs(far) > 0.05) { yaw -= far * k; pitch += (REST.pitch - pitch) * k; }
        }
      }
    }
    if (moving) { clock += dt; if (!fingers.size && zoom < 0.5) sway = 20 * Math.sin(clock * 0.1); dirty ||= zoom < 0.5; }
    if (dirty) { draw(); dirty = false; }
    frame = visible && (moving || tween || fingers.size || Math.abs(vYaw) > 0.5 || Math.abs(vPitch) > 0.5) ? requestAnimationFrame(tick) : 0;
  };
  const wake = () => { dirty = true; if (!frame && visible) { last = performance.now(); frame = requestAnimationFrame(tick); } };

  // Dragging: one finger or the mouse spins, two fingers zoom. Vertical swipes still scroll the page.
  const fingers = new Map<number, { x: number; y: number }>();
  let moved = { x: 0, y: 0, t: 0 }, spread = 0, zoomAtPinch = 0;
  const gap = () => { const [a, b] = [...fingers.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
  const local = (e: PointerEvent | MouseEvent) => { const r = stage.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  const onGlobe = (e: PointerEvent | MouseEvent) => { const c = camera(), p = local(e); return Math.hypot(p.x - c.x, p.y - c.y) < c.r * 1.03; };
  lines.addEventListener('pointerdown', (e) => {
    if (e.button || !onGlobe(e)) return;
    lines.setPointerCapture(e.pointerId); fingers.set(e.pointerId, local(e));
    vYaw = vPitch = 0; yaw += sway; sway = 0; moved = { ...local(e), t: e.timeStamp };
    if (fingers.size === 2) { spread = gap(); zoomAtPinch = zoom; tween = null; }
    stage.dataset.held = ''; wake();
  }, on);
  lines.addEventListener('pointermove', (e) => {
    if (!fingers.has(e.pointerId)) { if (e.pointerType === 'mouse') lines.style.cursor = zoom < 0.5 && onGlobe(e) ? 'grab' : ''; return; }
    const p = local(e), was = fingers.get(e.pointerId)!; fingers.set(e.pointerId, p); dirty = true;
    if (fingers.size === 2) { zoom = clamp(zoomAtPinch + Math.log2(gap() / spread) * 0.55, 0, 1); return; }
    if (zoom > 0.5) return;
    const per = 1 / RAD / camera().r, dYaw = -(p.x - was.x) * per, dPitch = (p.y - was.y) * per;
    yaw += dYaw; pitch = clamp(pitch + dPitch, -55, 60);
    const dt = Math.max(e.timeStamp - moved.t, 1) / 1000; moved = { ...p, t: e.timeStamp };
    vYaw = mix(vYaw, dYaw / dt, 0.45); vPitch = mix(vPitch, dPitch / dt, 0.45);
  }, on);
  const release = (e: PointerEvent) => {
    if (!fingers.delete(e.pointerId)) return;
    if (fingers.size) { zoomTo(zoom > (isClose ? 0.75 : 0.2)); return; } // a pinch settles fully in or fully out
    delete stage.dataset.held; idle = 0;
    if (e.type === 'pointercancel' || e.timeStamp - moved.t > 60 || still.matches) vYaw = vPitch = 0;
    vYaw = clamp(vYaw, -420, 420); vPitch = clamp(vPitch, -160, 160); stage.dataset.spun = ''; wake();
  };
  lines.addEventListener('pointerup', release, on); lines.addEventListener('pointercancel', release, on);
  lines.addEventListener('dblclick', (e) => { if (onGlobe(e)) zoomTo(!isClose); }, on);
  // A trackpad pinch arrives as ctrl + wheel. An ordinary wheel is left alone so the page scrolls normally.
  stage.addEventListener('wheel', (e) => { if (!e.ctrlKey || !onGlobe(e)) return; e.preventDefault(); if (!tween && Math.abs(e.deltaY) > 1) zoomTo(e.deltaY < 0); }, { passive: false, ...on });

  const ro = new ResizeObserver(() => { measure(); draw(); wake(); }); ro.observe(stage);
  const io = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; if (visible) wake(); }, { threshold: 0.02 }); io.observe(stage);
  addEventListener('motion-toggle', wake, on); still.addEventListener('change', wake, on);
  earth.addEventListener('webglcontextlost', () => { delete stage.dataset.ready; }, on);
  // The street map is only fetched once someone reaches for the globe; the flight down gives it time to arrive.
  let asked = false;
  const fetchCity = () => { if (asked) return; asked = true; Promise.all([fetch(cityFile).then((r) => r.json()), document.fonts.ready]).then(([data]) => { city = readCity(data); wake(); }).catch(() => { asked = false; }); };
  for (const type of ['pointerover', 'focusin']) stage.parentElement!.querySelectorAll('.globe, .zoom').forEach((el) => el.addEventListener(type, fetchCity, on));
  measure(); draw(); wake(); stage.dataset.ready = '';
  return { zoom: zoomTo, destroy: () => { cancelAnimationFrame(frame); off.abort(); ro.disconnect(); io.disconnect(); } };
}
