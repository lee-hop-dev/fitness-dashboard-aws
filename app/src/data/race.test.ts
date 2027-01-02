import { describe, expect, it } from 'vitest';
import { againstBest, nextBikeRace, planText, rangeCheck, resultLine, raceResults } from './insights';
import { buildModel, toPlanned, toSession } from './model';
import { readRaceLines, readResult } from './race';
import type { RawActivity, RawEvent } from './types';

// Invented figures for tests only. Nothing here reaches the app.
const WORDS = 'Zwift | Hill Race | Course: Long Loop | 30 km | Hilly\n\nEstimate: about 50 min, load about 75.';
const LINES = [
  'FIT: 540', 'RATED: yes', 'WEIGHTS: Endurance 60, Time trial 30, Sprint 10', 'RANKS: Endurance 20, Sprint 4, of 50',
  'FORECAST: 8 to 15 of 50, best guess 11, read 9 Mar 21:20', 'PLAN: sit in, then go on the last climb', 'COURSE: Long Loop, Hill Island, hilly',
].join('\n');
const race = (description: string | null, extra = {}) => toPlanned({ id: 1, category: 'RACE_C', type: 'VirtualRide', name: 'Hill Race', start_date_local: '2030-03-10T19:00:00', description, ...extra })!;

describe('the labelled lines in a race entry', () => {
  it('reads every line', () => {
    expect(readRaceLines(LINES).card).toEqual({
      fit: 540, rated: true, plan: 'sit in, then go on the last climb', course: 'Long Loop, Hill Island, hilly',
      weights: [{ name: 'Endurance', share: 60 }, { name: 'Time trial', share: 30 }, { name: 'Sprint', share: 10 }],
      ranks: { of: 50, places: [{ name: 'Endurance', place: 20 }, { name: 'Sprint', place: 4 }] },
      forecast: { from: 8, to: 15, of: 50, best: 11, read: '9 Mar 21:20' },
    });
  });
  it('keeps them out of the plan text', () => {
    expect(readRaceLines(`${WORDS}\n\n${LINES}`).rest).toBe(WORDS);
    expect(planText(race(`${LINES}\n\n${WORDS}`).notes).text).toBe('Zwift, Hill Race, Course: Long Loop, 30 km, Hilly. Estimate: about 50 min, load about 75.');
  });
  it('leaves an entry without them exactly as it was', () => {
    expect(race(WORDS)).toMatchObject({ card: null, notes: WORDS });
    expect(race(null)).toMatchObject({ card: null, notes: '' });
  });
  it('does not take ordinary words for a label', () => {
    expect(readRaceLines('Plan: ride hard\nForecast: rain').card).toBeNull();
    expect(readRaceLines('WARMUP: 10 minutes').rest).toBe('WARMUP: 10 minutes');
  });
  it('leaves a line it cannot read in the text, so the mistake shows', () => {
    const r = readRaceLines('FIT: soon\nRATED: yes\nFORECAST: 15 to 8 of 50, best guess 11, read 9 Mar');
    expect(r.card).toMatchObject({ fit: null, rated: true, forecast: null });
    expect(r.rest).toBe('FIT: soon\nFORECAST: 15 to 8 of 50, best guess 11, read 9 Mar');
  });
  it('reads them on races only', () => {
    expect(race(LINES, { category: 'NOTE', name: 'Kit list' })).toMatchObject({ card: null, notes: LINES });
  });
});

describe('what a race entry can lack', () => {
  const card = (...drop: string[]) => readRaceLines(LINES.split('\n').filter((l) => !drop.some((d) => l.startsWith(d))).join('\n')).card;
  it('no forecast read', () => expect(card('FORECAST', 'RANKS')).toMatchObject({ fit: 540, rated: true, forecast: null, ranks: null }));
  it('a race that is not rated', () => expect(readRaceLines('FIT: 505\nRATED: no').card).toMatchObject({ fit: 505, rated: false, forecast: null }));
  it('no course yet', () => expect(readRaceLines('RATED: yes').card).toMatchObject({ fit: null, weights: [] }));
  it('a course with no weights', () => expect(card('FIT', 'WEIGHTS')).toMatchObject({ fit: null, weights: [] }));
  it('nothing said about rating', () => expect(card('RATED')).toMatchObject({ rated: null }));
});

