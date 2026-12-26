import { lazy, Suspense, useMemo, useState, type CSSProperties } from 'react';
import { curveIndex, type Model, type Session } from '../data/model';
import { peers } from '../data/bests';
import { bestEfforts, bestTimes, thin } from '../data/streams';
import type { Lap, RawDetail, Segment } from '../data/types';
import { useDetail } from '../data/useDetail';
import { longDay, weekday } from '../lib/dates';
import { clock, duration, effort, num, pace, signed, split500 } from '../lib/format';
import { PACE_CURVE, POWER_CURVE, TRACE, atLeast, heightAxis, timeTicks, type Axis } from '../lib/scales';
import { AMBER, LIME, RACE, SPORT_COLOR, ZONE_COLOR, colorOf } from '../theme';
import { Legend, LineChart, Rules, type Line } from '../ui/charts';
import { Choice } from '../ui/Choice';
import { Icon, Stats } from '../ui/parts';
import { RouteShape } from '../ui/RouteShape';

const RouteMap = lazy(() => import('../ui/RouteMap'));
const STEPS = 300;
const have = (v: number | null | undefined): v is number => typeof v === 'number' && Number.isFinite(v) && v !== 0;

const speedText = (s: Session['sport'], v: number) => (s === 'run' ? `${pace(v)} /km` : s === 'row' ? `${split500(v)} /500m` : `${num(v * 3.6, 1)} km/h`);

function Zones({ title, secs }: { title: string; secs: number[] }) {
  const top = Math.max(...secs);
  const all = secs.reduce((a, b) => a + b, 0);
  return (
    <section><h3>{title}</h3>
      <div className="zones">{secs.map((v, i) => <div key={i}><span>Z{i + 1}</span><i><b style={{ width: `${(v / top) * 100}%`, background: ZONE_COLOR[Math.min(i, 6)] }} /></i><em>{v < 60 ? `${Math.round(v)} s` : duration(v)}</em><small>{Math.round((v / all) * 100)}%</small></div>)}</div>
    </section>
  );
}

