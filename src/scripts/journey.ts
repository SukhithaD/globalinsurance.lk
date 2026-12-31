// The Services page: the road that is scrolled along, and the close-up of each place.
import { stops } from '../lib/journey';
import { services, type ServiceId } from '../lib/services';

const $ = <T extends Element>(q: string) => document.querySelector<T>(q)!;
const road = $<HTMLElement>('.road'), picture = $<HTMLImageElement>('.road-picture');
const dialog = $<HTMLDialogElement>('.closeup'), view = $<HTMLElement>('.view'), panel = $<HTMLElement>('.panel'), world = $<HTMLElement>('.closeup-picture'), calm = $<HTMLImageElement>('.closeup-calm'), storm = document.querySelector<HTMLImageElement>('.closeup-storm');
const still = matchMedia('(prefers-reduced-motion: reduce)'), phone = matchMedia('(max-width: 860px)');
const ids = services.map((s) => s.id);
const clamp = (v: number, low: number, high: number) => Math.min(Math.max(v, low), high);

/* 1. Travelling: a line follows the road, and on phones the view follows the places from side to side. */
const marks = ids.map((id) => ({ x: (stops[id].x + stops[id].w / 2) / 100, y: (stops[id].y + stops[id].h / 2) / 100 }));
const plates = [...document.querySelectorAll<HTMLElement>('.plate a')];
const drawn = $<HTMLElement>('.drawn'), line = $<SVGSVGElement>('.route');
/** Everything that depends on how far the visitor has travelled, for a given distance of the road from the top of the screen. */
function pose(top: number) {
  const tall = innerHeight, height = road.offsetHeight, cut = clamp((tall * 0.62 - top) / height, 0, 1) * height;
  if (!phone.matches) return { cut, x: 0, near: -1 };
  const y = (tall * 0.53 - top) / height, n = marks.findIndex((m) => m.y > y);
  let x = marks[n < 0 ? marks.length - 1 : Math.max(n - 1, 0)].x;
  if (n > 0) { const a = marks[n - 1], b = marks[n], t = clamp(((y - a.y) / (b.y - a.y) - 0.16) / 0.68, 0, 1); /* rests a moment at each place */ x = a.x + (b.x - a.x) * t * t * (3 - 2 * t); }
  const near = marks.reduce((best, m, i) => (Math.abs(m.y - y) < Math.abs(marks[best].y - y) ? i : best), 0);
  return { cut, near, x: clamp(innerWidth / 2 - x * road.offsetWidth, innerWidth - road.offsetWidth, 0) };
}
const moves = (p: { cut: number; x: number }, height: number) => [`translate3d(${p.x.toFixed(2)}px, 0, 0)`, `translate3d(0, ${(p.cut - height).toFixed(2)}px, 0)`, `translate3d(0, ${(height - p.cut).toFixed(2)}px, 0)`];
const movers = [road, drawn, line] as Element[];

// Where the browser can, the movement is tied to the scroll itself and played by the graphics chip, so it never lags behind the finger.
const Timeline = (window as unknown as { ViewTimeline?: new (o: object) => AnimationTimeline }).ViewTimeline;
let tied: Animation[] = [], was = { w: 0, h: 0 };
function tie() {
  if (innerWidth === was.w && Math.abs(innerHeight - was.h) < 140) return; // a phone's address bar coming and going changes nothing
  was = { w: innerWidth, h: innerHeight }; tied.forEach((t) => t.cancel()); tied = [];
  const height = road.offsetHeight;
  if (Timeline && !still.matches) {
    const timeline = new Timeline({ subject: road.parentElement!, axis: 'block' });
    const frames = Array.from({ length: 201 }, (_, i) => moves(pose(innerHeight - (i / 200) * (innerHeight + height)), height));
    tied = movers.map((el, k) => el.animate(frames.map((f) => ({ transform: f[k] })), { timeline, fill: 'both', easing: 'linear' }));
  }
  travel();
}
let nearest = -2;
function travel() {
  const top = road.parentElement!.getBoundingClientRect().top, height = road.offsetHeight;
  if (top > innerHeight * 1.5 || top + height < -innerHeight) return;
  const p = pose(top);
  if (p.near >= 0 && p.near !== nearest) { nearest = p.near; plates.forEach((s, i) => s.toggleAttribute('data-near', i === nearest)); }
  if (!tied.length) moves(still.matches ? { ...p, cut: height } : p, height).forEach((t, k) => { (movers[k] as HTMLElement).style.transform = t; });
}
let waiting = false;
addEventListener('scroll', () => { if (!waiting) { waiting = true; requestAnimationFrame(() => { waiting = false; travel(); }); } }, { passive: true });
addEventListener('resize', tie); tie();

