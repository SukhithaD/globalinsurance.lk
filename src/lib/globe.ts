// The hero globe. The earth is painted by the graphics chip (WebGL); a second, light
// canvas on top draws the routes. Drag to spin, pinch or use the buttons to zoom to Colombo.
import worldMap from '../assets/globe-world.webp';
import lankaMap from '../assets/globe-lanka.webp';

type Vec = [number, number, number];
const RAD = Math.PI / 180;
const HOME = { lon: 79.879, lat: 6.914 };
const REST = { yaw: 66, pitch: 14 }; // where the globe settles, with Sri Lanka in view
const CLOSE = { yaw: 80.55, pitch: 7.75 }; // the middle of Sri Lanka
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
  const end = vec(lon, lat), angle = Math.acos(dot(home, end)), lift = 0.05 + 0.09 * angle;
  const points = Array.from({ length: STEPS + 1 }, (_, n) => {
    const t = n / STEPS, a = Math.sin((1 - t) * angle) / Math.sin(angle), b = Math.sin(t * angle) / Math.sin(angle), r = 1 + Math.sin(Math.PI * t) * lift;
    return home.map((h, k) => (h * a + end[k] * b) * r) as Vec;
  });
  return { points, start: 0.5 + i * 0.16, grow: 0.9 + angle * 0.55, beat: (i * 5) % 12 };
});

const VERTEX = `#version 300 es
in vec2 p; void main(){ gl_Position = vec4(p, 0., 1.); }`;
const FRAGMENT = `#version 300 es
precision highp float;
uniform vec2 size, center; uniform float radius, zoom; uniform mat3 turn; uniform sampler2D world, lanka;
out vec4 color;
const float DEG = 57.29577951;
float line(float v, float every, float px){ float d = abs(fract(v / every - .5) - .5) * every; return 1. - smoothstep(0., px * 1.3, d); }
void main(){
  vec2 p = (vec2(gl_FragCoord.x, size.y - gl_FragCoord.y) - center) / radius; p.y = -p.y;
  float r = length(p), edge = 1.2 / radius;
  if (r > 1.0 + edge) { // soft air around the globe
    float a = exp((1. - r) * 15.) * .42 * (1. - zoom); a *= .72 + .28 * dot(normalize(p), vec2(-.6, .8));
    color = vec4(vec3(.45, .66, .98) * a, a); return;
  }
  float z = sqrt(max(0., 1. - r * r)); vec3 n = vec3(p, z), e = turn * n;
  float lat = asin(clamp(e.y, -1., 1.)) * DEG, lon = atan(e.x, e.z) * DEG;
  float coast = (textureLod(world, vec2(lon / 360. + .5, .5 - lat / 180.), 0.).r - .5) * 4.2188;
  vec2 q = vec2((lon - 72.) / 16., (15. - lat) / 13.);
  vec2 inside = smoothstep(vec2(0.), vec2(.08), q) * smoothstep(vec2(0.), vec2(.08), 1. - q);
  coast = mix(coast, (textureLod(lanka, q, 0.).r - .5) * 1.25, inside.x * inside.y * smoothstep(.12, .4, zoom));
  float px = DEG / radius / max(z, .12);
  float land = smoothstep(-px * .7, px * .7, coast);
  float light = clamp(dot(n, normalize(vec3(-.5, .62, .75))), 0., 1.);
  light = mix(light, .86, zoom);
  vec3 sea = mix(vec3(.72, .84, .97), vec3(.965, .985, 1.), smoothstep(.1, .95, light));
  float reach = mix(1.5, .5, zoom); // paler shallows along every shore
  sea = mix(sea, vec3(1.), exp(min(coast, 0.) / reach * 2.4) * .75);
  float grid = max(line(lat, 15., px), line(lon, 15., px / max(cos(lat / DEG), .05)) * step(abs(lat), 75.));
  sea = mix(sea, vec3(.55, .7, .95), grid * .3 * (1. - zoom));
  vec3 ground = mix(vec3(.22, .42, .93), vec3(.55, .73, 1.), smoothstep(.12, .98, light));
  ground = mix(ground, ground * 1.1 + .03, smoothstep(0., reach, coast) * .5);
  vec3 c = mix(sea, ground, land);
  c = mix(c, vec3(.52, .7, .98), pow(1. - z, 3.2) * .6 * (1. - zoom));
  color = vec4(c, 1.) * (1. - smoothstep(1. - edge, 1. + edge, r));
}`;

export interface GlobeParts { stage: HTMLElement; earth: HTMLCanvasElement; lines: HTMLCanvasElement; pin: HTMLElement; onZoom: (close: boolean) => void }
export interface GlobeControl { zoom: (close: boolean) => void; destroy: () => void }

const loadImage = async (src: string) => { const i = new Image(); i.src = src; await i.decode(); return i; };

