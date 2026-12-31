// The streets around the office, drawn from src/assets/colombo.json. Made for the Contact page.
// Show the credit "© OpenStreetMap contributors, Overture Maps" wherever it appears.
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const smooth = (t: number) => t * t * (3 - 2 * t);

export interface City { sea: string; green: string; canal: string; main: string; middle: string; small: string; lane: string; rail: string; homes: string; trees: number[]; names: [string, number, number, number, number][]; places: [string, number, number][] }
/** Prepares the street map. Everything in it is measured in metres from the office. */
export function readCity(data: City) {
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
      for (const [n, mx, my] of data.places) { ctx.strokeStyle = '#eef3ee'; write(n, mx, my, 0, '400 12px "GIBS Sans"', '#4d6652'); }
      ctx.strokeStyle = '#fff';
      for (const [n, mx, my, turn, big] of data.names) write(n, mx, my, turn, big ? '600 12.5px "GIBS Sans"' : '400 11px "GIBS Sans"', big ? '#33415f' : '#66718a');
    }
    ctx.setTransform(base); ctx.globalAlpha = 1;
  };
}
