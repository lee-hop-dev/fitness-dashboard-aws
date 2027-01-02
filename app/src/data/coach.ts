import { addDays, daysBetween } from '../lib/dates';
import { duration, signed } from '../lib/format';
import { lastDay, mean, type Model } from './model';

export type Verdict = 'go' | 'trim' | 'easy' | 'rest' | 'ask';
export type Level = 'good' | 'amber' | 'red' | 'none';
export interface Version { title: string; text: string }
export interface CoachNote { call: string; why: string[]; watch: string | null; forecast: string | null; written: string | null; versions: Partial<Record<Verdict, Version>> }

/**
 * The coach leaves one note in the Intervals.icu calendar, named `COACH 2030-01-31`
 * after the day it is for. Each line starts with a label:
 *
 *   CALL: the headline           WHY: a paragraph, up to three
 *   WATCH: one thing (optional)  WRITTEN: Saturday, 21:15
 *   FORECAST: where a race is likely to end (optional)
 *   GO: title | text             and the same for TRIM, EASY and REST
 */
export function coachNote(m: Model): CoachNote | 'unreadable' | null {
  if (m.coach === null) return null;
  const note: CoachNote = { call: '', why: [], watch: null, forecast: null, written: null, versions: {} };
  for (const line of m.coach.split('\n')) {
    const [, label, text] = /^\s*([A-Z]+):\s*(.+?)\s*$/.exec(line) ?? [];
    if (!label || !text) continue;
    if (label === 'CALL') note.call = text;
    else if (label === 'WHY') note.why.push(text);
    else if (label === 'WATCH') note.watch = text;
    else if (label === 'FORECAST') note.forecast = text;
    else if (label === 'WRITTEN') note.written = text;
    else if (/^(GO|TRIM|EASY|REST)$/.test(label)) {
      const [title = '', ...rest] = text.split('|');
      note.versions[label.toLowerCase() as Verdict] = { title: title.trim(), text: rest.join('|').trim() };
    }
  }
  return note.call ? note : 'unreadable';
}

export interface Signal { name: string; level: Level; text: string }
export interface MorningCall extends Version { verdict: Verdict; signals: Signal[]; waiting: boolean }

const median = (v: number[]) => { const s = [...v].sort((a, b) => a - b); const i = s.length >> 1; return s.length % 2 ? s[i]! : (s[i - 1]! + s[i]!) / 2; };

/**
 * What to do with today's plan, from the last week of readings against the 60 days
 * before it. HRV can hold training back but never adds to it. A missing reading is
 * shown as missing and never counted as normal. The cut-offs are working rules, not
 * published values.
 */
