// The rooms of the About Us page have depth. Each picture comes with a second one that tells how near every point of it is
// (tools/building), so the graphics chip can show the room from a slightly different spot: as the pointer moves or the page is
// scrolled, the furniture shifts in front of the wall. The sun sweeps in on arrival, and its light sways on the wall as leaves do.
// The plain pictures below stay in place for browsers without a graphics chip and for people who ask for less motion.
const VERTEX = `#version 300 es
in vec2 at; out vec2 uv; void main() { uv = vec2(at.x, 1.0 - at.y); gl_Position = vec4(at * 2.0 - 1.0, 0.0, 1.0); }`;
const FRAGMENT = /* glsl */ `#version 300 es
precision highp float; in vec2 uv; uniform sampler2D lit, shade, near, bare; uniform vec2 look, speck; uniform float sun, time; out vec4 colour;
const int STEPS = 14;
float at(vec2 p) { return texture(near, p).r; }
/** How near the empty room is at this height of the picture: the wall, then the floor coming forward to the edge of the slab.
    These are the camera's own measures in tools/building: 17 m away, 1.5 m high, 13.2 m of wall in view. */
float ground(float y) { float h = 13.2 * speck.x / speck.y * (1.0 - y) - 1.012; return h < 0.0 ? clamp((17.05 - max(25.5 / (1.5 - h), 12.4)) / 4.7, 0.0, 1.0) : 0.0; }
void main() {
  bool hidden = false; vec2 go = look * vec2(smoothstep(0.0, 0.05, uv.x) * smoothstep(0.0, 0.05, 1.0 - uv.x), 1.0), p = uv; // nothing is torn at the sides
  float about = textureLod(near, uv, 5.0).r; // bare wall all around: nothing to look for
  if (about > 0.0 && dot(go, go) > 1e-9) {
    float gap = 1.0 / float(STEPS), d = 1.0, before = 1.0 + gap; // from the front of the room to the back: what is met first is seen
    for (int i = 0; i < STEPS; i++) { if (at(uv + go * d) >= d - 0.004) break; before = d; d -= gap; }
    d = max(d, 0.0);
    for (int i = 0; i < 4; i++) { float m = (d + before) * 0.5; if (at(uv + go * m) >= m - 0.004) d = m; else before = m; }
    // behind an edge that has moved aside there is wall, not a second copy of the chair
    p = uv + go * d;
    if (at(p) - d > 0.05) {
      p = uv + go * before + normalize(go) * speck * 2.0; float back = ground(p.y);
      if (abs(at(p) - back) < 0.06) { colour = texture(bare, uv + go * back); hidden = true; }
    }
  }
  vec3 dark = texture(shade, p).rgb, light = hidden ? colour.rgb : texture(lit, p).rgb; float wall = 1.0 - smoothstep(0.006, 0.02, at(p));
  if (wall > 0.0 && time > 0.0) {
    vec2 sway = vec2(sin(time * 0.62 + p.y * 7.0 + p.x * 5.0) + 0.5 * sin(time * 1.13 + p.x * 17.0), 0.6 * sin(time * 0.81 + p.x * 11.0)) * 0.0042 * min(time * 0.4, 1.0), q = p + sway;
    if (at(q) < 0.006 && at(p + sway * 2.0) < 0.006) light = mix(light, min(dark * texture(lit, q).rgb / max(texture(shade, q).rgb, 0.01), 1.0), wall);
  }
  colour = vec4(mix(dark, light, smoothstep(0.0, 1.0, (sun * 1.7 - uv.x * 0.9 - (1.0 - uv.y) * 0.1) / 0.7)), 1.0);
}`;

interface Part { el: HTMLElement; near: number }
interface Room { box: HTMLElement; canvas: HTMLCanvasElement; gl: WebGL2RenderingContext; u: Record<string, WebGLUniformLocation | null>; parts: Part[]; inView: boolean; lost: boolean; since: number; x: number; y: number; drawn: string }

const ease = (t: number) => (t <= 0 ? 0 : t >= 1 ? 1 : 1 - (1 - t) ** 3);
const REACH = 0.013; // how far the nearest things move to either side, as a share of the picture's width
const pointer = { x: 0, y: 0 }, rooms: Room[] = [];
let frame = 0, last = 0, clock = 0, level = 0, slow = 0; // level: 0 all of it, 1 a coarser picture, 2 the light stands still, 3 plain pictures