/* 2. Pointing at a place, or its name: evening falls around it while the place itself stays in daylight. */
const pictures = [...document.querySelectorAll<HTMLImageElement>('.dusk img')];
const fetchPictures = () => pictures.forEach((i) => { if (!i.src) i.src = i.dataset.src!; });
let lit: string | undefined, soon = 0;
function light(id?: string, after = 0) {
  clearTimeout(soon);
  if (id === lit) return;
  soon = window.setTimeout(async () => {
    const image = pictures.find((i) => i.dataset.litFor === id);
    if (image) { fetchPictures(); const wanted = soon; await image.decode().catch(() => {}); if (wanted !== soon) return; }
    lit = id; road.toggleAttribute('data-lit', Boolean(id));
    pictures.forEach((i) => i.toggleAttribute('data-on', i === image)); document.querySelectorAll<HTMLElement>('.stop').forEach((s) => s.toggleAttribute('data-lit', s.dataset.open === id));
  }, after);
}
const target = (e: Event) => (e.target as Element).closest<HTMLElement>('.road [data-open]')?.dataset.open;
// a short pause first, so that nothing flickers when the pointer only passes over
road.addEventListener('pointerover', (e) => { if (e.pointerType === 'mouse') light(target(e), 90); });
road.addEventListener('pointerleave', () => light(undefined, 60));
road.addEventListener('focusin', (e) => { if ((e.target as Element).matches(':focus-visible')) light(target(e)); });
road.addEventListener('focusout', () => light());

/* 3. The close-up is a journey of its own: the details are scrolled, and the view over the picture travels along with them.
   One loop works out where the view is. It knows three things: how far in it is (zoom), between which places (along), and how
   much of the storm has arrived (rain). Any of them can change at any moment, so nothing ever has to wait or jump. */
interface View { x: number; y: number; s: number }
const front = document.querySelector<HTMLElement>('.front'), rainfall = document.querySelector<HTMLElement>('.rain');
const articles = ids.map((id) => document.getElementById(id)!);
// the address names the service, but the browser must not go looking for it itself while the close-up is still arriving
articles.forEach((a, i) => { a.dataset.service = ids[i]; a.removeAttribute('id'); });
const wait = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));
const smooth = (t: number) => t * t * t * (t * (t * 6 - 15) + 10); // starts and lands softly
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

let current: ServiceId | null = null, closing = false, stormy = false, ask = 0, start: View = { x: 0, y: 0, s: 1 };
let W = 0, H = 0, w = 0, h = 0, soft = 0, views: View[] = [];
const value = { zoom: 0, rain: 0 }, moving = new Map<string, { from: number; to: number; at: number; ms: number; done: () => void }>();
/** The measures of everything, taken once so that nothing has to be measured while it moves. */
function measure() {
  W = road.offsetWidth; H = road.offsetHeight; world.style.width = `${W}px`; world.style.height = `${H}px`;
  w = dialog.clientWidth - (phone.matches ? 0 : panel.offsetWidth); h = view.offsetHeight;
  views = ids.map((id) => {
    const p = stops[id], s = Math.max(Math.min((w * 0.84) / ((p.w / 100) * W), (h * (storm ? 0.7 : 0.8)) / ((p.h / 100) * H)), w / W, h / H);
    return { s, x: clamp(w / 2 - ((p.x + p.w / 2) / 100) * W * s, w - W * s, 0), y: clamp(h * (storm ? 0.47 : 0.5) - ((p.y + p.h / 2) / 100) * H * s, h - H * s, 0) };
  });
  if (front) { soft = (w / Math.min(...views.map((v) => v.s))) * 0.62; front.style.width = `${W * 2.4}px`; front.style.setProperty('--soft', `${soft}px`); storm!.style.width = `${W}px`; }
}
const pageView = (): View => { const r = road.getBoundingClientRect(); return { x: r.left, y: r.top, s: 1 }; };
/* The glide from place to place. `goal` is the place that is asked for: a whole number, or something in between while a finger
   holds the view. The camera comes after it through four soft steps in a row, which makes one movement that starts and lands
   gently, goes straight to where it is going, and can be sent elsewhere at any moment without a jolt. */
