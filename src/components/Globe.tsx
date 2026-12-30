import { useEffect, useRef } from 'react';
import { geoGraticule10, geoInterpolate, geoOrthographic, geoPath, geoRotation } from 'd3-geo';
import { feature } from 'topojson-client';
import type { GeometryCollection, Topology } from 'topojson-specification';
import world from 'world-atlas/land-110m.json';

const topology = world as unknown as Topology<{ land: GeometryCollection }>;
const land = feature(topology, topology.objects.land);
const grid = geoGraticule10();
const HOME: [number, number] = [79.9, 6.9]; // Colombo
const CITIES: [number, number][] = [[-0.1, 51.5], [55.3, 25.2], [103.8, 1.35], [151.2, -33.9]];
const routes = CITIES.map((c, i) => ({ at: geoInterpolate(HOME, c), offset: i / CITIES.length }));
const look = { sea: ['#ffffff', '#dcebfa'], land: '#b4cffa', grid: 'rgba(9,45,240,.06)', route: 'rgba(9,45,240,.5)', home: '#092df0' };

/** A slowly turning globe with routes leaving Sri Lanka. Rests off screen, when paused, and with reduced motion. */
export default function Globe() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current!;
    const ctx = canvas.getContext('2d')!;
    const c = look;
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const projection = geoOrthographic().clipAngle(90).precision(0.6);
    const path = geoPath(projection, ctx);
    let size = 0, frame = 0, last = 0, clock = 0, visible = true;

    const draw = () => {
      const R = size * 0.44, mid = size / 2;
      const turn: [number, number, number] = [-62 + clock * 1.8, -10, 6];
      projection.translate([mid, mid]).scale(R).rotate(turn);
      const spin = geoRotation(turn);
      const place = (p: [number, number], lift = 1) => {
        const [l, b] = spin(p).map((d) => (d * Math.PI) / 180);
        const x = Math.cos(b) * Math.sin(l) * lift, y = -Math.sin(b) * lift;
        return { x: mid + x * R, y: mid + y * R, front: Math.cos(b) * Math.cos(l) > 0 || Math.hypot(x, y) > 1 };
      };
      ctx.clearRect(0, 0, size, size);
      const sea = ctx.createRadialGradient(mid - R * 0.4, mid - R * 0.45, R * 0.1, mid, mid, R);
      sea.addColorStop(0, c.sea[0]); sea.addColorStop(1, c.sea[1]);
      ctx.beginPath(); ctx.arc(mid, mid, R, 0, 7); ctx.fillStyle = sea; ctx.fill();
      ctx.beginPath(); path(grid); ctx.strokeStyle = c.grid; ctx.lineWidth = 1; ctx.stroke();
      ctx.beginPath(); path(land); ctx.fillStyle = c.land; ctx.fill();
      ctx.lineCap = 'round'; ctx.strokeStyle = c.route; ctx.fillStyle = c.route;
      for (const r of routes) {
        // each route draws out from home, then lets go from behind
        const t = still ? 0.6 : (clock / 14 + r.offset) % 1;
        const head = Math.min(1, t * 1.7), tail = Math.max(0, (t - 0.55) / 0.45);
        ctx.beginPath();
        let pen = false;
        for (let i = 0; i <= 44; i++) {
          const k = tail + (head - tail) * (i / 44);
          const p = place(r.at(k), 1 + Math.sin(Math.PI * k) * 0.16);
          if (p.front && pen) ctx.lineTo(p.x, p.y); else ctx.moveTo(p.x, p.y);
          pen = p.front;
        }
        ctx.lineWidth = Math.max(1.3, size / 460); ctx.stroke();
        const end = place(r.at(1));
        if (end.front && head === 1) { ctx.globalAlpha = 1 - tail; ctx.beginPath(); ctx.arc(end.x, end.y, size / 150, 0, 7); ctx.fill(); ctx.globalAlpha = 1; }
      }
      const h = place(HOME);
      if (h.front) {
        const pulse = still ? 0.4 : (clock / 4) % 1;
        ctx.fillStyle = c.home; ctx.globalAlpha = 0.22 * (1 - pulse); ctx.beginPath(); ctx.arc(h.x, h.y, size / 110 + (pulse * size) / 30, 0, 7); ctx.fill();
        ctx.globalAlpha = 1; ctx.beginPath(); ctx.arc(h.x, h.y, size / 105, 0, 7); ctx.fill();
        ctx.lineWidth = size / 330; ctx.strokeStyle = '#fff'; ctx.stroke();
      }
    };
    const resize = () => {
      const dpr = Math.min(devicePixelRatio, 2);
      size = canvas.clientWidth; canvas.width = canvas.height = Math.round(size * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0); draw();
    };
    const tick = (now: number) => {
      if (document.documentElement.dataset.motion !== 'paused') { clock += Math.min(now - last, 50) / 1000; draw(); }
      last = now; frame = requestAnimationFrame(tick);
    };
    const start = () => { cancelAnimationFrame(frame); if (visible && !still) { last = performance.now(); frame = requestAnimationFrame(tick); } };
    const ro = new ResizeObserver(resize); ro.observe(canvas);
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; start(); }); io.observe(canvas);
    resize(); canvas.dataset.ready = '';
    return () => { cancelAnimationFrame(frame); ro.disconnect(); io.disconnect(); };
  }, []);
  return <canvas ref={ref} className="globe" aria-hidden="true" />;
}
