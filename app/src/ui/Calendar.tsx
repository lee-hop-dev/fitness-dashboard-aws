import { useState } from 'react';
import { type Model } from '../data/model';
import { MONTHS, addDays, isoDate, longDay, parseDay, weekStart, weekday } from '../lib/dates';
import { duration, num } from '../lib/format';
import { colorOf, SPORT_COLOR } from '../theme';
import type { PanelKind } from '../route';
import { planKey } from '../pages/common';
import { Icon, SessionRow } from './parts';

export function Calendar({ m, open }: { m: Model; open: (kind: PanelKind, id?: string) => void }) {
  const [month, setMonth] = useState(m.today.slice(0, 7));
  const [picked, setPicked] = useState(m.today);
  const first = `${month}-01`;
  const start = weekStart(first);
  const next = parseDay(first);
  next.setMonth(next.getMonth() + 1);
  const end = isoDate(next);
  const weeks: string[][] = [];
  // Latest week first, so today is near the top and not below the fold
  for (let d = start; d < end; d = addDays(d, 7)) weeks.unshift(Array.from({ length: 7 }, (_, i) => addDays(d, i)));
  const shift = (n: number) => { const d = parseDay(first); d.setMonth(d.getMonth() + n); setMonth(isoDate(d).slice(0, 7)); };
  const on = (d: string) => ({ done: m.sessions.filter((s) => s.day === d), plan: m.plan.filter((p) => p.day === d) });
  const now = on(picked);
  const oldest = m.sessions.at(-1)?.day.slice(0, 7) ?? month;
  const newest = m.plan.at(-1)?.day.slice(0, 7) ?? m.today.slice(0, 7);

  return (
    <div className="cal">
      <div className="cal-bar">
        <button className="round small" onClick={() => shift(-1)} disabled={month <= oldest} aria-label="Previous month"><Icon name="left" size={18} /></button>
        <b aria-live="polite">{MONTHS[parseDay(first).getMonth()]} {first.slice(0, 4)}</b>
        <button className="round small" onClick={() => shift(1)} disabled={month >= newest} aria-label="Next month"><Icon name="right" size={18} /></button>
      </div>
      <div className="cal-grid">
        {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => <span key={i} className="cal-head" aria-hidden="true">{d}</span>)}<span className="cal-head">TSS</span>
        {weeks.map((w) => (
          <div key={w[0]} className="cal-week">
            {w.map((d) => { const { done, plan } = on(d); return (
              <button key={d} className={`cal-day${d.slice(0, 7) === month ? '' : ' out'}${d === m.today ? ' now' : ''}${d === picked ? ' picked' : ''}`} onClick={() => setPicked(d)} aria-pressed={d === picked}
                aria-label={`${weekday(d)} ${longDay(d)}: ${done.length} done, ${plan.length} planned`}>
                {+d.slice(8)}<span>{done.slice(0, 4).map((s) => <i key={s.id} style={{ background: colorOf(s) }} />)}{!done.length && plan.slice(0, 3).map((p) => <i key={p.id} className="ring" style={{ borderColor: p.race ? '#c8f169' : SPORT_COLOR[p.sport] }} />)}</span>
              </button>); })}
            <span className="cal-load">{num(m.sessions.filter((s) => s.day >= w[0]! && s.day <= w[6]!).reduce((t, s) => t + (s.load ?? 0), 0))}</span>
          </div>))}
      </div>
      <div className="cal-list">
        <h3>{weekday(picked)} {longDay(picked)}</h3>
        {now.done.map((s) => <SessionRow key={s.id} s={s} today={m.today} open={(id) => open('session', id)} />)}
        {now.plan.map((p) => (
          <button key={p.id} className="session" onClick={() => open('plan', planKey(p))}>
            <i className="ring" style={{ borderColor: p.race ? '#c8f169' : SPORT_COLOR[p.sport] }} /><span className="session-name">{p.title}</span><span className="session-day">planned</span><b>{p.load ? `${Math.round(p.load)} TSS` : p.secs ? duration(p.secs) : ''}</b>
          </button>))}
        {!now.done.length && !now.plan.length && <p className="quiet">Nothing on this day.</p>}
      </div>
    </div>
  );
}
