import { useEffect, useRef, useState } from 'preact/hooks';
import { services } from '@/lib/services';
import { Icon } from './Icon';
import { IconArt } from './IconArt';

const links = [['Home', './'], ['About Us', 'aboutus.html'], ['Contact Us', 'contact.html']] as const;

/** One line rests under the current page and slides to whichever item is pointed at. */
function glide(row: HTMLElement, target?: EventTarget | null) {
  const item = target ? (target as Element).closest<HTMLElement>('.nav-link') : row.querySelector<HTMLElement>('.nav-link[aria-current]');
  if (!item || !row.contains(item)) return;
  const a = row.getBoundingClientRect(), b = item.getBoundingClientRect();
  const more = item.nextElementSibling ? 12 : 0; // the Services link leaves room for its arrow
  row.style.setProperty('--gx', `${b.left - a.left}px`); row.style.setProperty('--gw', `${b.width - more}px`); row.dataset.glide = '';
}

/** A menu grows out of the very spot that opened it (the pointer, or the button when a key was used) and shrinks back into it. */
function from(panel: HTMLElement | null | undefined, e: { clientX: number; clientY: number }, button?: HTMLElement | null) {
  if (!panel) return;
  const b = button?.getBoundingClientRect(), keys = !e.clientX && !e.clientY, home = panel.offsetParent!.getBoundingClientRect();
  const x = (keys && b ? b.left + b.width / 2 : e.clientX) - home.left - panel.offsetLeft, y = (keys && b ? b.top + b.height / 2 : e.clientY) - home.top - panel.offsetTop;
  panel.style.setProperty('--ox', `${x.toFixed(1)}px`); panel.style.setProperty('--oy', `${y.toFixed(1)}px`);
}

export default function Header({ logo, current, art }: { logo: { src: string; width: number; height: number }; current: string; art: Record<string, string> }) {
  const [menu, setMenu] = useState(false);
  const [drop, setDrop] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const root = useRef<HTMLElement>(null);
  const row = useRef<HTMLDivElement>(null);
  const dropBtn = useRef<HTMLButtonElement>(null);
  const menuBtn = useRef<HTMLButtonElement>(null);
  const closing = useRef(0);
  const panel = useRef<HTMLDivElement>(null);
  const sheet = useRef<HTMLElement>(null);
  const hover = () => window.matchMedia('(hover: hover) and (min-width: 861px)').matches;

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 40);
    const outside = (e: PointerEvent) => { if (!root.current?.contains(e.target as Node)) { setMenu(false); setDrop(false); } };
    const esc = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (root.current?.querySelector('.services-menu[data-open="true"]')) { setDrop(false); dropBtn.current?.focus(); }
      else if (root.current?.dataset.menu === 'true') { setMenu(false); menuBtn.current?.focus(); }
    };
    const settle = () => { if (row.current) glide(row.current); };
    onScroll(); settle(); document.fonts?.ready.then(settle);
    window.addEventListener('resize', settle);
    window.addEventListener('scroll', onScroll, { passive: true });
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', esc);
    return () => { window.removeEventListener('scroll', onScroll); window.removeEventListener('resize', settle); document.removeEventListener('pointerdown', outside); document.removeEventListener('keydown', esc); };
  }, []);

  const link = ([label, href]: readonly [string, string]) => <a key={label} href={href} className="nav-link" aria-current={label === current ? 'page' : undefined}>{label}</a>;
  return (
    <header className="header" ref={root} data-scrolled={scrolled} data-menu={menu}>
      <div className="header-bar">
        <a href="./" className="brand"><img src={logo.src} width={logo.width} height={logo.height} alt="GIBS, Global Insurance Brokers & Services (Pvt) Ltd." /></a>
        <button ref={menuBtn} type="button" className="menu-btn" aria-label="Menu" aria-expanded={menu} aria-controls="nav" onClick={(e) => { if (!menu) from(sheet.current, e, e.currentTarget); setMenu(!menu); }}><span /><span /></button>
        <nav id="nav" className="nav" ref={sheet}>
          <div className="nav-inner">
            <div className="nav-row" ref={row} onPointerOver={(e) => glide(e.currentTarget, e.target)} onPointerLeave={(e) => glide(e.currentTarget)}>
              {link(links[0])}
              <div key="services" className="nav-item" onMouseLeave={() => { if (hover()) closing.current = window.setTimeout(() => setDrop(false), 140); }}
                onMouseOver={(e) => { window.clearTimeout(closing.current); if (hover() && !drop) { from(panel.current, e); setDrop(true); } }}
                onBlur={(e) => { if (hover() && !e.currentTarget.contains(e.relatedTarget as Node)) setDrop(false); }}>
                <a href="services.html" className="nav-link" aria-current={current === 'Services' ? 'page' : undefined}>Services</a>
                <button ref={dropBtn} type="button" className="nav-more" aria-label="Show all six services" aria-expanded={drop} aria-controls="services-menu" onClick={(e) => { if (!drop && hover()) from(panel.current, e, e.currentTarget); setDrop(e.detail > 0 && hover() ? true : !drop); }}><Icon name="chevron" size={16} /></button>
                <div id="services-menu" className="services-menu" ref={panel} data-open={drop}><div className="services-menu-inner">
                  {services.map((s, i) => <a key={s.id} data-icon={s.id} style={{ '--i': i }} href={`services.html#${s.id}`} onClick={() => { setDrop(false); setMenu(false); }}><IconArt id={s.id} art={art} />{s.name}</a>)}
                </div></div>
              </div>
              {link(links[1])}{link(links[2])}
            </div>
          </div>
        </nav>
      </div>
    </header>
  );
}