describe('the next race card', () => {
  const TODAY = '2030-03-10';
  const without = (...drop: string[]) => LINES.split('\n').filter((l) => !drop.some((d) => l.startsWith(d))).join('\n');
  const event = (description: string, extra: RawEvent = {}): RawEvent => ({ id: 1, category: 'RACE_C', type: 'VirtualRide', name: 'Zwift: Hill Race', start_date_local: '2030-03-10T19:00:00', distance: 30000, moving_time: 3000, description, ...extra });
  const next = (events: RawEvent[], rides: RawActivity[] = []) => nextBikeRace(buildModel({ activities: { activities: rides } }, events, {}, TODAY));

  it('shows everything when the coach has written everything', () => {
    expect(next([event(LINES)])).toMatchObject({
      race: { title: 'Hill Race' }, when: 'Today, 19:00', facts: 'Long Loop, Hill Island, hilly. 30 km, about 50 min.',
      fit: { score: 540, place: 'The only upcoming course with a fit score.' },
      rewards: [{ name: 'Endurance', share: 60, place: '20th of 50' }, { name: 'Time trial', share: 30, place: null }, { name: 'Sprint', share: 10, place: '4th' }],
      forecast: { from: 8, to: 15, of: 50, best: 11, read: '9 Mar 21:20' }, noForecast: null, plan: 'sit in, then go on the last climb',
    });
  });
  it('gives the size of the group with the first rank there is', () => {
    expect(next([event(LINES.replace('RANKS: Endurance 20, Sprint 4', 'RANKS: Sprint 4'))])!.rewards.map((r) => r.place)).toEqual([null, null, '4th of 50']);
  });
  it('forecast not read: keeps the fit and weights', () => {
    for (const text of [without('FORECAST'), without('FORECAST', 'RATED')]) {
      expect(next([event(text)])).toMatchObject({ fit: { score: 540 }, rewards: [{}, {}, {}], forecast: null, noForecast: 'Forecast not read' });
    }
  });
  it('a race that is not rated has no forecast, even if one was written', () => {
    expect(next([event(LINES.replace('RATED: yes', 'RATED: no'))])).toMatchObject({ fit: { score: 540 }, forecast: null, noForecast: 'Not rated, so no forecast' });
  });
  it('route not known: no fit and no guess at the time', () => {
    expect(next([event(LINES, { distance: null })])).toMatchObject({ facts: 'Route to confirm', fit: null, forecast: null, noForecast: 'Forecast not read', rewards: [] });
    expect(next([event('', { distance: null })])).toMatchObject({ facts: 'Route to confirm', fit: null, plan: null });
  });
  it('route known, weights not looked up: race details only', () => {
    expect(next([event(without('FIT', 'WEIGHTS', 'RANKS', 'COURSE'))])).toMatchObject({ facts: '30 km, about 50 min.', fit: null, rewards: [] });
    expect(next([event('', { moving_time: null })])).toMatchObject({ facts: '30 km.', fit: null, rewards: [], noForecast: 'Forecast not read' });
  });
  it('hidden with no bike race in the calendar', () => {
    expect(next([])).toBeNull();
    expect(next([event(LINES, { type: 'Run' }), event('', { category: 'NOTE', name: 'Kit list' })])).toBeNull();
  });
  it('places the course among the upcoming ones with a fit score', () => {
    const others = [560, 540, 500].map((fit, i) => event(`FIT: ${fit}`, { id: i + 2, start_date_local: `2030-03-1${i + 2}T19:00:00` }));
    const rest = [event('FIT: 999', { id: 8, type: 'Run', start_date_local: '2030-03-15T10:00:00' }), event('FIT: 999', { id: 9, distance: null, start_date_local: '2030-03-16T19:00:00' })];
    expect(next([event('FIT: 540'), ...others, ...rest])!.fit!.place).toBe('2nd best of your next 4 known courses.');
    expect(next([event('FIT: 600'), ...others])!.fit!.place).toBe('Best of your next 4 known courses.');
  });
  it('says when it is', () => {
    const when = (start_date_local: string) => next([event('', { start_date_local })])!.when;
    expect(['2030-03-11T18:30:00', '2030-03-14T18:30:00', '2030-03-20T18:30:00', '2030-03-20T00:00:00'].map(when)).toEqual(['Tomorrow, 18:30', 'Thursday, 18:30', '20 March, 18:30', '20 March']);
  });
  it('takes the earlier of two races on one day', () => {
    expect(next([event('', { id: 2, name: 'Late Race', start_date_local: `${TODAY}T20:30:00` }), event(LINES)])!.race.title).toBe('Hill Race');
  });
  it('moves on once today’s race is recorded, but not for an earlier ride', () => {
    const later = event('', { id: 2, name: 'Later Race', start_date_local: '2030-03-12T19:00:00' });
    const ride = (time: string, name = 'Zwift - Race: Hill Race'): RawActivity => ({ id: 'r', type: 'VirtualRide', name, start_date_local: `${TODAY}T${time}:00` });
    expect(next([event(LINES), later], [ride('18:58')])!.race.title).toBe('Later Race');
    expect(next([event(LINES), later], [ride('12:00')])!.race.title).toBe('Hill Race');
    expect(next([event(LINES), later], [ride('18:58', 'Zwift - Warm up')])!.race.title).toBe('Hill Race');
  });
});

