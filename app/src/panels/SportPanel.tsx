import { useState } from 'react';
import { SPORT_NAME, curveAt, curveOf, lastDay, recent, total, weekly, type Curve, type Model, type Session, type Sport } from '../data/model';
import { against } from '../data/bests';
import { shortDay } from '../lib/dates';
import { clock, duration, effort, num, pace, signed, split500 } from '../lib/format';
import { PACE_CURVE, POWER_CURVE, atLeast } from '../lib/scales';
import { SPORT_COLOR } from '../theme';
import { BestGap, gapLine } from '../ui/BestGap';
import { Bars, LineChart } from '../ui/charts';
import { Choice } from '../ui/Choice';
import { Rows, SessionRow, Stats } from '../ui/parts';
import { Segments } from './SessionPanel';

type Open = (id: string) => void;
const RIDE_X = [1, 5, 15, 30, 60, 120, 300, 600, 1200, 1800, 3600, 7200, 10800];
const RUN_X = [400, 800, 1000, 1609, 3000, 5000, 10000, 15000, 21097, 42195];
const far = (m: number) => (m < 1000 ? `${m} m` : m === 1609 ? '1 mile' : m === 21097 ? 'Half marathon' : m === 42195 ? 'Marathon' : `${m / 1000} km`);

function CurveChart({ curves, run }: { curves: Curve[]; run: boolean }) {
  const ever = curveOf(curves, 'all');
  const now = curveOf(curves, '90d');
  const base = ever ?? now;
  if (!base) return <p className="quiet">No best efforts yet.</p>;
  const keep = base.x.map((x, i) => ({ x, i })).filter(({ x }) => x >= (run ? 200 : 1) && x <= (run ? 42300 : 14400));
  const lo = Math.log(keep[0]!.x);
  const hi = Math.log(keep.at(-1)!.x);
  const xs = keep.map(({ x }) => (Math.log(x) - lo) / (hi - lo));
  const y = (x: number, v: number) => (run ? v / (x / 1000) : v);
  const fmt = run ? (v: number) => `${clock(v)} /km` : (v: number) => `${Math.round(v)} W`;
  const nowAt = new Map(now?.x.map((x, i) => [x, now.y[i]!]));
  const marks = (run ? [400, 1000, 5000, 21097] : [1, 15, 60, 300, 1200, 3600]).filter((x) => x >= keep[0]!.x && x <= keep.at(-1)!.x);
  return <LineChart label={run ? 'Pace curve' : 'Power curve'} height={260} xs={xs} flip={run} axis={run ? PACE_CURVE : POWER_CURVE} at={(i) => (run ? far(Math.round(keep[i]!.x)) : effort(keep[i]!.x))}
    ticks={marks.map((x) => [(Math.log(x) - lo) / (hi - lo), run ? far(x).replace(' marathon', '') : effort(x)])}
    lines={[
      ...(ever ? [{ name: 'All time', color: '#ffffff99', width: 1.8, values: keep.map(({ x, i }) => y(x, ever.y[i]!)), format: fmt }] : []),
      ...(now ? [{ name: '90 days', color: run ? SPORT_COLOR.run : SPORT_COLOR.ride, fill: true, values: keep.map(({ x }) => { const v = nowAt.get(x); return v === undefined ? null : y(x, v); }), format: fmt }] : []),
    ]} />;
}

/** Time is held in seconds and marked in whole hours. */
function volumeAxis(key: 'km' | 'secs' | 'load', sport: Sport, v: number[]) {
  if (key === 'secs') return atLeast(v, 0, sport === 'ride' ? 18000 : 10800, 3600, (s) => `${s / 3600} h`);
  if (key === 'load') return atLeast(v, 0, sport === 'ride' ? 400 : 200, sport === 'ride' ? 100 : 50);
  return sport === 'ride' ? atLeast(v, 0, 200, 50) : atLeast(v, 0, 30, 10);
}

