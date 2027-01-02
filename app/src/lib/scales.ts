import { clock } from './format';

/** Whole-number marks up the side of a chart. The first is the bottom, the last the top. */
export interface Axis { ticks: number[]; text?: (v: number) => string }

const steps = (lo: number, hi: number, by: number) => Array.from({ length: Math.round((hi - lo) / by) + 1 }, (_, i) => +(lo + i * by).toFixed(6));
export const fixed = (lo: number, hi: number, by: number, text?: Axis['text']): Axis => ({ ticks: steps(lo, hi, by), text });

/** A fixed scale that only ever grows, and only by whole steps, when the data will not fit. */
export function atLeast(values: (number | null)[], lo: number, hi: number, by: number, text?: Axis['text']): Axis {
  const v = values.filter((x): x is number => x !== null);
  const min = Math.min(lo, ...v);
  const max = Math.max(hi, ...v);
  let step = by;
  while ((Math.ceil(max / step) - Math.floor(min / step)) > 9) step *= 2;
  return fixed(Math.floor(min / step) * step, Math.ceil(max / step) * step, step, text);
}

type Sport = 'ride' | 'run' | 'row' | 'gym' | 'other';
/**
 * One scale for each measure in each sport, so two sessions can be compared by
 * eye. These never move. Anything past the end is drawn at the edge, and the
 * chart's heading gives the true highest.
 */
export const TRACE = {
  power: (s: Sport) => (s === 'run' ? fixed(0, 500, 100) : fixed(0, 400, 50)),
  heart: () => fixed(80, 200, 20),
  speed: () => fixed(0, 80, 20),
  pace: () => fixed(180, 540, 60, clock),
  split: () => fixed(90, 180, 15, clock),
  cadence: (s: Sport) => (s === 'run' ? fixed(120, 200, 20) : s === 'row' ? fixed(16, 40, 4) : fixed(0, 120, 20)),
};
/** Race power, longest effort first. The three long ones share a scale, so switching between them compares them. */
export const RACE_POWER: [number, number][] = [[400, 50], [400, 50], [400, 50], [600, 100], [1000, 200]];
/** Places as a share of the field, so every race fits one scale. Drawn upside down, with the front at the top. */
export const PLACE = fixed(0, 1, 0.5, (v) => (v === 0 ? 'Front' : v === 1 ? 'Back' : 'Middle'));
export const POWER_CURVE = fixed(0, 1400, 200);
export const PACE_CURVE = fixed(180, 420, 60, clock);

/** Height is the one measure that has to follow the course: 50 m steps, at least 100 m tall. */
export function heightAxis(values: (number | null)[]): Axis {
  const v = values.filter((x): x is number => x !== null);
  const lo = Math.floor(Math.min(...v) / 50) * 50;
  return atLeast(v, lo, lo + 100, 50);
}

const TIME_STEPS = [60, 120, 300, 600, 900, 1200, 1800, 3600, 7200];
/** Round times along the bottom, placed where the recording reached them. */
export function timeTicks(time: (number | null)[], most = 7): [number, string][] {
  const end = [...time].reverse().find((v) => v !== null) ?? 0;
  if (!end) return [];
  const by = TIME_STEPS.find((s) => end / s <= most) ?? 14400;
  const out: [number, string][] = [];
  for (let t = 0; t <= end; t += by) {
    const i = time.findIndex((v) => v !== null && v >= t);
    if (i >= 0) out.push([i / (time.length - 1), t === 0 ? '0' : t % 3600 === 0 && by >= 1800 ? `${t / 3600} h` : `${Math.round(t / 60)} min`]);
  }
  return out;
}
