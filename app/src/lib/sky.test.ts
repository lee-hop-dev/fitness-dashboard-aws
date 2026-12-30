import { existsSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { addDays } from './dates';
import { SKIES, skyFor } from './sky';

describe('background photos', () => {
  const days = Array.from({ length: SKIES.length * 2 }, (_, i) => skyFor(addDays('2026-12-28', i)).file);
  it('keeps each photo for two days and shows them all before repeating', () => {
    expect(new Set(days).size).toBe(SKIES.length);
    const start = days[0] === days[1] ? 0 : 1;
    for (let i = start; i + 1 < days.length; i += 2) expect(days[i]).toBe(days[i + 1]);
    expect(skyFor(addDays('2026-12-28', SKIES.length * 2)).file).toBe(days[0]);
  });
  it('works for dates before the count starts', () => expect(SKIES).toContain(skyFor('2025-06-01')));
  it('has every file, none too heavy', () => {
    for (const s of SKIES) {
      const file = join(import.meta.dirname, '../../public/sky', `${s.file}.webp`);
      expect(existsSync(file), s.file).toBe(true);
      expect(statSync(file).size).toBeLessThan(235_000);
    }
  });
});
