// The picture follows whichever service is open. Opening and closing is the browser's own <details>,
// so the page works fully without this file.
const pictures = [...document.querySelectorAll<HTMLElement>('.cover-stage img')];
const items = [...document.querySelectorAll<HTMLDetailsElement>('.cover-item')];
items.forEach((item) => item.addEventListener('toggle', () => {
  if (!item.open || item.parentElement!.dataset.still !== undefined) return; // with everything closed, the last picture stays
  pictures.forEach((p) => p.toggleAttribute('data-on', p.dataset.for === item.id));
  // The one above has just closed, so bring this heading back into view if it slid under the header.
  setTimeout(() => { const top = item.getBoundingClientRect().top; if (top < 80) scrollBy({ top: top - 84, behavior: 'smooth' }); }, 440);
}));

/** Shows one service at once, open and with its picture, then goes to it. */
function goTo(id: string, behavior: ScrollBehavior) {
  const item = items.find((i) => i.id === id);
  if (!item) return false;
  const list = item.parentElement!;
  list.dataset.still = ''; // nothing unfolds on the way, so the page lands exactly
  pictures.forEach((p) => { const on = p.dataset.for === id; p.toggleAttribute('data-on', on); if (on) (p as HTMLImageElement).loading = 'eager'; });
  items.forEach((i) => { i.open = i === item; });
  item.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : behavior });
  setTimeout(() => { delete list.dataset.still; }, 300);
  return true;
}
// The line-up at the top and the Services menu both travel down to the service that was chosen.
document.addEventListener('click', (e) => {
  const link = (e.target as Element).closest<HTMLAnchorElement>('a[href*="#"]');
  if (!link || e.ctrlKey || e.metaKey || e.shiftKey || link.pathname !== location.pathname || !goTo(link.hash.slice(1), 'smooth')) return;
  e.preventDefault();
  if (link.hash !== location.hash) history.pushState(null, '', link.hash);
  items.find((i) => i.open)?.querySelector<HTMLElement>('summary')?.focus({ preventScroll: true });
});
addEventListener('popstate', () => goTo(location.hash.slice(1), 'instant'));
goTo(location.hash.slice(1), 'instant'); // arriving from another page