describe('the result on a ride', () => {
  it('reads both forms', () => {
    expect(readResult('expected 8, finished 12 of 20')).toEqual({ expected: 8, finished: 12, of: 20, likely: null });
    expect(readResult(' expected 30, likely 25 to 60, finished 41 of 200 ')).toEqual({ expected: 30, finished: 41, of: 200, likely: [25, 60] });
  });
  it('is missing when there is none, or it makes no sense', () => {
    for (const text of [null, undefined, '', 'won it', 'expected 8, finished 21 of 20', 'expected 0, finished 3 of 20', 'expected 8, finished 0 of 20', 'expected 8, likely 9 to 4, finished 5 of 20']) expect(readResult(text)).toBeNull();
  });
  it('comes with the session', () => {
    const ride = { id: 1, start_date_local: '2030-03-01T19:00:00' };
    expect(toSession({ ...ride, RaceResult: 'expected 8, finished 12 of 20' })!.result).toMatchObject({ finished: 12 });
    expect(toSession(ride)!.result).toBeNull();
  });
});

describe('forecast against result', () => {
  const TODAY = '2030-03-10';
  const ride = (day: string, RaceResult: string | null, extra: RawActivity = {}): RawActivity => ({ id: day, type: 'VirtualRide', name: 'Evening ride', start_date_local: `2030-${day}T19:00:00`, RaceResult, ...extra });
  const model = (...activities: RawActivity[]) => buildModel({ activities: { activities } }, [], {}, TODAY);

  it('takes every ride with a result, oldest first, marked as a race or not', () => {
    const all = raceResults(model(ride('03-08', 'expected 3, finished 5 of 9'), ride('03-01', 'expected 5, finished 3 of 9', { race: true }), ride('03-05', 'expected 5, finished 5 of 9'), ride('03-06', null)));
    expect(all.map((r) => [r.race.day, r.verdict])).toEqual([['2030-03-01', 'better'], ['2030-03-05', 'same'], ['2030-03-08', 'worse']]);
  });
  it('places each as a share of the field, from 0 at the front to 1 at the back', () => {
    const at = (text: string) => { const r = raceResults(model(ride('03-01', text)))[0]!; return [r.expectedAt, r.finishedAt]; };
    expect(at('expected 1, finished 11 of 11')).toEqual([0, 1]);
    expect(at('expected 6, finished 3 of 11')).toEqual([0.5, 0.2]);
    // One finisher, and a forecast made for a bigger field than finished
    expect(at('expected 1, finished 1 of 1')).toEqual([0, 0]);
    expect(at('expected 40, finished 5 of 11')).toEqual([1, 0.4]);
  });
  it('checks the range on the first ten results that had one', () => {
    const inside = 'expected 5, likely 3 to 8, finished 8 of 20';
    const outside = 'expected 5, likely 3 to 8, finished 9 of 20';
    const check = (...texts: string[]) => rangeCheck(raceResults(model(...texts.map((t, i) => ride(`02-${String(i + 1).padStart(2, '0')}`, t)))));
    expect(check('expected 5, finished 5 of 20')).toEqual({ logged: 0, inside: 0 });
    expect(check(inside, outside, 'expected 5, finished 5 of 20')).toEqual({ logged: 2, inside: 1 });
    expect(check(...Array<string>(10).fill(inside), outside, outside)).toEqual({ logged: 10, inside: 10 });
  });
  it('writes the line under the last race', () => {
    const dash = (race: RawActivity, watts: (number | null)[], id = '90d') => buildModel({ activities: { activities: [race] }, ride_peaks: { secs: [5, 60, 300, 1200], watts: { [race.id as string]: watts } }, power_curve: { list: [{ id, secs: [300, 1200], values: [300, 250] }] } }, [], {}, TODAY);
    const last = ride('03-08', 'expected 18, finished 22 of 30');
    const line = (m: ReturnType<typeof dash>) => [resultLine(m.sessions[0]!), againstBest(m, m.sessions[0]!)];
    expect(line(dash(last, [900, 500, 285, 225]))).toEqual(['Expected 18th, finished 22nd.', 'Your 5 min power was 95% of your 90-day best. Your 20 min power was 90%.']);
    expect(line(dash(last, [900, 500, 285]))).toEqual(['Expected 18th, finished 22nd.', 'Your 5 min power was 95% of your 90-day best.']);
    expect(line(dash(last, [900, 500, null, 225]))).toEqual(['Expected 18th, finished 22nd.', 'Your 20 min power was 90% of your 90-day best.']);
    expect(line(dash(ride('03-08', null), [900, 500]))).toEqual([null, null]);
    expect(line(dash(last, [900, 500, 285, 225], 'all'))).toEqual(['Expected 18th, finished 22nd.', null]);
    // A race from before the 90 days was never part of that best
    expect(againstBest(dash({ ...last, start_date_local: '2029-11-01T19:00:00' }, [900, 500, 285, 225]), dash({ ...last, start_date_local: '2029-11-01T19:00:00' }, [900, 500, 285, 225]).sessions[0]!)).toBeNull();
  });
});