let place = 0, goal = 0, held = false, camera: number[][] = [];
const middle = ({ x, y, s }: View) => [(w / 2 - x) / s, (h / 2 - y) / s, Math.log(s)];
const asked = () => { const i = clamp(Math.floor(goal), 0, ids.length - 2), a = middle(views[i]), b = middle(views[i + 1]); return a.map((v, k) => mix(v, b[k], goal - i)); };
function seen(): View { const [cx, cy, ls] = camera[3], s = Math.max(Math.exp(ls), w / W, h / H); return { s, x: clamp(w / 2 - cx * s, w - W * s, 0), y: clamp(h / 2 - cy * s, h - H * s, 0) }; }
function put() { camera = [0, 1, 2, 3].map(asked); }
/** Brings the camera nearer by `dt` milliseconds; false once it is there. */
function glide(dt: number) {
  const to = asked(), k = 1 - Math.exp(-dt / (held ? 20 : 105)), s = Math.exp(to[2]);
  if (still.matches) put(); else camera.forEach((c, n) => { const before = n ? camera[n - 1] : to; c.forEach((v, i) => { c[i] = v + (before[i] - v) * k; }); });
  if (held || camera.some((c) => Math.abs(c[0] - to[0]) * s > 0.15 || Math.abs(c[1] - to[1]) * s > 0.15 || Math.abs(c[2] - to[2]) > 0.0002)) return true;
  put(); return false;
}
function draw() {
  const near = seen(), far = value.zoom < 1 ? (closing ? pageView() : start) : near, z = value.zoom;
  const v = { x: mix(far.x, near.x, z), y: mix(far.y, near.y, z), s: mix(far.s, near.s, z) };
  world.style.transform = `translate3d(${v.x.toFixed(2)}px, ${v.y.toFixed(2)}px, 0) scale(${v.s.toFixed(5)})`;
  if (!front || !storm) return;
  // The storm slides over the picture behind a wide, soft edge, while the picture inside it stays where it is.
  const left = clamp(-v.x / v.s, 0, W), right = Math.min(left + w / v.s, W), cut = value.rain >= 1 ? W + soft : mix(left, right + soft, value.rain) - W * 2.4;
  front.style.visibility = value.rain > 0 ? 'visible' : 'hidden';
  const x = value.rain >= 1 ? W + soft - W * 2.4 : cut; front.style.transform = `translate3d(${x.toFixed(2)}px, 0, 0)`; storm.style.transform = `translate3d(${(-x).toFixed(2)}px, 0, 0)`;
  rainfall!.style.opacity = String(clamp(value.rain * 1.6 - 0.6, 0, 1)); rainfall!.toggleAttribute('data-on', value.rain > 0.35);
}
let looping = false, last = 0;
function loop(time: number) {
  const dt = clamp(time - last, 1, 40); last = time;
  for (const [key, m] of moving) {
    m.at += dt; const t = clamp(m.at / m.ms, 0, 1), v = mix(m.from, m.to, smooth(t));
    value[key as keyof typeof value] = v;
    if (t === 1) { moving.delete(key); m.done(); }
  }
  const gliding = glide(dt); draw();
  looping = moving.size > 0 || gliding; dialog.toggleAttribute('data-moving', looping); if (looping) requestAnimationFrame(loop);
}
const run = () => { if (!looping && dialog.open) { looping = true; last = performance.now(); dialog.toggleAttribute('data-moving', true); requestAnimationFrame(loop); } };
function move(key: keyof typeof value, to: number, ms: number) {
  const from = value[key]; moving.get(key)?.done();
  return new Promise<void>((done) => { moving.set(key, { from, to, at: 0, ms: still.matches ? 1 : ms, done }); run(); });
}
/** Goes to a place: the words change at once, the camera glides over. */
function go(i: number) {
  if (i < 0 || i >= ids.length || closing) return; goal = i; run(); if (i === place) return;
  const inside = articles[place].contains(document.activeElement); dialog.style.setProperty('--way', i > place ? '1' : '-1');
  place = i; current = ids[i]; articles[i].scrollTop = 0; history.replaceState(history.state, '', `#${current}`); label();
  if (inside) articles[i].querySelector<HTMLElement>('h2')!.focus({ preventScroll: true });
}
const step = (by: number) => go(place + by);
/** The counter, the arrows, and which words are shown. */
function label() {
  $('.count').textContent = `${place + 1} of ${ids.length}`; articles.forEach((a, k) => a.toggleAttribute('data-current', k === place));
  $<HTMLButtonElement>('.panel-bar [data-step="-1"]').disabled = place === 0; $<HTMLButtonElement>('.panel-bar [data-step="1"]').disabled = place === ids.length - 1;
}
/** Whether the words of this place can still be scrolled that way; only then does scrolling belong to them. */
const more = (way: number) => { const a = articles[place]; return way > 0 ? a.scrollTop + a.clientHeight < a.scrollHeight - 2 : a.scrollTop > 2; };

