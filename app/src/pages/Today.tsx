import type { CSSProperties } from 'react';
import { coachNote, morningCall, overruled, type Level, type Verdict } from '../data/coach';
import { formWord, inDays, planText, todayLine } from '../data/insights';
import { lastDay, lastReading, nextRace, type Planned } from '../data/model';
import { addDays, daysBetween, longDay, shortDay, weekday } from '../lib/dates';
import { duration, num, plural, signed } from '../lib/format';
import { AMBER, LIME, RACE, SPORT_COLOR } from '../theme';
import { Bars } from '../ui/charts';
import { Big, Card, SessionRow, Stats } from '../ui/parts';
import { Grid, None, Title, planKey, type PageProps } from './common';

const size = (p: Planned) => (p.km ? `${num(p.km, p.km % 1 > 0.05 && p.km % 1 < 0.95 ? 1 : 0)} km` : p.secs ? duration(p.secs) : '');

const WORD: Record<Verdict, string> = { go: 'Go', trim: 'Trim', easy: 'Easy', rest: 'Rest', ask: 'No readings' };
const LEVEL: Record<Level, string> = { good: LIME, amber: AMBER, red: RACE, none: '#ffffff66' };

function Coach({ m, open }: PageProps) {
  const note = coachNote(m);
  const call = morningCall(m);
  const main = m.plan.find((p) => p.day === m.today && p.category !== 'NOTE');
  const done = m.sessions.filter((s) => s.day === m.today).length;
  const tone = { go: LIME, trim: AMBER, easy: AMBER, rest: RACE, ask: '#dbe3f8' }[call.verdict];
  const ready = note !== null && note !== 'unreadable';
  const instead = overruled(call.verdict, !!main && !main.rest);
  return (
    <div className="coach">
      {ready ? <header className="title note">
        <p>Coach’s note, {weekday(m.today)} {longDay(m.today)}</p>
        <h1><b>{instead ?? note.call}</b>{instead && ' This morning’s readings change the plan.'}</h1>
        {instead && <p className="why"><strong>Last night’s note:</strong> {note.call}</p>}
        {note.why.map((w, i) => <p key={i} className="why">{w}</p>)}
        {note.watch && <p className="why"><strong>Watch:</strong> {note.watch}</p>}
        {note.forecast && <p className="why"><strong>Forecast:</strong> {note.forecast}</p>}
        {note.written && <p className="by">Written {note.written}</p>}
      </header> : <Title kicker={`${weekday(m.today)} ${longDay(m.today)}`} line={todayLine(m)} />}
      <Card title="This morning’s call" note={<mark className="tag verdict" style={{ background: tone }}>{WORD[call.verdict]}</mark>} onMore={main && !main.rest ? () => open('plan', planKey(main)) : undefined} more="See the full workout">
        <Big value={call.title} size={28} />
        {call.text && <p>{call.text}</p>}
        {done > 0 && <p>{plural(done, 'session')} recorded today.</p>}
        <dl className="signals">{call.signals.map((s) => <div key={s.name}><dt><i style={{ background: LEVEL[s.level] }} />{s.name}</dt><dd>{s.text}{s.level === 'amber' || s.level === 'red' ? <span className="sr">, {s.level === 'red' ? 'well outside normal' : 'outside normal'}</span> : null}</dd></div>)}</dl>
        {call.waiting && <p className="foot">Last night’s readings aren’t in yet, so this may change.</p>}
      </Card>
    </div>
  );
}

