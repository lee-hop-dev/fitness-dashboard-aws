import { useState, type PointerEvent } from 'react';
import type { Model, Session } from '../data/model';
import { withoutRace } from '../data/model';
import { MONTHS, shortDay } from '../lib/dates';
import { atLeast } from '../lib/scales';
import { Legend, Rules } from './charts';

/** Longest effort first, cool to hot. Each band starts where the longer effort stops. */
export const BANDS = [
  { name: 'Average', color: '#6b83d6' }, { name: '20 min', color: '#58c4dd' }, { name: '5 min', color: '#8ff0c0' }, { name: '1 min', color: '#ffd166' }, { name: 'Sprint, 5 s', color: '#ff7a59' },
];

export interface RaceBar { s: Session; tops: (number | null)[] }
export function raceBars(m: Model): RaceBar[] {
  return m.sessions.filter((s) => s.race && s.sport === 'ride' && s.watts !== null && m.peaks.of.has(s.id)).reverse()
    .map((s) => { const p = m.peaks.of.get(s.id)!; const at = (x: number) => p[m.peaks.secs.indexOf(x)] ?? null; return { s, tops: [s.watts, at(1200), at(300), at(60), at(5)] }; });
}

/** One bar for each race. The top of each band is the real best for that length, read off the axis. */
export function RacePower({ bars, height, add, onOpen }: { bars: RaceBar[]; height: number; add?: boolean; onOpen: (id: string) => void }) {
  const [hot, setHot] = useState<number | null>(null);
  /** Where each band starts and stops, in watts. A race too short for a length has no band for it. */
  const parts = (b: RaceBar) => { let from = 0; return b.tops.map((t) => { const start = from; if (t !== null) from = add ? from + t : Math.max(from, t); return [start, from] as const; }); };
  const sum = (b: RaceBar) => parts(b).at(-1)![1];
  // A month is named only where there is room before the next one
  const room = Math.ceil((bars.length * 34) / (innerWidth > 1080 ? 800 : innerWidth > 820 ? 700 : innerWidth - 100));
  const month = (k: number) => bars[k]?.s.day.slice(0, 7);
  const named = (k: number) => (k === 0 || month(k) !== month(k - 1)) && Array.from({ length: room }, (_, i) => month(k + i)).every((v) => v === undefined || v === month(k));
  const axis = atLeast(bars.map(sum), 0, 1000, 200);
  const top = axis.ticks.at(-1)!;
  const near = (e: PointerEvent<HTMLDivElement>) => { const r = e.currentTarget.getBoundingClientRect(); setHot(Math.max(0, Math.min(bars.length - 1, Math.floor(((e.clientX - r.left) / r.width) * bars.length)))); };
  const h = hot === null ? null : bars[hot]!;
  return (
    <div className="chart axed">
      <div className="plot race-bars" style={{ height }} onPointerMove={near} onPointerLeave={() => setHot(null)} data-noswipe><Rules axis={axis} />
        <div className="stacks">{bars.map((b, k) => (
          <button key={b.s.id} className={k === hot ? 'hot' : ''} onClick={() => onOpen(b.s.id)} aria-label={`${withoutRace(b.s.name)}, ${shortDay(b.s.day)}: ${b.tops.map((t, i) => (t === null ? '' : `${BANDS[i]!.name} ${Math.round(t)} watts`)).filter(Boolean).join(', ')}`}>
            {parts(b).map(([a, z], i) => z > a && <i key={i} style={{ bottom: `${(a / top) * 100}%`, height: `${((z - a) / top) * 100}%`, background: BANDS[i]!.color }} />)}
          </button>))}</div>
        {h && <div className="readout" style={hot! > bars.length / 2 ? { right: `${101 - (hot! / bars.length) * 100}%` } : { left: `${2 + ((hot! + 1) / bars.length) * 100}%` }}><b>{withoutRace(h.s.name)}</b><span>{shortDay(h.s.day)}</span>{[...BANDS.keys()].reverse().map((i) => h.tops[i] !== null && <span key={i}><i style={{ background: BANDS[i]!.color }} />{BANDS[i]!.name} {Math.round(h.tops[i]!)} W</span>)}</div>}
      </div>
      <div className="stacks names" aria-hidden="true">{bars.map((b, k) => <span key={b.s.id}>{named(k) ? MONTHS[+b.s.day.slice(5, 7) - 1]!.slice(0, 3) : ''}</span>)}</div>
      <Legend items={[...BANDS].reverse().map((b) => [b.name, b.color])} />
    </div>
  );
}
