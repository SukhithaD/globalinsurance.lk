// The genie: photos on the round wall are drawn into a narrow point below them, or poured out of it.
// Each photo is a fine mesh bent on the graphics chip, so the page itself never has to be laid out again.
const VERTEX = `#version 300 es
in vec2 at; uniform vec2 card, room, point; uniform float angle, middle, pull; uniform mat3x2 crop; out vec2 uv; out vec2 spot; out float low;
void main() {
  vec2 p = (at - 0.5) * card; float w = card.x, far = -1.96 * w, eye = 2.7 * w;
  float x = p.x * cos(angle) + far * sin(angle), z = far * cos(angle) - p.x * sin(angle) + 1.215 * w, near = eye / (eye - z);
  vec2 s = vec2(room.x * 0.5 + x * near, middle + p.y * near);
  float top = middle - card.y * 0.56, fall = max(pull - 0.1, 0.0) / 0.9;
  s.y += pow(fall, 1.35) * (point.y - top + 4.0);
  low = clamp((s.y - top) / (point.y - top), 0.0, 1.0);
  s.x = mix(s.x, point.x + (s.x - point.x) * 0.012, smoothstep(0.0, 0.5, pull) * smoothstep(0.0, 1.0, low));
  uv = crop * vec3(at, 1.0); spot = p;
  gl_Position = vec4((s / room * 2.0 - 1.0) * vec2(1.0, -1.0), 0.0, 1.0) / near; gl_Position.z = 0.0;
}`;
const FRAGMENT = `#version 300 es
precision highp float; in vec2 uv; in vec2 spot; in float low; uniform sampler2D photo; uniform vec2 card; uniform float corner, fade; out vec4 colour;
void main() {
  vec2 q = abs(spot) - card * 0.5 + corner; float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - corner, soft = max(fwidth(d), 0.0001);
  float a = clamp(0.5 - d / soft, 0.0, 1.0) * (1.0 - smoothstep(0.95, 1.0, low)) * fade;
  colour = vec4(texture(photo, uv).rgb * a, a);
}`;
const step = (a: number, b: number, v: number) => { const t = Math.min(Math.max((v - a) / (b - a), 0), 1); return t * t * (3 - 2 * t); };
const ROWS = 40, COLUMNS = 10;

export interface Scene { card: [number, number]; corner: number; room: [number, number]; middle: number; point: [number, number]; angles: number[]; pull: number }

export function createGenie(canvas: HTMLCanvasElement, photos: HTMLImageElement[]) {
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: true, premultipliedAlpha: true, powerPreference: 'high-performance' });
  if (!gl) return null;
  const program = gl.createProgram()!;
  for (const [kind, text] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]] as const) { const s = gl.createShader(kind)!; gl.shaderSource(s, text); gl.compileShader(s); gl.attachShader(program, s); }
  gl.linkProgram(program); if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);
  const mesh: number[] = [];
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLUMNS; c++) { const [a, b, x, y] = [c / COLUMNS, (c + 1) / COLUMNS, r / ROWS, (r + 1) / ROWS]; mesh.push(a, x, b, x, a, y, b, x, b, y, a, y); }
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(mesh), gl.STATIC_DRAW);
  const at = gl.getAttribLocation(program, 'at'); gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0);
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  const u = Object.fromEntries(['card', 'room', 'point', 'angle', 'middle', 'pull', 'crop', 'corner', 'fade'].map((n) => [n, gl.getUniformLocation(program, n)]));
  const sheets: ({ texture: WebGLTexture; ratio: number } | undefined)[] = [];
  const sharper = gl.getExtension('EXT_texture_filter_anisotropic');
  let lost = false; canvas.addEventListener('webglcontextlost', () => { lost = true; });

  /** Hands one photo to the graphics chip, once the browser has decoded it. */
  async function load(i: number) {
    if (sheets[i] || lost) return;
    const img = photos[i]; img.loading = 'eager'; await img.decode(); if (sheets[i] || lost) return;
    const texture = gl!.createTexture()!; gl!.bindTexture(gl!.TEXTURE_2D, texture);
    gl!.texImage2D(gl!.TEXTURE_2D, 0, gl!.RGBA, gl!.RGBA, gl!.UNSIGNED_BYTE, img); gl!.generateMipmap(gl!.TEXTURE_2D);
    gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_MIN_FILTER, gl!.LINEAR_MIPMAP_LINEAR); gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_WRAP_S, gl!.CLAMP_TO_EDGE); gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_WRAP_T, gl!.CLAMP_TO_EDGE);
    if (sharper) gl!.texParameterf(gl!.TEXTURE_2D, sharper.TEXTURE_MAX_ANISOTROPY_EXT, 4);
    sheets[i] = { texture, ratio: img.naturalWidth / img.naturalHeight };
  }
  function draw(s: Scene) {
    const scale = Math.min(devicePixelRatio, 2), wide = Math.round(s.room[0] * scale), high = Math.round(s.room[1] * scale);
    if (canvas.width !== wide || canvas.height !== high) { canvas.width = wide; canvas.height = high; }
    gl!.viewport(0, 0, wide, high); gl!.clearColor(0, 0, 0, 0); gl!.clear(gl!.COLOR_BUFFER_BIT);
    if (s.pull <= 0) return;
    gl!.uniform2f(u.card, ...s.card); gl!.uniform2f(u.room, ...s.room); gl!.uniform2f(u.point, ...s.point); gl!.uniform1f(u.middle, s.middle); gl!.uniform1f(u.corner, s.corner);
    // the photo in front goes first and lies on top; the others follow it
    s.angles.map((angle, i) => ({ angle, i, away: Math.abs(angle) / 1.25 })).filter((p) => p.away < 1.05 && sheets[p.i]).sort((a, b) => b.away - a.away).forEach(({ angle, i, away }) => {
      const { texture, ratio } = sheets[i]!, shape = s.card[0] / s.card[1], [cw, ch] = ratio > shape ? [shape / ratio, 1] : [1, ratio / shape];
      gl!.bindTexture(gl!.TEXTURE_2D, texture); gl!.uniformMatrix3x2fv(u.crop, false, [cw, 0, 0, ch, (1 - cw) / 2, (1 - ch) / 2]);
      gl!.uniform1f(u.fade, 1 - step(0.3, 0.7, s.pull) * step(0.55, 0.85, away)); // those at the edges fade, so none trails behind
      gl!.uniform1f(u.angle, angle); gl!.uniform1f(u.pull, Math.min(Math.max(s.pull * 1.4 - 0.4 * Math.min(away, 1), 0), 1));
      gl!.drawArrays(gl!.TRIANGLES, 0, ROWS * COLUMNS * 6);
    });
  }
  return { load, draw, has: (i: number) => !!sheets[i], get lost() { return lost; } };
}
