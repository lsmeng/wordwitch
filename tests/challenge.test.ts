import { describe, expect, it } from 'vitest';
import { dailyLabel, dailySeed, isDailyRequested, seedFromKey, utcDateKey } from '@engine/challenge';

describe('daily challenge helpers', () => {
  it('uses UTC date keys', () => {
    expect(utcDateKey(new Date('2026-07-07T00:30:00.000Z'))).toBe('2026-07-07');
    expect(utcDateKey(new Date('2026-07-06T23:59:59.000Z'))).toBe('2026-07-06');
  });

  it('produces stable uint32 seeds from keys', () => {
    const a = seedFromKey('Wordwitch Daily:2026-07-07');
    const b = seedFromKey('Wordwitch Daily:2026-07-07');
    const c = seedFromKey('Wordwitch Daily:2026-07-08');
    expect(a).toBe(b);
    expect(a).not.toBe(c);
    expect(a).toBeGreaterThanOrEqual(0);
    expect(a).toBeLessThanOrEqual(0xffffffff);
  });

  it('dailySeed and label are deterministic for a supplied date', () => {
    const date = new Date('2026-07-07T12:00:00.000Z');
    expect(dailySeed(date)).toBe(seedFromKey('Wordwitch Daily:2026-07-07'));
    expect(dailyLabel(date)).toBe('每日挑战 2026-07-07');
  });

  it('detects ?daily=1 only', () => {
    expect(isDailyRequested('?daily=1')).toBe(true);
    expect(isDailyRequested('?daily=0')).toBe(false);
    expect(isDailyRequested('?demo=1&daily=1')).toBe(true);
    expect(isDailyRequested('not a normal query')).toBe(false);
  });
});
