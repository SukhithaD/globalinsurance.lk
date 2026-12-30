import { useEffect, useRef, useState } from 'preact/hooks';
import type { GlobeControl } from '@/lib/globe';
import { contact } from '@/lib/services';
import { Icon } from './Icon';
import { PauseMotion, useMotionPaused } from './PauseMotion';

const messages = [['Live Your Life', 'We will', 'Look after', 'The rest'], ['We are', 'Celebrating', '19 Years of', 'Excellence!']];

export default function Hero({ poster }: { poster: string }) {
  const [index, setIndex] = useState(0);
  const [paused] = useMotionPaused();
  const [held, setHeld] = useState(false);
  const [close, setClose] = useState(false);
  const [ready, setReady] = useState(false);
  const stage = useRef<HTMLDivElement>(null), earth = useRef<HTMLCanvasElement>(null), lines = useRef<HTMLCanvasElement>(null), pin = useRef<HTMLButtonElement>(null);
  const globe = useRef<GlobeControl | null>(null);

  useEffect(() => {
    if (paused || held || close || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const t = setTimeout(() => setIndex((i) => (i + 1) % messages.length), 8000);
    return () => clearTimeout(t);
  }, [index, paused, held, close]);

  useEffect(() => {
    let gone = false;
    // The still picture of the globe is already showing, so the live one can wait for a quiet moment.
    const load = async () => {
      const { createGlobe } = await import('@/lib/globe');
      const made = await createGlobe({ stage: stage.current!, earth: earth.current!, lines: lines.current!, pin: pin.current!, onZoom: setClose });
      if (gone) made?.destroy(); else { globe.current = made; setReady(Boolean(made)); }
    };
    if ('requestIdleCallback' in window) requestIdleCallback(load, { timeout: 1500 }); else setTimeout(load, 200);
    return () => { gone = true; globe.current?.destroy(); };
  }, []);

  useEffect(() => {
    if (!close) return;
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') { globe.current?.zoom(false); pin.current?.focus({ preventScroll: true }); } };
    addEventListener('keydown', esc);
    return () => removeEventListener('keydown', esc);
  }, [close]);

  return (
    <section className="hero" data-close={close}>
      <div className="globe" ref={stage}>
        <img className="globe-poster" src={poster} alt="" width="800" height="800" fetchpriority="high" />
        <canvas ref={earth} aria-hidden="true" />
        <canvas ref={lines} className="globe-lines" aria-hidden="true" />
        <button ref={pin} type="button" className="pin" data-hidden aria-label="Show our office in Colombo" disabled={!ready || close} onClick={() => globe.current?.zoom(true)}><span className="pin-dot" /><span className="pin-label">{close ? 'GIBS' : 'Colombo'}</span></button>
      </div>
      <div className="hero-copy wrap">
        <div className="hero-messages">
          {messages.map((text, m) => {
            const Tag = m === 0 ? 'h1' : 'p';
            return <Tag key={m} className="hero-title" data-active={m === index} aria-hidden={m !== index}>{text.map((line, i) => <span className="line" key={line} style={{ '--i': i }}>{line} </span>)}</Tag>;
          })}
        </div>
        <a className="btn" data-press href="services.html" onFocus={() => setHeld(true)} onBlur={() => setHeld(false)} onMouseEnter={() => setHeld(true)} onMouseLeave={() => setHeld(false)}><span>Explore More</span><Icon name="arrow" /></a>
      </div>
      <address className="office" data-open={close}>
        <h2>Registered Office</h2>
        <p>{contact.address[0]}<br />{contact.address[1]}</p>
        <a className="btn" data-press href={contact.map} target="_blank" rel="noopener"><Icon name="pin" /><span>Open in Google Maps</span></a>
      </address>
      <small className="map-credit" data-open={close}>© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors, Overture Maps</small>
      <div className="hero-controls">
        {messages.map((_, i) => <button key={i} type="button" className="dot" aria-label={`Show message ${i + 1}`} aria-current={i === index || undefined} onClick={() => setIndex(i)} />)}
        <PauseMotion />
      </div>
      <div className="zoom" data-ready={ready}>
        <span className="zoom-hint">{close ? '' : 'Drag to spin'}</span>
        <button type="button" className="round" data-press aria-label="Zoom in to our office" disabled={!ready || close} onClick={() => globe.current?.zoom(true)}><Icon name="plus" /></button>
        <button type="button" className="round" data-press aria-label="Zoom out to the world" disabled={!ready || !close} onClick={() => globe.current?.zoom(false)}><Icon name="minus" /></button>
      </div>
    </section>
  );
}
