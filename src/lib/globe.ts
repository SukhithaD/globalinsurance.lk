// The dotted globe with the partners' logos circling it. The dots are drawn by the graphics chip
// (WebGL); the logos are ordinary images, so they stay sharp and exactly as supplied.
import landMap from '../assets/land.webp';

const RAD = Math.PI / 180, STEP = 1.32; // degrees between dots
const REST = { yaw: 82, pitch: 13 }, HOME = [79.9, 6.9];
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const easeOut = (t: number) => 1 - (1 - t) ** 3;
const vec = (lon: number, lat: number) => [Math.cos(lat * RAD) * Math.sin(lon * RAD), Math.sin(lat * RAD), Math.cos(lat * RAD) * Math.cos(lon * RAD)];

const BALL = [`#version 300 es
in vec4 p; void main(){ gl_Position = vec4(p.xy, 0., 1.); }`, `#version 300 es
precision highp float; uniform vec2 size, center; uniform float radius; out vec4 color;
void main(){
  vec2 p = (vec2(gl_FragCoord.x, size.y - gl_FragCoord.y) - center) / radius; p.y = -p.y;
  float r = length(p), edge = 1.2 / radius; if (r > 1. + edge) { color = vec4(0.); return; }
  float z = sqrt(max(0., 1. - r * r)), day = clamp(dot(vec3(p, z), normalize(vec3(-.45, .62, .7))), 0., 1.);
  vec3 c = mix(vec3(.80, .855, .93), vec3(.995, .998, 1.), smoothstep(-.1, .8, day));
  color = vec4(c, 1.) * (1. - smoothstep(1. - edge, 1. + edge, r));
}`];
const DOTS = [`#version 300 es
in vec4 p; uniform vec2 size, center; uniform float radius, dot_, open; uniform mat3 turn; uniform vec3 home; out vec3 n; out float r, ours;
void main(){
  n = p.xyz * turn; ours = p.w; // into the viewer's frame
  float grown = smoothstep(0., .35, open - acos(clamp(dot(p.xyz, home), -1., 1.))); // the map opens outwards from Sri Lanka
  r = dot_ * mix(1., 1.35, ours) * grown;
  vec2 at = center + vec2(n.x, -n.y) * radius;
  gl_Position = vec4(at.x / size.x * 2. - 1., 1. - at.y / size.y * 2., 0., n.z > .04 && grown > 0. ? 1. : 0.); gl_PointSize = r * 2. + 2.;
}`, `#version 300 es
precision highp float; in vec3 n; in float r, ours; out vec4 color;
void main(){
  vec2 d = (gl_PointCoord - .5) * (r * 2. + 2.); d.y = -d.y;
  float lean = dot(n.xy, d) / n.z, far = sqrt(dot(d, d) + lean * lean); // each dot lies flat on the ball
  float a = (1. - smoothstep(r - .7, r + .7, far)) * mix(.35, 1., smoothstep(.04, .45, n.z));
  color = vec4(mix(vec3(.375, .51, .855), vec3(.035, .176, .94), ours), 1.) * a;
}`];

export interface Globe { show: (on: boolean) => void; destroy: () => void }