export function readSignals(m: Model): Signal[] {
  const between = (key: 'hrv' | 'rhr' | 'sleep', from: number, to: number) =>
    m.days.filter((d) => d[key] !== null && d.day >= addDays(m.today, -from) && d.day <= addDays(m.today, -to)).map((d) => d[key]!);
  const none = (name: string, text = 'no reading'): Signal => ({ name, level: 'none', text });

  let hrv = none('HRV');
  const base = between('hrv', 66, 7).map(Math.log);
  const week = between('hrv', 6, 0).map(Math.log).sort((a, b) => a - b);
  if (base.length >= 14 && week.length >= 4) {
    const usual = mean(base)!;
    const sd = Math.sqrt(base.reduce((t, v) => t + (v - usual) ** 2, 0) / (base.length - 1));
    const now = mean(week.slice(1))!; // without the lowest night, because one bad night is noise
    const z = sd ? (now - usual) / sd : 0;
    // Under three weeks of history can warn, but not condemn
    const level = z < -1 && base.length >= 21 ? 'red' : z < -0.5 ? 'amber' : 'good';
    hrv = { name: 'HRV', level, text: `${Math.round(Math.exp(now))}, ${level === 'good' ? 'normal' : 'low'}` };
  } else if (week.length) hrv = none('HRV', 'too few readings');

  let rhr = none('Resting HR');
  const usualRhr = between('rhr', 66, 7);
  const rhr3 = between('rhr', 2, 0);
  if (usualRhr.length >= 21 && rhr3.length >= 2) {
    const up = mean(rhr3)! - median(usualRhr);
    rhr = { name: 'Resting HR', level: up >= 10 ? 'red' : up >= 5 ? 'amber' : 'good', text: Math.round(up) ? `${signed(Math.round(up), 0)} bpm` : 'normal' };
  }

  let sleep = none('Sleep');
  const [last] = between('sleep', 0, 0);
  if (last !== undefined) {
    const usual = between('sleep', 34, 7);
    const three = between('sleep', 2, 0);
    const short = usual.length >= 14 && three.length === 3 && median(usual) - mean(three)! > 1;
    sleep = { name: 'Sleep', level: last < 5 ? 'red' : last < 6 || short ? 'amber' : 'good', text: duration(last * 3600) };
  }

  let form = none('Form', 'no data');
  const day = lastDay(m);
  if (day && day.form !== null && daysBetween(day.day, m.today) <= 1) form = { name: 'Form', level: day.form <= -25 ? 'red' : day.form <= -20 ? 'amber' : 'good', text: signed(Math.round(day.form), 0) };
  return [hrv, rhr, sleep, form];
}

export function verdictOf(signals: Signal[]): Verdict {
  const count = (l: Level) => signals.filter((s) => s.level === l).length;
  if (count('red') >= 2) return 'rest';
  if (count('red') || count('amber') >= 2) return 'easy';
  if (count('amber')) return 'trim';
  // Training load alone can hold a session back, but cannot clear one
  return signals.every((s) => s.name === 'Form' || s.level === 'none') ? 'ask' : 'go';
}

export function morningCall(m: Model): MorningCall {
  const signals = readSignals(m);
  const verdict = verdictOf(signals);
  const note = coachNote(m);
  const today = m.plan.filter((p) => p.day === m.today && p.category !== 'NOTE');
  const main = today[0];
  const written = note && note !== 'unreadable' ? note.versions[verdict === 'ask' ? 'go' : verdict] : undefined;
  const name = today.map((p) => p.title).join(', then ');
  const plain: Record<Verdict, Version> = main?.race ? {
    go: { title: name, text: 'Readings are normal. Race it.' },
    trim: { title: name, text: 'Race if you feel right, and add nothing else today.' },
    easy: { title: name, text: 'Your readings are low. Think about sitting this one out.' },
    rest: { title: 'Rest', text: 'Your readings are well down. Don’t race today.' },
    ask: { title: name, text: '' },
  } : {
    go: { title: name, text: 'As planned.' },
    trim: { title: name, text: 'Keep the effort, and drop a repeat or a fifth of the time.' },
    easy: { title: 'Easy, 30 to 45 min', text: `Instead of ${name}. Don’t make it up tomorrow.` },
    rest: { title: 'Rest', text: `Leave out ${name}. Don’t make it up tomorrow.` },
    ask: { title: name, text: '' },
  };
  const free = !main || main.rest;
  const version = written ?? (free ? { title: main ? 'Rest day' : 'Nothing planned', text: '' } : plain[verdict]);
  const latest = m.days.find((d) => d.day === m.today);
  return {
    ...version, verdict, signals, waiting: !latest || (latest.hrv === null && latest.sleep === null),
    ...(verdict === 'ask' && !free ? { text: 'There are no watch readings to go on. If you feel tired or unwell, make it easy.' } : {}),
  };
}

/** The headline when the morning stops a session that last night's note asked for. */
export const overruled = (verdict: Verdict, planned: boolean): string | null =>
  !planned ? null : verdict === 'rest' ? 'Rest today.' : verdict === 'easy' ? 'Take it easy today.' : null;
