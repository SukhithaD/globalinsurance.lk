// The Services page: the road that is scrolled along, and the close-up of each place.
import { stops } from '../lib/journey';
import { services, type ServiceId } from '../lib/services';

const $ = <T extends Element>(q: string) => document.querySelector<T>(q)!;
const road = $<HTMLElement>('.road'), picture = $<HTMLImageElement>('.road-picture');
const dialog = $<HTMLDialogElement>('.closeup'), world = $<HTMLElement>('.closeup-picture'), calm = $<HTMLImageElement>('.closeup-calm'), storm = document.querySelector<HTMLImageElement>('.closeup-storm');
const still = matchMedia('(prefers-reduced-motion: reduce)'), phone = matchMedia('(max-width: 860px)');
const ids = services.map((s) => s.id);
const clamp = (v: number, low: number, high: number) => Math.min(Math.max(v, low), high);

/* 1. Travelling: a line follows the road, and on phones the view follows the places from side to side. */
const marks = ids.map((id) => ({ x: (stops[id].x + stops[id].w / 2) / 100, y: (stops[id].y + stops[id].h / 2) / 100 }));
const stopLinks = [...document.querySelectorAll<HTMLElement>('.stop')];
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
  if (p.near !== nearest) { nearest = p.near; stopLinks.forEach((s, i) => s.toggleAttribute('data-near', i === nearest)); }
  if (!tied.length) moves(still.matches ? { ...p, cut: height } : p, height).forEach((t, k) => { (movers[k] as HTMLElement).style.transform = t; });
}
let waiting = false;
addEventListener('scroll', () => { if (!waiting) { waiting = true; requestAnimationFrame(() => { waiting = false; travel(); }); } }, { passive: true });
addEventListener('resize', tie); tie();

/* 2. Pointing at a place, or its name, quietens everything around it. */
function light(id?: string) {
  document.querySelectorAll('.stop').forEach((s) => s.toggleAttribute('data-lit', (s as HTMLElement).dataset.open === id));
  road.toggleAttribute('data-lit', Boolean(id));
  if (!id) return;
  const p = stops[id as ServiceId];
  for (const [k, v] of Object.entries({ '--sx': p.x + p.w / 2, '--sy': p.y + p.h / 2, '--rx': p.w * 0.86, '--ry': p.h * 0.86 })) road.style.setProperty(k, `${v}%`);
}
const target = (e: Event) => (e.target as Element).closest<HTMLElement>('.road [data-open]')?.dataset.open;
road.addEventListener('pointerover', (e) => { if (e.pointerType === 'mouse') light(target(e)); });
road.addEventListener('pointerleave', () => light());
road.addEventListener('focusin', (e) => { if ((e.target as Element).matches(':focus-visible')) light(target(e)); });
road.addEventListener('focusout', () => light());

/* 3. The close-up: the same picture, moved in on one place, with its details beside it.
   Every movement is worked out beforehand and handed to the browser as transforms only, so the graphics chip
   plays it without the page being redrawn. Both pictures are loaded and unpacked before anything moves. */
interface View { x: number; y: number; s: number }
let current: ServiceId | null = null, now: View = { x: 0, y: 0, s: 1 }, flight: Animation | null = null, sweeps: Animation[] = [], ask = 0;
const front = document.querySelector<HTMLElement>('.front');
const css = (v: View) => `translate3d(${v.x.toFixed(2)}px, ${v.y.toFixed(2)}px, 0) scale(${v.s.toFixed(5)})`;
const wait = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));
const glide = (t: number) => (t < 0.5 ? 16 * t ** 5 : 1 - (-2 * t + 2) ** 5 / 2) * 0.55 + (t * t * (3 - 2 * t)) * 0.45; // starts and lands softly
const pageView = (): View => { const r = road.getBoundingClientRect(); return { x: r.left, y: r.top, s: 1 }; };
const screen = () => (phone.matches ? { w: road.parentElement!.clientWidth, h: innerHeight * 0.45 } : { w: road.parentElement!.clientWidth - $<HTMLElement>('.panel').offsetWidth, h: innerHeight });

