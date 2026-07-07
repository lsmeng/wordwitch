import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { FONT_BODY, MIN_TOUCH_SIZE } from '@ui/constants';

describe('mobile shell readiness', () => {
  const indexHtml = readFileSync(resolve(process.cwd(), 'index.html'), 'utf8');

  it('keeps iOS safe-area viewport support enabled', () => {
    expect(indexHtml).toContain('viewport-fit=cover');
    expect(indexHtml).toContain('var(--safe-area-inset-top, env(safe-area-inset-top))');
    expect(indexHtml).toContain('var(--safe-area-inset-right, env(safe-area-inset-right))');
    expect(indexHtml).toContain('var(--safe-area-inset-bottom, env(safe-area-inset-bottom))');
    expect(indexHtml).toContain('var(--safe-area-inset-left, env(safe-area-inset-left))');
  });

  it('keeps touch-only mobile browser gestures from fighting the game canvas', () => {
    expect(indexHtml).toContain('overscroll-behavior: none');
    expect(indexHtml).toContain('touch-action: none');
    expect(indexHtml).toContain('-webkit-tap-highlight-color: transparent');
  });

  it('keeps the narrow or landscape viewport guard wired', () => {
    expect(indexHtml).toContain('id="orientation-guard"');
    expect(indexHtml).toContain('@media (orientation: landscape), (max-width: 340px)');
    expect(indexHtml).toContain('display: flex');
  });

  it('keeps the shared minimum touch size at Apple and Android guidance level', () => {
    expect(MIN_TOUCH_SIZE).toBeGreaterThanOrEqual(44);
  });

  it('prefers CJK-capable system fonts before Latin web fonts for canvas text', () => {
    expect(FONT_BODY.indexOf('PingFang SC')).toBeLessThan(FONT_BODY.indexOf('Inter'));
  });
});
