import type { ReactNode } from 'react';
import { sportLine } from '../data/insights';
import { against } from '../data/bests';
import { monthly, recent, total, type Sport } from '../data/model';
import { MONTHS, addDays, shortDay } from '../lib/dates';
import { clock, duration, effort, num, pace } from '../lib/format';
import { atLeast, fixed } from '../lib/scales';
import { RACE, SPORT_COLOR, colorOf } from '../theme';
import { BestGap, gapLine } from '../ui/BestGap';
import { Bars, Dots, Legend, type Dot } from '../ui/charts';
import { Card, Stats } from '../ui/parts';
import { Grid, None, Title, type PageProps } from './common';

const BPM: [number, number] = [90, 190];
const bpm = [100, 120, 140, 160, 180].map((v): [number, string] => [(v - BPM[0]) / (BPM[1] - BPM[0]), String(v)]);

export function RideRun({ m, open }: PageProps) {
  const dots = (sport: 'ride' | 'run'): Dot[] => m.sessions.flatMap((s) => (s.sport !== sport || s.hr === null || (sport === 'ride' ? s.watts === null : !s.speed) ? [] : [{
    id: s.id, x: s.hr, y: sport === 'ride' ? s.watts! : 1000 / s.speed!, color: colorOf(s), title: s.name, big: s.day > addDays(m.today, -90),
    text: `${shortDay(s.day, m.today)}, ${sport === 'ride' ? `${Math.round(s.watts!)} W` : `${pace(s.speed!)} /km`}, ${Math.round(s.hr)} bpm`,
  }]));
  const upto = +m.today.slice(5, 7);
  const block = (sport: Sport, name: string, extra: [ReactNode, string] | false, at: number[], label: (x: number) => string, show: (v: number) => string) => {
    const best = against(m, sport as 'ride' | 'run', at);
    const list = recent(m, sport, 90);
    const by = monthly(m, sport);
    return (
      <Card span={6} className="sport" onMore={() => open('sport', sport)} more={`More ${name.toLowerCase()}`}>
        <div className="sport-head"><i style={{ background: SPORT_COLOR[sport] }} /><h2>{name}</h2><span>Last 90 days</span></div>
        <Stats items={[[num(list.length), sport === 'ride' ? 'Rides' : 'Runs'], [num(total(list, 'km')), 'km'], [list.length ? duration(total(list, 'secs')) : '0', 'Time'], extra]} />
        <h3 className="sub">How close to your best</h3>
        {best.length ? <><p>{gapLine(best, label)}</p><BestGap rows={best} name={label} show={show} color={SPORT_COLOR[sport]} onOpen={(id) => open('session', id)} known={(id) => m.sessions.some((s) => s.id === id)} /></> : <None>No efforts yet.</None>}
        <h3 className="sub">Distance by month <small>km, {num(m.ytd[sport].km)} in {m.year}</small></h3>
        <Bars height={130} color={SPORT_COLOR[sport]} label={`${name} distance by month`} axis={sport === 'ride' ? atLeast(by, 0, 600, 100) : atLeast(by, 0, 100, 20)} bars={by.slice(0, upto).map((v, i) => ({ value: v, title: `${MONTHS[i]}: ${num(v)} km`, label: MONTHS[i]!.slice(0, 1) }))} />
      </Card>);
  };
  return (
    <>
      <Title kicker="Ride and run" line={sportLine(m)} />
      <Grid>
        {block('ride', 'Cycling', m.ftp !== null && [`${Math.round(m.ftp)} W`, 'FTP'], [5, 60, 300, 1200, 3600], (x) => effort(x), (v) => `${num(v)} W`)}
        {block('run', 'Running', m.thresholdSpeed !== null && [pace(m.thresholdSpeed), 'Threshold /km'], [400, 1000, 5000, 10000, 21097], (x) => (x < 1000 ? `${x} m` : x === 21097 ? 'Half' : `${x / 1000} km`), clock)}
        <Card span={6} title="Every ride: power for heart rate" note="Watts"><Dots label="Power against heart rate" height={300} x={BPM} y={fixed(50, 300, 50)} ticks={bpm} xTitle="Average heart rate, beats a minute" onOpen={(id) => open('session', id)} dots={dots('ride')} /><Legend items={[['Ride', SPORT_COLOR.ride], ['Race', RACE]]} /><p className="foot">Larger dots are the last 90 days. Higher and further left is fitter.</p></Card>
        <Card span={6} title="Every run: pace for heart rate" note="Min per km"><Dots label="Pace against heart rate" height={300} flip x={BPM} y={fixed(240, 480, 60, clock)} ticks={bpm} xTitle="Average heart rate, beats a minute" onOpen={(id) => open('session', id)} dots={dots('run')} /><p className="foot">Larger dots are the last 90 days. Higher and further left is fitter.</p></Card>
        <Card span={12} className="slim"><p>Rowing, gym and everything else</p><button className="pill" onClick={() => open('sport', 'row')}>Rowing and gym</button><button className="pill" onClick={() => open('sessions')}>All sessions</button></Card>
      </Grid>
    </>
  );
}
