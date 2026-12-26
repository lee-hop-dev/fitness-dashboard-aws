import type { Best } from '../data/bests';

const FLOOR = 0.5;
const at = (share: number) => Math.max(0, Math.min(1, (share - FLOOR) / (1 - FLOOR))) * 100;
const when = (day: string) => new Date(`${day}T12:00`).toLocaleDateString('en-GB', { month: 'short', year: 'numeric' });

/** Now against best ever. The right-hand edge is the best, so a longer bar is closer to it. */
export function BestGap({ rows, name, show, color, onOpen, known }: { rows: Best[]; name: (x: number) => string; show: (v: number, x: number) => string; color: string; onOpen: (id: string) => void; known: (id: string) => boolean }) {
  return (
    <div className="gap">
      <div className="gap-row gap-head" aria-hidden="true"><span /><b>90 days</b><div className="gap-scale">{[50, 60, 70, 80, 90, 100].map((p) => <em key={p} style={{ left: `${at(p / 100)}%` }}>{p}%</em>)}</div><b>Best ever</b></div>
      {rows.map((r) => (
        <div key={r.x} className="gap-row">
          <span>{name(r.x)}</span>
          <b>{r.now === null ? <small>None</small> : r.nowFrom && known(r.nowFrom.id) ? <button onClick={() => onOpen(r.nowFrom!.id)} title={`${r.nowFrom.name}, ${when(r.nowFrom.day)}`}>{show(r.now, r.x)}</button> : show(r.now, r.x)}</b>
          <div className="gap-track" role="img" aria-label={r.share === null ? `${name(r.x)}: no effort in the last 90 days` : `${name(r.x)}: ${Math.round(r.share * 100)}% of best`}>
            {r.share !== null && <i className={r.share < 0.68 ? 'short' : ''} style={{ width: `${Math.max(2, at(r.share))}%`, background: color }}><strong>{Math.round(r.share * 100)}%</strong></i>}
          </div>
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
