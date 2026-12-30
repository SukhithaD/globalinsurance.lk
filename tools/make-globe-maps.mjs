// Draws the two maps the globe uses, from Natural Earth outlines (public domain).
// Each pixel stores the distance to the nearest coast, so edges stay sharp at any zoom.
// Run: node tools/make-globe-maps.mjs
import fs from 'node:fs';
import sharp from 'sharp';
import { feature } from 'topojson-client';

const read = (f) => { const t = JSON.parse(fs.readFileSync(`node_modules/world-atlas/${f}`)); return feature(t, t.objects.land); };

/** Distance to the nearest "on" pixel, one line at a time (Felzenszwalb & Huttenlocher). */
function pass(f, n) {
  const d = new Float64Array(n), v = new Int32Array(n), z = new Float64Array(n + 1);
  let k = 0; z[0] = -Infinity; z[1] = Infinity;
  for (let q = 1; q < n; q++) {
    let s;
    do { const r = v[k]; s = (f[q] + q * q - f[r] - r * r) / (2 * q - 2 * r); } while (s <= z[k] && --k > -1);
    v[++k] = q; z[k] = s; z[k + 1] = Infinity;
  }
  for (let q = 0, i = 0; q < n; q++) { while (z[i + 1] < q) i++; d[q] = (q - v[i]) ** 2 + f[v[i]]; }
  return d;
}
function distances(on, w, h) {
  const g = Float64Array.from(on, (x) => (x ? 0 : 1e12));
  for (let x = 0; x < w; x++) { const c = new Float64Array(h); for (let y = 0; y < h; y++) c[y] = g[y * w + x]; const d = pass(c, h); for (let y = 0; y < h; y++) g[y * w + x] = d[y]; }
  for (let y = 0; y < h; y++) g.set(pass(g.subarray(y * w, y * w + w), w), y * w);
  return g.map(Math.sqrt);
}
/** Coastlines that cross the date line jump from 180 to -180: follow them past the edge instead. */
function unwrap(ring) {
  let add = 0;
  const out = ring.map(([lon, lat], i) => { if (i) { const step = lon - ring[i - 1][0]; if (step > 180) add -= 360; else if (step < -180) add += 360; } return [lon + add, lat]; });
  if (Math.abs(add) >= 360) { const pole = out[0][1] < 0 ? -90 : 90; out.push([out.at(-1)[0], pole], [out[0][0], pole]); } // goes round a pole
  return out;
}
async function make(file, out, [west, south, east, north], width, spread) {
  const over = 2, w = width * over, h = Math.round((w * (north - south)) / (east - west));
  const x = (lon) => (((lon - west) / (east - west)) * w).toFixed(2), y = (lat) => (((north - lat) / (north - south)) * h).toFixed(2);
  const shapes = read(file).features ?? [read(file)];
  const path = shapes.flatMap((s) => (s.geometry.type === 'Polygon' ? [s.geometry.coordinates] : s.geometry.coordinates))
    .flat().flatMap((ring) => { const r = unwrap(ring); return [-360, 0, 360].map((shift) => 'M' + r.map(([a, b]) => `${x(a + shift)} ${y(b)}`).join('L') + 'Z'); }).join('');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><rect width="100%" height="100%" fill="#000"/><path d="${path}" fill="#fff" fill-rule="evenodd"/></svg>`;
  const { data } = await sharp(Buffer.from(svg), { unlimited: true }).greyscale().raw().toBuffer({ resolveWithObject: true });
  const land = Uint8Array.from(data, (p) => (p > 127 ? 1 : 0));
  const outside = distances(land, w, h), inside = distances(land.map((p) => 1 - p), w, h);
  const px = Buffer.from(Uint8Array.from(land, (_, i) => Math.max(0, Math.min(255, 127.5 + ((inside[i] - outside[i]) / (spread * over)) * 127.5))));
  await sharp(px, { raw: { width: w, height: h, channels: 1 } }).resize(width).webp({ quality: 82, effort: 6 }).toFile(out);
  console.log(out, `${width}px`, `${Math.round(fs.statSync(out).size / 1024)} KB`, `spread ${((spread * (east - west)) / width).toFixed(4)} degrees`);
}
await make('land-50m.json', 'src/assets/globe-world.webp', [-180, -90, 180, 90], 2048, 12);
await make('land-10m.json', 'src/assets/globe-lanka.webp', [76, 4, 85, 11.5], 1440, 60);
