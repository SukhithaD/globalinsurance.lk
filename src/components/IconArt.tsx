import type { ServiceId } from '@/lib/services';

// Each icon is the original artwork, cut into the parts that move (tools/make-icon-parts.py).
const parts: Record<ServiceId, string[]> = {
  motor: ['base', 'shield', 'check'],
  property: ['base', 'house'],
  engineering: ['base', 'bar1', 'bar2', 'bar3', 'gear'],
  personal: ['base', 'heart', 'pulse'],
  group: ['left', 'right', 'base', 'umbrella'],
  liability: ['base', 'notes', 'coin'],
};
/** Moves when the element around it carries data-icon and is pointed at (see scripts/motion.ts). */
export function IconArt({ id, art }: { id: ServiceId; art: Record<string, string> }) {
  return <span className="icon-art" aria-hidden="true">{parts[id].map((p) => <i key={p} className={`p-${p}`} style={{ '--art': `url(${art[`${id}-${p}`]})` }} />)}</span>;
}
