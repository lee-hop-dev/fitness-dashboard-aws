import { useState } from 'react';
import { fitnessLine, formWord } from '../data/insights';
import { SPORTS, SPORT_NAME, lastDay, mean } from '../data/model';
import { daysBetween, longDay, monthTicks, shortDay } from '../lib/dates';
import { num, signed } from '../lib/format';
import { atLeast, fixed } from '../lib/scales';
import { DOWN, LIME, RACE, SPORT_COLOR, UP, colorOf } from '../theme';
import { Calendar } from '../ui/Calendar';
import { Choice } from '../ui/Choice';
import { Bars, Dots, Legend, LineChart, Steps } from '../ui/charts';
import { Big, Card, Rows } from '../ui/parts';
import { Grid, None, Title, type PageProps } from './common';

export function Fitness({ m, open }: PageProps) {
  const [span, setSpan] = useState(90);
  const [weeks, setWeeks] = useState(12);
  const [hot, setHot] = useState<number | null>(null);
  const now = lastDay(m);
  const days = m.days.slice(-span);
  const hover = hot !== null && hot < days.length ? hot : null;
  const ramp = hover === null ? days.findLast((x) => x.ramp !== null)?.ramp ?? null : days[hover]!.ramp;
  const dates: [number, string][] | undefined = days.length > 1 ? [[0, shortDay(days[0]!.day, m.today)], [0.5, shortDay(days[Math.floor(days.length / 2)]!.day, m.today)], [1, 'Today']] : undefined;
  const load = m.weeks.slice(-weeks);
  const last = m.weeks.at(-1);
  const before = m.weeks.at(-2);
  const ahead = m.plan.filter((p) => p.load);
  const used = SPORTS.filter((s) => load.some((w) => w.bySport[s] > 0));
  const average = mean(load.map((w) => w.total));
  const first = -Math.max(30, ...m.sessions.map((s) => daysBetween(s.day, m.today)));
  const wide = innerWidth > 700;
  const d = (v: number) => num(v, 1);

  return (
    <>
      <Title kicker="Fitness" line={fitnessLine(m)} />
      <Grid>
        <Card span={8} title="Fitness, fatigue and form" note={<Choice label="Chart range" value={span} set={setSpan} options={[[42, '6 weeks'], [90, '3 months'], [181, '6 months']]} />}>
          <LineChart label="Fitness, fatigue and form" height={320} axis={atLeast(days.flatMap((x) => [x.ctl, x.atl, x.form]), -20, 60, 10)} at={(i) => shortDay(days[i]!.day, m.today)}
            ticks={dates} hover={hover} onHover={setHot}
            lines={[
              { name: 'Fitness', color: LIME, values: days.map((x) => x.ctl), fill: true, width: 3, format: d },
              { name: 'Fatigue', color: SPORT_COLOR.ride, values: days.map((x) => x.atl), width: 1.8, format: d },
              { name: 'Form', color: '#ffb27a', values: days.map((x) => x.form), width: 1.8, format: (v) => signed(v) },
            ]} />
          <Legend items={[['Fitness', LIME], ['Fatigue', SPORT_COLOR.ride], ['Form', '#ffb27a']]} />
          <h3 className="sub">Ramp rate <small>{ramp === null ? 'No reading' : <><b style={{ color: ramp < 0 ? DOWN : UP }}>{signed(ramp)}</b> a week{hover === null ? '' : `, ${shortDay(days[hover]!.day, m.today)}`}</>}</small></h3>
          <Steps label="Ramp rate, the change in fitness over a week" height={104} values={days.map((x) => x.ramp)} axis={atLeast(days.map((x) => x.ramp), -8, 8, 4)} up={UP} down={DOWN} ticks={dates} hover={hover} onHover={setHot} text={(v) => `${signed(v)} a week`} />
        </Card>
        <Card span={4} title="Form" note={now ? longDay(now.day) : undefined}>
          {now?.form != null ? <><Big value={signed(now.form)} unit={formWord(now.form)} size={50} color={LIME} /><Rows items={[
            now.ctl !== null && ['Fitness', num(now.ctl, 1)], now.atl !== null && ['Fatigue', num(now.atl, 1)],
            now.ramp !== null && ['Fitness change, week', signed(now.ramp)],
            last && ['Load this week', `${num(last.total)} TSS`], before && ['Load last week', `${num(before.total)} TSS`],
            ahead.length > 0 && [`Planned to ${shortDay(ahead.at(-1)!.day, m.today)}`, `${num(ahead.reduce((t, p) => t + p.load!, 0))} TSS`],
          ]} /></> : <None>No fitness data yet.</None>}
        </Card>
        <Card span={6} title="Weekly load, TSS" note={<Choice label="Weeks shown" value={weeks} set={setWeeks} options={[[12, '12 weeks'], [26, '26'], [52, 'Year']]} />}>
          {load.length ? <><Bars height={230} color={LIME} label="Weekly training load" axis={atLeast(load.map((w) => w.total), 0, 500, 100)} bars={load.map((w, i) => ({
            value: w.total, title: `Week of ${shortDay(w.start, m.today)}: ${num(w.total)} TSS`, parts: SPORTS.map((s) => ({ value: w.bySport[s], color: SPORT_COLOR[s] })),
            label: weeks === 12 ? <small>{i % 2 ? '' : shortDay(w.start)}</small> : undefined,
          }))} /><Legend items={used.map((s) => [SPORT_NAME[s], SPORT_COLOR[s]])} /><p className="foot">Average {num(average ?? 0)} TSS a week, highest {num(Math.max(...load.map((w) => w.total)))}.</p></> : <None>No weekly load yet.</None>}
        </Card>
        <Card span={6} title="Training calendar"><Calendar m={m} open={open} /></Card>
        <Card span={12} title="Every session by load" note="TSS"><Dots label="Load by date" height={280} x={[first, 0]} y={fixed(0, 160, 20)} ticks={monthTicks(m.today, -first, wide ? 1 : 3)} onOpen={(id) => open('session', id)}
          dots={m.sessions.flatMap((s) => (s.load === null ? [] : [{ id: s.id, x: -daysBetween(s.day, m.today), y: s.load, color: colorOf(s), title: s.name, text: `${shortDay(s.day, m.today)}, ${num(s.load)} TSS`, big: s.race }]))} /><Legend items={[...used.map((s) => [SPORT_NAME[s], SPORT_COLOR[s]] as [string, string]), ['Race', RACE]]} /></Card>
      </Grid>
    </>
  );
}
