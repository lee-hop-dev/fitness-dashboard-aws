import type { CSSProperties } from 'react';
import type { Best } from '../data/bests';
import type { Origin } from '../data/model';

const FLOOR = 0.5;
const at = (share: number) => Math.max(0, Math.min(1, (share - FLOOR) / (1 - FLOOR))) * 100;
const when = (day: string) => new Date(`${day}T12:00`).toLocaleDateString('en-GB', { month: 'short', year: 'numeric' });

/** Now and the last 12 months against best ever. The right-hand edge is the best, so a longer bar is closer to it. */
export function BestGap({ rows, name, show, color, onOpen, known }: { rows: Best[]; name: (x: number) => string; show: (v: number, x: number) => string; color: string; onOpen: (id: string) => void; known: (id: string) => boolean }) {
  // Older data files have no 12 month curve. Then the column stays away.
  const year = rows.some((r) => r.year !== null);
  const paler = `color-mix(in srgb, ${color} 45%, #1a2342)`;
  const value = (v: number | null, from: Origin | null, x: number) => (v === null ? <small>None</small> : from && known(from.id) ? <button onClick={() => onOpen(from.id)} title={`${from.name}, ${when(from.day)}`}>{show(v, x)}</button> : show(v, x));
  const spoken = (r: Best) => `${name(r.x)}: ${r.share === null ? 'no effort in the last 90 days' : `last 90 days ${Math.round(r.share * 100)}% of best ever`}${r.yearShare === null ? '' : `, last 12 months ${Math.round(r.yearShare * 100)}%`}`;
  return (
    <div className="gap" style={{ '--figures': year ? 3 : 2 } as CSSProperties}>
      <div className="gap-row gap-head" aria-hidden="true"><span /><b>{year && <i style={{ background: color }} />}90 days</b><div className="gap-scale">{[50, 80, 100].map((p) => <em key={p} style={{ left: `${at(p / 100)}%` }}>{p}%</em>)}</div>{year && <b><i style={{ background: paler }} />12 months</b>}<b>Best ever</b></div>
      {rows.map((r) => (
        <div key={r.x} className="gap-row">
          <span>{name(r.x)}</span>
          <b>{value(r.now, r.nowFrom, r.x)}</b>
          <div className="gap-track" role="img" aria-label={spoken(r)}>
            {r.yearShare !== null && <i style={{ width: `${Math.max(2, at(r.yearShare))}%`, background: paler }} />}
            {r.share !== null && <i className={r.share < 0.68 ? 'short' : ''} style={{ width: `${Math.max(2, at(r.share))}%`, background: color }}><strong>{Math.round(r.share * 100)}%</strong></i>}
          </div>
          {year && <b>{value(r.year, r.yearFrom, r.x)}{r.year !== null && r.yearFrom && <small>{when(r.yearFrom.day)}</small>}</b>}
          <b>{show(r.best, r.x)}{r.bestFrom && <small title={r.bestFrom.name}>{when(r.bestFrom.day)}</small>}</b>
        </div>))}
    </div>
  );
}

/** The one-line reading of the table: strongest and weakest effort. */
export function gapLine(rows: Best[], name: (x: number) => string): string {
  const has = rows.filter((r) => r.share !== null).sort((a, b) => b.share! - a.share!);
  if (!has.length) return 'No efforts in the last 90 days to compare.';
  const [top, low] = [has[0]!, has.at(-1)!];
  const pc = (r: Best) => `${Math.round(r.share! * 100)}%`;
  return has.length < 3 ? `${name(top.x)} is at ${pc(top)} of your best.` : `Closest to your best at ${name(top.x)} (${pc(top)}). Furthest at ${name(low.x)} (${pc(low)}).`;
}
