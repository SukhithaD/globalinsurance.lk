// The model follows whichever service is open. Opening and closing is the browser's own <details>,
// so the page works fully without this file.
import { camera } from '../lib/model';
import type { ServiceId } from '../lib/services';

const stage = document.querySelector<HTMLElement>('.cover-stage')!;
const items = [...document.querySelectorAll<HTMLDetailsElement>('.cover-item')];
items.forEach((item) => item.addEventListener('toggle', () => {
  const open = items.find((i) => i.open);
  stage.style.cssText = camera((open?.id as ServiceId) ?? 'liability'); // nothing open: the whole model
  if (!item.open) return;
  // The one above has just closed, so bring this heading back into view if it slid under the header.
  setTimeout(() => { const top = item.getBoundingClientRect().top; if (top < 80) scrollBy({ top: top - 84, behavior: 'smooth' }); }, 440);
}));

/** Links such as services.html#motor open that service. */
function fromAddress(first = false) {
  const item = items.find((i) => `#${i.id}` === location.hash);
  if (!item) return;
  item.open = true;
  requestAnimationFrame(() => item.scrollIntoView({ block: 'start', behavior: first ? 'instant' : 'smooth' }));
}
addEventListener('hashchange', () => fromAddress());
fromAddress(true);
