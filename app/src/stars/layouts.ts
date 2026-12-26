import type { Session, Sport } from '../data/model';

export interface Box { x: number; y: number; w: number; h: number }
/** x, y, size, opacity */
export type Spot = [number, number, number, number];
export type View = 'today' | 'fitness' | 'ride' | 'body' | 'racing' | 'year';
export interface Star { session: Session; ago: number; a: number; b: number }
export interface Night { day: string; ago: number; hrv: number }
export type Filter = Sport | 'race' | null;
export interface Scene { boxes: Box[]; width: number; height: number; spin: number; filter: Filter; nights: Night[]; span: number }

const TAU = Math.PI * 2;
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
/** Steady pseudo-random values, so a star drifts to the same place each visit. */
export function scatter(k: number, seed: number): number {
  const v = Math.sin(k * 12.9898 + seed * 78.233) * 43758.5453;
  return v - Math.floor(v);
}

export const LOAD_MAX = 155;
export const HR = [95, 185] as const;
export const RIDE_W = [70, 300] as const;
export const RUN_P = [4, 8.5] as const;
export const HRV = [24, 80] as const;
export const RACE_W = [160, 310] as const;
export const BANDS: Record<Sport, number> = { ride: 1, run: 0.72, row: 0.5, gym: 0.34, other: 0.18 };

/** The plotting area inside a window, clear of the labels round its edge. */
export const plot = (b: Box) => ({ left: b.x + 52, right: b.x + b.w - 12, top: b.y + 34, bottom: b.y + b.h - 30 });
export const along = (v: number, [lo, hi]: readonly [number, number]) => clamp((v - lo) / (hi - lo), 0, 1);

export function galaxy(b: Box) {
  const small = b.w < 600;
  const rx = b.w * (small ? 0.4 : 0.42);
  return { cx: b.x + b.w / 2, cy: b.y + b.h / 2, rx, ry: Math.min(b.h * 0.4, rx * 0.75) };
}
export const yearAngle = (ago: number, spin: number) => (-ago / 365) * TAU - Math.PI / 2 + spin;
export function onGalaxy(b: Box, angle: number, r: number): [number, number] {
  const g = galaxy(b);
  return [g.cx + Math.cos(angle) * g.rx * r, g.cy + Math.sin(angle) * g.ry * r - Math.cos(angle) * g.ry * r * 0.14];
}

const drift = (s: Star, sc: Scene): Spot => [s.a * sc.width, s.b * Math.min(sc.height, 1400), 0.55, 0.2];

export function place(s: Star, k: number, view: View, sc: Scene): Spot {
  const box = sc.boxes[0];
  if (!box || !box.w) return drift(s, sc);
  const p = plot(box);
  const x = p.left + (1 - s.ago / sc.span) * (p.right - p.left);
  const { session: q } = s;
  switch (view) {
    case 'today': {
      const angle = yearAngle(s.ago, sc.spin);
      const r = Math.min(box.w * 0.47, box.h * 0.5) * (0.82 + s.a * 0.17);
      const fresh = s.ago <= 28;
      return [box.x + box.w / 2 + Math.cos(angle) * r, box.y + box.h / 2 + Math.sin(angle) * r * 0.96, fresh ? 1.25 : 0.62, fresh ? 1 : 0.5];
    }
    case 'fitness':
      return q.load === null ? drift(s, sc) : [x, p.bottom - clamp(q.load / LOAD_MAX, 0, 1) * (p.bottom - p.top), 0.95, 1];
    case 'ride': {
      const run = q.sport === 'run';
      const b = run ? sc.boxes[1] : box;
      if (!b || q.hr === null || (run ? !q.speed : q.sport !== 'ride' || q.watts === null)) return drift(s, sc);
      const z = plot(b);
      const across = z.left + along(q.hr, HR) * (z.right - z.left);
      return run
        ? [across, z.top + along(1000 / 60 / q.speed!, RUN_P) * (z.bottom - z.top), 0.95, 1]
        : [across, z.bottom - along(q.watts!, RIDE_W) * (z.bottom - z.top), 0.85, 1];
    }
    case 'body': {
      const night = sc.nights[k];
      if (!night) return drift(s, sc);
      const first = sc.nights[0]!.ago;
      const last = sc.nights[sc.nights.length - 1]!.ago;
      return [p.left + ((first - night.ago) / Math.max(1, first - last)) * (p.right - p.left), p.bottom - along(night.hrv, HRV) * (p.bottom - p.top), 1, 1];
    }
    case 'racing':
      return q.race && q.watts !== null ? [x, p.bottom - along(q.watts, RACE_W) * (p.bottom - p.top), 1.15, 1] : drift(s, sc);
    case 'year': {
      const angle = yearAngle(s.ago, sc.spin);
      const [gx, gy] = onGalaxy(box, angle, BANDS[q.sport] + (s.a - 0.5) * 0.15);
      const shown = sc.filter === null || (sc.filter === 'race' ? q.race : q.sport === sc.filter);
      return [gx, gy, 1 + 0.25 * Math.sin(angle), shown ? 1 : 0.1];
    }
  }
}