function viewOf(id: ServiceId): View {
  const p = stops[id], W = road.offsetWidth, H = road.offsetHeight, { w, h } = screen();
  const s = Math.max(Math.min((w * 0.84) / ((p.w / 100) * W), (h * (storm ? 0.7 : 0.8)) / ((p.h / 100) * H)), w / W, h / H);
  return { s, x: clamp(w / 2 - ((p.x + p.w / 2) / 100) * W * s, w - W * s, 0), y: clamp(h * (storm ? 0.47 : 0.5) - ((p.y + p.h / 2) / 100) * H * s, h - H * s, 0) };
}
/** Where the picture is at this very moment, also halfway through a movement. */
function here(): View { const m = new DOMMatrix(getComputedStyle(world).transform); return { x: m.e, y: m.f, s: m.a }; }
function fly(to: View, ms: number, rise = 0) {
  const from = flight?.playState === 'running' ? here() : now;
  flight?.cancel(); now = to; world.style.transform = css(to);
  if (!ms || still.matches) return Promise.resolve();
  const { w, h } = screen(), W = road.offsetWidth, H = road.offsetHeight, frames = [];
  const a = { x: (w / 2 - from.x) / from.s, y: (h / 2 - from.y) / from.s }, b = { x: (w / 2 - to.x) / to.s, y: (h / 2 - to.y) / to.s };
  for (let i = 0; i <= 60; i++) {
    const t = glide(i / 60);
    if (!rise) { frames.push({ transform: css({ x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t, s: from.s + (to.s - from.s) * t }) }); continue; }
    // from one place to the next: lift a little, follow the road, settle again
    const s = Math.max((from.s + (to.s - from.s) * t) * (1 - rise * Math.sin(Math.PI * t) ** 2), w / W, h / H);
    frames.push({ transform: css({ s, x: clamp(w / 2 - (a.x + (b.x - a.x) * t) * s, w - W * s, 0), y: clamp(h / 2 - (a.y + (b.y - a.y) * t) * s, h - H * s, 0) }) });
  }
  flight = world.animate(frames, { duration: ms, easing: 'linear' });
  return flight.finished.then(() => {}, () => {});
}

/* The storm: a window with a soft edge slides across, and the picture in it slides back by the same amount. */
let stormy = false;
function weather(on: boolean, ms = 1300) {
  if (!storm || !front) return;
  const W = road.offsetWidth, soft = 180, v = now, { w } = screen(), left = clamp(-v.x / v.s, 0, W), right = Math.min(left + w / v.s, W);
  const shown = () => new DOMMatrix(getComputedStyle(front).transform).e + W;
  const running = sweeps[0]?.playState === 'running', from = running ? shown() : stormy ? right + soft : left, to = on ? right + soft : left;
  const set = (cut: number) => [`translate3d(${(cut - W).toFixed(2)}px, 0, 0)`, `translate3d(${(W - cut).toFixed(2)}px, 0, 0)`];
  stormy = on; sweeps.forEach((s) => s.cancel());
  dialog.querySelectorAll<HTMLElement>('[data-weather]').forEach((b) => b.setAttribute('aria-pressed', String((b.dataset.weather === 'storm') === on)));
  const [f1, i1] = set(to); front.style.transform = f1; storm.style.transform = i1; front.style.visibility = on || ms ? 'visible' : 'hidden';
  if (!ms || still.matches) { front.style.visibility = on ? 'visible' : 'hidden'; return; }
  const cuts = Array.from({ length: 41 }, (_, i) => set(from + (to - from) * glide(i / 40)));
  sweeps = [front.animate(cuts.map(([t]) => ({ transform: t })), { duration: ms, easing: 'linear' }), storm.animate(cuts.map(([, t]) => ({ transform: t })), { duration: ms, easing: 'linear' })];
  sweeps[0].finished.then(() => { if (!stormy) front.style.visibility = 'hidden'; }, () => {});
}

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
new IntersectionObserver((e, watch) => { if (e.some((x) => x.isIntersecting)) { watch.disconnect(); prepareStorm(); } }, { rootMargin: '600px' }).observe(road);
// the road is unpacked as soon as the page is quiet, so that nothing is left to do while scrolling
addEventListener('load', () => (window.requestIdleCallback ?? setTimeout)(() => { prepare(); }));

