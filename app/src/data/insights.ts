import { addDays, daysBetween, longDay, weekday } from '../lib/dates';
import { nth, num, plural } from '../lib/format';
import { coachNote } from './coach';
import { curveAt, curveOf, lastDay, lastReading, mean, nextRace, readings, recent, total, type Model, type Planned, type Session, type Sport } from './model';
import type { RaceCard, RaceResult } from './race';

export type Headline = [string, string];

export const formWord = (form: number) => (form > 15 ? 'very fresh' : form > 5 ? 'fresh' : form > -10 ? 'balanced' : form > -25 ? 'tired' : 'very tired');

/** The headline on days without a coach's note. */
export function todayLine(m: Model): Headline {
  const lead = coachNote(m) === 'unreadable' ? 'Today’s coach’s note couldn’t be read.' : 'No coach’s note today.';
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

export interface PlanText { text: string; steps: string[] }
/**
 * A planned session's notes, short enough for a list. Written advice becomes one paragraph.
 * Workout steps keep every figure, one line for each part: "Main Set: Steady 45m 156-182w".
 */
export function planText(notes: string): PlanText {
  const text: string[] = [];
  const steps: string[] = [];
  const ends = (s: string) => (/[.!?:]$/.test(s) ? s : `${s}.`);
  for (const block of notes.split(/\n\s*\n/)) {
    const lines = block.split('\n').map((l) => l.trim()).filter(Boolean);
    const first = lines.findIndex((l) => /^[-•*]\s/.test(l));
    if (first < 0) { text.push(...lines.map((l) => ends(l.replace(/\s*\|\s*/g, ', ')))); continue; }
    const does = lines.filter((l) => /^[-•*]\s/.test(l)).map((l) => l.replace(/^[-•*]\s+/, ''));
    steps.push(`${first ? `${lines.slice(0, first).join(' ')}: ` : ''}${does.join(', ')}`);
    text.push(...lines.slice(first).filter((l) => !/^[-•*]\s/.test(l)).map(ends));
  }
  return { text: text.join(' '), steps };
}

export function inDays(day: string, today: string): string {
  const d = daysBetween(today, day);
  return d === 0 ? 'today' : d === 1 ? 'tomorrow' : d < 7 ? `on ${weekday(day)}` : `on ${longDay(day)}`;
}
export interface RacePeaks { race: Session; tops: (number | null)[] }
/** Average, then best 20, 5 and 1 minutes and 5 seconds, for each bike race, oldest first. What Intervals.icu lacks stays missing. */
export function racePeaks(m: Model): RacePeaks[] {
  return m.sessions.filter((s) => s.race && s.sport === 'ride' && s.watts !== null).reverse().map((race) => {
    const best = m.peaks.of.get(race.id);
    return { race, tops: [race.watts, ...[1200, 300, 60, 5].map((x) => best?.[m.peaks.secs.indexOf(x)] ?? null)] };
  });
}
/** Where each band of the bar starts and stops. The top of a band is the real figure, because a longer effort lies inside it. */
export function bandsOf(tops: (number | null)[]): [number, number][] {
  let from = 0;
  return tops.map((t) => { const start = from; if (t !== null) from = Math.max(from, t); return [start, from]; });
}

const minutes = (time: string) => +time.slice(0, 2) * 60 + +time.slice(3);
/** Bike races still to ride. Today's drops off once a race is recorded from an hour before its start. */
function bikeRaces(m: Model): Planned[] {
  const ridden = (p: Planned) => p.time !== null && m.sessions.some((s) => s.race && s.sport === 'ride' && s.day === p.day && s.time !== null && minutes(s.time) >= minutes(p.time!) - 60);
  const start = (p: Planned) => p.day + (p.time ?? '');
  return m.plan.filter((p) => p.race && p.sport === 'ride' && !ridden(p)).sort((a, b) => start(a).localeCompare(start(b)));
}
/** How well a course suits Lee. A race with no route yet has no course to score. */
export const fitOf = (p: Planned) => (p.km === null ? null : p.card?.fit ?? null);

export interface NextRace {
  race: Planned; when: string; facts: string; fit: { score: number; place: string } | null;
  rewards: { name: string; share: number; place: string | null }[];
  forecast: RaceCard['forecast']; noForecast: string | null; plan: string | null;
}
/** The next bike race and what the coach wrote about it. Whatever was not written is missing, and says so. */
export function nextBikeRace(m: Model): NextRace | null {
  const races = bikeRaces(m);
  const race = races[0];
  if (!race) return null;
  const { card, km, secs } = race;
  const days = daysBetween(m.today, race.day);
  const day = days === 0 ? 'Today' : days === 1 ? 'Tomorrow' : days < 7 ? weekday(race.day) : longDay(race.day);
  const score = fitOf(race);
  const scored = races.flatMap((p) => fitOf(p) ?? []);
  const place = 1 + scored.filter((f) => f > (score ?? 0)).length;
  const weights = card?.weights ?? [];
  const ranks = weights.map((w) => card?.ranks?.places.find((r) => r.name === w.name)?.place ?? null);
  const forecast = km === null || card?.rated === false ? null : card?.forecast ?? null;
  return {
    race, when: race.time ? `${day}, ${race.time}` : day,
    facts: km === null ? 'Route to confirm' : `${card?.course ? `${card.course}. ` : ''}${num(km, km % 1 > 0.05 && km % 1 < 0.95 ? 1 : 0)} km${secs === null ? '' : `, about ${Math.round(secs / 60)} min`}.`,
    fit: score === null ? null : { score, place: scored.length === 1 ? 'The only upcoming course with a fit score.' : `${place === 1 ? 'Best' : `${nth(place)} best`} of your next ${scored.length} known courses.` },
    // The size of the group is given once, with the first rank
    rewards: km === null ? [] : weights.map((w, i) => ({ ...w, place: ranks[i] == null ? null : `${nth(ranks[i])}${ranks.findIndex((r) => r !== null) === i ? ` of ${card!.ranks!.of}` : ''}` })),
    forecast, noForecast: forecast ? null : card?.rated === false ? 'Not rated, so no forecast' : 'Forecast not read', plan: card?.plan ?? null,
  };
}

export type Verdict = 'better' | 'same' | 'worse';
export interface RacePlaces extends RaceResult { race: Session; expectedAt: number; finishedAt: number; verdict: Verdict }
/**
 * Every ride with a result, oldest first. `expectedAt` and `finishedAt` are places as a share of
 * the field, 0 at the front and 1 at the back, so a field of 8 and one of 90 share a chart.
 */
export function raceResults(m: Model): RacePlaces[] {
  return m.sessions.flatMap((race) => {
    const r = race.result;
    if (!r) return [];
    const at = (place: number) => (r.of > 1 ? Math.min(1, (place - 1) / (r.of - 1)) : 0);
    return [{ ...r, race, expectedAt: at(r.expected), finishedAt: at(r.finished), verdict: r.finished < r.expected ? 'better' as const : r.finished > r.expected ? 'worse' as const : 'same' as const }];
  }).reverse();
}
/** How many of the first ten results with a likely range landed inside it. */
export function rangeCheck(results: RacePlaces[]): { logged: number; inside: number } {
  const first = results.filter((r) => r.likely).slice(0, 10);
  return { logged: first.length, inside: first.filter((r) => r.finished >= r.likely![0] && r.finished <= r.likely![1]).length };
}
export const resultLine = (s: Session) => (s.result ? `Expected ${nth(s.result.expected)}, finished ${nth(s.result.finished)}.` : null);
/** A race's best 5 and 20 minutes against the best of the last 90 days. Both come from Intervals.icu. */
export function againstBest(m: Model, s: Session): string | null {
  if (s.sport !== 'ride' || s.day < addDays(m.today, -90)) return null;
  const curve = curveOf(m.power, '90d');
  const parts = [300, 1200].flatMap((secs) => {
    const mine = m.peaks.of.get(s.id)?.[m.peaks.secs.indexOf(secs)] ?? null;
    const best = curveAt(curve, secs);
    return mine === null || best === null ? [] : [[secs / 60, Math.round((mine / best) * 100)] as const];
  });
  return parts.length ? parts.map(([min, share], i) => `Your ${min} min power was ${share}%${i === 0 ? ' of your 90-day best' : ''}.`).join(' ') : null;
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
