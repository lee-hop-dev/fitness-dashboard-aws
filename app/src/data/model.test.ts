import { describe, expect, it } from 'vitest';
import { addDays, daysBetween, weekStart } from '../lib/dates';
import { clock, duration, nth, pace, signed } from '../lib/format';
import { bandsOf, bodyLine, fitnessLine, planText, raceLine, racePeaks, todayLine, raceCheck } from './insights';
import { atLeast, timeTicks } from '../lib/scales';
import { against } from './bests';
import { buildModel, curveAt, lastDay, lastReading, looksLikeRace, monthly, planTitle, toPlanned, toSession, weekly } from './model';
import { bestEfforts, bestTimes, thin } from './streams';
import type { RawDashboard, RawEvent } from './types';

// Invented figures for tests only. Nothing here reaches the app.
const TODAY = '2030-03-10';
const well = (ago: number, extra = {}) => ({ date: addDays(TODAY, -ago), ctl: 40, atl: 30, ...extra });
const make = (dash: RawDashboard = {}, events: RawEvent[] = []) => buildModel(dash, events, {}, TODAY);

describe('dates', () => {
  it('counts whole days across a clock change', () => expect(daysBetween('2030-03-30', '2030-04-01')).toBe(2));
  it('starts weeks on Monday', () => { expect(weekStart('2030-03-10')).toBe('2030-03-04'); expect(weekStart('2030-03-04')).toBe('2030-03-04'); });
});

describe('format', () => {
  it('formats times, pace and signs', () => {
    expect([clock(65), clock(3725), duration(5400), duration(7200), pace(4), signed(-2.34)]).toEqual(['1:05', '1:02:05', '1 h 30', '2 h', '4:10', '\u22122.3']);
  });
});

describe('places', () => {
  it('ends each one the right way', () => expect([1, 2, 3, 4, 11, 12, 13, 21, 22, 101, 111, 112, 123].map(nth)).toEqual(['1st', '2nd', '3rd', '4th', '11th', '12th', '13th', '21st', '22nd', '101st', '111th', '112th', '123rd']));
});

describe('sessions', () => {
  it('keeps missing numbers missing', () => {
    const s = toSession({ id: 1, start_date_local: '2030-03-01T07:30:00', source: 'STRAVA', distance: 0 })!;
    expect([s.km, s.watts, s.hr, s.load, s.name, s.sport, s.time]).toEqual([null, null, null, null, 'Strava session', 'other', '07:30']);
  });
  it('drops rows with no date or id', () => { expect(toSession({ id: 1 })).toBeNull(); expect(toSession({ start_date_local: '2030-01-01' })).toBeNull(); });
  it('leaves sweet spot out of the power zones', () => {
    expect(toSession({ id: 1, start_date: '2030-01-01', icu_zone_times: [{ id: 'Z1', secs: 5 }, { id: 'Z2', secs: 6 }, { id: 'SS', secs: 9 }] })!.powerZones).toEqual([5, 6]);
  });
  it('tells races from race-pace training', () => {
    expect(['Race: Ladder 12', 'Half Marathon Race', "Race Pace Practice K's", 'Bracelet run'].map(looksLikeRace)).toEqual([true, true, false, false]);
  });
});

describe('plan', () => {
  it('cleans plan codes from titles', () => expect(['[K1] W14 11km Long Run', 'Zwift: Hill Race'].map(planTitle)).toEqual(['11 km Long Run', 'Hill Race']));
  it('knows race priority and hides targets', () => {
    expect(toPlanned({ start_date_local: '2030-05-01T10:00:00', category: 'RACE_A', name: 'City Half' })).toMatchObject({ race: true, priority: 'A' });
    expect(toPlanned({ start_date_local: '2030-05-01', category: 'TARGET', name: 'Weekly' })).toBeNull();
  });
  it('drops days that have gone', () => expect(make({}, [{ start_date_local: '2030-03-09', category: 'WORKOUT', name: 'Old' }]).plan).toHaveLength(0));
});

describe('headlines', () => {
  it('say so when there is nothing to report', () => {
    const m = make();
    expect(todayLine(m)[1]).toBe('Nothing is planned today.');
    expect(fitnessLine(m)[0]).toBe('No fitness data yet.');
    expect(bodyLine(m)[0]).toBe('No watch readings yet.');
    expect(raceLine(m)).toEqual(['No races recorded yet.', 'Nothing on the race calendar.']);
  });
  it('name the peak and the next race', () => {
    const m = make({ wellness: { wellness: [well(30, { ctl: 55 }), well(0)] } }, [{ start_date_local: '2030-03-14', category: 'RACE_A', name: 'City Half' }]);
    expect(fitnessLine(m)).toEqual(['Fitness is 40.0,', 'down from 55.0 on 8 February.']);
    expect(raceLine(m)[1]).toBe('Next is City Half, on Thursday.');
  });
  it('date an old watch reading', () => {
    const m = make({ wellness: { wellness: [well(20, { hrv: 50 }), well(0)] } });
    expect(lastReading(m, 'hrv')).toEqual({ day: '2030-02-18', value: 50, age: 20 });
    expect(bodyLine(m)[0]).toBe('Your watch last sent HRV on 18 February.');
  });
});

