import { useState } from 'react';
import { fitnessLine, formWord } from '../data/insights';
import { SPORTS, SPORT_NAME, lastDay, mean } from '../data/model';
import { longDay, shortDay } from '../lib/dates';
import { num, signed } from '../lib/format';
import { LIME, SPORT_COLOR } from '../theme';
import { Calendar } from '../ui/Calendar';
import { Choice } from '../ui/Choice';
import { Bars, Legend, LineChart } from '../ui/charts';
import { Big, Card, Orb, Rows } from '../ui/parts';
import { Grid, None, Title, type PageProps } from './common';

export function Fitness({ m, open }: PageProps) {
  const [span, setSpan] = useState(90);
  const [weeks, setWeeks] = useState(12);
  const now = lastDay(m);
  const days = m.days.slice(-span);
  const load = m.weeks.slice(-weeks);
  const last = m.weeks.at(-1);
  const before = m.weeks.at(-2);
  const ahead = m.plan.filter((p) => p.load);
  const used = SPORTS.filter((s) => load.some((w) => w.bySport[s] > 0));
  const average = mean(load.map((w) => w.total));
  const d = (v: number) => num(v, 1);

  return (
    <>
      <Title kicker="Fitness" line={fitnessLine(m)} />
      <Grid>
        <Orb span={12} height={330} label="Every session by date and load (TSS)" />
        <Card span={8} title="Fitness, fatigue and form" note={<Choice label="Chart range" value={span} set={setSpan} options={[[42, '6 weeks'], [90, '3 months'], [181, '6 months']]} />}>
          <LineChart label="Fitness, fatigue and form" height={230} at={(i) => shortDay(days[i]!.day, m.today)}
            ticks={days.length > 1 ? [[0, shortDay(days[0]!.day, m.today)], [0.5, shortDay(days[Math.floor(days.length / 2)]!.day, m.today)], [1, 'Today']] : undefined}
            lines={[
              { name: 'Fitness', color: LIME, values: days.map((x) => x.ctl), fill: true, width: 3, format: d },
              { name: 'Fatigue', color: SPORT_COLOR.ride, values: days.map((x) => x.atl), width: 1.8, format: d },
              { name: 'Form', color: '#ffb27a', values: days.map((x) => x.form), width: 1.8, format: (v) => signed(v) },
            ]} />
          <Legend items={[['Fitness', LIME], ['Fatigue', SPORT_COLOR.ride], ['Form', '#ffb27a']]} />
        </Card>
        <Card span={4} title="Form today" note={now ? longDay(now.day) : undefined}>
          {now?.form != null ? <><Big value={signed(now.form)} unit={formWord(now.form)} size={50} color={LIME} /><Rows items={[
            now.ctl !== null && ['Fitness', num(now.ctl, 1)], now.atl !== null && ['Fatigue', num(now.atl, 1)],
            now.ramp !== null && ['Fitness change, week', signed(now.ramp)],
            last && ['Load this week', `${num(last.total)} TSS`], before && ['Load last week', `${num(before.total)} TSS`],
            ahead.length > 0 && [`Planned to ${shortDay(ahead.at(-1)!.day, m.today)}`, `${num(ahead.reduce((t, p) => t + p.load!, 0))} TSS`],
          ]} /></> : <None>No fitness data yet.</None>}
        </Card>
        <Card span={6} title="Weekly load" note={<Choice label="Weeks shown" value={weeks} set={setWeeks} options={[[12, '12 weeks'], [26, '26'], [52, 'Year']]} />}>
          {load.length ? <><Bars height={170} color={LIME} label="Weekly training load" bars={load.map((w, i) => ({
            value: w.total, title: `Week of ${shortDay(w.start, m.today)}: ${num(w.total)} TSS`, parts: SPORTS.map((s) => ({ value: w.bySport[s], color: SPORT_COLOR[s] })),
            label: weeks === 12 ? <small>{i % 2 ? '' : shortDay(w.start)}</small> : undefined,
          }))} /><Legend items={used.map((s) => [SPORT_NAME[s], SPORT_COLOR[s]])} /><p className="foot">Average {num(average ?? 0)} TSS a week, highest {num(Math.max(...load.map((w) => w.total)))}.</p></> : <None>No weekly load yet.</None>}
        </Card>
        <Card span={6} title="Training calendar"><Calendar m={m} open={open} /></Card>
      </Grid>
    </>
  );
}
