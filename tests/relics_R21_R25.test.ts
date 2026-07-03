import { describe, it, expect } from 'vitest';
import tinyTitan from '@engine/relics/R21_tinyTitan';
import vowelTax from '@engine/relics/R22_vowelTax';
import halfMirror from '@engine/relics/R23_halfMirror';
import gildedTongue from '@engine/relics/R24_gildedTongue';
import streakRider from '@engine/relics/R25_streakRider';
import type { ScoreContext } from '@engine/relics/types';

/** 造一个最小 ScoreContext。 */
function ctxFor(
  word: string,
  tiles: any[] = [],
  playedWordsThisRound: string[] = []
): ScoreContext {
  return {
    word,
    tiles,
    playedWordsThisRun: new Set(),
    playedWordsThisRound,
  };
}

describe('R21 Tiny Titan', () => {
  it('词长==3时 multTimes ×1.5', () => {
    const ctx = ctxFor('CAT');
    const result = tinyTitan.hooks.onScore!(ctx);
    expect(result.multTimes).toBe(1.5);
  });

  it('词长!=3时不触发返回 {}', () => {
    const ctx = ctxFor('CATS');
    const result = tinyTitan.hooks.onScore!(ctx);
    expect(result).toEqual({});
  });

  it('词长==2时不触发', () => {
    const ctx = ctxFor('AT');
    const result = tinyTitan.hooks.onScore!(ctx);
    expect(result).toEqual({});
  });

  it('词长==4时不触发', () => {
    const ctx = ctxFor('WORD');
    const result = tinyTitan.hooks.onScore!(ctx);
    expect(result).toEqual({});
  });
});

describe('R22 Vowel Tax', () => {
  it('每个辅音 flatBonus += 3×个数', () => {
    const ctx = ctxFor('CATS'); // C,T,S=3个辅音 → 3×3=9
    const result = vowelTax.hooks.onScore!(ctx);
    expect(result.flatBonus).toBe(9);
  });

  it('词中无辅音返回 {}', () => {
    const ctx = ctxFor('AEIOU'); // 全元音
    const result = vowelTax.hooks.onScore!(ctx);
    expect(result).toEqual({});
  });

  it('混合元音辅音', () => {
    const ctx = ctxFor('HOUSE'); // H,S=2个辅音 → 2×3=6
    const result = vowelTax.hooks.onScore!(ctx);
    expect(result.flatBonus).toBe(6);
  });

  it('单个辅音', () => {
    const ctx = ctxFor('AT'); // T=1个辅音 → 1×3=3
    const result = vowelTax.hooks.onScore!(ctx);
    expect(result.flatBonus).toBe(3);
  });
});

describe('R23 Half Mirror', () => {
  it('首末字母相同时 multTimes ×2', () => {
    const ctx = ctxFor('LEVEL'); // L==L
    const result = halfMirror.hooks.onScore!(ctx);
    expect(result.multTimes).toBe(2);
  });

  it('首末字母不同时返回 {}', () => {
    const ctx = ctxFor('WORD'); // W!=D
    const result = halfMirror.hooks.onScore!(ctx);
    expect(result).toEqual({});
  });

  it('长度1返回 false', () => {
    const ctx = ctxFor('A');
    const result = halfMirror.hooks.onScore!(ctx);
    expect(result).toEqual({});
  });

  it('大小写不敏感', () => {
    const ctx = ctxFor('LeVeL'); // l==l(忽略大小写)
    const result = halfMirror.hooks.onScore!(ctx);
    expect(result.multTimes).toBe(2);
  });
});

describe('R24 Gilded Tongue', () => {
  it('tiles baseScore总和≥15时 multAdd +2', () => {
    const tiles = [
      { id: 'a', letter: 'Q', baseScore: 10, bonusScore: 0, mult: 1, enchants: [] },
      { id: 'b', letter: 'Z', baseScore: 5, bonusScore: 0, mult: 1, enchants: [] },
    ];
    const ctx = ctxFor('QZ', tiles); // 10+5=15
    const result = gildedTongue.hooks.onScore!(ctx);
    expect(result.multAdd).toBe(2);
  });

  it('tiles baseScore总和<15时返回 {}', () => {
    const tiles = [
      { id: 'a', letter: 'A', baseScore: 5, bonusScore: 0, mult: 1, enchants: [] },
      { id: 'b', letter: 'T', baseScore: 1, bonusScore: 0, mult: 1, enchants: [] },
    ];
    const ctx = ctxFor('AT', tiles); // 5+1=6
    const result = gildedTongue.hooks.onScore!(ctx);
    expect(result).toEqual({});
  });

  it('空 tiles 返回 {}', () => {
    const ctx = ctxFor('WORD', []);
    const result = gildedTongue.hooks.onScore!(ctx);
    expect(result).toEqual({});
  });

  it('baseScore总和 > 15 也触发', () => {
    const tiles = [
      { id: 'a', letter: 'Q', baseScore: 10, bonusScore: 0, mult: 1, enchants: [] },
      { id: 'b', letter: 'Z', baseScore: 10, bonusScore: 0, mult: 1, enchants: [] },
    ];
    const ctx = ctxFor('QZ', tiles); // 10+10=20
    const result = gildedTongue.hooks.onScore!(ctx);
    expect(result.multAdd).toBe(2);
  });

  it('多个 tiles 求和正确', () => {
    const tiles = [
      { id: 'a', letter: 'A', baseScore: 8, bonusScore: 0, mult: 1, enchants: [] },
      { id: 'b', letter: 'B', baseScore: 4, bonusScore: 0, mult: 1, enchants: [] },
      { id: 'c', letter: 'C', baseScore: 3, bonusScore: 0, mult: 1, enchants: [] },
    ];
    const ctx = ctxFor('ABC', tiles); // 8+4+3=15
    const result = gildedTongue.hooks.onScore!(ctx);
    expect(result.multAdd).toBe(2);
  });
});

describe('R25 Streak Rider', () => {
  it('playedWordsThisRound.length>0时 multAdd += 0.5×个数', () => {
    const ctx = ctxFor('WORD', [], ['CAT', 'DOG']);
    const result = streakRider.hooks.onScore!(ctx);
    expect(result.multAdd).toBe(1); // 0.5 * 2 = 1
  });

  it('playedWordsThisRound为空返回 {}', () => {
    const ctx = ctxFor('WORD', [], []);
    const result = streakRider.hooks.onScore!(ctx);
    expect(result).toEqual({});
  });

  it('单个词', () => {
    const ctx = ctxFor('WORD', [], ['CAT']);
    const result = streakRider.hooks.onScore!(ctx);
    expect(result.multAdd).toBe(0.5); // 0.5 * 1 = 0.5
  });

  it('多个词', () => {
    const ctx = ctxFor('WORD', [], ['CAT', 'DOG', 'BIRD', 'FISH']);
    const result = streakRider.hooks.onScore!(ctx);
    expect(result.multAdd).toBe(2); // 0.5 * 4 = 2
  });

  it('10个词', () => {
    const words = Array.from({ length: 10 }, (_, i) => `WORD${i}`);
    const ctx = ctxFor('FINAL', [], words);
    const result = streakRider.hooks.onScore!(ctx);
    expect(result.multAdd).toBe(5); // 0.5 * 10 = 5
  });
});
