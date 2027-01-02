import { useState, type PointerEvent } from 'react';
import type { RacePlaces, Verdict } from '../data/insights';
import { withoutRace } from '../data/model';
import { shortDay } from '../lib/dates';
import { nth } from '../lib/format';
import { PLACE } from '../lib/scales';
import { LIME, RACE } from '../theme';
import { Rules } from './charts';

const AS_EXPECTED = '#dbe3f8';
const TONE: Record<Verdict, string> = { better: LIME, same: AS_EXPECTED, worse: RACE };
const KEY: [Verdict, string][] = [['better', 'Better than expected'], ['same', 'As expected'], ['worse', 'Worse']];

/** How many races fit with room to tap each one. */
export const roomFor = () => Math.floor((Math.min(innerWidth, 1400) - 130) / 15);

/** One column for each race, oldest first. The ring is where it was expected to end, and the dot is where it did. */
export function ForecastResult({ results, height, today, onOpen }: { results: RacePlaces[]; height: number; today: string; onOpen: (id: string) => void }) {
  const [hot, setHot] = useState<number | null>(null);
  const n = results.length;
  const near = (e: PointerEvent<HTMLDivElement>) => { const r = e.currentTarget.getBoundingClientRect(); setHot(Math.max(0, Math.min(n - 1, Math.floor(((e.clientX - r.left) / r.width) * n)))); };
  const h = hot === null ? undefined : results[hot];
  const places = (r: RacePlaces) => `Expected ${nth(r.expected)}, finished ${nth(r.finished)} of ${r.of}`;
  const ticks = [...new Set([0, (n - 1) >> 1, n - 1])];
  return (
    <div className="chart axed places">
      <div className="plot" style={{ height }} onPointerMove={near} onPointerLeave={() => setHot(null)} data-noswipe><Rules axis={PLACE} flip />
        <div className="place-cols">{results.map((r, k) => (
          <button key={r.race.id} className={`${r.verdict} ${k === hot ? 'hot' : ''}`} onClick={() => onOpen(r.race.id)} aria-label={`${withoutRace(r.race.name)}, ${shortDay(r.race.day, today)}: ${places(r)}`}>
            <i className="link" style={{ top: `${Math.min(r.expectedAt, r.finishedAt) * 100}%`, height: `${Math.abs(r.expectedAt - r.finishedAt) * 100}%`, background: TONE[r.verdict] }} />
            <i className="ring" style={{ top: `${r.expectedAt * 100}%` }} /><i className="end" style={{ top: `${r.finishedAt * 100}%`, background: TONE[r.verdict] }} />
          </button>))}</div>
        {h && <div className="readout" style={hot! >= n / 2 ? { right: `${101 - (hot! / n) * 100}%` } : { left: `${1 + ((hot! + 1) / n) * 100}%` }}><b>{withoutRace(h.race.name)}</b><span>{shortDay(h.race.day, today)}</span><span>{places(h)}</span>{h.likely && <span>Likely {nth(h.likely[0])} to {nth(h.likely[1])}</span>}</div>}
      </div>
      <div className="ticks" aria-hidden="true">{ticks.map((k) => <span key={k} style={{ left: `${((k + 0.5) / n) * 100}%`, transform: 'translateX(-50%)' }}>{shortDay(results[k]!.race.day)}</span>)}</div>
      <div className="legend"><span><i className="ring" />Expected</span>{KEY.map(([v, name]) => <span key={v}><i style={{ background: TONE[v] }} />{name}, {results.filter((r) => r.verdict === v).length}</span>)}</div>
    </div>
  );
}
