import { addDays, daysBetween, longDay, weekday } from '../lib/dates';
import { num, plural } from '../lib/format';
import { lastDay, lastReading, mean, nextRace, readings, recent, total, type Model, type Planned, type Sport } from './model';

export type Headline = [string, string];

/**
 * Readiness out of 100: form counts for half, sleep 30% and HRV 20%. Sleep and
 * HRV count only with readings in the last few days. Otherwise the score is
 * rescaled to what is there. With no fitness data there is no score.
 */
export interface Ready { score: number; basis: string; parts: { name: string; score: number | null; share: number }[] }
export function readiness(m: Model): Ready | null {
  const now = lastDay(m);
  if (!now || now.form === null) return null;
  const clamp = (v: number) => Math.max(0, Math.min(100, v));
  const parts = [{ w: 0.5, s: clamp(50 + now.form * 2) }];
  const used = ['form'];
  const within = (key: 'hrv' | 'sleep', days: number) => readings(m, key).filter((r) => r.day > addDays(m.today, -days)).map((r) => r.value);
  const sleep = within('sleep', 3);
  if (sleep.length) { parts.push({ w: 0.3, s: clamp((mean(sleep)! / 8) * 100) }); used.push('sleep'); }
  const hrv = within('hrv', 7);
  if (hrv.length > 1) { parts.push({ w: 0.2, s: clamp(50 + (hrv[hrv.length - 1]! - hrv[0]!) * 0.5) }); used.push('HRV'); }
  const part = (name: string, key: string, share: number) => ({ name, share, score: used.includes(key) ? Math.round(parts[used.indexOf(key)]!.s) : null });
  const weight = parts.reduce((t, p) => t + p.w, 0);
  return {
    score: Math.round(parts.reduce((t, p) => t + p.s * p.w, 0) / weight),
    basis: used.length === 1 ? 'on form alone' : `from ${used.slice(0, -1).join(', ')} and ${used[used.length - 1]}`,
    parts: [part('Form', 'form', 50), part('Sleep', 'sleep', 30), part('HRV', 'HRV', 20)],
  };
}

export const formWord = (form: number) => (form > 15 ? 'very fresh' : form > 5 ? 'fresh' : form > -10 ? 'balanced' : form > -25 ? 'tired' : 'very tired');

export function todayLine(m: Model): Headline {
  const form = lastDay(m)?.form ?? null;
  const lead = form === null ? 'Good to see you.' : { 'very fresh': 'You’re very fresh.', fresh: 'You’re fresh.', balanced: 'You’re nicely balanced.', tired: 'You’re carrying some fatigue.', 'very tired': 'You’re very tired.' }[formWord(form)]!;
  const plan = m.plan.filter((p) => p.day === m.today && p.category !== 'NOTE');
  const done = m.sessions.filter((s) => s.day === m.today);
  if (plan.some((p) => p.race)) return [lead, `It’s race day: ${plan.find((p) => p.race)!.title}.`];
  if (done.length) return [lead, `${plural(done.length, 'session')} done today.`];
  if (plan[0]?.rest) return [lead, 'It’s a rest day.'];
  // Coming back to a sport after weeks away matters more than how fresh you are
  const back = plan[0] ? sinceLast(m, plan[0].sport) : null;
  if (plan.length === 1 && back !== null && back > 21) return [lead, `Up today: ${plan[0]!.title}, your first ${{ ride: 'ride', run: 'run', row: 'row', gym: 'gym session', other: 'session' }[plan[0]!.sport]} in ${back} days.`];
  return [lead, plan.length ? `Up today: ${plan.map((p) => p.title).join(', then ')}.` : 'Nothing is planned today.'];
}

/** Days since the last recorded session in a sport. */
export function sinceLast(m: Model, sport: Sport): number | null {
  const s = m.sessions.find((x) => x.sport === sport);
  return s ? daysBetween(s.day, m.today) : null;
}