function Traces({ d, s, at, setAt }: { d: RawDetail; s: Session; at: number | null; setAt: (i: number | null) => void }) {
  const q = d.streams ?? {};
  const time = useMemo(() => thin(q.time ?? [], STEPS), [q]);
  const tracks = useMemo(() => {
    const t = (v: (number | null)[] | undefined) => (v?.some((x) => have(x)) ? thin(v, STEPS) : null);
    const out: { key: string; unit: string; line: Line; axis: Axis; flip?: boolean; sum: string; refs?: { value: number; label: string }[] }[] = [];
    const top = (v: (number | null)[] | undefined) => (v ?? []).reduce<number>((a, b) => Math.max(a, b ?? 0), 0);
    const ftp = d.icu_ftp && s.sport === 'ride' ? [{ value: d.icu_ftp, label: `FTP ${Math.round(d.icu_ftp)}` }] : undefined;
    const watts = t(q.watts);
    const hr = t(q.heartrate?.map((v) => (v ? v : null)));
    const speed = t(q.velocity_smooth);
    const cadence = t(q.cadence);
    // Intervals.icu corrects the height when a watch's sensor sticks
    const height = t(q.fixed_altitude) ?? t(q.altitude);
    if (watts) out.push({ key: 'Power', unit: 'watts', axis: TRACE.power(s.sport), refs: ftp, sum: `${s.watts ? `average ${Math.round(s.watts)}, ` : ''}highest ${Math.round(top(q.watts))}`, line: { name: 'Power', unit: 'W', color: AMBER, fill: true, width: 1.8, values: watts } });
    if (hr) out.push({ key: 'Heart rate', unit: 'bpm', axis: TRACE.heart(), sum: `${s.hr ? `average ${Math.round(s.hr)}, ` : ''}highest ${Math.round(top(q.heartrate))}`, line: { name: 'Heart rate', unit: 'bpm', color: RACE, width: 2, values: hr } });
    if (speed) {
      // Stopped moments would send pace to infinity, so they show as gaps
      const run = s.sport === 'run' || s.sport === 'row';
      out.push({ key: s.sport === 'run' ? 'Pace' : s.sport === 'row' ? 'Split' : 'Speed', unit: s.sport === 'run' ? 'min per km' : s.sport === 'row' ? 'min per 500 m' : 'km/h', flip: run, axis: s.sport === 'run' ? TRACE.pace() : s.sport === 'row' ? TRACE.split() : TRACE.speed(), sum: s.speed ? `average ${speedText(s.sport, s.speed).replace(/ .*/, '')}` : '', line: { name: s.sport === 'run' ? 'Pace' : s.sport === 'row' ? 'Split' : 'Speed', color: SPORT_COLOR.run, width: 1.8, values: speed.map((v) => (v === null ? null : s.sport === 'run' ? (v > 1 ? 1000 / v : null) : s.sport === 'row' ? (v > 1 ? 500 / v : null) : v * 3.6)), format: (v) => (s.sport === 'run' ? `${clock(v)} /km` : s.sport === 'row' ? `${clock(v)} /500m` : `${num(v, 1)} km/h`) } });
    }
    if (cadence) out.push({ key: 'Cadence', unit: s.sport === 'run' ? 'steps/min' : s.sport === 'row' ? 'strokes/min' : 'rpm', axis: TRACE.cadence(s.sport), sum: s.cadence ? `average ${Math.round(s.sport === 'run' && s.cadence < 120 ? s.cadence * 2 : s.cadence)}` : '', line: { name: 'Cadence', unit: s.sport === 'run' ? 'spm' : s.sport === 'row' ? 'strokes' : 'rpm', color: SPORT_COLOR.gym, width: 1.5, values: s.sport === 'run' ? cadence.map((v) => (v !== null && v < 120 ? v * 2 : v)) : cadence } });
    if (height) out.push({ key: 'Height', unit: 'metres', axis: heightAxis(height), sum: s.climb ? `${num(s.climb)} climbed` : '', line: { name: 'Height', unit: 'm', color: '#aab4cf', fill: true, width: 1.5, values: height } });
    return out;
  }, [q, s, d.icu_ftp]);
  if (!tracks.length) return null;
  const ticks = timeTicks(time, innerWidth < 700 ? 4 : 7);
  return (
    <section><h3>Second by second</h3>
      <div className="tracks">{tracks.map((t, i) => (
        <div key={t.key}><h4><span><strong>{t.key}</strong> {t.unit}</span><b>{at !== null && t.line.values[at] != null ? (t.line.format ? t.line.format(t.line.values[at]!) : `${Math.round(t.line.values[at]!)} ${t.line.unit}`) : t.sum}</b></h4>
          <LineChart label={t.key} height={i === 0 ? 210 : 132} lines={[t.line]} axis={t.axis} refs={t.refs} flip={t.flip} hover={at} onHover={setAt} ticks={ticks} /></div>))}</div>
      <p className="foot">{at !== null && time[at] !== null ? `At ${clock(time[at]!)}` : 'Move along any chart to read them together. Scales are the same for every session, so a peak past the top is cut off there and given in the heading.'}</p>
    </section>
  );
}

const LENGTHS = [1, 5, 15, 30, 60, 120, 300, 600, 1200, 1800, 3600, 5400, 7200];
const METRES = [200, 400, 800, 1000, 1609, 3000, 5000, 10000, 15000, 21097];
const far = (m: number) => (m < 1000 ? `${m} m` : m === 1609 ? '1 mile' : m === 21097 ? 'Half' : `${m / 1000} km`);