/** Builds the canvas for one room out of the pictures that are already on the page. */
async function build(box: HTMLElement) {
  if (level === 3) return;
  const [lit, shade] = box.querySelectorAll<HTMLImageElement>(':scope > img:first-child, :scope > .ab-shade'), near = new Image(), bare = new Image(); near.src = box.dataset.near!; bare.src = box.dataset.bare!;
  for (const img of [lit, shade]) img.loading = 'eager';
  await Promise.all([lit, shade, near, bare].map((img) => img.decode()));
  const canvas = document.createElement('canvas'); canvas.className = 'ab-depth'; canvas.setAttribute('aria-hidden', 'true');
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'low-power' }); if (!gl) return;
  const program = gl.createProgram()!;
  for (const [kind, text] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]] as const) { const s = gl.createShader(kind)!; gl.shaderSource(s, text); gl.compileShader(s); gl.attachShader(program, s); }
  gl.linkProgram(program); if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return;
  gl.useProgram(program); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
  const at = gl.getAttribLocation(program, 'at'); gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0);
  const u = Object.fromEntries(['lit', 'shade', 'near', 'bare', 'look', 'speck', 'sun', 'time'].map((n) => [n, gl.getUniformLocation(program, n)]));
  [lit, shade, near, bare].forEach((img, i) => {
    gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    if (img === near) { gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_NEAREST); }
    gl.uniform1i(u[['lit', 'shade', 'near', 'bare'][i]], i);
  });
  gl.enable(gl.SCISSOR_TEST);
  const parts = [...box.querySelectorAll<HTMLElement>('[data-near]')].map((el) => ({ el, near: Number(el.dataset.near) }));
  // a room that is already lit waits until its sun is in, so the change from picture to canvas is never seen
  const room: Room = { box, canvas, gl, u, parts, inView: true, lost: false, since: box.hasAttribute('data-seen') ? -1e9 : 0, x: 0, y: 0, drawn: '' };
  if (room.since) await Promise.all(shade.getAnimations().map((a) => a.finished.catch(() => 0)));
  canvas.addEventListener('webglcontextlost', () => { room.lost = true; canvas.remove(); box.removeAttribute('data-deep'); });
  size(room); draw(room, performance.now()); shade.before(canvas); box.setAttribute('data-deep', ''); rooms.push(room);
  new IntersectionObserver((all) => { room.inView = all.at(-1)!.isIntersecting; wake(); }).observe(box); wake();
}
function size({ box, canvas, gl }: Room) {
  const scale = Math.min(devicePixelRatio, level ? 1 : 2, 2200 / box.offsetWidth), w = Math.round(box.offsetWidth * scale), h = Math.round(box.offsetHeight * scale);
  if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; gl.viewport(0, 0, w, h); }
}
function draw(room: Room, now: number) {
  const { box, gl, u } = room, w = box.offsetWidth, h = box.offsetHeight;
  if (!room.since && box.hasAttribute('data-seen')) room.since = now;
  const sun = room.since ? ease((now - room.since - 150) / 2600) : 0, key = `${room.x.toFixed(5)} ${room.y.toFixed(5)} ${sun} ${clock}`;
  if (key === room.drawn) return; room.drawn = key;
  gl.uniform2f(u.look, room.x, (room.y * w) / h); gl.uniform2f(u.speck, 1 / room.canvas.width, 1 / room.canvas.height); gl.uniform1f(u.sun, sun); gl.uniform1f(u.time, sun === 1 ? clock : 0);
  const k = room.canvas.width / w, left = Math.max(0, -box.getBoundingClientRect().left); gl.scissor(Math.floor(left * k), 0, Math.ceil(Math.min(innerWidth, w) * k) + 1, room.canvas.height); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  for (const { el, near } of room.parts) el.style.translate = `${(-room.x * near * w).toFixed(2)}px ${(-room.y * near * w).toFixed(2)}px`; // the sign and the three objects stand in the room too
}
function tick(now: number) {
  const gone = Math.max(0, Math.min((now - last) / 1000, 0.05)), k = 1 - Math.exp(-gone * 5), sways = level < 2 && document.documentElement.dataset.motion !== 'paused'; spare(now - last); last = now; if (sways) clock += gone;
  let busy = false;
  for (const room of rooms) {
    if (!room.inView || room.lost) continue;
    const r = room.box.getBoundingClientRect(), off = Math.max(-0.7, Math.min(0.7, (r.top + r.height / 2) / innerHeight - 0.5));
    const x = pointer.x * REACH, y = pointer.y * REACH * 0.35 - off * REACH * (innerWidth < 700 ? 0.8 : 0.9);
    room.x += (x - room.x) * k; room.y += (y - room.y) * k; draw(room, now);
    busy ||= sways || Math.abs(x - room.x) + Math.abs(y - room.y) > 1e-5 || !room.since || now - room.since < 3000;
  }
  aim(k); frame = (busy || turning) && !document.hidden ? requestAnimationFrame(tick) : 0;
}
/** A phone or laptop that cannot keep up is asked for less, step by step, so the page itself always scrolls smoothly. */
function spare(took: number) {
  if (took > 250 || document.hidden) return; slow = Math.max(0, slow + (took > 26 ? 1 : -0.5)); if (slow < 14) return;
  slow = 0; level++; if (level === 1) rooms.forEach((r) => { size(r); r.drawn = ''; });
  if (level === 3) for (const r of rooms.splice(0)) { r.canvas.remove(); r.box.removeAttribute('data-deep'); r.parts.forEach((p) => { p.el.style.translate = ''; }); r.gl.getExtension('WEBGL_lose_context')?.loseContext(); }
}
function wake() { if (!frame && rooms.some((r) => r.inView)) { last = performance.now(); frame = requestAnimationFrame(tick); } }

