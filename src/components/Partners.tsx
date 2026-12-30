import { Marquee } from './beui/marquee';

// Rendered to plain HTML at build time: the movement is CSS only.
export function Partners({ logos }: { logos: { name: string; src: string }[] }) {
  return <Marquee speed={95} gap="1.25rem">{logos.map((l) => <div className="logo-tile" key={l.name}><img src={l.src} alt={l.name} loading="lazy" decoding="async" /></div>)}</Marquee>;
}
