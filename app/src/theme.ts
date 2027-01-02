import type { Sport } from './data/model';

export const LIME = '#c8f169';
export const RACE = '#ff8d6b';
export const AMBER = '#ffb27a';
export const COURSE = '#8fa3cf';
/** Longest effort to shortest, cool to hot. */
export const EFFORT_COLOR = ['#6b83d6', '#58c4dd', '#8ff0c0', '#ffd166', '#ff7a59'];
/** What a course rewards, in the colour of the effort it is closest to. Climb and Time trial never share a course. */
export const FACTOR_COLOR: Record<string, string> = { Endurance: '#6b83d6', Climb: '#58c4dd', 'Time trial': '#58c4dd', Pursuit: '#8ff0c0', Punch: '#ffd166', Sprint: '#ff7a59' };
export const SLEEP = '#5b8def';
/** Above and below zero. */
export const UP = '#6fdc8c';
export const DOWN = '#6fc3ff';
export const SPORT_COLOR: Record<Sport, string> = { ride: '#9db8ff', run: '#8ff0c0', row: '#f5e08a', gym: '#e3a9ff', other: '#aab4cf' };
export const ZONE_COLOR = ['#7f93c9', '#6fc3df', '#8ff0c0', '#c8f169', '#ffd166', '#ffb27a', '#ff8d6b'];
export const colorOf = (s: { sport: Sport; race: boolean }) => (s.race ? RACE : SPORT_COLOR[s.sport]);
