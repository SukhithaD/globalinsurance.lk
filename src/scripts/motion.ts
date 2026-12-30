import Lenis from 'lenis';

// Sections ease in once, the first time they are reached.
const seen = new IntersectionObserver((entries) => entries.forEach((e) => {
  if (e.isIntersecting) { e.target.setAttribute('data-seen', ''); seen.unobserve(e.target); }
}), { threshold: 0.15 });
document.querySelectorAll('[data-reveal]').forEach((el) => seen.observe(el));

// Anything that loops rests while it is off screen.
const live = new IntersectionObserver((entries) => entries.forEach((e) => e.target.toggleAttribute('data-offscreen', !e.isIntersecting)));
document.querySelectorAll('.partners').forEach((el) => live.observe(el));

if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
  // The logo strip stands still here and is scrolled by hand, so the keyboard must reach it.
  const strip = document.querySelector('.animate-marquee')?.parentElement;
  strip?.setAttribute('tabindex', '0');
  strip?.setAttribute('role', 'region');
  strip?.setAttribute('aria-label', 'Partner logos');
  addEventListener('scroll-lock', () => { document.documentElement.style.overflow = 'hidden'; });
  addEventListener('scroll-unlock', () => { document.documentElement.style.overflow = ''; });
} else {
  const lenis = new Lenis({ lerp: 0.12, anchors: true, autoRaf: true });
  addEventListener('scroll-lock', () => lenis.stop());
  addEventListener('scroll-unlock', () => lenis.start());
}
