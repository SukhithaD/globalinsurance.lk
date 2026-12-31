// About Us: the round gallery wall at the end of the page, and the genie its photos pour out of.
import { createGenie } from './genie';
import { openRooms } from './rooms';
import { openCoast } from './coast';

const $ = <T extends Element>(q: string) => document.querySelector<T>(q)!;
const still = matchMedia('(prefers-reduced-motion: reduce)');
const clamp = (v: number, low: number, high: number) => Math.min(Math.max(v, low), high);

/* 0. The sun comes into each room once it is properly in view. */
const arrive = new IntersectionObserver((all) => all.forEach((e) => { if (e.isIntersecting) { e.target.setAttribute('data-seen', ''); arrive.unobserve(e.target); } }), { rootMargin: '0px 0px -14% 0px' });
document.querySelectorAll('[data-play]').forEach((e) => arrive.observe(e));
if (!still.matches) openRooms();
openCoast(still.matches);

/* 1. The wall. `turn` counts columns and never wraps: a column that has passed behind the visitor moves to the other end,
   so the wall has no end either. Turning and throwing follow Bencho's Carousel (bencho.dev, MIT, (c) 2026 Lorenzo Cabra). */
const section = $<HTMLElement>('.ab-gallery'), room = $<HTMLElement>('.ab-room'), wall = $<HTMLElement>('.ab-wall'), columns = [...document.querySelectorAll<HTMLElement>('.ab-col')];
const count = columns.length, STEP = 15.2, SLOW = 1 / 9; // degrees between two columns; columns a second while nobody touches it
const places = columns.map((_, c) => c);
let turn = 0, speed = 0, last = 0, frameId = 0, rest = 0, seen = false, over = false, dragged = false;
let ride: { from: number; to: number; start: number } | null = null;
let hold: { x: number; turn: number; id: number; last: number; at: number; speed: number } | null = null;
function paint() {
  wall.style.transform = `rotateY(${(turn * STEP).toFixed(3)}deg)`;
  columns.forEach((column, c) => {
    const k = c + count * Math.round((turn - c) / count);
    if (places[c] !== k) { places[c] = k; column.style.setProperty('--c', String(k)); }
    const away = Math.abs(k - turn) > 4.3; if (away !== column.hasAttribute('data-away')) column.toggleAttribute('data-away', away);
  });
}
function glide(to: number) {
  rest = performance.now() + 5000; speed = 0;
  if (still.matches) { turn = to; return paint(); }
  ride = { from: turn, to, start: performance.now() }; wake();
}
const drifting = () => !still.matches && pull < 0.01 && !over && !hold && document.documentElement.dataset.motion !== 'paused';
function tick(now: number) {
  const gone = Math.min((now - last) / 1000, 0.05); last = now;
  if (ride) { const p = clamp((now - ride.start) / 760, 0, 1); turn = ride.from + (ride.to - ride.from) * (1 - (1 - p) ** 4); if (p === 1) ride = null; paint(); }
  else if (!hold) { speed += ((drifting() && now > rest ? SLOW : 0) - speed) * Math.min(gone * 2.4, 1); if (speed > 0.0005) { turn += speed * gone; paint(); } }
  pour(gone);
  frameId = seen && !document.hidden ? requestAnimationFrame(tick) : 0;
}
function wake() { if (!frameId) { last = performance.now(); frameId = requestAnimationFrame(tick); } }
new IntersectionObserver((all) => { seen = all.at(-1)!.isIntersecting; if (seen) wake(); }).observe(section);
document.addEventListener('visibilitychange', wake);

const pitch = () => columns[0].offsetWidth * 1.058 || room.offsetWidth / 4; // how far apart two columns are in front, on screen
room.addEventListener('pointerdown', (e) => { dragged = false; if (e.button) return; ride = null; speed = 0; hold = { x: e.clientX, turn, id: e.pointerId, last: e.clientX, at: e.timeStamp, speed: 0 }; });
room.addEventListener('pointermove', (e) => {
  if (hold?.id !== e.pointerId) return;
  if (!dragged && Math.abs(e.clientX - hold.x) > 6) { dragged = true; hold.x += Math.sign(e.clientX - hold.x) * 6; room.setPointerCapture(e.pointerId); room.setAttribute('data-held', ''); }
  if (!dragged) return;
  hold.speed = (hold.speed + (e.clientX - hold.last) / Math.max(e.timeStamp - hold.at, 1)) / 2; hold.last = e.clientX; hold.at = e.timeStamp;
  turn = hold.turn - (e.clientX - hold.x) / wide; paint();
});
const drop = (e: PointerEvent) => {
  if (hold?.id !== e.pointerId) return;
  const thrown = e.timeStamp - hold.at < 90 ? hold.speed : 0, column = columns.indexOf((e.target as Element).closest<HTMLElement>('.ab-col')!); hold = null; room.removeAttribute('data-held');
  if (!dragged && e.type === 'pointerup' && column >= 0) return glide(places[column]); // a photo that is pressed comes to the front
  if (dragged || turn % 1) glide(Math.round(turn + clamp((-thrown * 170) / wide, -3, 3)));
};
room.addEventListener('pointerup', drop); room.addEventListener('pointercancel', drop);
room.addEventListener('pointerenter', (e) => { over = e.pointerType === 'mouse'; });
room.addEventListener('pointerleave', () => { over = false; });
document.querySelectorAll<HTMLElement>('[data-turn]').forEach((b) => b.addEventListener('click', () => glide(Math.round(ride ? ride.to : turn) + Number(b.dataset.turn))));

