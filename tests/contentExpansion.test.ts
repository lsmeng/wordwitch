import { describe, expect, it } from 'vitest';
import {
  CAMPAIGN_EVENT_SPECS,
  EXPANSION_BOSS_SPECS,
  EXPANSION_RELIC_SPECS,
  EXPANSION_SCROLL_SPECS,
  SHOP_EVENT_SPECS,
  specsByTag,
  validateUniqueIds,
} from '@engine/contentExpansion';

describe('content expansion catalog', () => {
  it('keeps ids unique within each catalog', () => {
    expect(validateUniqueIds(EXPANSION_RELIC_SPECS)).toBe(true);
    expect(validateUniqueIds(CAMPAIGN_EVENT_SPECS)).toBe(true);
    expect(validateUniqueIds(SHOP_EVENT_SPECS)).toBe(true);
    expect(validateUniqueIds(EXPANSION_BOSS_SPECS)).toBe(true);
    expect(validateUniqueIds(EXPANSION_SCROLL_SPECS)).toBe(true);
  });

  it('has cursed relics with explicit drawbacks', () => {
    const cursed = specsByTag(EXPANSION_RELIC_SPECS, 'cursed');
    expect(cursed.length).toBeGreaterThanOrEqual(3);
    expect(cursed.every((r) => r.drawback && r.drawback.length > 0)).toBe(true);
  });

  it('has event choices and shop events', () => {
    expect(CAMPAIGN_EVENT_SPECS.length).toBeGreaterThanOrEqual(3);
    expect(CAMPAIGN_EVENT_SPECS.every((e) => e.choices.length >= 2)).toBe(true);
    expect(SHOP_EVENT_SPECS.length).toBeGreaterThanOrEqual(4);
  });

  it('expands boss and scroll design queues', () => {
    expect(EXPANSION_BOSS_SPECS.length).toBeGreaterThanOrEqual(6);
    expect(EXPANSION_SCROLL_SPECS.length).toBeGreaterThanOrEqual(8);
  });
});
