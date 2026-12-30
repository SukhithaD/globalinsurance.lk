import { useEffect, useState } from 'react';
import { useReducedMotion } from 'motion/react';
import Globe from './Globe';
import { PauseMotion, useMotionPaused } from './PauseMotion';

const messages = [['Live Your Life', 'We will', 'Look after', 'The rest'], ['We are', 'Celebrating', '19 Years of', 'Excellence!']];

export default function Hero() {
  const [index, setIndex] = useState(0);
  const [paused] = useMotionPaused();
  const [held, setHeld] = useState(false);
  const reduce = useReducedMotion();

  useEffect(() => {
    if (paused || held || reduce) return;
    const t = setTimeout(() => setIndex((i) => (i + 1) % messages.length), 8000);
    return () => clearTimeout(t);
  }, [index, paused, held, reduce]);

  return (
    <section className="hero">
      <div className="hero-globe"><Globe /></div>
      <div className="hero-copy wrap">
        <div className="hero-messages">
          {messages.map((lines, m) => {
            const Tag = m === 0 ? 'h1' : 'p';
            return <Tag key={m} className="hero-title" data-active={m === index} aria-hidden={m !== index}>{lines.map((line, i) => <span className="line" key={line} style={{ ['--i' as string]: i }}>{line} </span>)}</Tag>;
          })}
        </div>
        <a className="btn" href="services.html" onFocus={() => setHeld(true)} onBlur={() => setHeld(false)} onMouseEnter={() => setHeld(true)} onMouseLeave={() => setHeld(false)}>Explore More</a>
      </div>
      <div className="hero-controls">
        {messages.map((_, i) => <button key={i} type="button" className="dot" aria-label={`Show message ${i + 1}`} aria-current={i === index || undefined} onClick={() => setIndex(i)} />)}
        <PauseMotion />
      </div>
    </section>
  );
}
