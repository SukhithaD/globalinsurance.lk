// About Us: the round gallery wall that opens the page, and the photo viewer.
import { createGenie } from './genie';

const $ = <T extends Element>(q: string) => document.querySelector<T>(q)!;
const still = matchMedia('(prefers-reduced-motion: reduce)');
const clamp = (v: number, low: number, high: number) => Math.min(Math.max(v, low), high);

/* 1. The wall. `turn` counts photos and never wraps, so the wall always goes the short way round and has no end.
   The turning, the throw and the give under the pointer follow Bencho's Carousel (bencho.dev, MIT, (c) 2026 Lorenzo Cabra). */
const room = $<HTMLElement>('.ab-room'), wall = $<HTMLElement>('.ab-wall'), photos = [...document.querySelectorAll<HTMLAnchorElement>('.ab-photo')];
const count = photos.length, SLOW = 1 / 7; // photos a second, while nobody is touching it
let turn = 0, speed = 0, last = 0, frameId = 0, rest = 0, seen = true, over = false, dragged = false;
let ride: { from: number; to: number; start: number } | null = null;
let hold: { x: number; turn: number; id: number; last: number; at: number; speed: number } | null = null;
const paint = () => { wall.style.transform = `rotateY(${(turn * (360 / count)).toFixed(3)}deg)`; };
const settleAt = (to: number) => { ride = null; turn = to; paint(); };
/** The nearest position at which photo `i` is in front. */
const nearest = (i: number) => i + count * Math.round((turn - i) / count);
function glide(to: number) {
  rest = performance.now() + 5000; speed = 0;
  if (still.matches) return settleAt(to);
  ride = { from: turn, to, start: performance.now() }; wake();
}
const drifting = () => !still.matches && pull < 0.01 && !over && !hold && !viewer.open && document.documentElement.dataset.motion !== 'paused' && !room.querySelector(':focus-visible');
function tick(now: number) {
  const gone = Math.min((now - last) / 1000, 0.05); last = now;
  if (ride) { const p = clamp((now - ride.start) / 760, 0, 1); turn = ride.from + (ride.to - ride.from) * (1 - (1 - p) ** 4); if (p === 1) ride = null; paint(); }
  else if (!hold) { speed += ((drifting() && now > rest ? SLOW : 0) - speed) * Math.min(gone * 2.4, 1); if (speed > 0.0005) { turn += speed * gone; paint(); } }
  pour(gone);
  frameId = seen && !document.hidden ? requestAnimationFrame(tick) : 0;
}
function wake() { if (!frameId) { last = performance.now(); frameId = requestAnimationFrame(tick); } }
new IntersectionObserver((all) => { seen = all.at(-1)!.isIntersecting; if (seen) wake(); }).observe(room);
document.addEventListener('visibilitychange', wake);
rest = performance.now() + 2600;

const pitch = () => photos[0].offsetWidth * 0.832; // how far apart two photos are in front, on screen
room.addEventListener('pointerdown', (e) => { dragged = false; if (e.button) return; ride = null; speed = 0; hold = { x: e.clientX, turn, id: e.pointerId, last: e.clientX, at: e.timeStamp, speed: 0 }; });
room.addEventListener('pointermove', (e) => {
  if (hold?.id === e.pointerId) {
    if (!dragged && Math.abs(e.clientX - hold.x) > 6) { dragged = true; hold.x = e.clientX; room.setPointerCapture(e.pointerId); room.setAttribute('data-held', ''); give(null); }
    if (!dragged) return;
    hold.speed = (hold.speed + (e.clientX - hold.last) / Math.max(e.timeStamp - hold.at, 1)) / 2; hold.last = e.clientX; hold.at = e.timeStamp;
    turn = hold.turn - (e.clientX - hold.x) / pitch(); paint();
  } else if (e.pointerType === 'mouse') give((e.target as Element).closest<HTMLElement>('.ab-photo'), e);
});
const drop = (e: PointerEvent) => {
  if (hold?.id !== e.pointerId) return;
  const thrown = e.timeStamp - hold.at < 90 ? hold.speed : 0; hold = null; room.removeAttribute('data-held');
  if (dragged || turn % 1) glide(Math.round(turn + clamp((-thrown * 170) / pitch(), -2, 2)));
};
room.addEventListener('pointerup', drop); room.addEventListener('pointercancel', drop);
room.addEventListener('pointerenter', (e) => { over = e.pointerType === 'mouse'; });
room.addEventListener('pointerleave', () => { over = false; give(null); });

