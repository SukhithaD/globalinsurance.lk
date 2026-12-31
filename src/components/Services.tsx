import { services } from '@/lib/services';
import { IconArt } from './IconArt';

/** Plain HTML and CSS: this section sends no component code to the visitor. */
export default function Services({ art }: { art: Record<string, string> }) {
  return (
    <ul className="tiles">{services.map((s, i) => (
      <li key={s.id} data-reveal style={{ '--i': i % 3 }}>
        <a className="tile" data-press data-icon={s.id} href={`services.html#${s.id}`}>
          <span className="surface" /><IconArt id={s.id} art={art} /><span className="tile-name">{s.name}</span>
        </a>
      </li>))}</ul>
  );
}
