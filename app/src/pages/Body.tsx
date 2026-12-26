import { useState } from 'react';
import { bodyLine, normal, readiness } from '../data/insights';
import { lastReading, readings } from '../data/model';
import { longDay, shortDay, weekday } from '../lib/dates';
import { duration, num, plural } from '../lib/format';
import { LIME, RACE, SPORT_COLOR } from '../theme';
import { Choice } from '../ui/Choice';
import { Bars, LineChart } from '../ui/charts';
import { Big, Card, Orb } from '../ui/parts';
import { Grid, None, Title, type PageProps } from './common';

export function Body({ m }: PageProps) {
  const [span, setSpan] = useState(42);
  const hrv = lastReading(m, 'hrv');
  const rhr = lastReading(m, 'rhr');
  const sleep = lastReading(m, 'sleep');
  const nights = readings(m, 'hrv').length;
  const seen = [hrv, rhr, sleep].flatMap((r) => (r ? [r] : [])).sort((a, b) => a.age - b.age)[0];
  const quiet = seen ? seen.age : null;
  // The chart ends at the last reading, so an old gap does not squash it
  const end = seen ? m.days.findIndex((d) => d.day === seen.day) + 1 : m.days.length;
  const days = m.days.slice(Math.max(0, end - span), end);
  const weekNights = readings(m, 'sleep').slice(-7);
  const usual = (k: 'hrv' | 'rhr' | 'sleep') => normal(m, k);
  const ticks = days.length > 1 ? ([[0, shortDay(days[0]!.day, m.today)], [1, shortDay(days.at(-1)!.day, m.today)]] as [number, string][]) : undefined;
  const at = (i: number) => shortDay(days[i]!.day, m.today);
  const card = (key: 'hrv' | 'rhr', title: string, unit: string, color: string, last: typeof hrv) => {
    const u = usual(key);
    return (
      <Card span={4} title={title} note={last ? shortDay(last.day, m.today) : undefined}>
        {last ? <><Big value={Math.round(last.value)} unit={unit} size={50} /><p>{u !== null && `Your six-month average is ${Math.round(u)}.`}</p>
          <LineChart label={title} height={130} at={at} ticks={ticks} lines={[{ name: title, unit, color, values: days.map((d) => d[key]) }]} band={u !== null && key === 'hrv' ? [u * 0.93, u * 1.07] : undefined} /></> : <None>No readings yet.</None>}
      </Card>);
  };
  return (
    <>
      <Title kicker="Body" line={bodyLine(m)} />
      <Grid>
        <Orb span={12} height={340} label={nights ? `${plural(nights, 'night')} of HRV. Green is at or above your average, amber is below.` : 'HRV readings will gather here.'} />
        <div className="wide-choice"><Choice label="Chart range" value={span} set={setSpan} options={[[42, '6 weeks'], [90, '3 months'], [181, '6 months']]} /></div>
        {card('hrv', 'HRV', 'ms', LIME, hrv)}
        {card('rhr', 'Resting heart rate', 'bpm', SPORT_COLOR.ride, rhr)}
        <Card span={4} title="Sleep" note={sleep ? shortDay(sleep.day, m.today) : undefined}>
          {sleep ? <><Big value={duration(sleep.value * 3600)} size={50} /><p>{usual('sleep') !== null && `Your six-month average is ${duration(usual('sleep')! * 3600)}.`}</p>
            <Bars height={104} color="rgba(255,255,255,.5)" label="Sleep, last seven readings" bars={weekNights.map((n, i) => ({ value: n.value, color: i === weekNights.length - 1 ? LIME : undefined, title: `${longDay(n.day)}: ${duration(n.value * 3600)}`, top: num(n.value, 1), label: weekday(n.day).slice(0, 1) }))} /></> : <None>No readings yet.</None>}
        </Card>
        <Card span={8} title="Sleep over time">
          <LineChart label="Sleep" height={130} at={at} ticks={ticks} min={0} lines={[{ name: 'Sleep', color: '#e3a9ff', fill: true, values: days.map((d) => d.sleep), format: (v) => duration(v * 3600) }]} />
        </Card>
        <Card span={4} title="Watch sync" className="last">
          {quiet === null ? <None>Nothing received in the last six months.</None> : quiet > 1
            ? <><Big value={quiet} unit="days silent" size={50} color={RACE} /><p>Readiness is {readiness(m)?.basis ?? 'waiting for data'}. HRV and sleep count again once your watch data arrives.</p></>
            : <><Big value="Up to date" size={36} color={LIME} /><p>Last reading {quiet === 0 ? 'today' : 'yesterday'}. Readiness is {readiness(m)?.basis}.</p></>}
        </Card>
      </Grid>
    </>
  );
}