interface Ahead { day: string; plans: Planned[]; done: boolean }
/** Every session in the week, written out: what the bars above only show on hover. */
function Ahead({ week, today, open }: { week: Ahead[]; today: string; open: PageProps['open'] }) {
  const free = week.filter((d) => !d.plans.length && !d.done).map((d) => (d.day === today ? 'today' : weekday(d.day)));
  const sessions = week.flatMap((d) => d.plans.map((p) => ({ p, done: d.done })));
  return (
    <div className="ahead">
      {sessions.length > 0 && <ul>{sessions.map(({ p, done }) => { const note = planText(p.notes); return (
        <li key={planKey(p)}>
          <div className="ahead-day"><b>{p.day === today ? 'Today' : weekday(p.day).slice(0, 3)}</b><span>{shortDay(p.day)}</span></div>
          <div className="ahead-what">
            <div className="ahead-name"><button onClick={() => open('plan', planKey(p))}><i style={{ background: p.race ? RACE : SPORT_COLOR[p.sport] }} />{p.title}</button>
            {p.race && <mark className="tag">Race</mark>}{done && p.day === today && <mark className="tag">Session done</mark>}</div>
            {note.text && <p>{note.text}</p>}
            {note.steps.length > 0 && <p className="ahead-steps">{note.steps.map((x, i) => <span key={i}>{x}</span>)}</p>}
          </div>
          <div className="ahead-load">{p.load !== null ? <b>{num(p.load)}<small> TSS</small></b> : <small>{p.rest ? 'Rest' : 'No TSS set'}</small>}{size(p) && <span>{size(p)}</span>}</div>
        </li>); })}</ul>}
      {free.length > 0 && <p className="foot">{sessions.length ? `Nothing planned ${new Intl.ListFormat('en-GB').format(free)}.` : 'Nothing planned in the next seven days.'}</p>}
    </div>
  );
}

export function Today({ m, open }: PageProps) {
  const now = lastDay(m);
  const race = nextRace(m);
  const races = m.plan.filter((p) => p.race).slice(0, 3);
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
      <Coach m={m} open={open} />
      <Grid>
        <Card span={7} className="last" title="Next seven days" note={planned ? `${num(planned)} TSS planned` : undefined}>
          <Bars height={110} color="rgba(255,255,255,.5)" label="Planned load for the next seven days" bars={week.map((d) => ({
            value: d.load, top: d.load ? num(d.load) : '', color: d.plans.some((p) => p.race) ? LIME : undefined,
            title: `${weekday(d.day)} ${longDay(d.day)}: ${d.plans.map((p) => `${p.title}${p.load ? `, ${Math.round(p.load)} TSS` : ''}`).join(' and ') || 'nothing planned'}${d.done ? '. Session done' : ''}`,
            label: <><b>{weekday(d.day).slice(0, 3)}{d.done ? ' \u2713' : ''}</b><small>{d.plans[0] ? size(d.plans[0]) || d.plans[0].title : 'Free'}</small></>,
            onClick: d.plans[0] ? () => open('plan', planKey(d.plans[0]!)) : undefined,
          }))} />
        <Ahead week={week} today={m.today} open={open} />
        </Card>
        <div className="stack" style={{ '--span': 5 } as CSSProperties}>
        <Card span={5} title="Next races">
          {races.length ? races.map((p) => <button key={planKey(p)} className="session" onClick={() => open('plan', planKey(p))}><i style={{ background: RACE }} /><span className="session-name">{p.title}</span><span className="session-day">{shortDay(p.day, m.today)}</span><b>{p.day === m.today ? 'Today' : plural(daysBetween(m.today, p.day), 'day')}</b></button>) : <None>No race in your calendar.</None>}
        </Card>
        <Card span={5} title="Where you stand" note={now ? (now.form !== null ? formWord(now.form) : undefined) : undefined}>
          {now ? <Stats cols={3} items={[now.ctl !== null && [num(now.ctl, 1), 'Fitness'], now.atl !== null && [num(now.atl, 1), 'Fatigue'], now.form !== null && [signed(now.form), 'Form']]} /> : <None>No fitness data yet.</None>}
          <div className="split">
            <h3>{seen ? (old ? `Last watch readings, ${longDay(seen)}` : 'From your watch') : 'From your watch'}</h3>
            {seen ? <Stats cols={3} items={[hrv && [`${Math.round(hrv.value)} ms`, 'HRV'], sleep && [duration(sleep.value * 3600), 'Sleep'], rhr && [`${Math.round(rhr.value)}`, 'Resting HR']]} /> : <None>Nothing received yet.</None>}
          </div>
        </Card>
        <Card span={5} title="Latest sessions" onMore={() => open('sessions')} more="All sessions">
          {m.sessions.length ? m.sessions.slice(0, 5).map((s) => <SessionRow key={s.id} s={s} today={m.today} open={(id) => open('session', id)} />) : <None>No sessions yet.</None>}
        </Card>
        </div>
      </Grid>
      {race && <p className="sr">{race.title} is {inDays(race.day, m.today)}.</p>}
    </>
  );
}