function Volume({ list, m, sport }: { list: Session[]; m: Model; sport: Sport }) {
  const [key, setKey] = useState<'km' | 'secs' | 'load'>(sport === 'gym' ? 'secs' : 'km');
  const w = weekly(list, m.today, 12, key);
  const text = (v: number) => (key === 'km' ? `${num(v)} km` : key === 'load' ? `${num(v)} TSS` : duration(v));
  return (
    <section><div className="row-head"><h3>Weekly volume, 12 weeks</h3><Choice label="Measure" value={key} set={setKey} options={sport === 'gym' ? [['secs', 'Time'], ['load', 'TSS']] : [['km', 'km'], ['secs', 'Time'], ['load', 'TSS']]} /></div>
      <Bars height={170} color={SPORT_COLOR[sport]} label="Weekly volume" axis={volumeAxis(key, sport, w.map((x) => x.value))} bars={w.map((x, i) => ({ value: x.value, title: `Week of ${shortDay(x.start, m.today)}: ${text(x.value)}`, label: <small>{i % 2 ? '' : shortDay(x.start)}</small> }))} />
    </section>
  );
}

function Recent({ list, m, open, name }: { list: Session[]; m: Model; open: Open; name: string }) {
  const [n, setN] = useState(8);
  return (
    <section><h3>Recent {name}</h3>
      {list.length ? list.slice(0, n).map((s) => <SessionRow key={s.id} s={s} today={m.today} open={open} />) : <p className="quiet">None recorded yet.</p>}
      {list.length > n && <button className="pill" onClick={() => setN(n + 20)}>Show more</button>}
    </section>
  );
}

function YearSoFar({ m, sport }: { m: Model; sport: Sport }) {
  const t = m.ytd[sport];
  return <section><h3>{m.year} so far</h3><Stats cols={4} items={[[num(t.count), 'Sessions'], t.km >= 5 && [num(t.km), 'km'], [num(t.hours, 1), 'Hours'], [num(t.load), 'TSS'], t.climb > 0 && [num(t.climb), 'm climbed']]} /></section>;
}

export function SportPanel({ id, m, open }: { id: string; m: Model; open: Open }) {
  const sport: Sport = id === 'run' ? 'run' : id === 'row' ? 'row' : 'ride';
  if (sport === 'row') return <RowGym m={m} open={open} />;
  const run = sport === 'run';
  const list = m.sessions.filter((s) => s.sport === sport);
  const r = recent(m, sport, 90);
  const now = lastDay(m);
  const curves = run ? m.pace : m.power;
  const ninety = curveOf(curves, '90d');
  const powered = r.filter((s) => s.watts !== null);
  const per = (v: number) => (r.length ? v / r.length : 0);
  const km = total(r, 'km');
  const secs = total(r, 'secs');
  const label = (x: number) => (run ? far(x).replace(' marathon', '') : effort(x));
  const best = against(m, sport as 'ride' | 'run', run ? RUN_X : RIDE_X);
  return (
    <article className="detail">
      <h2>{SPORT_NAME[sport]}</h2>
      <Stats cols={3} items={[
        !run && m.ftp !== null && [`${Math.round(m.ftp)} W`, 'FTP'], !run && m.eftp !== null && [`${Math.round(m.eftp)} W`, 'Estimated FTP'], !run && m.ftp !== null && m.weight !== null && [num(m.ftp / m.weight, 2), 'FTP W/kg'], !run && m.wPrime !== null && [`${num(m.wPrime / 1000, 1)} kJ`, 'W prime'],
        run && m.thresholdSpeed !== null && [`${pace(m.thresholdSpeed)} /km`, 'Threshold pace'],
        now?.ctl != null && [num(now.ctl, 1), 'Fitness, all sports'], now?.form != null && [signed(now.form), 'Form, all sports'],
      ]} />
      <section><h3>{run ? 'Pace curve' : 'Power curve'}</h3><CurveChart curves={curves} run={run} /></section>
      {best.length > 0 && <section><h3>How close to your best</h3><p>{gapLine(best, label)}</p>
        <BestGap rows={best} name={label} color={SPORT_COLOR[sport]} onOpen={open} known={(k) => m.sessions.some((s) => s.id === k)} show={(v) => (run ? clock(v) : `${num(v)} W`)} />
        {!run && m.weight !== null && <p className="foot">At {num(m.weight, 1)} kg, your 90-day best for 5 minutes is {num((curveAt(ninety, 300) ?? 0) / m.weight, 1)} W/kg and for 20 minutes {num((curveAt(ninety, 1200) ?? 0) / m.weight, 1)} W/kg.</p>}
      </section>}
      <section><h3>Last 90 days</h3>
        <Stats cols={4} items={[[num(r.length), run ? 'Runs' : 'Rides'], [`${num(km)}`, 'km'], [secs ? duration(secs) : '0', 'Time'], [num(total(r, 'load')), 'TSS'],
          r.length > 0 && [num(per(km), 1), 'km each'], r.length > 0 && [duration(per(secs)), 'Each'], r.length > 0 && [num(per(total(r, 'load'))), 'TSS each'],
          run ? km > 0 && [pace((km * 1000) / secs), 'Average /km'] : powered.length > 0 && [`${Math.round(powered.reduce((t, s) => t + s.watts! * (s.secs ?? 0), 0) / powered.reduce((t, s) => t + (s.secs ?? 0), 0))} W`, 'Average power']]} />
      </section>
      <Volume list={list} m={m} sport={sport} />
      <YearSoFar m={m} sport={sport} />
      <section><h3>Segment results</h3>{m.segments[sport].length ? <><p className="foot">{m.segments[sport][0]!.activity_name}{m.segments[sport][0]!.date ? `, ${shortDay(m.segments[sport][0]!.date!, m.today)}` : ''}</p><Segments list={m.segments[sport]} /></> : <p className="quiet">No personal or top-three results on your latest {run ? 'run' : 'ride'}.</p>}</section>
      <Recent list={list} m={m} open={open} name={run ? 'runs' : 'rides'} />
    </article>
  );
}

