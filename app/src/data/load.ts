import { isoDate } from '../lib/dates';
import { buildModel, type Model } from './model';
import type { RawDashboard, RawDetail, RawEvent, RawSegments } from './types';

export class Locked extends Error {}

/** A missing file comes back as the app's own HTML page, so the type is checked too. */
async function json<T>(path: string): Promise<T | null> {
  const r = await fetch(path, { cache: 'no-cache' });
  if (r.status === 401) throw new Locked('The site is locked.');
  if (!r.ok || !(r.headers.get('content-type') ?? '').includes('json')) return null;
  return (await r.json()) as T;
}

export async function loadModel(): Promise<Model> {
  const optional = <T,>(p: Promise<T | null>) => p.catch((e: unknown) => { if (e instanceof Locked) throw e; return null; });
  const [dash, events, segments] = await Promise.all([
    json<RawDashboard>('data/dashboard.json'),
    optional(json<RawEvent[]>('data/upcoming_events.json')),
    optional(json<RawSegments>('data/segments.json')),
  ]);
  if (!dash?.activities) throw new Error('The training data file could not be read.');
  return buildModel(dash, Array.isArray(events) ? events : [], segments ?? {}, isoDate(new Date()));
}

const cache = new Map<string, Promise<RawDetail | null>>();
/** Second-by-second detail. Null means the daily sync never collected it. */
export function loadDetail(id: string): Promise<RawDetail | null> {
  const key = id.startsWith('i') ? id : `i${id}`;
  let hit = cache.get(key);
  if (!hit) {
    hit = json<RawDetail>(`data/streams/${encodeURIComponent(key)}.json`);
    hit.catch(() => cache.delete(key));
    cache.set(key, hit);
  }
  return hit;
}
