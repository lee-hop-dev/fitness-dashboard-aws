import { addDays, daysBetween, weekStart } from '../lib/dates';
import { readRaceLines, readResult, type RaceCard, type RaceResult } from './race';
import type { RawActivity, RawCurve, RawCurveSet, RawDashboard, RawEvent, RawSegments, Segment } from './types';

export type Sport = 'ride' | 'run' | 'row' | 'gym' | 'other';
export const SPORTS: Sport[] = ['ride', 'run', 'row', 'gym', 'other'];
export const SPORT_NAME: Record<Sport, string> = { ride: 'Cycling', run: 'Running', row: 'Rowing', gym: 'Gym and Hyrox', other: 'Other' };

const TYPES: Record<Exclude<Sport, 'other'>, string[]> = {
  ride: ['Ride', 'VirtualRide', 'EBikeRide', 'EMountainBikeRide', 'GravelRide', 'MountainBikeRide', 'TrackRide', 'Velomobile', 'Cyclocross'],
  run: ['Run', 'VirtualRun', 'TrailRun'],
  row: ['Rowing', 'VirtualRow'],
  gym: ['Workout', 'WeightTraining', 'HighIntensityIntervalTraining', 'HIIT', 'CrossTraining', 'Crossfit', 'Hyrox', 'Yoga', 'Pilates', 'Calisthenics'],
};
export function sportOf(type: string | null | undefined): Sport {
  for (const s of ['ride', 'run', 'row', 'gym'] as const) if (type && TYPES[s].includes(type)) return s;
  return 'other';
}

/** A missing reading stays null all the way to the screen. It never becomes 0. */
const n = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const pos = (v: unknown): number | null => { const x = n(v); return x !== null && x > 0 ? x : null; };

export interface Session {
  id: string; name: string; sport: Sport; type: string | null; day: string; time: string | null; race: boolean;
  secs: number | null; km: number | null; load: number | null; watts: number | null; np: number | null;
  hr: number | null; maxHr: number | null; climb: number | null; intensity: number | null; speed: number | null;
  cadence: number | null; calories: number | null; stravaId: string | null; bare: boolean;
  powerZones: number[] | null; hrZones: number[] | null; paceZones: number[] | null;
  /** Expected and actual place, when the coach has written them on the ride. */
  result: RaceResult | null;
}
export interface Day {
  day: string; ctl: number | null; atl: number | null; form: number | null; ramp: number | null;
  hrv: number | null; rhr: number | null; sleep: number | null; weight: number | null;
}
export interface Planned {
  id: number; name: string; title: string; day: string; time: string | null; sport: Sport; category: string; race: boolean; priority: 'A' | 'B' | 'C' | null;
  load: number | null; intensity: number | null; secs: number | null; km: number | null; notes: string; rest: boolean;
  /** What the coach wrote about a race. Null when it wrote nothing, and for anything that is not a race. */
  card: RaceCard | null;
}
export interface Totals { count: number; km: number; hours: number; load: number; climb: number }
/** Where a best effort came from. */
export interface Origin { id: string; name: string; day: string }
/** The stretch of time a set of best efforts covers. */
export type Span = '90d' | '1y' | 'all';
export interface Curve { label: string; span: Span; x: number[]; y: number[]; from: (Origin | null)[] }
export interface Model {
  today: string; generatedAt: Date | null; year: number;
  sessions: Session[]; days: Day[]; plan: Planned[];
  /** The text of the coach's note for today. Null when there is none. `coach.ts` reads it. */
  coach: string | null;
  weeks: { start: string; total: number; bySport: Record<Sport, number> }[];
  ytd: Record<Sport, Totals>; ytdAll: Totals;
  ftp: number | null; eftp: number | null; wPrime: number | null; weight: number | null; thresholdSpeed: number | null; runEftp: number | null;
  /** Best power in a ride at set lengths, in seconds. Straight from Intervals.icu. */
  peaks: { secs: number[]; of: Map<string, (number | null)[]> };
  power: Curve[]; pace: Curve[]; segments: { ride: Segment[]; run: Segment[] };
}

/** "Race Pace Practice" is training. "Race: Club Ladder" is not. */
export const looksLikeRace = (name: string) => /\brace\b/i.test(name) && !/\brace[\s-]?(pace|prep|practice|week)/i.test(name);

