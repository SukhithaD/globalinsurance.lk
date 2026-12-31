import { useEffect, useRef, useState } from 'preact/hooks';
import type { Globe } from '@/lib/globe';
import { Icon } from './Icon';
import { PauseMotion, useMotionPaused } from './PauseMotion';

const messages = [['Live Your Life', 'We will', 'Look after', 'The rest'], ['We are', 'Celebrating', '20 Years of', 'Excellence!']];
// Where each building stands on the model, in percent of the picture.
const places = [
  { id: 'motor', name: 'Motor Insurance', x: 43.9, y: 74, w: 11, h: 10 },
  { id: 'property', name: 'Property Insurance', x: 25.6, y: 59, w: 27, h: 33 },
  { id: 'engineering', name: 'Engineering Insurance', x: 76, y: 29.5, w: 20, h: 25 },
  { id: 'personal', name: 'Personal Insurance', x: 25.5, y: 30, w: 25, h: 22 },
  { id: 'group', name: 'Group Insurance', x: 53, y: 31, w: 23, h: 38 },
  { id: 'liability', name: 'Liability & Specialty Insurance', x: 76.9, y: 57, w: 22, h: 25 },
];
export interface HeroProps { model: { src: string; srcset: string; width: number; height: number }; logos: { name: string; src: string }[] }

export default function Hero({ model, logos }: HeroProps) {
  const [index, setIndex] = useState(0);
  const [paused] = useMotionPaused();
  const [held, setHeld] = useState(false);
  const [ready, setReady] = useState(false);
  const stage = useRef<HTMLDivElement>(null), canvas = useRef<HTMLCanvasElement>(null), scene = useRef<HTMLDivElement>(null);
  const globe = useRef<Globe | null>(null);
  const world = index === 1 && ready; // without the globe, the model simply stays

  useEffect(() => {
    if (paused || held || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const t = setTimeout(() => setIndex((i) => (i + 1) % messages.length), 8000);
    return () => clearTimeout(t);
  }, [index, paused, held]);

  useEffect(() => {
    let gone = false;
    // The globe comes with the second message, so it loads quietly once the page has settled.
    const load = async () => {
      const { createGlobe } = await import('@/lib/globe');
      canvas.current?.addEventListener('webglcontextlost', () => setReady(false));
      const made = await createGlobe(stage.current!, canvas.current!, [...stage.current!.querySelectorAll<HTMLElement>('.orbit')], logos.map((l) => l.src), setHeld);
      if (gone) made?.destroy(); else { globe.current = made; setReady(Boolean(made)); }
    };
    // Whatever goes wrong here, the model simply stays on screen for both messages.
    const start = () => { const go = () => load().catch(() => setReady(false)); if ('requestIdleCallback' in window) requestIdleCallback(go, { timeout: 2000 }); else setTimeout(go, 400); };
    if (document.readyState === 'complete') start(); else addEventListener('load', start, { once: true });
    return () => { gone = true; removeEventListener('load', start); globe.current?.destroy(); };
  }, []);
  useEffect(() => { globe.current?.show(world); }, [world]);

  // The model leans a few pixels towards the mouse.
  const lean = (e: PointerEvent) => {
    if (e.pointerType !== 'mouse' || paused) return;
    scene.current!.style.setProperty('--mx', (e.clientX / innerWidth - 0.5).toFixed(3)); scene.current!.style.setProperty('--my', (e.clientY / innerHeight - 0.5).toFixed(3));
  };
  const hold = { onFocus: () => setHeld(true), onBlur: () => setHeld(false), onMouseEnter: () => setHeld(true), onMouseLeave: () => setHeld(false) };

  return (
    <section className="hero" onPointerMove={lean}>
      <div className="scene town" ref={scene} data-active={!world} inert={world}>
        <div className="model">
          <img src={model.src} srcset={model.srcset} sizes="(max-width: 430px) 107vw, (max-width: 860px) 460px, min(50vw, 760px)" width={model.width} height={model.height} alt="A scale model of a town with a car, a home, a clinic, an office building, a construction site and a warehouse" fetchpriority="high" />
          {places.map((p) => <a key={p.id} className="place" href={`services.html#${p.id}`} style={{ left: `${p.x}%`, top: `${p.y}%`, width: `${p.w}%`, height: `${p.h}%` }} {...hold}><span>{p.name}</span></a>)}
        </div>
        <div className="drift" aria-hidden="true"><div className="drift-row">{[...logos, ...logos].map((l, i) => <span className="logo-card" key={i}><img src={l.src} alt="" decoding="async" fetchpriority="low" /></span>)}</div></div>
      </div>
      <div className="scene world" ref={stage} data-active={world} data-ready={ready} aria-hidden="true">
        <canvas ref={canvas} />
        {logos.slice(0, 10).map((l) => <span className="orbit" key={l.src}><span className="logo-card"><img src={l.src} alt="" decoding="async" fetchpriority="low" draggable={false} /></span></span>)}
      </div>
      <div className="hero-copy wrap">
        <div className="hero-messages">
          {messages.map((text, m) => {
            const Tag = m === 0 ? 'h1' : 'p';
            return <Tag key={m} className="hero-title" data-active={m === index} aria-hidden={m !== index}>{text.map((line, i) => <span className="line" key={line} style={{ '--i': i }}>{line} </span>)}</Tag>;
          })}
        </div>
        <a className="btn" data-press href="services.html" {...hold}><span>Explore More</span><Icon name="arrow" /></a>
      </div>
      <div className="hero-controls">
        {messages.map((_, i) => <button key={i} type="button" className="dot" aria-label={`Show message ${i + 1}`} aria-current={i === index || undefined} onClick={() => setIndex(i)} />)}
        <PauseMotion />
      </div>
    </section>
  );
}
