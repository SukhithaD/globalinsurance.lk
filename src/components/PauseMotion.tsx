import { useEffect, useState } from 'preact/hooks';

const EVENT = 'motion-toggle';
/** One switch for all looping motion on the page. Every copy of the button stays in step. */
export function useMotionPaused() {
  const [paused, setPaused] = useState(false);
  useEffect(() => {
    const sync = () => setPaused(document.documentElement.dataset.motion === 'paused');
    sync();
    window.addEventListener(EVENT, sync);
    return () => window.removeEventListener(EVENT, sync);
  }, []);
  const toggle = () => {
    document.documentElement.dataset.motion = paused ? 'playing' : 'paused';
    window.dispatchEvent(new Event(EVENT));
  };
  return [paused, toggle] as const;
}
export function PauseMotion() {
  const [paused, toggle] = useMotionPaused();
  return (
    <button type="button" className="pause" onClick={toggle} aria-label={paused ? 'Play animations' : 'Pause animations'}>
      <svg width="14" height="14" viewBox="0 0 14 14" fill="currentColor" aria-hidden="true">
        {paused ? <path d="M4 1.8v10.4a.8.8 0 0 0 1.2.7l8-5.2a.8.8 0 0 0 0-1.4l-8-5.2a.8.8 0 0 0-1.2.7z" /> : <><rect x="2" y="1" width="3.6" height="12" rx="1.5" /><rect x="8.4" y="1" width="3.6" height="12" rx="1.5" /></>}
      </svg>
    </button>
  );
}
