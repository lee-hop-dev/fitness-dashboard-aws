import { formWord, inDays, readiness, todayLine } from '../data/insights';
import { lastDay, lastReading, nextRace, type Planned } from '../data/model';
import { addDays, daysBetween, longDay, shortDay, weekday } from '../lib/dates';
import { clock, duration, num, signed } from '../lib/format';
import { AMBER, LIME, RACE } from '../theme';
import { Bars } from '../ui/charts';
import { Big, Card, SessionRow, Stats } from '../ui/parts';
import { Grid, None, Title, planKey, type PageProps } from './common';

const size = (p: Planned) => (p.km ? `${num(p.km, p.km % 1 > 0.05 && p.km % 1 < 0.95 ? 1 : 0)} km` : p.secs ? duration(p.secs) : '');

export function Today({ m, open }: PageProps) {
  const ready = readiness(m);
  const now = lastDay(m);
  const today = m.plan.filter((p) => p.day === m.today && p.category !== 'NOTE');
  const main = today[0];
  const race = nextRace(m);
  const week = Array.from({ length: 7 }, (_, i) => {
    const day = addDays(m.today, i);
    const plans = m.plan.filter((p) => p.day === day && p.category !== 'NOTE');
    return { day, plans, load: plans.reduce((t, p) => t + (p.load ?? 0), 0), done: m.sessions.some((s) => s.day === day) };
  });
  const planned = week.reduce((t, d) => t + d.load, 0);
  const watch = (['hrv', 'sleep', 'rhr'] as const).map((k) => lastReading(m, k));
  const [hrv, sleep, rhr] = watch;
  const seen = watch.flatMap((r) => (r ? [r.day] : [])).sort().at(-1);
  const old = seen !== undefined && daysBetween(seen, m.today) > 1;

  return (
    <>
      <Title kicker={`Today, ${weekday(m.today)} ${longDay(m.today)}`} line={todayLine(m)} />
      <Grid>
        <Card span={5} title="Readiness" note={ready ? <mark className="tag">{ready.basis}</mark> : undefined} className="tall">
          {ready ? <div className="ready">
            <svg viewBox="0 0 200 200" role="img" aria-label={`Readiness ${ready.score} out of 100`}>
              <circle cx="100" cy="100" r="86" className="dial" pathLength="100" strokeDasharray="75 100" />
              <circle cx="100" cy="100" r="86" className="dial on" pathLength="100" strokeDasharray={`${ready.score * 0.75} 100`} />
              <text x="100" y="118">{ready.score}</text><text x="100" y="146" className="of">out of 100</text>
            </svg>
            <dl className="parts">{ready.parts.map((p) => <div key={p.name}><dt><i style={{ background: p.score === null ? '#ffffff44' : p.score >= 60 ? LIME : p.score >= 40 ? AMBER : RACE }} />{p.name}<small>{p.share}% of the score</small></dt><dd>{p.score ?? 'No data'}</dd></div>)}</dl>
          </div> : <None>Readiness needs fitness data. It arrives with the next sync.</None>}
        </Card>
        <Card span={4} title={today.length > 1 ? `Today, ${today.length} sessions` : 'Today'} note={main?.load ? `${Math.round(main.load)} TSS` : undefined}
          onMore={main && !main.rest ? () => open('plan', planKey(main)) : undefined} more="See the workout">
          {main ? <><Big value={size(main) || main.title} size={size(main) ? 46 : 30} /><p>{size(main) ? main.title : ''}{main.km && main.secs ? `, about ${duration(main.secs)}` : ''}{today.length > 1 ? `. Then ${today.slice(1).map((p) => p.title).join(', ')}.` : ''}</p></> : <None>Nothing planned.</None>}
        </Card>
        <Card span={3} title="Next race" note={race ? shortDay(race.day, m.today) : undefined} onMore={race ? () => open('plan', planKey(race)) : undefined} more="Race details">
          {race ? <><Big value={daysBetween(m.today, race.day)} unit={daysBetween(m.today, race.day) === 1 ? 'day' : 'days'} size={46} color={LIME} /><p>{race.title}{race.km && race.secs ? `, planned at ${clock(race.secs)}` : ''}</p></> : <None>No race in your calendar.</None>}
        </Card>
        <Card span={7} title="Next seven days" note={planned ? `${num(planned)} TSS planned` : undefined}>
          <Bars height={110} color="rgba(255,255,255,.5)" label="Planned load for the next seven days" bars={week.map((d) => ({
            value: d.load, top: d.load ? num(d.load) : '', color: d.plans.some((p) => p.race) ? LIME : undefined,
            title: `${weekday(d.day)} ${longDay(d.day)}: ${d.plans.map((p) => `${p.title}${p.load ? `, ${Math.round(p.load)} TSS` : ''}`).join(' and ') || 'nothing planned'}${d.done ? '. Session done' : ''}`,
            label: <><b>{weekday(d.day).slice(0, 3)}{d.done ? ' \u2713' : ''}</b><small>{d.plans[0] ? size(d.plans[0]) || d.plans[0].title : 'Free'}</small></>,
            onClick: d.plans[0] ? () => open('plan', planKey(d.plans[0]!)) : undefined,
          }))} />
        </Card>
        <Card span={5} title="Where you stand" note={now ? (now.form !== null ? formWord(now.form) : undefined) : undefined}>
          {now ? <Stats cols={3} items={[now.ctl !== null && [num(now.ctl, 1), 'Fitness'], now.atl !== null && [num(now.atl, 1), 'Fatigue'], now.form !== null && [signed(now.form), 'Form']]} /> : <None>No fitness data yet.</None>}
          <div className="split">
            <h3>{seen ? (old ? `Last watch readings, ${longDay(seen)}` : 'From your watch') : 'From your watch'}</h3>
            {seen ? <Stats cols={3} items={[hrv && [`${Math.round(hrv.value)} ms`, 'HRV'], sleep && [duration(sleep.value * 3600), 'Sleep'], rhr && [`${Math.round(rhr.value)}`, 'Resting HR']]} /> : <None>Nothing received yet.</None>}
          </div>
        </Card>
        <Card span={7} title="Latest sessions" onMore={() => open('sessions')} more="All sessions" className="last">
          {m.sessions.length ? m.sessions.slice(0, 5).map((s) => <SessionRow key={s.id} s={s} today={m.today} open={(id) => open('session', id)} />) : <None>No sessions yet.</None>}
        </Card>
      </Grid>
      {race && <p className="sr">{race.title} is {inDays(race.day, m.today)}.</p>}
    </>
  );
}