/* One push of the wheel or the trackpad is one place, however hard it is and however long it runs out. */
let lastPush = 0, strength = 0, peak = 0, sum = 0, spent = false, reading = false, stepped = -1e9;
dialog.addEventListener('wheel', (e) => {
  if (e.ctrlKey) return; const d = (Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY) * (e.deltaMode === 1 ? 32 : e.deltaMode === 2 ? innerHeight : 1), size = Math.abs(d), way = Math.sign(d), now = e.timeStamp; if (!d) return;
  const fresh = now - lastPush > 170 || (now - stepped > 520 && size > strength * 1.7 + 14) || (now - stepped > 950 && size >= peak * 0.85 && size > 60); // a new push, or a wheel that keeps being turned
  lastPush = now; strength = size; if (fresh) { spent = reading = false; sum = peak = 0; } peak = Math.max(peak, size);
  if ((reading || !spent) && more(way)) { reading = true; return; }
  e.preventDefault(); if (reading || spent) return;
  sum += d; if (Math.abs(sum) < 20 || now - stepped < 420) return; spent = true; stepped = now; step(way);
}, { passive: false });

/* A finger holds the view: it follows, and once let go it either completes the way or returns. */
let touch: { x: number; y: number; id: number; mode: '' | 'words' | 'x' | 'y'; from: number; trail: [number, number][] } | null = null;
const pull = (v: number) => { dialog.style.setProperty('--pull', v.toFixed(3)); };
dialog.addEventListener('touchstart', (e) => { if (e.touches.length > 1 || closing) { drop(false); return; } const t = e.touches[0]; touch = { x: t.clientX, y: t.clientY, id: t.identifier, mode: '', from: place, trail: [] }; }, { passive: true });
dialog.addEventListener('touchmove', (e) => {
  const t = touch && [...e.changedTouches].find((f) => f.identifier === touch!.id); if (!touch || !t) return; const dx = t.clientX - touch.x, dy = t.clientY - touch.y;
  if (!touch.mode) {
    if (!dx && !dy) return; const across = Math.abs(dx) > Math.abs(dy) * 1.15; touch.mode = across ? 'x' : (e.target as Element).closest('article') && more(-dy) ? 'words' : 'y';
    if (touch.mode !== 'words') { held = true; dialog.toggleAttribute('data-held', true); touch.x = t.clientX; touch.y = t.clientY; }
  }
  if (touch.mode === 'words') return; if (e.cancelable) e.preventDefault();
  const far = touch.mode === 'x' ? -(t.clientX - touch.x) / (innerWidth * 0.72) : -(t.clientY - touch.y) / (innerHeight * 0.46), end = touch.from + far < 0 || touch.from + far > ids.length - 1;
  const by = clamp(end ? far * 0.16 : far, -1, 1); touch.trail.push([e.timeStamp, far]); goal = touch.from + by; pull(by); run();
}, { passive: false });
function drop(counts: boolean) {
  if (!touch) return; const { mode, from, trail } = touch; touch = null; if (mode !== 'x' && mode !== 'y') return;
  held = false; dialog.toggleAttribute('data-held', false); pull(0); const end = trail.at(-1), start = trail.find(([at]) => end && end[0] - at < 90), far = end?.[1] ?? 0;
  const speed = end && start && end[0] > start[0] ? ((end[1] - start[1]) / (end[0] - start[0])) * 1000 : 0, on = counts && (Math.abs(speed) > 0.7 ? Math.sign(speed) === Math.sign(far) : Math.abs(far) > 0.24);
  const to = clamp(on ? from + Math.sign(far) : from, 0, ids.length - 1); if (to === from) { goal = from; run(); } else go(to);
}
dialog.addEventListener('touchend', () => drop(true), { passive: true }); dialog.addEventListener('touchcancel', () => drop(false), { passive: true });