function Best({ d, s, m }: { d: RawDetail; s: Session; m: Model }) {
  const run = s.sport === 'run';
  const mine = useMemo(() => {
    const q = d.streams ?? {};
    if (run) return q.distance?.length && q.time ? bestTimes(q.distance, q.time, METRES).map((p) => ({ x: p.x, y: p.y / (p.x / 1000) })) : [];
    return q.watts?.some(have) ? bestEfforts(q.watts, q.time ?? [], LENGTHS) : [];
  }, [d, run]);
  if (mine.length < 3 || !(run || s.sport === 'ride')) return null;
  const curves = run ? m.pace : m.power;
  const refOf = (curve = curves.find((c) => !c.allTime)) => mine.map((p) => { const i = curveIndex(curve, p.x); return i < 0 ? null : run ? curve!.y[i]! / (p.x / 1000) : curve!.y[i]!; });
  const ref = refOf();
  const ever = curves.some((c) => c.allTime) ? refOf(curves.find((c) => c.allTime)) : [];
  const lo = Math.log(mine[0]!.x);
  const hi = Math.log(mine.at(-1)!.x);
  const xs = mine.map((p) => (Math.log(p.x) - lo) / (hi - lo));
  const name = (v: number) => (run ? far(v) : effort(v));
  const fmt = run ? (v: number) => `${clock(v)} /km` : (v: number) => `${Math.round(v)} W`;
  const lines: Line[] = [{ name: 'This session', color: LIME, fill: true, values: mine.map((p) => p.y), format: fmt }];
  if (ref.filter((v) => v !== null).length > 1) lines.unshift({ name: '90-day best', color: SPORT_COLOR.ride, width: 2, values: ref, format: fmt });
  if (ever.filter((v) => v !== null).length > 1) lines.unshift({ name: 'Best ever', color: '#ffffffaa', width: 1.6, values: ever, format: fmt });
  return (
    <section><h3>{run ? 'Best pace by distance' : 'Best power by length'} <small>{run ? 'min per km' : 'watts'}</small></h3>
      <LineChart label={run ? 'Best pace by distance' : 'Best power by length'} height={230} xs={xs} flip={run} axis={run ? PACE_CURVE : POWER_CURVE} lines={lines} at={(i) => name(mine[i]!.x)} ticks={mine.flatMap((p, i) => (i % (mine.length > 7 ? 3 : 2) === 0 ? [[xs[i]!, name(p.x)] as [number, string]] : []))} />
      <Legend items={lines.map((l) => [l.name, l.color] as [string, string]).reverse()} />
    </section>
  );
}

