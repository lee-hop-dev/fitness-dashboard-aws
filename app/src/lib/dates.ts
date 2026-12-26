// Dates are handled as local YYYY-MM-DD strings, because the data is. Going
// through UTC would move late-evening sessions onto the wrong day.
export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const pad = (n: number) => String(n).padStart(2, '0');

export const isoDate = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const parseDay = (s: string) => new Date(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10));

export function addDays(day: string, n: number): string {
  const d = parseDay(day);
  d.setDate(d.getDate() + n);
  return isoDate(d);
}

/** Whole days from `a` to `b`. Rounding absorbs the clock changes. */
export const daysBetween = (a: string, b: string) => Math.round((parseDay(b).getTime() - parseDay(a).getTime()) / 864e5);

/** Monday of the week that `day` falls in. */
export const weekStart = (day: string) => addDays(day, -((parseDay(day).getDay() + 6) % 7));

export function shortDay(day: string, today?: string): string {
  const d = parseDay(day);
  const year = today && day.slice(0, 4) !== today.slice(0, 4) ? ` ${d.getFullYear()}` : '';
  return `${d.getDate()} ${MONTHS[d.getMonth()]!.slice(0, 3)}${year}`;
}
export const longDay = (day: string) => `${parseDay(day).getDate()} ${MONTHS[parseDay(day).getMonth()]}`;
export const weekday = (day: string) => DAYS[parseDay(day).getDay()]!;

/** Month names along the bottom of a chart that ends today. */
export function monthTicks(today: string, days: number, every = 1): [number, string][] {
  const d = parseDay(addDays(today, -days));
  d.setDate(1);
  const out: [number, string][] = [];
  for (;;) {
    d.setMonth(d.getMonth() + 1);
    const f = 1 - (parseDay(today).getTime() - d.getTime()) / 864e5 / days;
    if (f > 0.985) return out;
    if (d.getMonth() % every === 0) out.push([f, MONTHS[d.getMonth()]!.slice(0, 3)]);
  }
}