export async function createGlobe({ stage, earth, lines, pin, onZoom }: GlobeParts): Promise<GlobeControl | null> {
  const gl = earth.getContext('webgl2', { alpha: true, antialias: false, powerPreference: 'low-power' });
  const ctx = lines.getContext('2d');
  if (!gl || !ctx) return null;
  const maps = await Promise.all([worldMap.src, lankaMap.src].map(loadImage));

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
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, i ? gl.CLAMP_TO_EDGE : gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.uniform1i(at(i ? 'lanka' : 'world'), i);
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
      close = { x: w * 0.5, y: h * 0.5, r: h * 9.5 };
    } else {
      const r = Math.min(w * 0.42, 190);
      base = { x: w * 0.54, y: h - r - 62, r };
      close = { x: w * 0.5, y: h * 0.36, r: Math.min(w * 11, h * 7.2) };
    }
    dirty = true;
  };

  /** The camera for this moment: which way the globe faces, how large it is and where it sits. */
  const camera = () => {
    const t = smooth(clamp(zoom, 0, 1)), pull = smooth(clamp(zoom * 1.7, 0, 1));
    const from = ((((yaw + sway - CLOSE.yaw) % 360) + 540) % 360) - 180;
    const lon = (CLOSE.yaw + from * (1 - pull)) * RAD, lat = mix(pitch, CLOSE.pitch, pull) * RAD;
    const right: Vec = [Math.cos(lon), 0, -Math.sin(lon)], front: Vec = [Math.cos(lat) * Math.sin(lon), Math.sin(lat), Math.cos(lat) * Math.cos(lon)];
    const up: Vec = [-Math.sin(lat) * Math.sin(lon), Math.cos(lat), -Math.sin(lat) * Math.cos(lon)];
    return { right, up, front, x: mix(base.x, close.x, t), y: mix(base.y, close.y, t), r: base.r * (close.r / base.r) ** t };
  };
  type Camera = ReturnType<typeof camera>;
  const place = (c: Camera, v: Vec) => { const x = dot(v, c.right), y = dot(v, c.up); return { x: c.x + x * c.r, y: c.y - y * c.r, seen: dot(v, c.front) > 0 || x * x + y * y > 1 }; };

  const draw = () => {
    const c = camera(), z = clamp(zoom, 0, 1);
    gl.viewport(0, 0, earth.width, earth.height);
    gl.uniform2f(u.size, earth.width, earth.height); gl.uniform2f(u.center, c.x * dpr, c.y * dpr); gl.uniform1f(u.radius, c.r * dpr); gl.uniform1f(u.zoom, z);
    gl.uniformMatrix3fv(u.turn, false, [...c.right, ...c.up, ...c.front]);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, w, h);
    const fade = 1 - smooth(clamp(z * 2.6, 0, 1));
    if (fade > 0) {
      ctx.lineCap = ctx.lineJoin = 'round';
      const thick = clamp(c.r / 210, 1.1, 1.7);
      for (const route of routes) {
        const grown = still.matches ? 1 : easeOut(clamp((clock - route.start) / route.grow, 0, 1));
        if (!grown) continue;
        const dots = route.points.map((v) => place(c, v)), tip = grown * STEPS;
        const stroke = (from: number, to: number, alpha: number, width: number) => {
          if (to <= from) return;
          const point = (t: number) => { const i = Math.min(STEPS - 1, Math.floor(t)), a = dots[i], b = dots[i + 1], k = t - i; return { x: mix(a.x, b.x, k), y: mix(a.y, b.y, k), seen: a.seen && b.seen }; };
          ctx.beginPath(); let pen = false;
          for (let t = from; ; t = Math.min(to, Math.floor(t) + 1)) { const p = point(t); if (p.seen) { if (pen) ctx.lineTo(p.x, p.y); else ctx.moveTo(p.x, p.y); } pen = p.seen; if (t >= to) break; }
          ctx.globalAlpha = alpha * fade; ctx.lineWidth = width; ctx.stroke();
        };
        ctx.strokeStyle = '#0b2fe0'; stroke(0, tip, 0.5, thick);
        // now and then a pulse travels out along the route
        const beat = ((clock - route.start - route.grow + 12 - route.beat) % 12) / 2.2;
        if (!still.matches && clock > route.start + route.grow + route.beat && beat < 1.25) { stroke(clamp(beat - 0.25, 0, 1) * STEPS, clamp(beat, 0, 1) * STEPS, 1, thick * 1.9); }
        const arrived = still.matches ? 1 : clamp((clock - route.start - route.grow * 0.72) / 0.4, 0, 1), end = dots[STEPS];
        if (arrived && end.seen) { ctx.globalAlpha = arrived * fade; ctx.fillStyle = '#fff'; ctx.strokeStyle = '#0b2fe0'; ctx.lineWidth = thick * 1.2; ctx.beginPath(); ctx.arc(end.x, end.y, thick * 2 * easeOut(arrived), 0, 7); ctx.fill(); ctx.stroke(); }
      }
      ctx.globalAlpha = 1;
    }
    const spot = place(c, home);
    pin.style.transform = `translate(${spot.x.toFixed(1)}px, ${spot.y.toFixed(1)}px)`;
    pin.toggleAttribute('data-hidden', !spot.seen);
  };

  const setClose = (value: boolean) => { if (value !== isClose) { isClose = value; onZoom(value); } };
  const zoomTo = (value: boolean) => {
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
    if (tween) { const t = clamp((now - tween.start) / 1700, 0, 1); zoom = mix(tween.from, tween.to, t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2); dirty = true; if (t === 1) tween = null; }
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
    if (moving) { clock += dt; if (!fingers.size && zoom < 0.5) sway = 20 * Math.sin(clock * 0.1); dirty = true; }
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
  measure(); draw(); wake(); stage.dataset.ready = '';
  return { zoom: zoomTo, destroy: () => { cancelAnimationFrame(frame); off.abort(); ro.disconnect(); io.disconnect(); } };
}