/* 2. The genie. As the gallery is reached its photos pour out of the word "Gallery" above the wall, and scrolling back up
   draws them into it again. The page scrolls as always: only the photos follow it. */
const canvas = $<HTMLCanvasElement>('.ab-genie'), title = $<HTMLElement>('#gallery'), photos = [...document.querySelectorAll<HTMLImageElement>('.ab-col img[data-photo]')];
const genie = still.matches ? null : createGenie(canvas, photos);
let pull = 0, cover = 0, able = false, wide = 300, from = 0, to = 1, scene = { room: [1, 1] as [number, number], card: [1, 1] as [number, number], point: [0, 0] as [number, number], gap: 16, middle: 0, corner: 14 };
function measure() {
  wide = pitch(); if (!genie) return;
  const s = section.getBoundingClientRect(), r = room.getBoundingClientRect(), t = title.getBoundingClientRect(), css = getComputedStyle(photos[0]), top = t.bottom - s.top - 6, high = r.bottom - t.bottom + 30;
  scene = { room: [r.width, high], card: [parseFloat(css.width), parseFloat(css.height)], point: [r.width / 2, 0], gap: parseFloat(getComputedStyle(columns[0]).rowGap), middle: r.top + r.height / 2 - s.top - top, corner: parseFloat(css.borderRadius) };
  canvas.style.top = `${top}px`; canvas.style.height = `${high}px`;
  // from the moment the title is on screen until the whole wall is; always finished before the page ends
  const at = t.top + scrollY, end = document.documentElement.scrollHeight - innerHeight; to = Math.min(at - innerHeight * 0.26, r.bottom + scrollY - innerHeight, end - 24); from = to - Math.min(innerHeight * 0.56, 620);
}
const wanted = () => 1 - clamp((scrollY - from) / (to - from), 0, 1);
function pour(gone: number) {
  if (!genie || !able) return;
  if (genie.lost) { if (canvas.style.display !== 'none') { room.removeAttribute('data-poured'); canvas.style.display = 'none'; pull = 0; } return; }
  const was = pull, aim = wanted();
  pull += (aim - pull) * (1 - Math.exp(-gone * 11)); if (Math.abs(aim - pull) < 0.0015) pull = aim;
  if (!pull && !was && !cover) return;
  // once flat, the drawing stays on top for a moment, until the browser has surely painted the photos beneath it
  if (pull) cover = 0; else if (was) cover = performance.now() + 450; const clear = !pull && performance.now() > cover; if (clear) cover = 0;
  const spots = columns.flatMap((_, c) => { const angle = ((turn - places[c]) * STEP * Math.PI) / 180; return [{ photo: c, angle, row: -1 }, { photo: (c + count / 2) % count, angle, row: 1 }]; });
  genie.draw({ ...scene, spots, pull: clear ? -1 : pull });
  room.toggleAttribute('data-poured', pull > 0);
}
/** The photos are fetched well before the gallery is reached. On a very slow line they simply fade in instead of pouring. */
async function begin() {
  measure(); new ResizeObserver(measure).observe(document.body);
  const all = Promise.allSettled(photos.map((p, i) => { p.loading = 'eager'; return genie ? genie.load(i) : p.decode(); }));
  const near = new Promise<void>((done) => new IntersectionObserver((e, eye) => { if (e.at(-1)!.isIntersecting) { eye.disconnect(); done(); } }).observe(room));
  const quick = await Promise.race([all.then(() => !!genie && photos.every((_, i) => genie.has(i))), near.then(() => new Promise<boolean>((done) => setTimeout(() => done(false), 1500)))]);
  if (quick) { able = true; pull = wanted(); room.toggleAttribute('data-poured', pull > 0); } else room.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 500, easing: 'ease' });
  room.setAttribute('data-ready', ''); rest = performance.now() + 2600; wake();
}
paint();
new IntersectionObserver((e, eye) => { if (e.at(-1)!.isIntersecting) { eye.disconnect(); begin(); } }, { rootMargin: '1500px 0px' }).observe(section);
