import { curveIndex, curveOf, type Curve, type Model, type Origin, type Session } from './model';

export interface Best { x: number; now: number | null; nowFrom: Origin | null; year: number | null; yearFrom: Origin | null; yearShare: number | null; best: number; bestFrom: Origin | null; share: number | null }

/**
 * The last 90 days and the last 12 months against the best ever, effort by effort.
 * `share` is how much of the best ever is there now: power now over best power, or
 * best time over time now. `yearShare` is the same for the 12 months.
 */
export function against(m: Model, sport: 'ride' | 'run', at: number[]): Best[] {
  const curves = sport === 'run' ? m.pace : m.power;
  const find = (c: Curve | undefined, x: number) => {
    const i = curveIndex(c, x);
    return i < 0 ? null : { v: c!.y[i]!, from: c!.from[i] ?? null };
  };
  return at.flatMap((x) => {
    const best = find(curveOf(curves, 'all'), x);
    const now = find(curveOf(curves, '90d'), x);
    const year = find(curveOf(curves, '1y'), x);
    if (!best) return [];
    const of = (e: ReturnType<typeof find>) => (e ? (sport === 'run' ? best.v / e.v : e.v / best.v) : null);
    return [{ x, now: now?.v ?? null, nowFrom: now?.from ?? null, year: year?.v ?? null, yearFrom: year?.from ?? null, yearShare: of(year), best: best.v, bestFrom: best.from, share: of(now) }];
  });
}

export interface Peers { label: string; unit: string; values: number[]; mine: number; rank: number }
/** Where a session sits among others of its kind, by power on the bike or pace on foot. */
export function peers(m: Model, s: Session): Peers | null {
  const key = s.sport === 'ride' ? 'watts' : s.sport === 'run' || s.sport === 'row' ? 'speed' : 'hr';
  const mine = s[key];
  if (mine === null) return null;
  const like = m.sessions.filter((o) => o.sport === s.sport && o.race === s.race && o[key] !== null && (o.secs ?? 0) >= 600 === (s.secs ?? 0) >= 600);
  if (like.length < 4) return null;
  const kind = s.race ? 'races' : { ride: 'rides', run: 'runs', row: 'rows', gym: 'gym sessions', other: 'sessions' }[s.sport];
  const values = like.map((o) => o[key]!);
  return { label: kind, unit: key, values, mine, rank: values.filter((v) => v > mine).length + 1 };
}
