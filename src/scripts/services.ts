// The picture follows whichever service is open. Opening and closing is the browser's own <details>,
// so the page works fully without this file.
const pictures = [...document.querySelectorAll<HTMLElement>('.cover-stage img')];
const items = [...document.querySelectorAll<HTMLDetailsElement>('.cover-item')];
items.forEach((item) => item.addEventListener('toggle', () => {
  if (!item.open) return; // with everything closed, the last picture stays
  pictures.forEach((p) => p.toggleAttribute('data-on', p.dataset.for === item.id));
  // The one above has just closed, so bring this heading back into view if it slid under the header.
  setTimeout(() => { const top = item.getBoundingClientRect().top; if (top < 80) scrollBy({ top: top - 84, behavior: 'smooth' }); }, 440);
}));

/** Links such as services.html#motor open that service. */
function fromAddress(first = false) {
  const item = items.find((i) => `#${i.id}` === location.hash);
  if (!item) return;
  if (!first) { item.open = true; requestAnimationFrame(() => item.scrollIntoView({ block: 'start', behavior: 'smooth' })); return; }
  // Arriving from another page: already open, in place and with its picture, nothing to watch unfold.
  const list = item.parentElement!;
  list.dataset.still = '';
  pictures.forEach((p) => { const on = p.dataset.for === item.id; p.toggleAttribute('data-on', on); if (on) (p as HTMLImageElement).loading = 'eager'; });
  items.forEach((i) => { i.open = i === item; });
  item.scrollIntoView({ block: 'start', behavior: 'instant' });
  setTimeout(() => { delete list.dataset.still; }, 300);
}
addEventListener('hashchange', () => fromAddress());
fromAddress(true);
