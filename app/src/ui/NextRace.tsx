import type { NextRace as Next } from '../data/insights';
import { nth } from '../lib/format';
import { FACTOR_COLOR, SPORT_COLOR } from '../theme';
import { Big, Card } from './parts';

/** Where the likely range sits between first and last. The mark is the single best guess. */
function Likely({ f }: { f: NonNullable<Next['forecast']> }) {
  const at = (place: number) => (f.of > 1 ? ((place - 1) / (f.of - 1)) * 100 : 0);
  return (
    <>
      <Big value={f.from === f.to ? nth(f.from) : `${nth(f.from)} to ${nth(f.to)}`} />
      <div className="likely" aria-hidden="true"><i style={{ left: `${at(f.from)}%`, right: `${100 - at(f.to)}%`, background: SPORT_COLOR.ride }} /><b style={{ left: `${at(f.best)}%` }} /></div>
      <div className="likely-ends" aria-hidden="true"><span>1st</span><span>{nth(f.of)}</span></div>
      <p>Single best guess {nth(f.best)}, from {f.of} sign-ups. Read {f.read} on ZwiftRacing.app. The range is still being tested.</p>
    </>
  );
}

export function NextRace({ next }: { next: Next }) {
  const ranked = next.rewards.some((r) => r.place !== null);
  return (
    <Card title="Next race" note={<mark className="tag">{next.when}</mark>}>
      <div className="next-race">
        <div>
          <h3 className="next-name">{next.race.title}</h3>
          <p>{next.facts}</p>
          {next.fit && <><Big value={next.fit.score} unit="course fit" /><p>{next.fit.place}</p></>}
        </div>
        <div>
          <h3>What the course rewards{ranked ? ', and where you rank in your group' : ''}</h3>
          {next.rewards.length ? <ul className="rewards">{next.rewards.map((r) => (
            <li key={r.name}><b>{r.name}</b>{ranked && <b>{r.place ?? 'No rank'}</b>}<i aria-hidden="true"><em style={{ width: `${Math.min(100, r.share)}%`, background: FACTOR_COLOR[r.name] ?? SPORT_COLOR.other }} /></i><span>{r.share}% of the course</span></li>))}</ul>
            : <p>Course weights not known</p>}
        </div>
        <div>
          <h3>Likely finish</h3>
          {next.forecast ? <Likely f={next.forecast} /> : <p>{next.noForecast}</p>}
        </div>
      </div>
      {next.plan && <p className="next-plan"><strong>Plan:</strong> {next.plan}{/[.!?]$/.test(next.plan) ? '' : '.'}</p>}
    </Card>
  );
}
