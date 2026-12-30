import { useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { services, type Service, type ServiceId } from '@/lib/services';
import { EASE_OUT } from '@/lib/ease';
import { Icon } from './Icon';

const MORPH = { type: 'spring', duration: 0.5, bounce: 0 } as const;
const Surface = ({ id }: { id: ServiceId }) => <motion.span layoutId={`surface-${id}`} transition={MORPH} className="surface" style={{ borderRadius: 22 }} />;
const Art = ({ id }: { id: ServiceId }) => <motion.span layoutId={`art-${id}`} transition={MORPH} className={`art art-${id}`} />;

function Details({ service, open, opener, onClose, onClosed }: { service: Service; opener: RefObject<HTMLElement | null>; open: boolean; onClose: () => void; onClosed: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const reduce = useReducedMotion();
  const fade = { initial: { opacity: 0, y: reduce ? 0 : 8 }, animate: { opacity: 1, y: 0, transition: { duration: 0.35, delay: reduce ? 0 : 0.14, ease: EASE_OUT } }, exit: { opacity: 0, transition: { duration: 0.12 } } };
  useLayoutEffect(() => {
    const el = dialog.current!;
    el.showModal(); // the browser keeps focus inside and the page behind out of reach
    window.dispatchEvent(new Event('scroll-lock'));
    return () => { window.dispatchEvent(new Event('scroll-unlock')); el.close(); opener.current?.focus({ preventScroll: true }); };
  }, []);
  return (
    <dialog ref={dialog} className="details" aria-labelledby="details-title" data-lenis-prevent onCancel={(e) => { e.preventDefault(); onClose(); }}>
      <AnimatePresence onExitComplete={onClosed}>
        {open && [
          <motion.div key="scrim" className="details-scrim" onClick={onClose} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.25 }} />,
          <div key="panel" className="details-panel">
            <Surface id={service.id} />
            <Art id={service.id} />
            <motion.div className="details-body" {...fade}>
              <h3 id="details-title">{service.name}</h3>
              <p>{service.summary}</p>
              <ul>{service.covers.map((c) => <li key={c.title}><Icon name="check" size={18} /><span>{c.title}{c.text && <small>{c.text}</small>}</span></li>)}</ul>
              <a className="btn" href="contact.html">Get a Quote</a>
            </motion.div>
            <motion.button type="button" className="details-close" aria-label="Close" onClick={onClose} {...fade}><Icon name="close" size={20} /></motion.button>
          </div>,
        ]}
      </AnimatePresence>
    </dialog>
  );
}

export default function Services() {
  const [shown, setShown] = useState<ServiceId | null>(null); // which service is in the dialog
  const [open, setOpen] = useState(false); // false while it shrinks back into its tile
  const opener = useRef<HTMLElement | null>(null);
  const current = services.find((s) => s.id === shown);
  return (
    <>
      <ul className="tiles">{services.map((s, i) => (
        <li key={s.id} data-reveal style={{ ['--i' as string]: i % 3 }}>
          <button type="button" className="tile" aria-haspopup="dialog" onClick={(e) => { opener.current = e.currentTarget; setShown(s.id); setOpen(true); }}>
            <Surface id={s.id} /><Art id={s.id} /><span className="tile-name">{s.name}</span>
          </button>
        </li>))}</ul>
      {current && <Details key={current.id} service={current} opener={opener} open={open} onClose={() => setOpen(false)} onClosed={() => setShown(null)} />}
    </>
  );
}
