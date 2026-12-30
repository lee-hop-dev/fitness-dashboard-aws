import { useDeferredValue, useMemo, useState } from 'react';
import { SPORTS, SPORT_NAME, type Model, type Planned, type Sport } from '../data/model';
import { MONTHS, daysBetween, longDay, weekday } from '../lib/dates';
import { clock, duration, num, pace, plural } from '../lib/format';
import { SKIES, skyFor } from '../lib/sky';
import { RACE, SPORT_COLOR } from '../theme';
import { Icon, Rows, SessionRow, Stats } from '../ui/parts';

export function AllSessions({ m, open }: { m: Model; open: (id: string) => void }) {
  const [text, setText] = useState('');
  const [only, setOnly] = useState<Sport | 'race' | null>(null);
  const q = useDeferredValue(text.trim().toLowerCase());
  const months = useMemo(() => {
    const out: { key: string; list: Model['sessions'] }[] = [];
    for (const s of m.sessions) {
      if (only && (only === 'race' ? !s.race : s.sport !== only)) continue;
      const key = s.day.slice(0, 7);
      if (q && !`${s.name} ${longDay(s.day)} ${s.day} ${SPORT_NAME[s.sport]}`.toLowerCase().includes(q)) continue;
      if (out.at(-1)?.key !== key) out.push({ key, list: [] });
      out.at(-1)!.list.push(s);
    }
    return out;
  }, [m, only, q]);
  const count = months.reduce((t, x) => t + x.list.length, 0);
  return (
    <article className="detail">
      <h2>All sessions</h2>
      <label className="search"><Icon name="search" /><input type="search" value={text} onChange={(e) => setText(e.target.value)} placeholder="Search by name or date" aria-label="Search sessions" /></label>
      <div className="chips">{SPORTS.map((s) => <button key={s} aria-pressed={only === s} onClick={() => setOnly(only === s ? null : s)}><i style={{ background: SPORT_COLOR[s] }} />{SPORT_NAME[s]}</button>)}<button aria-pressed={only === 'race'} onClick={() => setOnly(only === 'race' ? null : 'race')}><i style={{ background: RACE }} />Races</button></div>
      <p className="foot" aria-live="polite">{plural(count, 'session')}</p>
      {months.map((x) => <section key={x.key} className="month"><h3>{MONTHS[+x.key.slice(5) - 1]} {x.key.slice(0, 4)}</h3>{x.list.map((s) => <SessionRow key={s.id} s={s} today={m.today} open={open} />)}</section>)}
      {!count && <p className="quiet">Nothing matches. Try a shorter word.</p>}
    </article>
  );
}

export function PlanPanel({ p, m }: { p: Planned; m: Model }) {
  const d = daysBetween(m.today, p.day);
  return (
    <article className="detail">
      <p className="when"><i style={{ background: p.race ? RACE : SPORT_COLOR[p.sport] }} />{weekday(p.day)} {longDay(p.day)}, {d === 0 ? 'today' : d === 1 ? 'tomorrow' : `in ${d} days`}</p>
      <h2>{p.title}</h2>
      <Stats cols={3} items={[p.km !== null && [`${num(p.km, 1)} km`, 'Distance'], p.secs !== null && [p.race ? clock(p.secs) : duration(p.secs), p.race ? 'Planned time' : 'Time'], p.load !== null && [num(p.load), 'TSS'], p.sport === 'run' && p.km !== null && p.secs !== null && [`${pace((p.km * 1000) / p.secs)} /km`, 'Average pace'], p.intensity !== null && [num(p.intensity / 100, 2), 'Intensity'], p.priority !== null && [p.priority, 'Priority']]} />
      {p.notes ? <section><h3>The plan</h3><div className="notes">{p.notes}</div></section> : <p className="quiet">No notes on this one in Intervals.icu.</p>}
    </article>
  );
}

export function About({ m, more }: { m: Model; more: () => void }) {
  const when = m.generatedAt;
  return (
    <article className="detail">
      <h2>About Training OS</h2>
      <p>Everything here comes from your own Intervals.icu and Strava data, collected once a day. Anything missing is shown as missing.</p>
      <Rows items={[
        ['Last sync', when ? `${when.toLocaleDateString('en-GB', { day: 'numeric', month: 'long' })}, ${when.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}` : 'Unknown'],
        ['Sessions', num(m.sessions.length)], ['Days of fitness history', num(m.days.length)], ['Planned sessions and races', num(m.plan.length)], ['Version', __COMMIT__],
      ]} />
      <section><h3>How it works</h3><p>A scheduled job on AWS collects the data each morning and stores it as files. This page reads those files. Nothing else runs in between, which keeps it close to free.</p>
        <button className="more" onClick={more}>See the full architecture<Icon name="right" size={16} /></button></section>
      <section><h3>Credits</h3><p>Today’s photo is by {skyFor(m.today).by}. The background changes every second day, with photos from Unsplash by {SKIES.map((x) => x.by).join(', ')}. Maps from OpenStreetMap contributors. Type is Archivo.</p></section>
      <section><h3>Previous site</h3><p>The old pages are kept as a fallback, with a link back here on each one. <a href="classic/index.html">Open the previous site</a></p></section>
    </article>
  );
}