const tidy = (s: string) => s.replace(/[\u{1F000}-\u{1FFFF}\u{2600}-\u{27BF}\u{FE0F}]/gu, '').replace(/\s+/g, ' ').trim();
/** Drops the plan's own codes: "[K1] W14 11km Long Run" becomes "11 km Long Run", and "Zwift: Hill Race" becomes "Hill Race". */
const untag = (s: string) => tidy(s).replace(/^Zwift:\s*/, '').replace(/^\[[^\]]*\]\s*/, '').replace(/^W\d+\s+/, '').replace(/(\d)\s?km\b/gi, '$1 km');
export const planTitle = (s: string) => untag(s) || 'Planned session';

/** For places that already say it is a race. */
export const withoutRace = (s: string) => s.replace(/^race:\s*/i, '');

const zones = (z: unknown): number[] | null => {
  if (!Array.isArray(z)) return null;
  const secs = z.filter((v) => typeof v === 'number' || /^Z\d$/.test((v as { id?: string })?.id ?? '')).map((v) => (typeof v === 'number' ? v : (v as { secs: number }).secs) || 0);
  return secs.some((s) => s > 0) ? secs : null;
};

export function toSession(a: RawActivity): Session | null {
  const start = String(a.start_date_local ?? a.start_date ?? '');
  const id = String(a.id ?? a.activity_id ?? '');
  if (!/^\d{4}-\d\d-\d\d/.test(start) || !id) return null;
  const metres = pos(a.distance);
  const raw = a.name ?? '';
  return {
    id, sport: sportOf(a.type), type: a.type ?? null, day: start.slice(0, 10), time: start.length > 15 ? start.slice(11, 16) : null,
    name: untag(raw.replace(/^Zwift - /, '')) || (a.source === 'STRAVA' ? 'Strava session' : 'Session'),
    race: a.race === true || looksLikeRace(raw),
    secs: pos(a.moving_time), km: metres === null ? null : metres / 1000, load: n(a.icu_training_load),
    watts: pos(a.icu_average_watts), np: pos(a.icu_weighted_avg_watts), hr: pos(a.average_heartrate), maxHr: pos(a.max_heartrate),
    climb: n(a.total_elevation_gain), intensity: pos(a.icu_intensity), speed: pos(a.average_speed), cadence: pos(a.average_cadence),
    calories: pos(a.calories), stravaId: a.strava_id ? String(a.strava_id) : a.source === 'STRAVA' ? id : null,
    // Strava lets Intervals.icu say that a session happened, but nothing about it
    bare: !a.type && !pos(a.moving_time),
    powerZones: zones(a.icu_zone_times), hrZones: zones(a.icu_hr_zone_times), paceZones: zones(a.pace_zone_times),
    result: readResult(a.RaceResult),
  };
}

const HIDDEN = new Set(['TARGET', 'PLAN', 'SEASON_START', 'FITNESS_DAYS', 'SET_EFTP', 'SET_FITNESS']);
export function toPlanned(e: RawEvent): Planned | null {
  const start = String(e.start_date_local ?? '');
  const category = e.category ?? '';
  if (!/^\d{4}-\d\d-\d\d/.test(start) || HIDDEN.has(category)) return null;
  const name = e.name ?? '';
  const metres = pos(e.distance);
  const race = category.startsWith('RACE') || (category === 'WORKOUT' && looksLikeRace(name));
  const text = (e.description ?? '').trim();
  const { card, rest: notes } = race ? readRaceLines(text) : { card: null, rest: text };
  return {
    id: e.id ?? 0, name, title: planTitle(name), day: start.slice(0, 10), sport: sportOf(e.type), category, race, card,
    // An entry with no time of its own comes as midnight
    time: start.length > 15 && start.slice(11, 16) !== '00:00' ? start.slice(11, 16) : null,
    priority: (/^RACE_([ABC])$/.exec(category)?.[1] as 'A' | 'B' | 'C' | undefined) ?? null,
    load: pos(e.icu_training_load), intensity: pos(e.icu_intensity), secs: pos(e.moving_time), km: metres === null ? null : metres / 1000,
    notes, rest: /^rest( day)?$/i.test(name.trim()),
  };
}

/** `COACH 2030-01-31`: a note from the coach, for that day. */
const COACH = /^COACH (\d{4}-\d\d-\d\d)$/;
const coachDay = (e: RawEvent) => (e.category === 'NOTE' ? COACH.exec((e.name ?? '').trim())?.[1] ?? null : null);

