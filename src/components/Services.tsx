import { services, type ServiceId } from '@/lib/services';

// Each icon is the original artwork, cut into the parts that move (tools/make-icon-parts.py).
const parts: Record<ServiceId, string[]> = {
  motor: ['base', 'shield', 'check'],
  property: ['base', 'house'],
  engineering: ['base', 'bar1', 'bar2', 'bar3', 'gear'],
  personal: ['base', 'heart', 'pulse'],
  group: ['left', 'right', 'base', 'umbrella'],
  liability: ['base', 'notes', 'coin'],
};

/** Plain HTML and CSS: this section sends no component code to the visitor. */
export default function Services({ art }: { art: Record<string, string> }) {
  return (
    <ul className="tiles">{services.map((s, i) => (
      <li key={s.id} data-reveal style={{ '--i': i % 3 }}>
        <a className="tile" data-press data-icon={s.id} href={`services.html#${s.id}`}>
          <span className="surface" />
          <span className="icon-art" aria-hidden="true">{parts[s.id].map((p) => <i key={p} className={`p-${p}`} style={{ '--art': `url(${art[`${s.id}-${p}`]})` }} />)}</span>
          <span className="tile-name">{s.name}</span>
        </a>
      </li>))}</ul>
  );
}