function Laps({ laps, sport }: { laps: Lap[]; sport: Session['sport'] }) {
  const [by, setBy] = useState<'table' | 'bars'>('bars');
  const run = sport === 'run' || sport === 'row';
  const key = run ? 'avg_speed' : laps.some((l) => have(l.avg_watts)) ? 'avg_watts' : 'avg_hr';
  const top = Math.max(...laps.map((l) => l[key] ?? 0));
  const speedAxis = sport === 'row' ? TRACE.split() : TRACE.pace();
  const axis = key === 'avg_speed' ? speedAxis : key === 'avg_watts' ? atLeast(laps.map((l) => l.avg_watts ?? null), 0, 400, 50) : TRACE.heart();
  const tall = (l: Lap) => {
    const v = l[key];
    if (!have(v)) return 0;
    const [lo, hi] = [axis.ticks[0]!, axis.ticks.at(-1)!];
    const f = ((key === 'avg_speed' ? (sport === 'row' ? 500 : 1000) / v : v) - lo) / (hi - lo);
    return Math.max(0, Math.min(1, key === 'avg_speed' ? 1 - f : f));
  };
  const col = (k: keyof Lap) => laps.some((l) => have(l[k] as number));
  const value = (l: Lap) => (!have(l[key]) ? 'No reading' : key === 'avg_speed' ? speedText(sport, l[key]!) : `${Math.round(l[key]!)} ${key === 'avg_watts' ? 'W' : 'bpm'}`);
  return (
    <section><div className="row-head"><h3>{laps.length} laps <small>{key === 'avg_watts' ? 'watts' : key === 'avg_hr' ? 'beats a minute' : sport === 'row' ? 'min per 500 m' : 'min per km'}</small></h3><Choice label="Show laps as" value={by} set={setBy} options={[['bars', 'Chart'], ['table', 'Table']]} /></div>
      {by === 'bars' && top > 0
        ? <div className="chart axed"><div className="plot" style={{ height: 180 }} data-noswipe><Rules axis={axis} flip={key === 'avg_speed'} />
            <div className="laps">{laps.map((l, i) => <div key={i} title={`Lap ${l.lap ?? i + 1}: ${value(l)}, ${clock(l.elapsed_s ?? 0)}`} style={{ flexGrow: Math.max(1, l.elapsed_s ?? 1) }}><i style={{ height: `${Math.max(1.5, tall(l) * 100)}%`, background: ZONE_COLOR[Math.max(0, Math.min(6, (l.zone ?? 2) - 1))] }} /></div>)}</div></div>
            <p className="axis-title">Wider bars are longer laps. Colour is the zone.</p></div>
        : <div className="scroll-x" data-noswipe><table><thead><tr><th>Lap</th><th>Time</th>{col('distance_m') && <th>Distance</th>}{run && col('avg_speed') && <th>{sport === 'row' ? 'Split' : 'Pace'}</th>}{col('avg_watts') && <th>Power</th>}{col('np_watts') && <th>Norm.</th>}{col('avg_hr') && <th>Heart</th>}{col('max_hr') && <th>Max</th>}{col('avg_cadence') && <th>Cadence</th>}</tr></thead>
          <tbody>{laps.map((l, i) => { const r = (v: number | null | undefined, u = '') => <td>{have(v) ? `${Math.round(v)}${u}` : ''}</td>; return (
            <tr key={i}><td>{l.label || (l.lap ?? i + 1)}</td><td>{l.elapsed_s ? clock(l.elapsed_s) : ''}</td>{col('distance_m') && <td>{have(l.distance_m) ? `${num(l.distance_m / 1000, 2)} km` : ''}</td>}{run && col('avg_speed') && <td>{have(l.avg_speed) ? speedText(sport, l.avg_speed) : ''}</td>}{col('avg_watts') && r(l.avg_watts, ' W')}{col('np_watts') && r(l.np_watts, ' W')}{col('avg_hr') && r(l.avg_hr)}{col('max_hr') && r(l.max_hr)}{col('avg_cadence') && r(l.avg_cadence)}</tr>); })}</tbody></table></div>}
    </section>
  );
}

/** This session among every other of its kind in the last year. */
function Standing({ s, m }: { s: Session; m: Model }) {
  const p = peers(m, s);
  if (!p) return null;
  const run = s.sport === 'run';
  const row = s.sport === 'row';
  const as = (v: number) => (run ? 1000 / v : row ? 500 / v : v);
  const all = p.values.map(as);
  const axis = run ? atLeast(all, 240, 420, 60, clock) : row ? atLeast(all, 105, 165, 15, clock) : p.unit === 'watts' ? atLeast(all, 50, 300, 50) : atLeast(all, 100, 180, 20);
  const [lo, hi] = [axis.ticks[0]!, axis.ticks.at(-1)!];
  const left = (v: number) => { const f = (as(v) - lo) / (hi - lo); return `${(run || row ? 1 - f : f) * 100}%`; };
  const nth = (k: number) => `${k}${k % 100 > 10 && k % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][k % 10] ?? 'th'}`;
  const what = p.unit === 'watts' ? 'average power' : p.unit === 'hr' ? 'average heart rate' : 'pace';
  return (
    <section><h3>Against your other {p.label} <small>{what}</small></h3>
      <p>{p.rank === 1 ? `${p.unit === 'hr' ? 'Highest' : 'Best'} ${what} of ${p.values.length} ${p.label}.` : `${nth(p.rank)} ${p.unit === 'hr' ? 'highest' : 'best'} of ${p.values.length} ${p.label}.`}</p>
      <div className="strip" role="img" aria-label={`Rank ${p.rank} of ${p.values.length} by ${what}`}>{p.values.map((v, i) => <i key={i} style={{ left: left(v) }} />)}<b style={{ left: left(p.mine), background: colorOf(s) }} /></div>
      <div className="ticks">{axis.ticks.map((t) => { const f = (t - lo) / (hi - lo); return <span key={t} style={{ left: `${(run || row ? 1 - f : f) * 100}%`, transform: 'translateX(-50%)' }}>{axis.text ? axis.text(t) : t}</span>; })}</div>
    </section>
  );
}

