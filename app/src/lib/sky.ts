import { daysBetween } from './dates';

export interface Sky { file: string; by: string }
/** Background photos, all under the Unsplash licence. Every one is 1800 px wide and at most 230 KB. */
export const SKIES: Sky[] = [
  { file: 'voros', by: 'Benjamin Voros' }, { file: 'maji', by: 'Sarthaak Maji' }, { file: 'siu', by: 'Brandon Siu' }, { file: 'carr', by: 'Patrick Carr' },
  { file: 'volkov', by: 'Denis Volkov' }, { file: 'botha', by: 'Phil Botha' }, { file: 'voss', by: 'Embla Voss' }, { file: 'joshua', by: 'Explore with Joshua' },
];

/** The date picks the photo, so every device shows the same one. It changes every second day. */
export function skyFor(day: string): Sky {
  const n = SKIES.length;
  return SKIES[((Math.floor(daysBetween('2026-01-01', day) / 2) % n) + n) % n]!;
}

/** Only the photo in use is downloaded. */
export const showSky = (day: string) => document.documentElement.style.setProperty('--sky', `url("/sky/${skyFor(day).file}.webp")`);