export async function createGlobe(stage: HTMLElement, canvas: HTMLCanvasElement, cards: HTMLElement[], logos: string[], onHold: (held: boolean) => void): Promise<Globe | null> {
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: false, powerPreference: 'low-power' });
  if (!gl) return null;
  const image = new Image(); image.src = landMap.src; await image.decode();

  // one dot for every spot on an even grid that falls on land
  const sheet = Object.assign(document.createElement('canvas'), { width: image.width, height: image.height }).getContext('2d')!; sheet.drawImage(image, 0, 0);
  const map = sheet.getImageData(0, 0, image.width, image.height).data, points: number[] = [];
  for (let lat = -58; lat < 84; lat += STEP) {
    const count = Math.round((360 * Math.cos(lat * RAD)) / STEP);
    for (let i = 0; i < count; i++) {
      const lon = (i / count) * 360 - 180, x = Math.floor(((lon + 180) / 360) * image.width), y = Math.floor(((90 - lat) / 180) * image.height);
      if (map[(y * image.width + x) * 4] > 110) points.push(...vec(lon, lat), lon > 79.5 && lon < 82 && lat > 5.6 && lat < 9.9 ? 1 : 0);
    }
  }
  const build = ([vertex, fragment]: string[], data: number[], width: number) => {
    const program = gl.createProgram()!, array = gl.createVertexArray();
    [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]].forEach(([type, source]) => { const s = gl.createShader(type as number)!; gl.shaderSource(s, source as string); gl.compileShader(s); gl.attachShader(program, s); });
    gl.bindAttribLocation(program, 0, 'p'); gl.linkProgram(program);
    gl.bindVertexArray(array); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, width, gl.FLOAT, false, 0, 0);
    return { ok: gl.getProgramParameter(program, gl.LINK_STATUS), use: () => { gl.useProgram(program); gl.bindVertexArray(array); }, at: (name: string) => gl.getUniformLocation(program, name) };
  };
  const ball = build(BALL, [-1, -1, 3, -1, -1, 3], 2), dots = build(DOTS, points, 4);
  if (!ball.ok || !dots.ok) return null;
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

  const still = matchMedia('(prefers-reduced-motion: reduce)'), off = new AbortController(), on = { signal: off.signal };
  let w = 0, h = 0, dpr = 1, R = 0, x = 0, y = 0, small = false;
  let yaw = REST.yaw, pitch = REST.pitch, vYaw = 0, vPitch = 0, ring = 0, open = 0, clock = 0, idle = 9;
  let slow = 0, sharp = 2, shown = false, visible = true, last = 0, frame = 0, next = cards.length, grip: { x: number; y: number; t: number } | null = null;
  const paused = () => still.matches || document.documentElement.dataset.motion === 'paused';
  const swapped = cards.map(() => false), images = cards.map((c) => c.querySelector('img')!);

  const measure = () => {
    w = stage.clientWidth; h = stage.clientHeight; dpr = Math.min(devicePixelRatio || 1, sharp); small = w < 560;
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    R = Math.min(h * 0.355, w * (small ? 0.315 : 0.325)); x = w / 2; y = h * (small ? 0.47 : 0.475);
  };
  const draw = () => {
    const a = yaw * RAD, b = pitch * RAD;
    const turn = [Math.cos(a), 0, -Math.sin(a), -Math.sin(b) * Math.sin(a), Math.cos(b), -Math.sin(b) * Math.cos(a), Math.cos(b) * Math.sin(a), Math.sin(b), Math.cos(b) * Math.cos(a)];
    gl.viewport(0, 0, canvas.width, canvas.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    for (const p of [ball, dots]) { p.use(); gl.uniform2f(p.at('size'), canvas.width, canvas.height); gl.uniform2f(p.at('center'), x * dpr, y * dpr); gl.uniform1f(p.at('radius'), R * dpr); if (p === ball) gl.drawArrays(gl.TRIANGLES, 0, 3); }
    gl.uniformMatrix3fv(dots.at('turn'), false, turn); gl.uniform3fv(dots.at('home'), vec(HOME[0], HOME[1])); gl.uniform1f(dots.at('open'), open * 3.6); gl.uniform1f(dots.at('dot_'), STEP * RAD * 0.36 * R * dpr);
    gl.drawArrays(gl.POINTS, 0, points.length / 4);

    const count = small ? 7 : cards.length;
    cards.forEach((card, i) => {
      if (i >= count) { card.style.visibility = 'hidden'; return; }
      const at = ((i / count) * 360 + ring) * RAD, z = Math.cos(at), size = 1 / (1 - z * 0.24), reach = R * (small ? 1.3 : 1.38);
      const cx = x + Math.sin(at) * reach * size * 0.92, cy = y + R * 0.06 + (z * 0.5 * R + Math.sin(at) * R * -0.12) * size;
      const come = easeOut(clamp(open * 2.2 - 0.7 - (1 - z) * 0.3, 0, 1));
      // a card changes its logo while it is hidden behind the globe, so every partner takes a turn
      if (z < -0.97 && !swapped[i]) { swapped[i] = true; images[i].src = logos[next++ % logos.length]; } else if (z > 0) swapped[i] = false;
      card.style.visibility = come > 0.01 ? 'visible' : 'hidden';
      card.style.zIndex = z > 0 ? '2' : '0'; card.style.opacity = String(come * mix(0.62, 1, clamp(z + 0.9, 0, 1)));
      card.style.transform = `translate(${cx.toFixed(2)}px, ${cy.toFixed(2)}px) translate(-50%, -50%) scale(${(size * (small ? 0.72 : 0.9) * mix(0.8, 1, come)).toFixed(4)})`;
    });
  };
  const tick = (now: number) => {
    // On a slow device, draw at a lower resolution rather than stutter.
    if (now - last > 45) { if (++slow === 12 && sharp > 1) { sharp = 1; measure(); } } else slow = Math.max(0, slow - 1);
    const dt = Math.min(now - last, 50) / 1000; last = now;
    if (open < 1) open = still.matches ? 1 : Math.min(1, open + dt / 1.7);
    const free = !paused();
    if (!grip) {
      if (Math.abs(vYaw) > 0.5 || Math.abs(vPitch) > 0.5) { yaw += vYaw * dt; ring -= vYaw * dt; pitch = clamp(pitch + vPitch * dt, -40, 50); const drag = Math.exp(-dt * 2.1); vYaw *= drag; vPitch *= drag; idle = 0; }
      else if (free) {
        idle += dt; clock += dt;
        const aim = REST.yaw + 16 * Math.sin(clock * 0.16), away = ((((yaw - aim) % 360) + 540) % 360) - 180, k = (1 - Math.exp(-dt * 0.8)) * clamp((idle - 3) / 2, 0, 1); // drifts back until Sri Lanka is in view
        yaw -= away * k; pitch += (REST.pitch - pitch) * k;
      }
      if (free) ring += dt * 7;
    }
    draw();
    frame = shown && visible && (free || open < 1 || grip || Math.abs(vYaw) > 0.5 || Math.abs(vPitch) > 0.5) ? requestAnimationFrame(tick) : 0;
  };
  const wake = () => { if (!frame && shown && visible) { last = performance.now(); frame = requestAnimationFrame(tick); } };

  stage.addEventListener('pointerdown', (e) => {
    const r = stage.getBoundingClientRect();
    if (e.button || !shown || Math.hypot(e.clientX - r.left - x, e.clientY - r.top - y) > R * 1.7) return;
    e.preventDefault(); stage.setPointerCapture(e.pointerId); vYaw = vPitch = 0; grip = { x: e.clientX, y: e.clientY, t: e.timeStamp }; stage.dataset.held = ''; onHold(true); wake();
  }, on);
  stage.addEventListener('pointermove', (e) => {
    if (!grip) return;
    const per = 1 / RAD / R, dYaw = -(e.clientX - grip.x) * per, dPitch = (e.clientY - grip.y) * per, dt = Math.max(e.timeStamp - grip.t, 1) / 1000;
    yaw += dYaw; ring -= dYaw; pitch = clamp(pitch + dPitch, -40, 50); vYaw = mix(vYaw, dYaw / dt, 0.45); vPitch = mix(vPitch, dPitch / dt, 0.45); grip = { x: e.clientX, y: e.clientY, t: e.timeStamp };
  }, on);
  const release = (e: PointerEvent) => {
    if (!grip) return;
    if (e.type === 'pointercancel' || e.timeStamp - grip.t > 60 || still.matches) vYaw = vPitch = 0;
    vYaw = clamp(vYaw, -360, 360); vPitch = clamp(vPitch, -140, 140); grip = null; idle = 0; delete stage.dataset.held; onHold(false); wake();
  };
  stage.addEventListener('pointerup', release, on); stage.addEventListener('pointercancel', release, on);

  const ro = new ResizeObserver(() => { measure(); draw(); }); ro.observe(stage);
  const io = new IntersectionObserver((all) => { visible = all.at(-1)!.isIntersecting; wake(); }); io.observe(stage);
  addEventListener('motion-toggle', wake, on); still.addEventListener('change', wake, on);
  measure();
  return {
    show: (value) => { shown = value; if (value) { open = still.matches ? 1 : 0; vYaw = vPitch = 0; yaw = REST.yaw - (still.matches ? 0 : 14); pitch = REST.pitch; idle = 9; clock = 0; draw(); wake(); } },
    destroy: () => { cancelAnimationFrame(frame); off.abort(); ro.disconnect(); io.disconnect(); },
  };
}