export interface RaceCheck { race: Planned; days: number; since: number | null; checks: { name: string; have: number; need: number | null; text: string }[] }
/** What the last eight weeks say about the next run race. Distances only, with no made-up targets. */
export function raceCheck(m: Model): RaceCheck | null {
  const race = m.plan.find((p) => p.race && p.sport === 'run' && p.km);
  if (!race) return null;
  const from = addDays(m.today, -56);
  const runs = m.sessions.filter((s) => s.sport === 'run' && s.day > from);
  const month = runs.filter((s) => s.day > addDays(m.today, -28));
  const longest = Math.max(0, ...runs.map((s) => s.km ?? 0));
  const weekly = total(month, 'km') / 4;
  return {
    race, days: daysBetween(m.today, race.day), since: sinceLast(m, 'run'),
    checks: [
      { name: 'Longest run, 8 weeks', have: longest, need: race.km, text: `${num(longest, longest ? 1 : 0)} of ${num(race.km!, 1)} km` },
      { name: 'Average week, 4 weeks', have: weekly, need: null, text: `${num(weekly, weekly ? 1 : 0)} km` },
      { name: 'Runs, 4 weeks', have: month.length, need: null, text: String(month.length) },
    ],
  };
}

export function fitnessPeak(m: Model) {
  return m.days.reduce<{ day: string; ctl: number } | null>((b, d) => (d.ctl !== null && (!b || d.ctl > b.ctl) ? { day: d.day, ctl: d.ctl } : b), null);
}
export function fitnessLine(m: Model): Headline {
  const now = lastDay(m);
  const peak = fitnessPeak(m);
  if (!now || now.ctl === null || !peak) return ['No fitness data yet.', 'It arrives with the next sync.'];
  const lead = `Fitness is ${num(now.ctl, 1)},`;
  return now.ctl >= peak.ctl - 0.3 ? [lead, 'the highest in the last six months.'] : [lead, `down from ${num(peak.ctl, 1)} on ${longDay(peak.day)}.`];
}

export function sportLine(m: Model): Headline {
  const km = (s: 'ride' | 'run') => Math.round(total(recent(m, s, 90), 'km'));
  return [`${num(km('ride'))} km ridden`, `and ${num(km('run'))} km run in the last 90 days.`];
}

/** Normal is the average of every reading in the last six months. */
export const normal = (m: Model, key: 'hrv' | 'rhr' | 'sleep') => mean(readings(m, key).map((r) => r.value));

export function bodyLine(m: Model): Headline {
  const hrv = lastReading(m, 'hrv');
  const usual = normal(m, 'hrv');
  if (!hrv || usual === null) return ['No watch readings yet.', 'HRV and sleep show here once your watch syncs.'];
  const gap = hrv.value - usual;
  const against = Math.abs(gap) < 1.5 ? 'right on' : `${Math.abs(gap) < 6 ? 'just ' : 'well '}${gap > 0 ? 'above' : 'below'}`;
  return hrv.age > 3
    ? [`Your watch last sent HRV on ${longDay(hrv.day)}.`, `It was ${against} your normal.`]
    : [`HRV is ${Math.round(hrv.value)},`, `${against} your normal of ${Math.round(usual)}.`];
}

export function inDays(day: string, today: string): string {
  const d = daysBetween(today, day);
  return d === 0 ? 'today' : d === 1 ? 'tomorrow' : d < 7 ? `on ${weekday(day)}` : `on ${longDay(day)}`;
}
export function raceLine(m: Model): Headline {
  const races = m.sessions.filter((s) => s.race && s.sport === 'ride' && s.watts !== null);
  const next = nextRace(m);
  const avg = mean(races.map((r) => r.watts!));
  return [
    avg === null ? 'No races recorded yet.' : `${plural(races.length, 'bike race')}, averaging ${Math.round(avg)} W.`,
    next ? `Next is ${next.title}, ${inDays(next.day, m.today)}.` : 'Nothing on the race calendar.',
  ];
}
export function yearLine(m: Model): Headline {
  return [`${num(Math.round(m.ytdAll.km))} km and ${num(Math.round(m.ytdAll.hours))} hours in ${m.year}.`, 'Every star is a session.'];
}
