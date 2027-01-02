/**
 * The coach writes what it knows about a race as labelled lines in the race's own
 * Intervals.icu entry, so the daily collector brings them here with the calendar.
 *
 *   FIT: 540                                        how well the course suits Lee
 *   RATED: yes                                      whether a forecast means anything
 *   WEIGHTS: Endurance 60, Sprint 40                what the course rewards, in percent
 *   RANKS: Endurance 20, Sprint 4, of 50            his place in the group for each
 *   FORECAST: 8 to 15 of 50, best guess 11, read 9 Mar 21:20
 *   PLAN: one line on how to ride it
 *   COURSE: Long Loop, Hill Island, hilly
 */
export interface RaceCard {
  fit: number | null; rated: boolean | null; plan: string | null; course: string | null;
  weights: { name: string; share: number }[];
  ranks: { of: number; places: { name: string; place: number }[] } | null;
  forecast: { from: number; to: number; of: number; best: number; read: string } | null;
}

/** "Endurance 60, Time trial 30" as pairs. Null if any part is not a name and a number. */
function pairs(text: string): [string, number][] | null {
  const out = text.split(',').map((part) => /^\s*([A-Za-z][A-Za-z ]*?)\s+(\d+)\s*$/.exec(part));
  return out.every((x) => x !== null) ? out.map((x) => [x![1]!, +x![2]!]) : null;
}

/** Each reader fills in the card and says whether it understood the line. */
const READ: Record<string, (card: RaceCard, text: string) => boolean> = {
  FIT: (card, text) => {
    if (!/^\d+$/.test(text)) return false;
    card.fit = +text;
    return true;
  },
  RATED: (card, text) => {
    if (text !== 'yes' && text !== 'no') return false;
    card.rated = text === 'yes';
    return true;
  },
  WEIGHTS: (card, text) => {
    const found = pairs(text);
    if (!found) return false;
    card.weights = found.map(([name, share]) => ({ name, share }));
    return true;
  },
  RANKS: (card, text) => {
    const [, list, of] = /^(.+),\s*of (\d+)$/.exec(text) ?? [];
    const found = list ? pairs(list) : null;
    if (!found || found.some(([, place]) => place < 1 || place > +of!)) return false;
    card.ranks = { of: +of!, places: found.map(([name, place]) => ({ name, place })) };
    return true;
  },
  FORECAST: (card, text) => {
    const m = /^(\d+) to (\d+) of (\d+), best guess (\d+), read (.+)$/.exec(text);
    if (!m) return false;
    const [from, to, of, best] = m.slice(1, 5).map(Number) as [number, number, number, number];
    if (from < 1 || from > to || to > of || best < 1 || best > of) return false;
    card.forecast = { from, to, of, best, read: m[5]! };
    return true;
  },
  PLAN: (card, text) => {
    card.plan = text;
    return true;
  },
  COURSE: (card, text) => {
    card.course = text;
    return true;
  },
};

/**
 * Takes the labelled lines out of a race entry. `rest` is everything else, as written.
 * A line that cannot be read stays in `rest`, so a mistake shows instead of vanishing.
 */
export function readRaceLines(text: string): { card: RaceCard | null; rest: string } {
  const card: RaceCard = { fit: null, rated: null, plan: null, course: null, weights: [], ranks: null, forecast: null };
  let any = false;
  const rest = text.split('\n').filter((line) => {
    const [, label, value] = /^\s*([A-Z]+):\s*(.+?)\s*$/.exec(line) ?? [];
    const read = label && value ? READ[label]?.(card, value) ?? false : false;
    any ||= read;
    return !read;
  });
  return { card: any ? card : null, rest: any ? rest.join('\n').replace(/\n{3,}/g, '\n\n').trim() : text };
}

export interface RaceResult { expected: number; finished: number; of: number; likely: [number, number] | null }
/**
 * Where a race was expected to end and where it did, from the field on the ride:
 *
 *   expected 8, finished 12 of 20
 *   expected 30, likely 25 to 60, finished 41 of 200
 */
export function readResult(text: string | null | undefined): RaceResult | null {
  const m = /^\s*expected (\d+)(?:, likely (\d+) to (\d+))?, finished (\d+) of (\d+)\s*$/.exec(text ?? '');
  if (!m) return null;
  const [expected, finished, of] = [+m[1]!, +m[4]!, +m[5]!];
  const likely: [number, number] | null = m[2] ? [+m[2], +m[3]!] : null;
  if (expected < 1 || finished < 1 || finished > of || (likely && (likely[0] < 1 || likely[0] > likely[1]))) return null;
  return { expected, finished, of, likely };
}