/* a photo reached by keyboard stays whole until the visitor scrolls on from it */
let keyed = false, returning = false;
for (const by of ['wheel', 'touchmove', 'pointerdown', 'keydown']) addEventListener(by, (e) => { if ((e as KeyboardEvent).key !== 'Tab') keyed = false; }, { passive: true });
/** The photo under the pointer gives way where it is touched. */
let given: HTMLElement | null = null;
function give(photo: HTMLElement | null, e?: PointerEvent) {
  if (given && given !== photo) ['--rx', '--ry', '--sink'].forEach((v) => given!.style.removeProperty(v));
  given = photo; if (!photo || !e || still.matches) return;
  const r = photo.getBoundingClientRect(), x = clamp((e.clientX - r.left) / r.width, 0, 1) * 2 - 1, y = clamp((e.clientY - r.top) / r.height, 0, 1) * 2 - 1;
  photo.style.setProperty('--rx', `${(-y * 4).toFixed(2)}deg`); photo.style.setProperty('--ry', `${(x * 4).toFixed(2)}deg`); photo.style.setProperty('--sink', '1');
}
document.querySelectorAll<HTMLElement>('[data-turn]').forEach((b) => b.addEventListener('click', () => glide(Math.round(ride ? ride.to : turn) + Number(b.dataset.turn))));
room.addEventListener('focusin', (e) => { const i = photos.indexOf(e.target as HTMLAnchorElement); if (i < 0 || !photos[i].matches(':focus-visible')) return; if (!returning) { keyed = true; glide(nearest(i)); } });
room.addEventListener('focusout', () => { keyed = false; });

/* 2. The genie. When the page opens the photos pour out of the word "Gallery" below the wall; scrolling on draws them
   back into it, and scrolling up pours them out again. The page scrolls as always: only the photos follow it. */
