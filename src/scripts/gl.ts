// Shared by the pictures that the graphics chip draws (rooms.ts, coast.ts).
const VERTEX = `#version 300 es
in vec2 at; out vec2 uv; void main() { uv = vec2(at.x, 1.0 - at.y); gl_Position = vec4(at * 2.0 - 1.0, 0.0, 1.0); }`;
export interface Easel { canvas: HTMLCanvasElement; gl: WebGL2RenderingContext; u: Record<string, WebGLUniformLocation | null> }

/** A canvas with one program that fills it, and its pictures ready to be read as `sampler2D`s of the same names. */
export function easel(className: string, fragment: string, pictures: Record<string, HTMLImageElement>, uniforms: string[]): Easel | null {
  const canvas = document.createElement('canvas'); canvas.className = className; canvas.setAttribute('aria-hidden', 'true');
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'low-power' }); if (!gl) return null;
  const program = gl.createProgram()!;
  for (const [kind, text] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, fragment]] as const) { const s = gl.createShader(kind)!; gl.shaderSource(s, text); gl.compileShader(s); gl.attachShader(program, s); }
  gl.linkProgram(program); if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
  const at = gl.getAttribLocation(program, 'at'); gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0);
  const u = Object.fromEntries([...Object.keys(pictures), ...uniforms].map((n) => [n, gl.getUniformLocation(program, n)]));
  Object.entries(pictures).forEach(([name, img], i) => {
    gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img); gl.uniform1i(u[name], i);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  });
  return { canvas, gl, u };
}

/** A phone or laptop that cannot keep up is asked for less, step by step, so the page itself always scrolls smoothly. */
export function pace(less: (level: number) => void) {
  let slow = 0, level = 0;
  return (took: number) => { if (took > 250 || document.hidden) return; slow = Math.max(0, slow + (took > 26 ? 1 : -0.5)); if (slow >= 14) { slow = 0; less(++level); } };
}
