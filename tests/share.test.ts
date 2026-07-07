import { describe, expect, it } from 'vitest';
import { emptyMeta } from '@engine/meta';
import { buildShareLines, shareFilename } from '@ui/share';

describe('share helpers', () => {
  it('appends optional run context lines', () => {
    const lines = buildShareLines(emptyMeta(), ['每日挑战 2026-07-07', 'Seed 123']);
    expect(lines).toContain('每日挑战 2026-07-07');
    expect(lines).toContain('Seed 123');
  });

  it('formats filenames by local date', () => {
    expect(shareFilename(new Date(2026, 6, 7))).toBe('wordwitch-stats-20260707.png');
  });
});
