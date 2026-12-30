import { useState, type PointerEvent } from 'react';
import { bandsOf, type RacePeaks } from '../data/insights';
import { withoutRace } from '../data/model';
import { MONTHS, shortDay } from '../lib/dates';
import { RACE_POWER, atLeast } from '../lib/scales';
import { EFFORT_COLOR } from '../theme';
import { Rules } from './charts';

export const EFFORTS = ['Average', '20 min', '5 min', '1 min', 'Sprint, 5 s'];
const UP = EFFORTS.map((_, i) => EFFORTS.length - 1 - i);

interface Props { bars: RacePeaks[]; height: number; today: string; onOpen: (id: string) => void; only: number | null; setOnly: (i: number | null) => void }
/**
 * One bar for each race. The top of each colour is the best for that length, read straight off the axis.
 * Picking a length in the key shows that one alone, from zero. Picking it again brings them all back.
 */
export function RacePower({ bars, height, today, onOpen, only, setOnly }: Props) {
  const [hot, setHot] = useState<number | null>(null);
  const axis = only === null ? atLeast(bars.flatMap((b) => b.tops), 0, 1000, 200) : atLeast(bars.map((b) => b.tops[only] ?? null), 0, ...RACE_POWER[only]!);
  const top = axis.ticks.at(-1)!;
  const width = innerWidth > 1080 ? 800 : innerWidth > 820 ? 700 : innerWidth - 100;
  // A month is named only where there is room before the next one
  const room = Math.ceil((bars.length * 34) / width);
  const month = (k: number) => bars[k]?.race.day.slice(0, 7);
  const named = (k: number) => (k === 0 || month(k) !== month(k - 1)) && Array.from({ length: room }, (_, i) => month(k + i)).every((v) => v === undefined || v === month(k));
  const near = (e: PointerEvent<HTMLDivElement>) => { const r = e.currentTarget.getBoundingClientRect(); setHot(Math.max(0, Math.min(bars.length - 1, Math.floor(((e.clientX - r.left) / r.width) * bars.length)))); };
  const h = hot === null ? undefined : bars[hot];
  const shown = only === null ? UP : [only];
  const spoken = (b: RacePeaks) => `${withoutRace(b.race.name)}, ${shortDay(b.race.day, today)}: ${[...shown].reverse().flatMap((i) => (b.tops[i] == null ? [] : `${EFFORTS[i]} ${Math.round(b.tops[i]!)} watts`)).join(', ') || `no ${EFFORTS[only!]} figure`}`;
  const bands = (b: RacePeaks): [number, number, number][] => (only === null ? bandsOf(b.tops).map(([a, z], i) => [a, z, i]) : [[0, b.tops[only] ?? 0, only]]);
  return (
    <div className="chart axed">
      <div className="plot race-bars" style={{ height }} onPointerMove={near} onPointerLeave={() => setHot(null)} data-noswipe><Rules axis={axis} />
        <div className="stacks">{bars.map((b, k) => (
          <button key={b.race.id} className={k === hot ? 'hot' : ''} onClick={() => onOpen(b.race.id)} aria-label={spoken(b)}>
            {bands(b).map(([a, z, i]) => z > a && <i key={i} style={{ bottom: `${(a / top) * 100}%`, height: `${((z - a) / top) * 100}%`, background: EFFORT_COLOR[i] }} />)}
            {only !== null && b.tops[only] != null && width / bars.length >= 24 && <em style={{ bottom: `${(b.tops[only]! / top) * 100}%` }}>{Math.round(b.tops[only]!)}</em>}
          </button>))}</div>
        {h && <div className="readout" style={hot! >= bars.length / 2 ? { right: `${101 - (hot! / bars.length) * 100}%` } : { left: `${1 + ((hot! + 1) / bars.length) * 100}%` }}><b>{withoutRace(h.race.name)}</b><span>{shortDay(h.race.day, today)}</span>
          {shown.map((i) => (h.tops[i] != null ? <span key={i}><i style={{ background: EFFORT_COLOR[i] }} />{EFFORTS[i]} {Math.round(h.tops[i]!)} W</span> : only !== null && <span key={i}>Too short for a {EFFORTS[i]} figure</span>))}</div>}
      </div>
      <div className="stacks names" aria-hidden="true">{bars.map((b, k) => <span key={b.race.id}>{named(k) ? MONTHS[+b.race.day.slice(5, 7) - 1]!.slice(0, 3) : ''}</span>)}</div>
      <div className="key" role="group" aria-label="Show one length of effort">{UP.map((i) => <button key={i} aria-pressed={only === i} className={only !== null && only !== i ? 'off' : ''} onClick={() => setOnly(only === i ? null : i)}><i style={{ background: EFFORT_COLOR[i] }} />{EFFORTS[i]}</button>)}</div>
    </div>
  );
}
