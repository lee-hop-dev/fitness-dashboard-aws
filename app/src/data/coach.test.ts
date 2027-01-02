import { describe, expect, it } from 'vitest';
import { addDays } from '../lib/dates';
import { coachNote, morningCall, overruled } from './coach';
import { todayLine } from './insights';
import { buildModel } from './model';
import type { RawEvent, RawWellness } from './types';

// Invented figures for tests only. Nothing here reaches the app.
const TODAY = '2030-03-10';
const TEXT = 'CALL: Ride easy today.\nWHY: One reason.\nWHY: Another reason.\nWATCH: your left knee.\nWRITTEN: Saturday, 21:15\nGO: Ride, 60 min | As planned.\nTRIM: Ride, 45 min | Stop early.';
const note = (day = TODAY, description: string | null = TEXT, extra = {}): RawEvent => ({ id: 9, category: 'NOTE', name: `COACH ${day}`, start_date_local: `${day}T00:00:00`, description, ...extra });
const ride: RawEvent = { id: 1, category: 'WORKOUT', type: 'Ride', name: 'Long ride', start_date_local: `${TODAY}T12:00:00`, moving_time: 5400 };

/** Sixty steady days, then the last few replaced. `last` runs from today backwards. */
const well = (last: Partial<RawWellness>[] = [], days = 60): RawWellness[] => Array.from({ length: days + 1 }, (_, i) => ({
  date: addDays(TODAY, -i), ctl: 40, atl: 42, hrv: 48 + (i % 5), restingHR: 50 + (i % 2), sleepSecs: 27000, ...last[i],
}));
const make = (wellness: RawWellness[] = well(), events: RawEvent[] = []) => buildModel({ wellness: { wellness } }, events, {}, TODAY);
const week = (v: Partial<RawWellness>) => Array.from({ length: 7 }, () => v);
const levels = (m: ReturnType<typeof make>) => Object.fromEntries(morningCall(m).signals.map((s) => [s.name, s.level]));

describe('the coach note', () => {
  it('reads today’s note', () => {
    expect(coachNote(make(well(), [note()]))).toEqual({
      call: 'Ride easy today.', why: ['One reason.', 'Another reason.'], watch: 'your left knee.', forecast: null, written: 'Saturday, 21:15',
      versions: { go: { title: 'Ride, 60 min', text: 'As planned.' }, trim: { title: 'Ride, 45 min', text: 'Stop early.' } },
    });
  });
  it('reads the race forecast', () => {
    expect(coachNote(make(well(), [note(TODAY, `${TEXT}\nFORECAST: likely 8th to 15th of 50`)]))).toMatchObject({ forecast: 'likely 8th to 15th of 50' });
  });
  it('never shows a note for another day', () => {
    expect(coachNote(make(well(), [note(addDays(TODAY, 1))]))).toBeNull();
    expect(coachNote(make(well(), [note(TODAY, TEXT, { name: `COACH ${addDays(TODAY, -1)}` })]))).toBeNull();
  });
  it('says when a note cannot be read', () => {
    for (const bad of [null, '', 'Ride easy today.', 'WHY: no call line']) expect(coachNote(make(well(), [note(TODAY, bad)]))).toBe('unreadable');
  });
  it('takes the newest when there are two', () => {
    const m = make(well(), [note(TODAY, 'CALL: New.', { id: 12 }), note(TODAY, 'CALL: Old.', { id: 11 })]);
    expect(coachNote(m)).toMatchObject({ call: 'New.' });
  });
  it('stays out of the plan, but other notes do not', () => {
    const m = make(well(), [note(), { ...note(), id: 3, name: 'Race week' }, ride]);
    expect(m.plan.map((p) => p.title)).toEqual(['Race week', 'Long ride']);
  });
  it('is named as missing in the headline', () => {
    expect(todayLine(make(well(), [ride]))).toEqual(['No coach’s note today.', 'Up today: Long ride.']);
    expect(todayLine(make(well(), [note(TODAY, 'oops')]))[0]).toBe('Today’s coach’s note couldn’t be read.');
  });
});

describe('the morning call', () => {
  it('is go when everything is normal', () => {
    expect(morningCall(make()).verdict).toBe('go');
    expect(levels(make())).toEqual({ HRV: 'good', 'Resting HR': 'good', Sleep: 'good', Form: 'good' });
  });
  it('does not react to one bad HRV night', () => expect(morningCall(make(well([{ hrv: 30 }]))).verdict).toBe('go'));
  it('eases off when HRV stays low all week', () => {
    const m = make(well(week({ hrv: 40 })));
    expect([levels(m).HRV, morningCall(m).verdict]).toEqual(['red', 'easy']);
  });
  it('rests on two reds', () => expect(morningCall(make(well(week({ hrv: 40, restingHR: 62 })))).verdict).toBe('rest'));
  it('trims after a short night and eases after a very short one', () => {
    expect(morningCall(make(well([{ sleepSecs: 20000 }]))).verdict).toBe('trim');
    expect(morningCall(make(well([{ sleepSecs: 17000 }]))).verdict).toBe('easy');
  });
  it('counts three nights an hour short', () => expect(levels(make(well([{ sleepSecs: 23000 }, { sleepSecs: 23000 }, { sleepSecs: 23000 }]))).Sleep).toBe('amber'));
  it('goes no further than amber on a thin HRV history', () => {
    const w = well(week({ hrv: 40 })).map((d, i) => (i >= 7 && i < 45 ? { ...d, hrv: null } : d));
    expect(levels(make(w)).HRV).toBe('amber');
  });
  it('asks, and never guesses, when the watch is silent', () => {
    const w = well().map((d, i) => (i < 30 ? { date: d.date, ctl: 40, atl: 20 } : d));
    const c = morningCall(make(w));
    expect([c.verdict, c.signals.map((s) => s.level)]).toEqual(['ask', ['none', 'none', 'none', 'good']]);
  });
  it('still eases off for heavy fatigue when the watch is silent', () => {
    expect(morningCall(make(well().map((d) => ({ date: d.date, ctl: 40, atl: 66 })))).verdict).toBe('easy');
  });
  it('overrules the evening headline only when it stops a planned session', () => {
    expect(overruled('rest', true)).toBe('Rest today.');
    expect(overruled('easy', true)).toBe('Take it easy today.');
    expect(overruled('trim', true)).toBeNull();
    expect(overruled('go', true)).toBeNull();
    expect(overruled('ask', true)).toBeNull();
    expect(overruled('rest', false)).toBeNull();
  });
  it('says when last night has not arrived', () => {
    expect(morningCall(make(well([{ hrv: null, sleepSecs: null, restingHR: null }]))).waiting).toBe(true);
    expect(morningCall(make()).waiting).toBe(false);
  });
  it('uses the coach’s version for the verdict, and a plain one if there is none', () => {
    expect(morningCall(make(well([{ sleepSecs: 20000 }]), [note(), ride]))).toMatchObject({ title: 'Ride, 45 min', text: 'Stop early.' });
    expect(morningCall(make(well(), [ride]))).toMatchObject({ title: 'Long ride', text: 'As planned.' });
    expect(morningCall(make(well([{ sleepSecs: 17000 }]), [note(), ride])).title).toBe('Easy, 30 to 45 min');
  });
  it('does not invent a session on a free day', () => expect(morningCall(make(well([{ sleepSecs: 17000 }]))).title).toBe('Nothing planned'));
});
