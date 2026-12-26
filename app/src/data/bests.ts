import { curveIndex, type Curve, type Model, type Origin, type Session } from './model';

export interface Best { x: number; now: number | null; nowFrom: Origin | null; best: number; bestFrom: Origin | null; share: number | null }

/**
 * The last 90 days against the best ever, effort by effort. `share` is how much
 * of the best is there now: power now over best power, or best time over time now.
 */
export function against(m: Model, sport: 'ride' | 'run', at: number[]): Best[] {
  const curves = sport === 'run' ? m.pace : m.power;
  const find = (c: Curve | undefined, x: number) => {
    const i = curveIndex(c, x);
    return i < 0 ? null : { v: c!.y[i]!, from: c!.from[i] ?? null };
  };
  return at.flatMap((x) => {
    const best = find(curves.find((c) => c.allTime), x);
    const now = find(curves.find((c) => !c.allTime), x);
    if (!best) return [];
    return [{ x, now: now?.v ?? null, nowFrom: now?.from ?? null, best: best.v, bestFrom: best.from, share: now ? (sport === 'run' ? best.v / now.v : now.v / best.v) : null }];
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
