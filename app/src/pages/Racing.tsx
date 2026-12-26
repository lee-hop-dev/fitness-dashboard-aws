import { raceLine } from '../data/insights';
import { useDetail } from '../data/useDetail';
import { daysBetween, longDay, shortDay } from '../lib/dates';
import { withoutRace } from '../data/model';
import { clock, duration, num, pace } from '../lib/format';
import { thin } from '../data/streams';
import { LIME, RACE } from '../theme';
import { LineChart } from '../ui/charts';
import { Big, Card, Orb, SessionRow, Stats } from '../ui/parts';
import { Stream } from '../ui/Stream';
import { Grid, None, Title, planKey, type PageProps } from './common';

export function Racing({ m, open, active }: PageProps & { active: boolean }) {
  const races = m.sessions.filter((s) => s.race);
  const last = races[0];
  const detail = useDetail(last?.id ?? null);
  const s = detail.status === 'ready' ? detail.detail.streams : undefined;
  const line = s?.watts?.length ? s.watts : s?.heartrate;
  const height = s?.fixed_altitude ?? s?.altitude;
  const coming = m.plan.filter((p) => p.race || p.category === 'NOTE');
  return (
    <>
      <Title kicker={`Racing${races.length ? `, since ${shortDay(races.at(-1)!.day, m.today)}` : ''}`} line={raceLine(m)} />
      <Grid>
        <Orb span={8} height={350} label="Every bike race by date and average power" />
        <Card span={4} title="Coming up" className="scroll">
          {coming.length ? coming.slice(0, 8).map((p, i) => { const d = daysBetween(m.today, p.day); return (
            <button key={planKey(p)} className="coming" onClick={() => open('plan', planKey(p))}>
              <Big value={d === 0 ? 'Today' : d} unit={d === 0 ? undefined : d === 1 ? 'day' : 'days'} size={i ? 30 : 46} color={p.race && i === 0 ? LIME : undefined} />
              <span><b>{p.title}</b>{longDay(p.day)}{p.priority ? `, ${p.priority} race` : p.category === 'NOTE' ? ', note' : ''}{p.km && p.secs ? `, planned at ${clock(p.secs)}` : ''}</span>
            </button>); }) : <None>No races or notes in your calendar.</None>}
        </Card>
        <Card span={7} title={last ? `Last race: ${withoutRace(last.name)}` : 'Last race'} note={last ? shortDay(last.day, m.today) : undefined} onMore={last ? () => open('session', last.id) : undefined} more="Full race detail">
          {last ? <>
            <Stats items={[last.watts !== null ? [`${Math.round(last.watts)} W`, 'Average'] : last.speed !== null && [`${pace(last.speed)} /km`, 'Pace'], last.np !== null ? [`${Math.round(last.np)} W`, 'Normalised'] : last.secs !== null && [duration(last.secs), 'Time'], last.hr !== null && [`${Math.round(last.hr)}`, 'Average bpm'], last.climb !== null && [`${num(last.climb)} m`, 'Climbed']]} />
            {line?.length ? <div className="over">
              {height?.length ? <LineChart label="Course height" height={150} lines={[{ name: 'Height', unit: 'm', color: '#ffffff66', fill: true, width: 1, values: thin(height, 200) }]} hover={null} onHover={() => undefined} /> : null}
              <LineChart label={s?.watts?.length ? 'Race power' : 'Race heart rate'} height={150} lines={[{ name: s?.watts?.length ? 'Power' : 'Heart rate', unit: s?.watts?.length ? 'W' : 'bpm', color: RACE, values: thin(line, 120) }]} />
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
