// Trims the empty margins around the partner logos so they all show at a fair size. The logos themselves are untouched.
// Run: node tools/make-partner-logos.mjs
import fs from 'node:fs';
import sharp from 'sharp';
const page = fs.readFileSync('src/pages/index.astro', 'utf8');
fs.mkdirSync('src/assets/partners', { recursive: true });
let total = 0;
for (const [, file] of page.matchAll(/\[(?:'[^']*'|"[^"]*"), '([^']+\.(?:png|jpe?g))'\]/g)) {
  const out = `src/assets/partners/${file.replace(/\.\w+$/, '')}.webp`;
  const flat = await sharp(`Assets/${file}`).flatten({ background: '#fff' }).png().toBuffer();
  await sharp(flat).trim({ threshold: 18 }).resize({ width: 300, height: 150, fit: 'inside', withoutEnlargement: true }).webp({ quality: 84, effort: 6 }).toFile(out);
  const m = await sharp(out).metadata(); total += fs.statSync(out).size; console.log(file, `${m.width}x${m.height}`);
}
console.log('total', Math.round(total / 1024), 'KB');