describe('totals', () => {
  const m = make({ activities: { activities: [
    { id: 1, type: 'Ride', start_date_local: '2030-03-09T08:00:00', distance: 30000 },
    { id: 2, type: 'Ride', start_date_local: '2030-02-27T08:00:00', distance: 10000 },
  ] }, ytd: { year: '2030', ytd: { Ride: { count: 2, distance_m: 40000 }, Swim: { count: 1, distance_m: 1000 } } } });
  it('put sessions in the right week and month', () => {
    expect(weekly(m.sessions, TODAY, 2, 'km').map((w) => w.value)).toEqual([10, 30]);
    expect(monthly(m, 'ride').slice(0, 3)).toEqual([0, 10, 30]);
  });
  it('count every type in the year total', () => expect([m.ytdAll.count, m.ytdAll.km, m.ytd.other.count]).toEqual([3, 41, 1]));
});

describe('curves', () => {
  const m = make({ pace_curve: { list: [{ label: '90 days', distance: [1000, 5000, 10000, 21097], values: [240, 1300, 2000, 2000] }] } });
  it('never claim a distance that was not run', () => {
    expect(curveAt(m.pace[0], 5000)).toBe(1300);
    expect(curveAt(m.pace[0], 21097)).toBeNull();
  });
});

describe('streams', () => {
  it('thin by averaging and keep gaps', () => expect(thin([1, 3, null, null, 5, 7], 3)).toEqual([2, null, 6]));
  it('find the best effort but not across a pause', () => {
    expect(bestEfforts([1, 5, 5, 1], [0, 1, 2, 3], [2])).toEqual([{ x: 2, y: 5 }]);
    expect(bestEfforts([5, 5], [0, 60], [2])).toEqual([]);
  });
  it('find the fastest time over a distance', () => {
    expect(bestTimes([0, 100, 300, 400], [0, 30, 60, 90], [200, 900])).toEqual([{ x: 200, y: 30 }]);
  });
});

describe('today, before the planned session is done', () => {
  const day = (id: string, ctl: number, atl: number, ctlLoad: number) => ({ id, ctl, atl, ctlLoad });
  const wellness = { wellness: [day('2026-06-09', 30, 10, 0), day('2026-06-10', 32, 21, 80)] };
  it('leaves out the figures that count the plan as done', () => {
    const m = buildModel({ wellness }, [], {}, '2026-06-10');
    expect(lastDay(m)).toMatchObject({ day: '2026-06-09', form: 20 });
  });
  it('uses today once the session is recorded', () => {
    const m = buildModel({ wellness, activities: { activities: [{ id: 'i1', type: 'Run', start_date_local: '2026-06-10T08:00:00', moving_time: 3600, icu_training_load: 80 }] } }, [], {}, '2026-06-10');
    expect(lastDay(m)?.day).toBe('2026-06-10');
  });
});

describe('now against best ever', () => {
  const set = (label: string, values: number[]) => ({ label, secs: [60, 300], distance: [1000, 5000], values, activity_id: ['i1', 'i2'] });
  const m = make({ power_curve: { list: [set('90 days', [300, 200]), set('All time', [400, 250])], activities: { i1: { name: 'A', start_date_local: '2025-01-02T09:00:00' } } }, pace_curve: { list: [set('90 days', [300, 1600]), set('All time', [240, 1200])] } });
  it('gives power as a share of the best, with where it came from', () => {
    const [one] = against(m, 'ride', [60]);
    expect(one).toMatchObject({ share: 0.75, bestFrom: { name: 'A', day: '2025-01-02' } });
  });
  it('turns pace round, as a shorter time is better', () => { expect(against(m, 'run', [5000])[0]!.share).toBe(0.75); });
  it('has no 12 month figure when the file has no 12 month curve', () => { expect(against(m, 'ride', [60])[0]).toMatchObject({ year: null, yearShare: null, share: 0.75 }); });
  it('keeps the 90 day and 12 month curves apart, whatever order they come in', () => {
    const curve = (id: string, label: string, values: number[]) => ({ ...set(label, values), id });
    const both = make({ power_curve: { list: [curve('1y', '1 year', [360, 240]), curve('90d', '90 days', [300, 200]), curve('all', 'All time', [400, 250])] }, pace_curve: { list: [curve('all', 'All time', [240, 1200]), curve('1y', '1 year', [250, 1250]), curve('90d', '90 days', [300, 1600])] } });
    expect(against(both, 'ride', [60])[0]).toMatchObject({ now: 300, year: 360, best: 400, share: 0.75, yearShare: 0.9 });
    expect(against(both, 'run', [5000])[0]).toMatchObject({ now: 1600, year: 1250, best: 1200, share: 0.75, yearShare: 0.96 });
  });
  it('never takes a curve for some other stretch as one of its own', () => {
    const odd = make({ power_curve: { list: [{ ...set('42 days', [999, 999]), id: '42d' }, { ...set('All time', [400, 250]), id: 'all' }] } });
    expect(against(odd, 'ride', [60])[0]).toMatchObject({ now: null, year: null, best: 400 });
  });
});

