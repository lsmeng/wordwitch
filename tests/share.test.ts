import { describe, expect, it } from 'vitest';
import { emptyMeta, recordChallengeResult, recordDailyResult } from '@engine/meta';
import { buildShareLines, shareFilename } from '@ui/share';

describe('share helpers', () => {
  it('appends optional run context lines', () => {
    const lines = buildShareLines(emptyMeta(), ['每日挑战 2026-07-07', 'Seed 123']);
    expect(lines).toContain('每日挑战 2026-07-07');
    expect(lines).toContain('Seed 123');
  });

  it('includes daily and fixed challenge progress', () => {
    let meta = emptyMeta();
    meta = recordDailyResult(meta, '2026-07-07', true, 1);
    meta = recordChallengeResult(meta, 'boss-rush', true, 100);
    expect(buildShareLines(meta)).toContain('每日通关 1 · 挑战通关 1');
  });

  it('includes the next achievement target', () => {
    const lines = buildShareLines(emptyMeta());
    expect(lines.some((line) => line.startsWith('下个目标 '))).toBe(true);
  });

  it('formats filenames by local date', () => {
    expect(shareFilename(new Date(2026, 6, 7))).toBe('wordwitch-stats-20260707.png');
  });
});