function RowGym({ m, open }: { m: Model; open: Open }) {
  const rows = m.sessions.filter((s) => s.sport === 'row');
  const gym = m.sessions.filter((s) => s.sport === 'gym');
  const other = m.sessions.filter((s) => s.sport === 'other' && s.secs !== null);
  const near = (metres: number, slack: number) => rows.filter((s) => s.km && s.secs && Math.abs(s.km * 1000 - metres) < slack).sort((a, b) => a.secs! / a.km! - b.secs! / b.km!)[0];
  const two = near(2000, 200);
  const five = near(5000, 250);
  const hour = rows.filter((s) => s.km && s.secs && Math.abs(s.secs - 3600) < 600).sort((a, b) => b.km! - a.km!)[0];
  const timed = [...rows].filter((s) => s.km && s.secs).slice(0, 40).reverse();
  const each = (s: Session) => split500((s.km! * 1000) / s.secs!);
  return (
    <article className="detail">
      <h2>Rowing and gym</h2>
      <section><h3>Rowing bests, last 13 months</h3>
        <Rows items={([['2 km', two && `${clock(two.secs!)}, ${each(two)} /500m`], ['5 km', five && `${clock(five.secs!)}, ${each(five)} /500m`], ['60 minutes', hour && `${num(hour.km!, 1)} km, ${each(hour)} /500m`]] as [string, string | undefined][]).map(([a, b]) => [a, b ?? 'Not rowed'])} />
        <p className="foot">Taken from whole sessions close to that length.</p>
      </section>
      {timed.length > 1 && <section><h3>Split for every row</h3><LineChart label="Row split" height={190} flip axis={atLeast(timed.map((s) => (s.secs! / (s.km! * 1000)) * 500), 105, 165, 15, clock)} at={(i) => shortDay(timed[i]!.day, m.today)} ticks={[[0, shortDay(timed[0]!.day, m.today)], [1, shortDay(timed.at(-1)!.day, m.today)]]} lines={[{ name: 'Split', unit: '/500m', color: SPORT_COLOR.row, values: timed.map((s) => (s.secs! / (s.km! * 1000)) * 500), format: clock }]} /></section>}
      <YearSoFar m={m} sport="row" />
      <Volume list={rows} m={m} sport="row" />
      <Recent list={rows} m={m} open={open} name="rows" />
      <hr />
      <h2>Gym and Hyrox</h2>
      <YearSoFar m={m} sport="gym" />
      <Volume list={gym} m={m} sport="gym" />
      <Recent list={gym} m={m} open={open} name="gym sessions" />
      {other.length > 0 && <Recent list={other} m={m} open={open} name="other sessions" />}
    </article>
  );
}
