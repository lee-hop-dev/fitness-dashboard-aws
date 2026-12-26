import { describe, expect, it } from 'vitest';
import { addDays, daysBetween, weekStart } from '../lib/dates';
import { clock, duration, pace, signed } from '../lib/format';
import { bodyLine, fitnessLine, raceLine, readiness, todayLine } from './insights';
import { buildModel, curveAt, lastReading, looksLikeRace, monthly, planTitle, toPlanned, toSession, weekly } from './model';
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
  it('cleans plan codes from titles', () => expect(planTitle('[K1] W14 11km Long Run')).toBe('11 km Long Run'));
  it('knows race priority and hides targets', () => {
    expect(toPlanned({ start_date_local: '2030-05-01T10:00:00', category: 'RACE_A', name: 'City Half' })).toMatchObject({ race: true, priority: 'A' });
    expect(toPlanned({ start_date_local: '2030-05-01', category: 'TARGET', name: 'Weekly' })).toBeNull();
  });
  it('drops days that have gone', () => expect(make({}, [{ start_date_local: '2030-03-09', category: 'WORKOUT', name: 'Old' }]).plan).toHaveLength(0));
});

describe('readiness', () => {
  it('has no score without fitness data', () => expect(readiness(make())).toBeNull());
  it('uses form alone when watch readings are old', () => {
    const m = make({ wellness: { wellness: [well(20, { hrv: 50, sleepSecs: 28800 }), well(0)] } });
    expect(readiness(m)).toEqual({ score: 70, basis: 'on form alone' });
  });
  it('adds sleep and HRV when they are fresh', () => {
    const m = make({ wellness: { wellness: [well(2, { hrv: 50, sleepSecs: 28800 }), well(1, { hrv: 60, sleepSecs: 28800 }), well(0)] } });
    expect(readiness(m)).toEqual({ score: 76, basis: 'from form, sleep and HRV' });
  });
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
