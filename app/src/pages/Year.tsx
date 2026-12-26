import { yearLine } from '../data/insights';
import { SPORTS, SPORT_NAME } from '../data/model';
import { addDays, daysBetween, longDay, MONTHS, parseDay, weekStart } from '../lib/dates';
import { num, plural } from '../lib/format';
import { RACE, SPORT_COLOR } from '../theme';
import type { Filter } from '../stars/layouts';
import { Card, Orb, Rows, Stats } from '../ui/parts';
import { Grid, Title, type PageProps } from './common';

export function Year({ m, filter, setFilter }: PageProps & { filter: Filter; setFilter: (f: Filter) => void }) {
  const first = weekStart(addDays(m.today, -364));
  const load = new Map<string, { load: number; count: number }>();
  for (const s of m.sessions) { const d = load.get(s.day) ?? { load: 0, count: 0 }; d.load += s.load ?? 0; d.count++; load.set(s.day, d); }
  const cells = Array.from({ length: daysBetween(first, m.today) + 1 }, (_, i) => { const day = addDays(first, i); return { day, ...(load.get(day) ?? { load: 0, count: 0 }) }; });
  const active = cells.filter((c) => c.count).length;
  const level = (c: { load: number; count: number }) => (!c.count ? 0 : c.load < 25 ? 1 : c.load < 60 ? 2 : c.load < 100 ? 3 : 4);
  const months = cells.flatMap((c, i) => (c.day.endsWith('-01') ? [{ col: Math.floor(i / 7), name: MONTHS[parseDay(c.day).getMonth()]!.slice(0, 3) }] : []));
  const bare = m.sessions.filter((s) => s.bare).length;
  const chips: [Exclude<Filter, null>, string, string][] = [...SPORTS.map((s): [typeof s, string, string] => [s, SPORT_NAME[s], SPORT_COLOR[s]]), ['race', 'Races', RACE]];
  return (
    <>
      <Title kicker="Year" line={yearLine(m)} />
      <Grid>
        <Orb span={8} height={620} className="galaxy" />
        <div className="stack">
          <Card title={`${m.year} so far`}>
            <Stats cols={2} items={[[num(m.ytdAll.count), 'Sessions'], [num(m.ytdAll.load), 'TSS'], [num(m.ytdAll.km), 'km'], [num(m.ytdAll.climb), 'm climbed']]} />
          </Card>
          <Card title="By sport" note="km, hours, TSS">
            <Rows items={SPORTS.filter((s) => m.ytd[s].count).map((s) => { const t = m.ytd[s]; return [<><i className="dot" style={{ background: SPORT_COLOR[s] }} />{SPORT_NAME[s]}</>, t.hours ? `${t.km >= 5 ? `${num(t.km)} km, ` : ''}${num(t.hours)} h, ${num(t.load)}` : plural(t.count, 'session')]; })} />
          </Card>
          <Card title="Show only">
            <div className="chips">{chips.map(([k, name, c]) => <button key={k} aria-pressed={filter === k} onClick={() => setFilter(filter === k ? null : k)}><i style={{ background: c }} />{name}</button>)}</div>
            {bare > 0 && <p className="foot">{plural(bare, 'session')} came through Strava with no details, so {bare === 1 ? 'it sits' : 'they sit'} at the centre under Other.</p>}
          </Card>
        </div>
        <Card span={12} title="Every day of the last year" note={`${plural(active, 'active day')}`}>
          <div className="heat-wrap" data-noswipe ref={(e) => { if (e) e.scrollLeft = e.scrollWidth; }}>
            <div className="heat" role="img" aria-label={`${active} active days in the last year`}>
              {months.map((x) => <span key={x.col} style={{ gridColumn: x.col + 1, gridRow: 1 }}>{x.name}</span>)}
              {cells.map((c, i) => <i key={c.day} className={`h${level(c)}`} style={{ gridColumn: Math.floor(i / 7) + 1, gridRow: (i % 7) + 2 }} title={`${longDay(c.day)}: ${c.count ? `${plural(c.count, 'session')}, ${num(c.load)} TSS` : 'rest'}`} />)}
            </div>
          </div>
        </Card>
      </Grid>
    </>
  );
}
