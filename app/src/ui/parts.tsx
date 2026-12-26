import type { CSSProperties, ReactNode } from 'react';
import type { Session } from '../data/model';
import { shortDay } from '../lib/dates';
import { duration, num, pace, split500 } from '../lib/format';
import { colorOf } from '../theme';

const PATHS = {
  today: <><circle cx="12" cy="12" r="4" /><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6 7 7M17 17l1.4 1.4M5.6 18.4 7 17M17 7l1.4-1.4" /></>,
  fitness: <><path d="M3 17l6-7 4 4 8-9" /><path d="M15 5h6v6" /></>,
  ride: <><circle cx="5.5" cy="16" r="3.5" /><circle cx="18.5" cy="16" r="3.5" /><path d="M5.5 16l4-7h6l3 7M9.5 9l4 7M14.5 6h2l-1 3" /></>,
  body: <path d="M3 12h4l2.5-6 4 12 2.5-6h5" />,
  racing: <path d="M5 21V4M5 5h13l-2.5 4L18 13H5" />,
  year: <><ellipse cx="12" cy="12" rx="9.5" ry="4.5" transform="rotate(-22 12 12)" /><circle cx="12" cy="12" r="1.8" fill="currentColor" /></>,
  left: <path d="M15 5l-7 7 7 7" />, right: <path d="M9 5l7 7-7 7" />, close: <path d="M6 6l12 12M18 6L6 18" />,
  search: <><circle cx="11" cy="11" r="6.5" /><path d="M16 16l5 5" /></>, info: <><circle cx="12" cy="12" r="9" /><path d="M12 11v5.5M12 7.6v.1" /></>,
  out: <path d="M8 16L17 7M9.5 7H17v7.5" />,
};
export type IconName = keyof typeof PATHS;
export const Icon = ({ name, size = 20 }: { name: IconName; size?: number }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{PATHS[name]}</svg>
);

export function Card({ title, note, span = 12, children, className = '', onMore, more }: { title?: ReactNode; note?: ReactNode; span?: number; children: ReactNode; className?: string; onMore?: () => void; more?: string }) {
  return (
    <section className={`card ${span === 12 ? 'full' : ''} ${className}`} style={{ '--span': span } as CSSProperties}>
      {(title || note) && <div className="card-head">{title && <h2>{title}</h2>}{note && <span>{note}</span>}</div>}
      {children}
      {onMore && <button className="more" onClick={onMore}>{more}<Icon name="right" size={16} /></button>}
    </section>
  );
}

/** Where stars gather. Drawn by the canvas behind it. */
export const Orb = ({ span = 12, height, label, children, className = '' }: { span?: number; height: number; label?: string; children?: ReactNode; className?: string }) => (
  <div data-orb className={`orb ${className}`} style={{ '--span': span, '--h': `${height}px` } as CSSProperties}>{label && <span className="orb-label">{label}</span>}{children}</div>
);

export const Big = ({ value, unit, color, size }: { value: ReactNode; unit?: ReactNode; color?: string; size?: number }) => (
  <div className="big" style={{ color, fontSize: size }}>{value}{unit && <span>{unit}</span>}</div>
);
export const Stats = ({ items, cols = 4 }: { items: ([ReactNode, string] | false | null | undefined)[]; cols?: number }) => (
  <dl className="stats" style={{ '--cols': cols } as CSSProperties}>{items.filter((i): i is [ReactNode, string] => !!i).map(([v, l]) => <div key={l}><dt>{l}</dt><dd>{v}</dd></div>)}</dl>
);
export const Rows = ({ items }: { items: ([ReactNode, ReactNode] | false | null | undefined)[] }) => (
  <dl className="rows">{items.filter((i): i is [ReactNode, ReactNode] => !!i).map(([l, v], k) => <div key={k}><dt>{l}</dt><dd>{v}</dd></div>)}</dl>
);

/** The one number that best sums up a session, for lists. */
export function headlineOf(s: Session): string {
  if (s.sport === 'ride' && s.watts) return `${Math.round(s.watts)} W`;
  if (s.sport === 'run' && s.speed) return `${pace(s.speed)} /km`;
  if (s.sport === 'row' && s.speed) return `${split500(s.speed)} /500`;
  if (s.secs) return duration(s.secs);
  return s.km ? `${num(s.km, 1)} km` : 'No details';
}
export function SessionRow({ s, today, open }: { s: Session; today: string; open: (id: string) => void }) {
  return (
    <button className="session" onClick={() => open(s.id)}>
      <i style={{ background: colorOf(s) }} /><span className="session-name">{s.name}</span><span className="session-day">{shortDay(s.day, today)}</span><b>{headlineOf(s)}</b>
    </button>
  );
}