const open = $<HTMLElement>('.ab-open'), canvas = $<HTMLCanvasElement>('.ab-genie'), controls = $<HTMLElement>('.ab-controls'), images = photos.map((p) => p.querySelector('img')!);
const genie = still.matches ? null : createGenie(canvas, images);
let pull = 0, cover = 0, arriving: { start: number } | null = null, able = false, place0 = { top: 0, room: [1, 1] as [number, number], card: [1, 1] as [number, number], middle: 0, corner: 16, end: 1 };
function measure() {
  const o = open.getBoundingClientRect(), r = room.getBoundingClientRect(), c = controls.getBoundingClientRect(), card: [number, number] = [photos[0].offsetWidth, photos[0].offsetHeight], top = r.top - o.top - card[1] * 0.25;
  place0 = { top, room: [r.width, c.top - o.top - top + 8], card, middle: r.top - o.top + r.height / 2 - top, corner: parseFloat(getComputedStyle(photos[0]).borderRadius), end: c.top + scrollY - 150 };
  canvas.style.top = `${top}px`; canvas.style.height = `${place0.room[1]}px`;
}
const angles = () => photos.map((_, i) => { const a = (((turn - i) * (360 / count)) % 360 + 540) % 360 - 180; return (a * Math.PI) / 180; });
const scrolled = () => (viewer.open || keyed ? 0 : clamp((scrollY - 24) / (place0.end - 24), 0, 1));
function pour(gone: number) {
  if (!genie || !able || genie.lost) { if (genie?.lost && canvas.style.display !== 'none') { room.removeAttribute('data-poured'); canvas.style.display = 'none'; } return; }
  const was = pull;
  if (arriving) { const p = clamp((performance.now() - arriving.start) / 1700, 0, 1); pull = 1 - (p < 0.5 ? 2 * p * p : 1 - (2 - 2 * p) ** 2 / 2); if (p === 1) arriving = null; if (scrollY > 60) arriving = null; }
  else { pull += (scrolled() - pull) * (1 - Math.exp(-gone * 11)); if (Math.abs(scrolled() - pull) < 0.0015) pull = scrolled(); }
  if (!pull && !was && !cover) return;
  // once flat, the drawing stays on top for a moment, until the browser has surely painted the photos beneath it
  if (pull) cover = 0; else if (was) cover = performance.now() + 450; const clear = !pull && performance.now() > cover; if (clear) cover = 0;
  genie.draw({ ...place0, point: [place0.room[0] / 2, place0.room[1]], angles: angles(), pull: clear ? -1 : pull });
  room.toggleAttribute('data-poured', pull > 0); if (pull > 0) give(null);
}
async function begin() {
  const show = () => { room.setAttribute('data-ready', ''); rest = performance.now() + 2600; wake(); };
  if (!genie) return show();
  measure(); new ResizeObserver(measure).observe(open);
  const first = angles().map((a, i) => [Math.abs(a), i]).filter(([a]) => a < (innerWidth > 860 ? 1.1 : 0.6)).map(([, i]) => i);
  const quick = await Promise.race([Promise.allSettled(first.map((i) => genie.load(i))).then(() => first.every((i) => genie.has(i))), new Promise<boolean>((done) => setTimeout(() => done(false), 2200))]);
  able = true; if (scrollY < 60 && quick) { pull = 1; arriving = { start: performance.now() }; pour(0); } else pull = scrolled();
  show(); if (!quick) room.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 400, easing: 'ease' });
  // the photos further round the wall follow quietly, once the page itself is complete
  if (document.readyState !== 'complete') await new Promise((done) => addEventListener('load', done, { once: true }));
  for (let i = 0; i < count; i++) await genie.load(i).catch(() => {});
}