/* Both pictures are fetched when the road comes near, and unpacked before the first movement. */
let ready: Promise<unknown> | null = null;
function prepare() {
  return (ready ??= (async () => {
    picture.loading = 'eager'; await picture.decode().catch(() => {});
    calm.src = picture.currentSrc || picture.src; await calm.decode().catch(() => {});
  })());
}
let stormReady: Promise<unknown> | null = null;
function prepareStorm() {
  return (stormReady ??= (async () => {
    await prepare();
    if (storm) { storm.sizes = picture.sizes; storm.srcset = storm.dataset.srcset!; storm.src = storm.dataset.src!; await storm.decode().catch(() => {}); }
  })());
}
new IntersectionObserver((e, watch) => { if (e.some((x) => x.isIntersecting)) { watch.disconnect(); prepareStorm(); if (matchMedia('(hover: hover) and (min-width: 861px)').matches) fetchPictures(); } }, { rootMargin: '600px' }).observe(road);
// the road is unpacked as soon as the page is quiet, so that nothing is left to do while scrolling
addEventListener('load', () => (window.requestIdleCallback ?? setTimeout)(() => { prepare(); }));

/* Rain, drawn once on two small tiles; after that the graphics chip only moves them. */
function makeRain() {
  if (!rainfall || rainfall.dataset.made || still.matches) return; rainfall.dataset.made = '';
  [...rainfall.children].forEach((layer, n) => {
    const c = document.createElement('canvas'), d = c.getContext('2d')!; c.width = c.height = 512; d.lineCap = 'round';
    for (let i = 0; i < (n ? 34 : 60); i++) {
      const x = Math.random() * 512, y = Math.random() * 512, l = (n ? 46 : 26) * (0.7 + Math.random() * 0.6);
      d.strokeStyle = `rgb(232 240 252 / ${(n ? 0.3 : 0.2) * (0.5 + Math.random() * 0.5)})`; d.lineWidth = n ? 1.3 : 0.9;
      for (const ox of [0, 512]) for (const oy of [0, -512]) { d.beginPath(); d.moveTo(x + ox, y + oy); d.lineTo(x + ox - l * 0.21, y + oy + l); d.stroke(); }
    }
    (layer as HTMLElement).style.backgroundImage = `url(${c.toDataURL('image/webp', 0.9)})`;
  });
}
function weather(on: boolean, ms = 1900) {
  stormy = on; if (on) makeRain();
  dialog.querySelectorAll<HTMLElement>('[data-weather]').forEach((b) => b.setAttribute('aria-pressed', String((b.dataset.weather === 'storm') === on)));
  return move('rain', on ? 1 : 0, ms);
}

