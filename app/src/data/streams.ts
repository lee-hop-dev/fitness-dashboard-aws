type V = (number | null)[];

/** Averages a second-by-second stream into `n` even steps. Gaps stay gaps. */
export function thin(v: V, n: number): (number | null)[] {
  if (v.length <= n) return v.map((x) => x ?? null);
  return Array.from({ length: n }, (_, i) => {
    const part = v.slice(Math.floor((i * v.length) / n), Math.floor(((i + 1) * v.length) / n)).filter((x): x is number => x !== null && x !== undefined);
    return part.length ? part.reduce((a, b) => a + b, 0) / part.length : null;
  });
}

/** Best average over each length of time. `time` carries the seconds, as recording can pause. */
export function bestEfforts(v: V, time: V, lengths: number[]): { x: number; y: number }[] {
  const sum = [0];
  for (let i = 0; i < v.length; i++) sum.push(sum[i]! + (v[i] ?? 0));
  return lengths.flatMap((len) => {
    let best = 0;
    for (let end = len; end <= v.length; end++) {
      // Skip windows that span a pause: they cover more time than they claim
      if ((time[end - 1] ?? end - 1) - (time[end - len] ?? end - len) > len * 1.05 + 2) continue;
      best = Math.max(best, (sum[end]! - sum[end - len]!) / len);
    }
    return best > 0 ? [{ x: len, y: best }] : [];
  });
}

/** Fastest time over each distance, in seconds. */
export function bestTimes(distance: V, time: V, metres: number[]): { x: number; y: number }[] {
  return metres.flatMap((m) => {
    let best = Infinity;
    let from = 0;
    for (let to = 0; to < distance.length; to++) {
      const d = distance[to];
      if (d == null) continue;
      while (from < to && d - (distance[from + 1] ?? 0) >= m) from++;
      const start = distance[from];
      if (start != null && d - start >= m) best = Math.min(best, (time[to] ?? to) - (time[from] ?? from));
    }
    return Number.isFinite(best) && best > 0 ? [{ x: m, y: best }] : [];
  });
}