/* 3. The viewer: a photo lifts off the wall, and goes back to its place when closed. */
const viewer = $<HTMLDialogElement>('.ab-viewer'), frame = $<HTMLElement>('.ab-frame'), image = frame.querySelector('img')!, shade = $<HTMLElement>('.ab-shade');
let now = -1, moving: Animation | null = null, latest = 0;
const box = (i: number) => {
  const r = Number(photos[i].style.getPropertyValue('--r')), room = { w: Math.min(innerWidth - 24, 1120), h: innerHeight - 190 }, w = Math.min(room.w, room.h * r), h = w / r;
  return { w, h, x: (innerWidth - w) / 2, y: (innerHeight - h) / 2 - 12 };
};
const move = (frames: Keyframe[], duration: number, easing = 'cubic-bezier(0.32, 0.72, 0, 1)') => { moving?.cancel(); moving = frame.animate(frames, { duration: still.matches ? 1 : duration, easing }); return moving.finished.then(() => true, () => false); };
function place(i: number) {
  photos[now]?.removeAttribute('data-out'); now = i; const b = box(i), small = photos[i].querySelector('img')!, me = ++latest;
  Object.assign(frame.style, { left: `${b.x}px`, top: `${b.y}px`, width: `${b.w}px`, height: `${b.h}px`, transform: '' });
  image.src = small.currentSrc || small.src; image.alt = small.alt; $('.ab-count').textContent = `${i + 1} of ${photos.length}`;
  glide(nearest(i)); const large = new Image(); large.src = photos[i].href; large.decode().then(() => { if (me === latest) image.src = large.src; }, () => {});
  return b;
}
/** Lays the big photo exactly over its place on the wall, cropped as it is there. */
const onWall = (i: number, b: ReturnType<typeof box>): Keyframe => {
  const r = photos[i].getBoundingClientRect(), s = Math.max(r.width / b.w, r.height / b.h), cut = [(b.h - r.height / s) / 2, (b.w - r.width / s) / 2];
  return { transform: `translate(${r.left - b.x - cut[1] * s}px, ${r.top - b.y - cut[0] * s}px) scale(${s})`, clipPath: `inset(${cut[0]}px ${cut[1]}px round ${16 / s}px)` };
};
const flat = { transform: 'none', clipPath: 'inset(0px 0px round 12px)' };
function lift(i: number) {
  const from = onWall(i, box(i)); place(i); viewer.showModal(); photos[i].setAttribute('data-out', ''); viewer.setAttribute('data-in', '');
  shade.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 320, easing: 'ease', fill: 'backwards' });
  move([from, flat], 520);
}
async function lower() {
  if (!viewer.open) return;
  const i = now, b = box(i), start = getComputedStyle(frame).transform; settleAt(nearest(i)); photos[i].scrollIntoView({ block: 'nearest', behavior: 'instant' });
  viewer.removeAttribute('data-in'); shade.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 300, easing: 'ease', fill: 'forwards' });
  const done = await move([{ ...flat, transform: start }, onWall(i, b)], 420);
  if (!done) return;
  photos[i].removeAttribute('data-out'); returning = true; viewer.close(); shade.getAnimations().forEach((a) => a.cancel()); photos[i].focus({ preventScroll: true }); returning = false;
}
function step(by: number) {
  place((now + by + photos.length) % photos.length); photos[now].setAttribute('data-out', '');
  move([{ transform: still.matches ? 'none' : `translateX(${by * 64}px)`, opacity: 0 }, { transform: 'none', opacity: 1 }], 320, 'cubic-bezier(0.23, 1, 0.32, 1)');
}
const leave = () => { if (history.state?.photo) history.back(); else lower(); };
photos.forEach((p, i) => p.addEventListener('click', (e) => { if (e.ctrlKey || e.metaKey || e.shiftKey) return; e.preventDefault(); if (viewer.open || dragged) return; history.pushState({ photo: true }, ''); lift(i); }));
addEventListener('popstate', () => lower());
viewer.addEventListener('cancel', (e) => { e.preventDefault(); leave(); });
viewer.addEventListener('keydown', (e) => { if (e.key === 'ArrowRight') step(1); else if (e.key === 'ArrowLeft') step(-1); });
viewer.addEventListener('wheel', (e) => e.preventDefault(), { passive: false });
viewer.addEventListener('click', (e) => {
  const button = (e.target as Element).closest<HTMLElement>('button');
  if (button?.dataset.by) step(Number(button.dataset.by)); else if (button || e.target === shade) leave();
});
// on a phone the photo follows the finger
let grip: { x: number; t: number; id: number } | null = null;
frame.addEventListener('pointerdown', (e) => { if (e.button) return; moving?.finish(); grip = { x: e.clientX, t: e.timeStamp, id: e.pointerId }; frame.setPointerCapture(e.pointerId); });
frame.addEventListener('pointermove', (e) => { if (grip?.id === e.pointerId) frame.style.transform = `translateX(${e.clientX - grip.x}px)`; });
const release = (e: PointerEvent) => {
  if (grip?.id !== e.pointerId) return;
  const by = e.clientX - grip.x, speed = by / Math.max(e.timeStamp - grip.t, 1); grip = null;
  if (e.type === 'pointerup' && (Math.abs(by) > 80 || (Math.abs(speed) > 0.35 && Math.abs(by) > 20))) return step(by < 0 ? 1 : -1);
  const from = frame.style.transform; frame.style.transform = ''; if (by) move([{ transform: from }, { transform: 'none' }], 260);
};
frame.addEventListener('pointerup', release); frame.addEventListener('pointercancel', release);
addEventListener('resize', () => { if (viewer.open && now >= 0) { const b = box(now); Object.assign(frame.style, { left: `${b.x}px`, top: `${b.y}px`, width: `${b.w}px`, height: `${b.h}px` }); } });
paint(); begin();