export function Segments({ list }: { list: Segment[] }) {
  return <ul className="segments">{list.map((g, i) => { const metres = g.distance_m ?? g.distance; const secs = g.elapsed_time_s ?? g.time; return (
    <li key={i}><b>{g.name}</b>{g.pr_rank ? <mark>{g.pr_rank === 1 ? 'Personal best' : `${g.pr_rank === 2 ? 'Second' : 'Third'} best`}</mark> : null}{g.kom_rank ? <mark>Overall #{g.kom_rank}</mark> : null}
      <span>{[metres ? `${num(metres / 1000, 2)} km` : '', secs ? clock(secs) : '', g.avg_power ? `${Math.round(g.avg_power)} W` : '', g.avg_hr ? `${Math.round(g.avg_hr)} bpm` : '', g.avg_grade ? `${num(g.avg_grade, 1)}% grade` : '', g.avg_cadence ? `cadence ${Math.round(g.avg_cadence)}` : ''].filter(Boolean).join(', ')}</span></li>); })}</ul>;
}

export function SessionPanel({ s, m }: { s: Session; m: Model }) {
  const state = useDetail(s.id);
  const [at, setAt] = useState<number | null>(null);
  const d = state.status === 'ready' ? state.detail : null;
  const route = useMemo(() => (d?.streams?.latlng ?? []).filter((p) => Array.isArray(p) && p.length === 2 && Number.isFinite(p[0]) && Number.isFinite(p[1])), [d]);
  const virtual = /virtual/i.test(s.type ?? '') || d?.source === 'ZWIFT';
  const color = colorOf(s);
  const f = at === null ? null : at / (STEPS - 1);
  const stopped = d?.elapsed_time && s.secs && d.elapsed_time - s.secs > 60 ? d.elapsed_time - s.secs : null;
  const paceZones = s.sport === 'run' ? s.paceZones : null;
  const strava = s.stravaId ?? (d?.strava_id ? String(d.strava_id) : null);
  const map = route.length > 1 && (virtual ? <RouteShape points={route} color={color} at={f} /> : <Suspense fallback={<div className="map" />}><RouteMap points={route} color={color} at={f} /></Suspense>);
  const lead: ([string, string] | false)[] = [
    s.sport === 'ride' && s.watts !== null && [`${Math.round(s.watts)} W`, 'Average power'],
    s.sport !== 'ride' && s.speed !== null && s.km !== null && [speedText(s.sport, s.speed), s.sport === 'run' ? 'Average pace' : s.sport === 'row' ? 'Average split' : 'Average speed'],
    s.secs !== null && [duration(s.secs), stopped ? `Moving, ${duration(stopped)} stopped` : 'Time'], s.km !== null && [`${num(s.km, s.km < 100 ? 1 : 0)} km`, 'Distance'], s.load !== null && [num(s.load), 'TSS'],
  ];
  return (
    <article className="detail session-view">
      <header className="hero" style={{ '--tone': color } as CSSProperties}>
        <div>
          <p className="when"><i style={{ background: color }} />{weekday(s.day)} {longDay(s.day)} {s.day.slice(0, 4)}{s.time && s.time !== '00:00' ? `, ${s.time}` : ''}</p>
          <h2>{s.name}</h2>
          <Stats cols={4} items={lead} />
          <Stats cols={4} items={[
            s.sport !== 'ride' && s.watts !== null && [`${Math.round(s.watts)} W`, 'Average power'], s.np !== null && [`${Math.round(s.np)} W`, 'Normalised'],
            s.sport === 'ride' && s.speed !== null && s.km !== null && [speedText(s.sport, s.speed), 'Average speed'],
            s.hr !== null && [`${Math.round(s.hr)}`, 'Average bpm'], s.maxHr !== null && [`${Math.round(s.maxHr)}`, 'Highest bpm'], have(s.climb) && [`${num(s.climb)} m`, 'Climbed'],
          ]} />
        </div>
        {map}
      </header>
      {s.bare && <p className="quiet">Strava shared only that this session happened, so there is nothing more to show here.</p>}
      {state.status === 'loading' && <p className="quiet">Loading the detail.</p>}
      {state.status === 'failed' && <p className="quiet">The detail could not be loaded. Check your connection and open it again.</p>}
      <div className="columns">
      <div>
      {d && <Traces d={d} s={s} at={at} setAt={setAt} />}
      {d?.laps && d.laps.length > 1 && <Laps laps={d.laps} sport={s.sport} />}
      </div><div>
      <Standing s={s} m={m} />
      {d && <Best d={d} s={s} m={m} />}
      {s.powerZones && <Zones title="Time in power zones" secs={s.powerZones} />}
      {s.hrZones && <Zones title="Time in heart rate zones" secs={s.hrZones} />}
      {paceZones && <Zones title="Time in pace zones" secs={paceZones} />}
      {d?.segments?.length ? <section><h3>Segments</h3><Segments list={d.segments} /></section> : null}
      <section>{!s.bare && <h3>More numbers</h3>}
        <Stats cols={3} items={[
          s.intensity !== null && [num(s.intensity / 100, 2), 'Intensity'], have(d?.icu_variability_index) && [num(d.icu_variability_index, 2), 'Variability'], have(d?.icu_efficiency_factor) && [num(d.icu_efficiency_factor, 2), 'Efficiency'],
          s.np !== null && have(d?.icu_weight) && [`${num(s.np / d.icu_weight, 2)}`, 'Normalised W/kg'], have(d?.icu_joules) && [`${num(d.icu_joules / 1000)} kJ`, 'Work'], s.calories !== null && [num(s.calories), 'Calories'],
          have(d?.decoupling) && [`${signed(d.decoupling)}%`, 'Heart rate drift'], have(d?.trimp) && [num(d.trimp), 'TRIMP'], have(d?.polarization_index) && [num(d.polarization_index, 2), 'Polarisation'],
          s.cadence !== null && [num(s.sport === 'run' && s.cadence < 120 ? s.cadence * 2 : s.cadence), 'Average cadence'], have(d?.average_stride) && s.sport === 'run' && [`${num(d.average_stride, 2)} m`, 'Stride'],
          have(d?.max_speed) && [speedText(s.sport, d.max_speed), s.sport === 'ride' ? 'Top speed' : 'Fastest'], have(d?.max_altitude) && [`${num(d.max_altitude)} m`, 'Highest point'], have(d?.total_elevation_loss) && [`${num(d.total_elevation_loss)} m`, 'Descended'],
          have(d?.icu_ftp) && s.sport === 'ride' && [`${Math.round(d.icu_ftp)} W`, 'FTP then'], have(d?.icu_w_prime) && s.sport === 'ride' && [`${num(d.icu_w_prime / 1000, 1)} kJ`, 'W prime'], have(d?.kudos_count) && [num(d.kudos_count), 'Kudos'],
        ]} />
        {state.status === 'none' && s.secs !== null && <p className="quiet">The daily sync has no second-by-second file for this session, so it has no map or charts.</p>}
        <p className="links">{d?.device_name && <span>Recorded on {d.device_name}</span>}{s.id.startsWith('i') && <a href={`https://intervals.icu/activities/${s.id}`} target="_blank" rel="noreferrer">Intervals.icu<Icon name="out" size={15} /></a>}{strava && <a href={`https://www.strava.com/activities/${strava}`} target="_blank" rel="noreferrer">Strava<Icon name="out" size={15} /></a>}</p>
      </section>
      </div></div>
    </article>
  );
}