async function open(id: ServiceId, how: 'fly' | 'at once') {
  const i = ids.indexOf(id);
  if (dialog.open && !closing) { go(i); return; }
  const turn = ++ask;
  if (how === 'fly') { await Promise.race([prepare(), wait(1500)]); if (turn !== ask) return; } else prepare();
  prepareStorm(); if (!calm.src) calm.src = picture.currentSrc || picture.src;
  const again = dialog.open; closing = false; start = pageView();
  if (!again) { value.zoom = value.rain = 0; moving.clear(); dialog.showModal(); }
  measure(); place = goal = i; articles[i].scrollTop = 0; put(); current = id; label(); draw();
  articles[i].querySelector<HTMLElement>('h2')!.focus({ preventScroll: true });
  // two frames for the browser to lay the still picture down exactly over the page, then move
  if (how === 'fly' && !again) await new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => done())));
  if (turn !== ask) return;
  dialog.toggleAttribute('data-in', true); await move('zoom', 1, how === 'fly' ? 1350 : 1);
  if (turn !== ask) return; light();
  await wait(still.matches ? 0 : 950 - 1350 * Number(how === 'fly')); if (turn === ask) dialog.toggleAttribute('data-landed', true);
}
async function close() {
  if (!dialog.open || closing || !current) return;
  const turn = ++ask, id = current, p = stops[id]; drop(false); closing = true; light();
  // the page behind moves to the place that was looked at last, so the view pulls back to the right spot
  const there = () => { scrollTo({ top: scrollY + road.getBoundingClientRect().top + ((p.y + p.h / 2) / 100) * road.offsetHeight - innerHeight / 2 - 32, behavior: 'instant' }); travel(); };
  there(); requestAnimationFrame(() => { if (turn === ask) there(); }); // once more, should the browser have put the page back where it was
  if (stormy) weather(false, 700);
  dialog.removeAttribute('data-landed'); dialog.removeAttribute('data-in'); await move('zoom', 0, 1100);
  if (turn !== ask) return;
  dialog.close(); closing = false; current = null; history.scrollRestoration = 'auto';
  document.querySelector<HTMLElement>(`${phone.matches ? '.plate a' : '.stop'}[data-open="${id}"]`)?.focus({ preventScroll: true });
}
const leave = () => { if (history.state?.closeup) history.back(); else { history.replaceState(null, '', location.pathname); close(); } };

document.addEventListener('click', (e) => {
  if (e.ctrlKey || e.metaKey || e.shiftKey) return;
  const el = e.target as Element, link = el.closest<HTMLAnchorElement>('a[href*="#"]');
  const id = (el.closest<HTMLElement>('.road [data-open]')?.dataset.open ?? (link?.pathname === location.pathname ? link.hash.slice(1) : '')) as ServiceId;
  if (!ids.includes(id)) return;
  // the browser would otherwise put the page back to where the close-up was opened, instead of where the visitor has got to
  e.preventDefault(); history.scrollRestoration = 'manual'; history.pushState({ closeup: true }, '', `#${id}`); open(id, 'fly');
});
dialog.addEventListener('click', (e) => {
  const button = (e.target as Element).closest('button') as HTMLElement | null;
  if (!button) return;
  if ('close' in button.dataset) leave(); else if (button.dataset.step) step(Number(button.dataset.step)); else if (button.dataset.weather) { const on = button.dataset.weather === 'storm'; (on ? prepareStorm() : Promise.resolve()).then(() => { if (dialog.open && !closing && on !== stormy) weather(on); }); }
});
dialog.addEventListener('cancel', (e) => { e.preventDefault(); leave(); });
dialog.addEventListener('keydown', (e) => { const way = ({ ArrowRight: 1, ArrowDown: 1, PageDown: 1, ArrowLeft: -1, ArrowUp: -1, PageUp: -1 } as Record<string, number>)[e.key]; if (!way || (!/Left|Right/.test(e.key) && more(way))) return; e.preventDefault(); if (!e.repeat) step(way); });
addEventListener('popstate', () => { const id = location.hash.slice(1) as ServiceId; if (ids.includes(id)) open(id, 'at once'); else close(); });
addEventListener('resize', () => { if (!dialog.open || !current || closing) return; measure(); goal = place; put(); run(); });

// arriving from another page, for example from a building on the homepage
const wanted = location.hash.slice(1) as ServiceId;
if (ids.includes(wanted)) open(wanted, 'at once');
