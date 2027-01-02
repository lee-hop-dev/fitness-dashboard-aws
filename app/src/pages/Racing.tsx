import { useState } from 'react';
import { againstBest, fitOf, nextBikeRace, raceCheck, raceLine, racePeaks, raceResults, rangeCheck, resultLine } from '../data/insights';
import { useDetail } from '../data/useDetail';
import { daysBetween, longDay, shortDay } from '../lib/dates';
import { lastReading, withoutRace } from '../data/model';
import { clock, duration, nth, num, pace, plural } from '../lib/format';
import { thin } from '../data/streams';
import { TRACE, heightAxis, timeTicks } from '../lib/scales';
import { AMBER, COURSE, LIME, RACE } from '../theme';
import { Legend, LineChart } from '../ui/charts';
import { Choice } from '../ui/Choice';
import { ForecastResult, roomFor } from '../ui/ForecastResult';
import { NextRace } from '../ui/NextRace';
import { Big, Card, SessionRow, Stats } from '../ui/parts';
import { EFFORTS, RacePower } from '../ui/RacePower';
import { Stream } from '../ui/Stream';
import { Grid, None, Title, planKey, type PageProps } from './common';

export function Racing({ m, open, active }: PageProps & { active: boolean }) {
  const races = m.sessions.filter((s) => s.race);
  const next = nextBikeRace(m);
  const check = raceCheck(m);
  const silent = lastReading(m, 'rhr')?.age ?? 0;
  const last = races[0];
  const bars = racePeaks(m);
  const results = raceResults(m);
  const recent = results.slice(-roomFor());
  const range = rangeCheck(results);
  const outcome = last ? [resultLine(last), againstBest(m, last)] : [];
  const [shown, setShown] = useState(26);
  const [only, setOnly] = useState<number | null>(null);
  const detail = useDetail(last?.id ?? null);
  const s = detail.status === 'ready' ? detail.detail.streams : undefined;
  const line = s?.watts?.length ? s.watts : s?.heartrate;
  // Intervals.icu corrects the height when a sensor sticks, so that copy comes first
  const height = thin(s?.fixed_altitude ?? s?.altitude ?? [], 120);
  const course = height.some((v) => v !== null);
  const coming = m.plan.filter((p) => p.race || p.category === 'NOTE');
  return (
    <>
      <Title kicker={`Racing${races.length ? `, since ${shortDay(races.at(-1)!.day, m.today)}` : ''}`} line={raceLine(m)} />
      <Grid>
        {next && <NextRace next={next} />}
        <Card span={8} title={only === null ? 'Power in each race, watts' : `${EFFORTS[only]} power in each race, watts`} note={<Choice label="Races shown" value={shown} set={setShown} options={[[12, '12 races'], [26, '26'], [999, 'All']]} />}>
          {bars.length ? <><RacePower bars={bars.slice(-shown)} height={330} today={m.today} onOpen={(id) => open('session', id)} only={only} setOnly={setOnly} /><p className="foot">{only === null ? 'The top of each colour is your best for that length in the race. Tap a length to see it alone, or a bar to open the race.' : `Showing ${EFFORTS[only]} alone. Tap it again for the full range.`}</p></> : <None>No bike races recorded yet.</None>}
        </Card>
        <Card span={4} title="Coming up" className="scroll">
          {coming.length ? coming.slice(0, 8).map((p, i) => { const d = daysBetween(m.today, p.day); return (
            <button key={planKey(p)} className="coming" onClick={() => open('plan', planKey(p))}>
              <Big value={d === 0 ? 'Today' : d} unit={d === 0 ? undefined : d === 1 ? 'day' : 'days'} size={i ? 30 : 46} color={p.race && i === 0 ? LIME : undefined} />
              <span><b>{p.title}</b>{longDay(p.day)}{p.priority ? `, ${p.priority} race` : p.category === 'NOTE' ? ', note' : ''}{p.card?.rated === false ? ', not rated' : ''}{p.km && p.secs ? `, planned at ${clock(p.secs)}` : ''}</span>
              {p.race && p.sport === 'ride' && (p.km === null ? <em>Route to confirm</em> : fitOf(p) !== null && <em><b>{fitOf(p)}</b> fit</em>)}
            </button>); }) : <None>No races or notes in your calendar.</None>}
        </Card>
        {recent.length > 0 && <Card span={12} title="Forecast against result" note={`${recent.length < results.length ? `Last ${recent.length} of ` : ''}${plural(results.length, 'rated race')}${recent.length < results.length ? '' : ` since ${shortDay(results[0]!.race.day, m.today)}`}`}>
          <ForecastResult results={recent} height={250} today={m.today} onOpen={(id) => open('session', id)} />
          <p className="foot">{range.logged < 10 ? `Range check: ${range.logged} of 10 races logged${range.logged ? `, ${range.inside} inside the likely range` : ''}. The range stays on this page if at least 7 of the first 10 land inside it.` : `Range check: ${range.inside} of the first 10 results landed inside the likely range. It needed at least 7.`}</p>
        </Card>}
        {check && <Card span={12} title={`Ready for ${check.race.title}?`} note={<mark className="tag">{check.days === 0 ? 'Today' : `${check.days} days`}</mark>}>
          <div className="checks">{check.checks.map((c) => <div key={c.name}><span>{c.name}</span><b>{c.text}</b>{c.need !== null && <i><em style={{ width: `${Math.min(100, (c.have / c.need) * 100)}%`, background: c.have / c.need >= 0.7 ? LIME : c.have / c.need >= 0.4 ? AMBER : RACE }} /></i>}</div>)}</div>
          {check.since !== null && check.since > 14 && <p>Your last recorded run was {check.since} days ago.{silent > 3 ? ` Your watch has also sent nothing for ${silent} days, so check that runs are syncing.` : ''}</p>}
        </Card>}
        <Card span={7} className={last?.result ? 'finished' : ''} title={last ? `Last race: ${withoutRace(last.name)}` : 'Last race'} note={last ? shortDay(last.day, m.today) : undefined} onMore={last ? () => open('session', last.id) : undefined} more="Full race detail">
          {last ? <>
            <Stats items={[last.watts !== null ? [`${Math.round(last.watts)} W`, 'Average'] : last.speed !== null && [`${pace(last.speed)} /km`, 'Pace'], last.np !== null ? [`${Math.round(last.np)} W`, 'Normalised'] : last.secs !== null && [duration(last.secs), 'Time'], last.hr !== null && [`${Math.round(last.hr)}`, 'Average bpm'], last.result ? [`${nth(last.result.finished)} of ${last.result.of}`, 'Finished'] : last.climb !== null && [`${num(last.climb)} m`, 'Climbed']]} />
            {outcome.some(Boolean) && <p className="outcome">{outcome[0] && <strong>{outcome[0]} </strong>}{outcome[1]}</p>}
            {line?.length ? <div className="room"><LineChart label={s?.watts?.length ? 'Race power' : 'Race heart rate'} height={250} axis={s?.watts?.length ? TRACE.power('ride') : TRACE.heart()} ticks={timeTicks(thin(s?.time ?? [], 120), innerWidth < 700 ? 4 : 7)} lines={[{ name: s?.watts?.length ? 'Power' : 'Heart rate', unit: s?.watts?.length ? 'W' : 'bpm', color: RACE, fill: true, values: thin(line, 120) }]}
              at={(i) => clock(thin(s?.time ?? [], 120)[i] ?? 0)} back={course ? { as: 'area', share: 0.4, name: 'Height', color: COURSE, values: height, axis: heightAxis(height), format: (v) => `${num(v)} m` } : undefined} />
              <Legend items={[[s?.watts?.length ? 'Power, W' : 'Heart rate, bpm', RACE], ...(course ? [['Course height, m, right-hand scale', COURSE] as [string, string]] : [])]} />
            </div> : <None>{detail.status === 'loading' ? 'Loading the race.' : 'No second-by-second detail for this race.'}</None>}
          </> : <None>No races recorded yet.</None>}
        </Card>
        <Card span={5} title="Recent races" className="last">
          {races.length ? races.slice(0, 6).map((r) => <SessionRow key={r.id} s={{ ...r, name: withoutRace(r.name) }} today={m.today} open={(id) => open('session', id)} />) : <None>No races recorded yet.</None>}
        </Card>
        <Card span={12} title="Race stream"><Stream active={active} today={m.today} /></Card>
      </Grid>
    </>
  );
}