/** Told apart by id. A curve for any other stretch is left out, so it can never pass for one of these. */
function spanOf(c: RawCurve): Span | null {
  const id = c.id ?? '';
  if (id === '90d' || id === '1y' || id === 'all') return id;
  return /all/i.test(c.label ?? '') ? 'all' : /\b90\b/.test(c.label ?? '') ? '90d' : null;
}

function toCurves(set: RawCurveSet | undefined, axis: 'secs' | 'distance'): Curve[] {
  return (set?.list ?? []).flatMap((c) => {
    const xs = c[axis] ?? [];
    const x: number[] = [];
    const y: number[] = [];
    const from: (Origin | null)[] = [];
    xs.forEach((v, i) => {
      const q = pos(c.values?.[i]);
      // Pace curves repeat the last time once a runner has gone no further, which
      // would claim a 10 km best from a 7 km run. Those points are dropped.
      if (q === null || (axis === 'distance' && y.length > 0 && q <= y[y.length - 1]!)) return;
      x.push(v);
      y.push(q);
      const id = c.activity_id?.[i];
      const a = id ? set?.activities?.[id] : undefined;
      from.push(id && a?.start_date_local ? { id, name: untag((a.name ?? '').replace(/^Zwift - /, '')) || 'Session', day: a.start_date_local.slice(0, 10) } : null);
    });
    const span = spanOf(c);
    return x.length > 1 && span ? [{ label: c.label ?? '', span, x, y, from }] : [];
  });
}

const zero = (): Totals => ({ count: 0, km: 0, hours: 0, load: 0, climb: 0 });
const bySport = <T>(make: () => T) => Object.fromEntries(SPORTS.map((s) => [s, make()])) as Record<Sport, T>;

export function buildModel(dash: RawDashboard, events: RawEvent[], seg: RawSegments, today: string): Model {
  const sessions = (dash.activities?.activities ?? []).flatMap((a) => toSession(a) ?? [])
    .sort((a, b) => (b.day + (b.time ?? '')).localeCompare(a.day + (a.time ?? '')));

  const wellness = [...(dash.wellness?.wellness ?? [])].filter((w) => w.date ?? w.id).sort((a, b) => String(a.date ?? a.id).localeCompare(String(b.date ?? b.id)));
  const days = wellness.map((w): Day => {
    const ctl = n(w.ctl);
    const atl = n(w.atl);
    const sleep = pos(w.sleepSecs);
    return {
      day: String(w.date ?? w.id), ctl, atl, form: ctl !== null && atl !== null ? ctl - atl : null, ramp: n(w.rampRate),
      hrv: pos(w.hrv), rhr: pos(w.restingHR), sleep: sleep === null ? null : sleep / 3600, weight: pos(w.weight),
    };
  }).filter((d) => d.day <= today);
  // Intervals.icu counts today's planned workout as if it were done, which adds
  // fatigue nobody has yet. Until the session is recorded, today is left out.
  const last = wellness.find((w) => String(w.date ?? w.id) === today);
  const doneToday = sessions.filter((s) => s.day === today).reduce((t, s) => t + (s.load ?? 0), 0);
  if (last && (n(last.ctlLoad) ?? 0) > doneToday + 1) {
    const d = days.at(-1)!;
    d.ctl = d.atl = d.form = d.ramp = null;
  }

  const ytd = bySport(zero);
  const ytdAll = zero();
  for (const [type, t] of Object.entries(dash.ytd?.ytd ?? {})) {
    for (const s of [ytd[sportOf(type)], ytdAll]) {
      s.count += t.count ?? 0; s.km += (t.distance_m ?? 0) / 1000; s.hours += (t.moving_time_s ?? 0) / 3600;
      s.load += t.tss ?? 0; s.climb += t.elevation_m ?? 0;
    }
  }

  const weeks = (dash.weekly_tss?.weekly_tss ?? []).map((w) => {
    const split = bySport(() => 0);
    for (const [type, load] of Object.entries(w.sports ?? {})) split[sportOf(type)] += load;
    return { start: w.week, total: w.total, bySport: split };
  }).sort((a, b) => a.start.localeCompare(b.start));

  const settings = dash.athlete?.profile?.sportSettings ?? [];
  const rideSet = settings.find((s) => s.types?.includes('Ride'));
  const runSet = settings.find((s) => s.types?.includes('Run'));
  const info = [...wellness].reverse().find((w) => w.sportInfo?.length)?.sportInfo ?? [];
  const latest = (pick: (a: RawActivity) => unknown) => {
    const all = [...(dash.activities?.activities ?? [])].sort((a, b) => String(b.start_date_local ?? '').localeCompare(String(a.start_date_local ?? '')));
    for (const a of all) { const v = pos(pick(a)); if (v !== null) return v; }
    return null;
  };

  return {
    today, sessions, days, weeks, ytd, ytdAll,
    generatedAt: dash.generated_at ? new Date(dash.generated_at) : null, year: +(dash.ytd?.year ?? today.slice(0, 4)),
    coach: events.filter((e) => coachDay(e) === today && e.start_date_local?.slice(0, 10) === today).sort((a, b) => (b.id ?? 0) - (a.id ?? 0)).map((e) => e.description ?? '')[0] ?? null,
    plan: events.filter((e) => coachDay(e) === null).flatMap((e) => toPlanned(e) ?? []).filter((e) => e.day >= today).sort((a, b) => a.day.localeCompare(b.day)),
    ftp: pos(rideSet?.ftp), eftp: pos(info.find((i) => i.type === 'Ride')?.eftp), runEftp: pos(info.find((i) => i.type === 'Run')?.eftp),
    wPrime: pos(info.find((i) => i.type === 'Ride')?.wPrime), weight: latest((a) => a.icu_weight), thresholdSpeed: pos(runSet?.threshold_pace),
    peaks: { secs: dash.ride_peaks?.secs ?? [], of: new Map(Object.entries(dash.ride_peaks?.watts ?? {}).map(([id, v]) => [id, v.map(pos)])) },
    power: toCurves(dash.power_curve, 'secs'), pace: toCurves(dash.pace_curve, 'distance'),
    segments: { ride: seg.cycling ?? [], run: seg.running ?? [] },
  };
}

