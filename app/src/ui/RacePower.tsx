import { useState, type PointerEvent } from 'react';
import { bandsOf, type RacePeaks } from '../data/insights';
import { withoutRace } from '../data/model';
import { MONTHS, shortDay } from '../lib/dates';
import { atLeast } from '../lib/scales';
import { EFFORT_COLOR } from '../theme';
import { Legend, Rules } from './charts';

const NAMES = ['Average', '20 min', '5 min', '1 min', 'Sprint, 5 s'];
const UP = NAMES.map((_, i) => NAMES.length - 1 - i);

/** One bar for each race. The top of each colour is the best for that length, read straight off the axis. */
export function RacePower({ bars, height, today, onOpen }: { bars: RacePeaks[]; height: number; today: string; onOpen: (id: string) => void }) {
  const [hot, setHot] = useState<number | null>(null);
  const axis = atLeast(bars.flatMap((b) => b.tops), 0, 1000, 200);
  const top = axis.ticks.at(-1)!;
  // A month is named only where there is room before the next one
  const room = Math.ceil((bars.length * 34) / (innerWidth > 1080 ? 800 : innerWidth > 820 ? 700 : innerWidth - 100));
  const month = (k: number) => bars[k]?.race.day.slice(0, 7);
  const named = (k: number) => (k === 0 || month(k) !== month(k - 1)) && Array.from({ length: room }, (_, i) => month(k + i)).every((v) => v === undefined || v === month(k));
  const near = (e: PointerEvent<HTMLDivElement>) => { const r = e.currentTarget.getBoundingClientRect(); setHot(Math.max(0, Math.min(bars.length - 1, Math.floor(((e.clientX - r.left) / r.width) * bars.length)))); };
  const h = hot === null ? undefined : bars[hot];
  const spoken = (b: RacePeaks) => `${withoutRace(b.race.name)}, ${shortDay(b.race.day, today)}: ${b.tops.flatMap((t, i) => (t === null ? [] : `${NAMES[i]} ${Math.round(t)} watts`)).join(', ')}`;
  return (
    <div className="chart axed">
      <div className="plot race-bars" style={{ height }} onPointerMove={near} onPointerLeave={() => setHot(null)} data-noswipe><Rules axis={axis} />
        <div className="stacks">{bars.map((b, k) => (
          <button key={b.race.id} className={k === hot ? 'hot' : ''} onClick={() => onOpen(b.race.id)} aria-label={spoken(b)}>
            {bandsOf(b.tops).map(([a, z], i) => z > a && <i key={i} style={{ bottom: `${(a / top) * 100}%`, height: `${((z - a) / top) * 100}%`, background: EFFORT_COLOR[i] }} />)}
          </button>))}</div>
        {h && <div className="readout" style={hot! >= bars.length / 2 ? { right: `${101 - (hot! / bars.length) * 100}%` } : { left: `${1 + ((hot! + 1) / bars.length) * 100}%` }}><b>{withoutRace(h.race.name)}</b><span>{shortDay(h.race.day, today)}</span>{UP.map((i) => h.tops[i] != null && <span key={i}><i style={{ background: EFFORT_COLOR[i] }} />{NAMES[i]} {Math.round(h.tops[i]!)} W</span>)}</div>}
      </div>
      <div className="stacks names" aria-hidden="true">{bars.map((b, k) => <span key={b.race.id}>{named(k) ? MONTHS[+b.race.day.slice(5, 7) - 1]!.slice(0, 3) : ''}</span>)}</div>
      <Legend items={UP.map((i) => [NAMES[i]!, EFFORT_COLOR[i]!])} />
    </div>
  );
}
