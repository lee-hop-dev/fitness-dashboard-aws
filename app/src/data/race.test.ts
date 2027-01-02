import { describe, expect, it } from 'vitest';
import { planText } from './insights';
import { toPlanned } from './model';
import { readRaceLines } from './race';

// Invented figures for tests only. Nothing here reaches the app.
const WORDS = 'Zwift | Hill Race | Course: Long Loop | 30 km | Hilly\n\nEstimate: about 50 min, load about 75.';
const LINES = [
  'FIT: 540', 'RATED: yes', 'WEIGHTS: Endurance 60, Time trial 30, Sprint 10', 'RANKS: Endurance 20, Sprint 4, of 50',
  'FORECAST: 8 to 15 of 50, best guess 11, read 9 Mar 21:20', 'PLAN: sit in, then go on the last climb',
].join('\n');
const race = (description: string | null, extra = {}) => toPlanned({ id: 1, category: 'RACE_C', type: 'VirtualRide', name: 'Hill Race', start_date_local: '2030-03-10T19:00:00', description, ...extra })!;

describe('the labelled lines in a race entry', () => {
  it('reads every line', () => {
    expect(readRaceLines(LINES).card).toEqual({
      fit: 540, rated: true, plan: 'sit in, then go on the last climb',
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