// ---- Questions the pages ask of the model ----

export const since = (m: Model, days: number) => addDays(m.today, -days);
export const recent = (m: Model, sport: Sport, days: number) => m.sessions.filter((s) => s.sport === sport && s.day > since(m, days));
export const total = (list: Session[], key: 'km' | 'secs' | 'load' | 'climb') => list.reduce((t, s) => t + (s[key] ?? 0), 0);
export const lastDay = (m: Model) => [...m.days].reverse().find((d) => d.ctl !== null) ?? null;

/** The latest day with this reading, however long ago it was. */
export const lastReading = (m: Model, key: 'hrv' | 'rhr' | 'sleep' | 'weight') => {
  const d = [...m.days].reverse().find((x) => x[key] !== null);
  return d ? { day: d.day, value: d[key]!, age: daysBetween(d.day, m.today) } : null;
};
export const readings = (m: Model, key: 'hrv' | 'rhr' | 'sleep') => m.days.flatMap((d) => (d[key] === null ? [] : [{ day: d.day, value: d[key]! }]));
export const mean = (v: number[]) => (v.length ? v.reduce((a, b) => a + b, 0) / v.length : null);
export const nextRace = (m: Model) => m.plan.find((p) => p.race) ?? null;

export function weekly(list: Session[], today: string, weeks: number, key: 'km' | 'secs' | 'load') {
  const first = addDays(weekStart(today), -7 * (weeks - 1));
  const out = Array.from({ length: weeks }, (_, i) => ({ start: addDays(first, 7 * i), value: 0 }));
  for (const s of list) {
    const i = Math.floor(daysBetween(first, s.day) / 7);
    if (i >= 0 && i < weeks) out[i]!.value += s[key] ?? 0;
  }
  return out;
}

export function monthly(m: Model, sport: Sport) {
  const out = Array<number>(12).fill(0);
  for (const s of m.sessions) if (s.sport === sport && s.day.startsWith(`${m.year}-`)) out[+s.day.slice(5, 7) - 1]! += s.km ?? 0;
  return out;
}

export const curveOf = (curves: Curve[], span: Span) => curves.find((c) => c.span === span);

/** The value a curve holds at `x`, only when the curve really has a point there. */
/** The curve's nearest point to a length or distance, if it has one within 3%. */
export function curveIndex(c: Curve | undefined, x: number): number {
  if (!c) return -1;
  let best = -1;
  c.x.forEach((v, i) => { if (best < 0 || Math.abs(v - x) < Math.abs(c.x[best]! - x)) best = i; });
  return best >= 0 && Math.abs(c.x[best]! - x) <= x * 0.03 ? best : -1;
}
export function curveAt(c: Curve | undefined, x: number): number | null {
  const i = curveIndex(c, x);
  return i < 0 ? null : c!.y[i]!;
}
