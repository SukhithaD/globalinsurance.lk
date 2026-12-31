// Scrolling is left entirely to the browser. This file only does three small jobs.

// 1. Sections ease in once, just before they are reached.
const seen = new IntersectionObserver((entries) => entries.forEach((e) => {
  if (e.isIntersecting) { e.target.setAttribute('data-seen', ''); seen.unobserve(e.target); }
}), { rootMargin: '0px 0px 4% 0px' });
document.querySelectorAll('[data-reveal]').forEach((el) => seen.observe(el));

const strip = document.querySelector('.partners');
if (strip) new IntersectionObserver((all) => strip.toggleAttribute('data-offscreen', !all.at(-1)!.isIntersecting)).observe(strip);
if (strip && matchMedia('(prefers-reduced-motion: reduce)').matches) {
  // The logo strip stands still here and is scrolled by hand, so the keyboard must reach it.
  const track = strip.querySelector('.animate-marquee')?.parentElement;
  track?.setAttribute('tabindex', '0'); track?.setAttribute('role', 'region'); track?.setAttribute('aria-label', 'Partner logos');
}

// 2. Buttons answer from the exact point that was touched, the moment it is touched.
const pressable = (e: Event) => (e.target as Element).closest<HTMLElement>('[data-press]:not(:disabled)');
const mark = (el: HTMLElement, e: PointerEvent) => { const r = el.getBoundingClientRect(); el.style.setProperty('--px', `${e.clientX - r.left}px`); el.style.setProperty('--py', `${e.clientY - r.top}px`); };
document.addEventListener('pointerdown', (e) => {
  const el = pressable(e);
  if (!el || e.button) return;
  mark(el, e); el.dataset.press = 'down';
  const since = performance.now(), end = new AbortController();
  // even a very quick tap holds long enough to be seen
  const up = () => { end.abort(); setTimeout(() => { el.dataset.press = ''; }, Math.max(0, 170 - (performance.now() - since))); };
  for (const type of ['pointerup', 'pointercancel', 'dragend']) addEventListener(type, up, { signal: end.signal });
});
document.addEventListener('pointerover', (e) => { const el = pressable(e); if (el && e.pointerType === 'mouse' && !el.contains(e.relatedTarget as Node)) mark(el, e); });

// 3. A service icon plays its movement once per visit and always finishes it, so it never jumps
//    back halfway. Phones have no hover, so there it plays as the tile comes into view.
const calm = matchMedia('(prefers-reduced-motion: reduce)');
async function play(tile: HTMLElement) {
  if ('play' in tile.dataset || calm.matches || document.documentElement.dataset.motion === 'paused') return;
  tile.dataset.play = '';
  const moves = tile.querySelector('.icon-art')!.getAnimations({ subtree: true }).filter((a) => a instanceof CSSAnimation);
  await Promise.allSettled(moves.map((a) => a.finished));
  delete tile.dataset.play;
}
const tiles = document.querySelectorAll<HTMLElement>('.tile');
const iconOf = (target: EventTarget | null) => (target as Element | null)?.closest?.<HTMLElement>('[data-icon]');
document.addEventListener('pointerover', (e) => { const el = iconOf(e.target); if (el && e.pointerType !== 'touch' && !el.contains(e.relatedTarget as Node)) play(el); });
document.addEventListener('focusin', (e) => { const el = iconOf(e.target); if (el && (e.target as Element).matches(':focus-visible')) play(el); });
if (matchMedia('(hover: none)').matches) {
  const view = new IntersectionObserver((entries) => entries.filter((e) => e.isIntersecting).forEach((e, i) => { view.unobserve(e.target); setTimeout(() => play(e.target as HTMLElement), 250 + i * 160); }), { threshold: 0.8 });
  tiles.forEach((t) => view.observe(t));
}