function show(id: ServiceId) {
  current = id;
  dialog.querySelectorAll<HTMLElement>('article').forEach((a) => { a.hidden = a.id !== id; });
  $<HTMLElement>('.panel-body').scrollTop = 0;
  $('.count').textContent = `${ids.indexOf(id) + 1} of ${ids.length}`;
  dialog.querySelector<HTMLElement>(`#${id} h2`)!.focus({ preventScroll: true });
}
const size = () => { world.style.width = `${road.offsetWidth}px`; world.style.height = `${road.offsetHeight}px`; };
async function open(id: ServiceId, how: 'fly' | 'at once') {
  const turn = ++ask; current = id;
  if (!dialog.open) {
    if (how === 'fly') { await Promise.race([prepare(), wait(1500)]); if (turn !== ask) return; } else prepare();
    prepareStorm();
    if (!calm.src) calm.src = picture.currentSrc || picture.src;
    size(); flight?.cancel(); now = pageView(); world.style.transform = css(now); weather(false, 0);
    dialog.showModal(); light(); show(id);
    // two frames for the browser to lay the still picture down exactly over the page, then move
    if (how === 'fly') await new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => done())));
    if (turn !== ask) return;
    dialog.toggleAttribute('data-in', true); fly(viewOf(id), how === 'fly' ? 1250 : 0);
  } else {
    dialog.toggleAttribute('data-in', true); show(id);
    if (stormy) weather(false, 500);
    fly(viewOf(id), how === 'fly' ? 1700 : 0, 0.14);
  }
}
async function close() {
  if (!dialog.open || !current) return;
  const turn = ++ask, id = current, p = stops[id]; current = null;
  // the page behind moves to where the visitor has travelled, so the view pulls back to the right spot
  scrollTo({ top: scrollY + road.getBoundingClientRect().top + ((p.y + p.h / 2) / 100) * road.offsetHeight - innerHeight / 2 - 32, behavior: 'instant' }); travel();
  if (stormy) weather(false, 600);
  dialog.removeAttribute('data-in'); await fly(pageView(), 1000);
  if (turn !== ask) return;
  dialog.close(); document.querySelector<HTMLElement>(`.stop[data-open="${id}"]`)?.focus({ preventScroll: true }); light();
}
const leave = () => { if (history.state?.closeup) history.back(); else { history.replaceState(null, '', location.pathname); close(); } };
const step = (by: number) => { const id = ids[(ids.indexOf(current!) + by + ids.length) % ids.length]; history.replaceState(history.state, '', `#${id}`); open(id, 'fly'); };

document.addEventListener('click', (e) => {
  if (e.ctrlKey || e.metaKey || e.shiftKey) return;
  const el = e.target as Element, link = el.closest<HTMLAnchorElement>('a[href*="#"]');
  const id = (el.closest<HTMLElement>('.road [data-open]')?.dataset.open ?? (link?.pathname === location.pathname ? link.hash.slice(1) : '')) as ServiceId;
  if (!ids.includes(id)) return;
  e.preventDefault(); history.pushState({ closeup: true }, '', `#${id}`); open(id, 'fly');
});
dialog.addEventListener('click', (e) => {
  const button = (e.target as Element).closest('button') as HTMLElement | null;
  if (!button) return;
  if ('close' in button.dataset) leave(); else if (button.dataset.step) step(Number(button.dataset.step)); else if (button.dataset.weather) { const on = button.dataset.weather === 'storm', at = current; (on ? prepareStorm() : Promise.resolve()).then(() => { if (current && current === at && on !== stormy) weather(on); }); }
});
dialog.addEventListener('cancel', (e) => { e.preventDefault(); leave(); });
dialog.addEventListener('keydown', (e) => { if (e.key === 'ArrowRight') step(1); else if (e.key === 'ArrowLeft') step(-1); });
dialog.addEventListener('wheel', (e) => { if (!(e.target as Element).closest('.panel-body')) e.preventDefault(); }, { passive: false });
addEventListener('popstate', () => { const id = location.hash.slice(1) as ServiceId; if (ids.includes(id)) open(id, 'at once'); else close(); });
addEventListener('resize', () => { if (!dialog.open || !current) return; size(); fly(viewOf(current), 0); weather(stormy, 0); });

// arriving from another page, for example from a building on the homepage
const wanted = location.hash.slice(1) as ServiceId;
if (ids.includes(wanted)) open(wanted, 'at once');