/* The telescope follows the pointer, as far as its stand lets it. */
const tube = document.querySelector<HTMLElement>('.ab-values > .ab-scene .ab-tube'); let angle = 0, goal = 0, turning = false;
function aim(k: number) { if (!tube) return; angle += (goal - angle) * k; turning = Math.abs(goal - angle) > 0.02; tube.style.rotate = `${angle.toFixed(2)}deg`; }
document.querySelector('.ab-values')?.addEventListener('pointermove', (event) => {
  const e = event as PointerEvent; if (!tube || e.pointerType !== 'mouse') return;
  const r = tube.parentElement!.getBoundingClientRect(), dx = Math.max(e.clientX - (r.left + r.width * 0.161), 60), dy = e.clientY - (r.top + r.height * 0.42);
  goal = Math.max(-16, Math.min(14, (Math.atan2(dy, dx) * 180) / Math.PI + 27)); wake();
});
document.querySelector('.ab-values')?.addEventListener('pointerleave', () => { goal = 0; wake(); });

/* Each object plays its movement again when it, or the words above it, are touched; it always finishes first. */
function play(part: HTMLElement | null) {
  if (!part?.hasAttribute('data-seen') || part.getAnimations().some((a) => a instanceof CSSAnimation && a.playState === 'running')) return;
  part.removeAttribute('data-seen'); part.style.setProperty('--wait', '0ms'); void part.offsetWidth; part.setAttribute('data-seen', '');
}
document.querySelectorAll<HTMLElement>('.ab-values article').forEach((article, i) => {
  const shown = () => play([...document.querySelectorAll<HTMLElement>(`.ab-values ${['.ab-tube', '.ab-arrow', '.ab-umbrella'][i]}`)].find((e) => e.offsetWidth) ?? null);
  article.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse' && i) shown(); });
  document.querySelectorAll<HTMLElement>(`.ab-toy[data-toy="${i}"]`).forEach((toy) => { toy.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse' && i) shown(); }); toy.addEventListener('click', shown); });
});

export function openRooms() {
  addEventListener('pointermove', (e) => { if (e.pointerType !== 'mouse') return; pointer.x = (e.clientX / innerWidth) * 2 - 1; pointer.y = (e.clientY / innerHeight) * 2 - 1; wake(); }, { passive: true });
  document.documentElement.addEventListener('pointerleave', () => { pointer.x = pointer.y = 0; wake(); });
  addEventListener('scroll', wake, { passive: true }); document.addEventListener('visibilitychange', wake);
  addEventListener('resize', () => { rooms.forEach((r) => { size(r); r.drawn = ''; }); wake(); });
  const idle = window.requestIdleCallback ?? ((f: () => void) => setTimeout(f, 200));
  const close = new IntersectionObserver((all) => all.forEach((e) => { if (e.isIntersecting) { close.unobserve(e.target); idle(() => build(e.target as HTMLElement).catch(() => {})); } }), { rootMargin: '70% 0px' });
  document.querySelectorAll('.ab-scene[data-near]').forEach((s) => close.observe(s));
}
