import { useState } from 'react';
import { bodyLine, normal } from '../data/insights';
import { lastReading, readings } from '../data/model';
import { longDay, shortDay, weekday } from '../lib/dates';
import { duration } from '../lib/format';
import { atLeast, fixed } from '../lib/scales';
import { LIME, RACE, SLEEP } from '../theme';
import { Choice } from '../ui/Choice';
import { Bars, Legend, LineChart } from '../ui/charts';
import { Big, Card } from '../ui/parts';
import { Grid, None, Title, type PageProps } from './common';

export function Body({ m }: PageProps) {
  const [span, setSpan] = useState(90);
  const hrv = lastReading(m, 'hrv');
  const rhr = lastReading(m, 'rhr');
  const sleep = lastReading(m, 'sleep');
  const seen = [hrv, rhr, sleep].flatMap((r) => (r ? [r] : [])).sort((a, b) => a.age - b.age)[0];
  // The chart ends at the last reading, so an old gap does not squash it
  const end = seen ? m.days.findIndex((d) => d.day === seen.day) + 1 : m.days.length;
  const days = m.days.slice(Math.max(0, end - span), end);
  const weekNights = readings(m, 'sleep').slice(-7);
  const usual = (k: 'hrv' | 'rhr' | 'sleep') => normal(m, k);
  const ticks = days.length > 1 ? ([[0, shortDay(days[0]!.day, m.today)], [1, shortDay(days.at(-1)!.day, m.today)]] as [number, string][]) : undefined;
  const at = (i: number) => shortDay(days[i]!.day, m.today);
  // Both scales share the lines across: 10 on the left is 2 hours on the right
  const scale = atLeast(days.flatMap((d) => [d.hrv, d.rhr]), 0, 80, 10);
  const card = (key: 'hrv' | 'rhr', title: string, unit: string, color: string, last: typeof hrv) => {
    const u = usual(key);
    return (
      <Card span={4} title={`${title}, ${unit}`} note={last ? shortDay(last.day, m.today) : undefined}>
        {last ? <><Big value={Math.round(last.value)} unit={unit} size={50} /><p>{u !== null && `Your six-month average is ${Math.round(u)}.`}</p>
          <LineChart label={title} height={230} axis={key === 'hrv' ? atLeast(days.map((d) => d.hrv), 30, 80, 10) : atLeast(days.map((d) => d.rhr), 40, 65, 5)} at={at} ticks={ticks} lines={[{ name: title, unit, color, values: days.map((d) => d[key]) }]} band={u !== null && key === 'hrv' ? [u * 0.93, u * 1.07] : undefined} /></> : <None>No readings yet.</None>}
      </Card>);
  };
  return (
    <>
      <Title kicker="Body" line={bodyLine(m)} />
      <Grid>
        <div className="wide-choice"><Choice label="Chart range" value={span} set={setSpan} options={[[42, '6 weeks'], [90, '3 months'], [181, '6 months']]} /></div>
        {card('hrv', 'HRV', 'ms', LIME, hrv)}
        {card('rhr', 'Resting heart rate', 'bpm', RACE, rhr)}
        <Card span={4} title="Sleep, hours" note={sleep ? shortDay(sleep.day, m.today) : undefined}>
          {sleep ? <><Big value={duration(sleep.value * 3600)} size={50} /><p>{usual('sleep') !== null && `Your six-month average is ${duration(usual('sleep')! * 3600)}.`}</p>
            <Bars height={230} axis={fixed(0, 10, 2)} color="rgba(255,255,255,.5)" label="Sleep, last seven readings" bars={weekNights.map((n, i) => ({ value: n.value, color: i === weekNights.length - 1 ? LIME : undefined, title: `${longDay(n.day)}: ${duration(n.value * 3600)}`, label: weekday(n.day).slice(0, 1) }))} /></> : <None>No readings yet.</None>}
        </Card>
        <Card span={5} title="Sleep over time, hours">
          <LineChart label="Sleep" height={250} at={at} ticks={ticks} axis={fixed(0, 10, 2)} lines={[{ name: 'Sleep', color: SLEEP, fill: true, values: days.map((d) => d.sleep), format: (v) => duration(v * 3600) }]} />
        </Card>
        <Card span={7} title="HRV, resting heart rate and sleep" className="last">
          <LineChart label="HRV, resting heart rate and sleep" height={250} at={at} ticks={ticks} axis={scale} lines={[
            { name: 'HRV', unit: 'ms', color: LIME, values: days.map((d) => d.hrv) }, { name: 'Resting heart rate', unit: 'bpm', color: RACE, values: days.map((d) => d.rhr) },
          ]} back={{ name: 'Sleep', color: SLEEP, values: days.map((d) => d.sleep), axis: { ticks: scale.ticks.map((t) => t / 5) }, format: (v) => duration(v * 3600) }} />
          <Legend items={[['HRV, ms', LIME], ['Resting heart rate, bpm', RACE], ['Sleep, hours, right-hand scale', SLEEP]]} />
        </Card>
      </Grid>
    </>
  );
}