describe('scales', () => {
  it('stays put when the data fits', () => { expect(atLeast([12, 180], 0, 200, 50).ticks).toEqual([0, 50, 100, 150, 200]); });
  it('grows by whole steps when it does not', () => { expect(atLeast([230], 0, 200, 50).ticks.at(-1)).toBe(250); });
  it('marks round times where the recording reached them', () => { expect(timeTicks([0, 300, 600, 900, 1200]).map((t) => t[1])).toEqual(['0', '5 min', '10 min', '15 min', '20 min']); });
});

it('compares the nearest length, not the first one close enough', () => {
  const list = [{ label: '90 days', secs: [59, 60, 61], values: [554, 548, 540] }, { label: 'All time', secs: [59, 60, 61], values: [573, 568, 560] }];
  expect(against(make({ power_curve: { list } }), 'ride', [60])[0]).toMatchObject({ now: 548, best: 568 });
});

describe('power in each race', () => {
  const race = (id: string, day: string, watts: number | null, type = 'VirtualRide', name = 'Race: Club') => ({ id, type, name, start_date_local: `${day}T18:00:00`, moving_time: 2400, icu_average_watts: watts });
  const activities = { activities: [race('i3', '2026-06-03', 240), race('i1', '2026-06-01', 230), race('i2', '2026-06-02', 250), race('i4', '2026-06-04', null), race('i5', '2026-06-05', 200, 'VirtualRide', 'Easy spin'), race('i6', '2026-06-06', 300, 'Run')] };
  // The lengths come in whatever order the file has them
  const ride_peaks = { secs: [5, 60, 300, 1200], watts: { i1: [900, 450, 300, 250], i2: [700, 400, 0], i5: [800, 400, 300, 250] } };
  it('lists bike races only, oldest first, longest effort first', () => {
    const list = racePeaks(make({ activities, ride_peaks }));
    expect(list.map((r) => r.race.id)).toEqual(['i1', 'i2', 'i3']);
    expect(list[0]!.tops).toEqual([230, 250, 300, 450, 900]);
  });
  it('leaves out a length the race was too short for, and keeps a race with only an average', () => {
    const [, short, bare] = racePeaks(make({ activities, ride_peaks }));
    expect(short!.tops).toEqual([250, null, null, 400, 700]);
    expect(bare!.tops).toEqual([240, null, null, null, null]);
    expect(racePeaks(make({ activities, ride_peaks: null })).every((r) => r.tops[0] !== null && r.tops[4] === null)).toBe(true);
  });
  it('ends each band at its real figure, never at a sum', () => {
    expect(bandsOf([230, 250, 300, 450, 900])).toEqual([[0, 230], [230, 250], [250, 300], [300, 450], [450, 900]]);
    expect(bandsOf([250, null, null, 400, 700])).toEqual([[0, 250], [250, 250], [250, 250], [250, 400], [400, 700]]);
  });
});

describe('a plan in short', () => {
  it('keeps every step and figure, one line a part, with the advice apart', () => {
    expect(planText('Warmup\n- Walk 200mtr 9:30/km Pace\n\nMain Set 2x\n- Run 1km 6:15/km Pace\n- Walk 100mtr\n\nKeep it easy. Stop if it hurts')).toEqual({
      text: 'Keep it easy. Stop if it hurts.', steps: ['Warmup: Walk 200mtr 9:30/km Pace', 'Main Set 2x: Run 1km 6:15/km Pace, Walk 100mtr'] });
  });
  it('reads a race note as text', () => {
    expect(planText('Club | Tuesday slot\n\nRoute to confirm.\nPredicted load 60.')).toEqual({ text: 'Club, Tuesday slot. Route to confirm. Predicted load 60.', steps: [] });
  });
  it('does not lose a remark written straight after the steps, or steps with no heading', () => {
    expect(planText('- Spin 10m\nLegs loose')).toEqual({ text: 'Legs loose.', steps: ['Spin 10m'] });
    expect(planText('')).toEqual({ text: '', steps: [] });
  });
});

it('checks the next run race against recent running', () => {
  const run = (day: string, km: number) => ({ id: day, type: 'Run', start_date_local: `${day}T08:00:00`, distance: km * 1000, moving_time: 3000 });
  const m = buildModel({ activities: { activities: [run('2026-06-01', 12), run('2026-03-01', 20)] } }, [{ id: 1, name: 'City Half', category: 'RACE_A', type: 'Run', distance: 20000, start_date_local: '2026-06-20T09:00:00' }], {}, '2026-06-10');
  const c = raceCheck(m)!;
  expect(c).toMatchObject({ days: 10, since: 9 });
  expect(c.checks.map((x) => x.have)).toEqual([12, 3, 1]);
});
