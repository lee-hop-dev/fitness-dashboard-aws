import type { ReactNode } from 'react';
import { sportLine } from '../data/insights';
import { curveAt, monthly, recent, total, type Sport } from '../data/model';
import { MONTHS } from '../lib/dates';
import { clock, duration, num, pace } from '../lib/format';
import { SPORT_COLOR } from '../theme';
import { Bars } from '../ui/charts';
import { Card, Orb, Rows, Stats } from '../ui/parts';
import { Grid, None, Title, type PageProps } from './common';

export function RideRun({ m, open }: PageProps) {
  const now = m.power.find((c) => !c.allTime);
  const ever = m.power.find((c) => c.allTime);
  const paceNow = m.pace.find((c) => !c.allTime);
  const paceEver = m.pace.find((c) => c.allTime);
  const watts = (secs: number) => { const a = curveAt(now, secs); const b = curveAt(ever, secs); return a && b ? `${Math.round(a)} v ${Math.round(b)} W` : b ? `${Math.round(b)} W all time` : a ? `${Math.round(a)} W` : null; };
  const time = (metres: number) => { const a = curveAt(paceNow, metres); const b = curveAt(paceEver, metres); return a && b ? `${clock(a)} v ${clock(b)}` : b ? `${clock(b)} all time` : a ? clock(a) : null; };
  const rows = (r: [string, string | null][]) => r.filter((x): x is [string, string] => x[1] !== null);
  const upto = +m.today.slice(5, 7);
  const block = (sport: Sport, name: string, extra: [ReactNode, string] | false, best: [string, string][], title: string) => {
    const list = recent(m, sport, 90);
    const by = monthly(m, sport);
    return (
      <Card span={6} className="sport" onMore={() => open('sport', sport)} more={`More ${name.toLowerCase()}`}>
        <div className="sport-head"><i style={{ background: SPORT_COLOR[sport] }} /><h2>{name}</h2><span>Last 90 days</span></div>
        <Stats items={[[num(list.length), sport === 'ride' ? 'Rides' : 'Runs'], [num(total(list, 'km')), 'km'], [list.length ? duration(total(list, 'secs')) : '0', 'Time'], extra]} />
        <div className="halves">
          <div><h3>{title}</h3>{best.length ? <Rows items={best} /> : <None>No efforts yet.</None>}</div>
          <div><h3>Distance by month <small>{num(m.ytd[sport].km)} km in {m.year}</small></h3>
            <Bars height={86} color={SPORT_COLOR[sport]} label={`${name} distance by month`} bars={by.slice(0, upto).map((v, i) => ({ value: v, title: `${MONTHS[i]}: ${num(v)} km`, label: MONTHS[i]![0] }))} />
          </div>
        </div>
      </Card>);
  };
  return (
    <>
      <Title kicker="Ride and run" line={sportLine(m)} />
      <Grid>
        <Orb span={6} height={340} label="Every ride: heart rate against power" />
        {block('ride', 'Cycling', m.ftp !== null && [`${Math.round(m.ftp)} W`, 'FTP'], rows([['1 minute', watts(60)], ['5 minutes', watts(300)], ['20 minutes', watts(1200)]]), 'Best power, 90 days v all time')}
        <Orb span={6} height={340} label="Every run: heart rate against pace per km" />
        {block('run', 'Running', m.thresholdSpeed !== null && [pace(m.thresholdSpeed), 'Threshold /km'], rows([['1 km', time(1000)], ['5 km', time(5000)], ['10 km', time(10000)], ['Half', time(21097)]]), 'Best times, 90 days v all time')}
        <Card span={12} className="slim"><p>Rowing, gym and everything else</p><button className="pill" onClick={() => open('sport', 'row')}>Rowing and gym</button><button className="pill" onClick={() => open('sessions')}>All sessions</button></Card>
      </Grid>
    </>
  );
}
