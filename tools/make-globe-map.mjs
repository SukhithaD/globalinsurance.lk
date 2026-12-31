// Draws the small land/sea map that places the globe's dots, from Natural Earth outlines (public domain).
// Run: node tools/make-globe-map.mjs
import fs from 'node:fs';
import sharp from 'sharp';
import { feature } from 'topojson-client';

const W = 1440, H = 720, topo = JSON.parse(fs.readFileSync('node_modules/world-atlas/land-50m.json'));
/** Coastlines that cross the date line jump from 180 to -180: follow them past the edge instead. */
function unwrap(ring) {
  let add = 0;
  const out = ring.map(([lon, lat], i) => { if (i) { const step = lon - ring[i - 1][0]; if (step > 180) add -= 360; else if (step < -180) add += 360; } return [lon + add, lat]; });
  if (Math.abs(add) >= 360) { const pole = out[0][1] < 0 ? -90 : 90; out.push([out.at(-1)[0], pole], [out[0][0], pole]); }
  return out;
}
const path = feature(topo, topo.objects.land).features.flatMap((s) => (s.geometry.type === 'Polygon' ? [s.geometry.coordinates] : s.geometry.coordinates)).flat()
  .flatMap((ring) => { const r = unwrap(ring); return [-360, 0, 360].map((o) => 'M' + r.map(([a, b]) => `${(((a + o + 180) / 360) * W).toFixed(1)} ${(((90 - b) / 180) * H).toFixed(1)}`).join('L') + 'Z'); }).join('');
await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><rect width="100%" height="100%"/><path d="${path}" fill="#fff" fill-rule="evenodd"/></svg>`))
  .greyscale().resize(720).webp({ lossless: true }).toFile('src/assets/land.webp');
