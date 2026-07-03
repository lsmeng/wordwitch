import { describe, it, expect } from 'vitest';
import { scoreWord, lengthMultFor, type ScoredTile } from '@engine/scoring';

/**
 * 造牌:letter, baseScore, bonusScore=0, mult=1(除非指定)。
 * ScoredTile 就是 Tile(见 docs/tiles.md),故补上 id/enchants 以满足完整类型。
 */
let tileSeq = 0;
function t(letter: string, baseScore: number, bonusScore = 0, mult = 1): ScoredTile {
  tileSeq += 1;
  return { id: `${letter}#test${tileSeq}`, letter, baseScore, bonusScore, mult, enchants: [] };
}

describe('lengthMultFor', () => {
  it('长度倍率阶梯', () => {
    expect(lengthMultFor(1)).toBe(1);
    expect(lengthMultFor(2)).toBe(1);
    expect(lengthMultFor(3)).toBe(1);
    expect(lengthMultFor(4)).toBe(1.5);
    expect(lengthMultFor(5)).toBe(2);
    expect(lengthMultFor(6)).toBe(3);
    expect(lengthMultFor(7)).toBe(5);
    expect(lengthMultFor(8)).toBe(8);
    expect(lengthMultFor(9)).toBe(8);
  });
});

describe('docs/scoring.md §5 手算样例', () => {
  it('#1 CAT streak=0 → 5', () => {
    const score = scoreWord({
      tiles: [t('C', 3), t('A', 1), t('T', 1)],
      streakLevel: 0,
    });
    expect(score).toBe(5);
  });

  it('#2 CAT streak=1 → 6', () => {
    const score = scoreWord({
      tiles: [t('C', 3), t('A', 1), t('T', 1)],
      streakLevel: 1,
    });
    expect(score).toBe(6);
  });

  it('#3 DOG streak=0 → 5', () => {
    const score = scoreWord({
      tiles: [t('D', 2), t('O', 1), t('G', 2)],
      streakLevel: 0,
    });
    expect(score).toBe(5);
  });

  it('#4 QUIZ streak=0 → 33', () => {
    const score = scoreWord({
      tiles: [t('Q', 10), t('U', 1), t('I', 1), t('Z', 10)],
      streakLevel: 0,
    });
    expect(score).toBe(33);
  });

  it('#5 QUIZ streak=2 → 50 (49.5→50)', () => {
    const score = scoreWord({
      tiles: [t('Q', 10), t('U', 1), t('I', 1), t('Z', 10)],
      streakLevel: 2,
    });
    expect(score).toBe(50);
  });

  it('#6 QUIZ = Q(10+4) U(1×2) I1 Z10, streak=1 → 51 (50.625→51)', () => {
    const score = scoreWord({
      tiles: [t('Q', 10, 4), t('U', 1, 0, 2), t('I', 1), t('Z', 10)],
      streakLevel: 1,
    });
    expect(score).toBe(51);
  });

  it('#7 HOUSE streak=0 → 16', () => {
    const score = scoreWord({
      tiles: [t('H', 4), t('O', 1), t('U', 1), t('S', 1), t('E', 1)],
      streakLevel: 0,
    });
    expect(score).toBe(16);
  });

  it('#8 PLANET streak=0 → 24', () => {
    const score = scoreWord({
      tiles: [t('P', 3), t('L', 1), t('A', 1), t('N', 1), t('E', 1), t('T', 1)],
      streakLevel: 0,
    });
    expect(score).toBe(24);
  });

  it('#9 WITCHES streak=0 → 75', () => {
    const score = scoreWord({
      tiles: [
        t('W', 4), t('I', 1), t('T', 1), t('C', 3), t('H', 4), t('E', 1), t('S', 1),
      ],
      streakLevel: 0,
    });
    expect(score).toBe(75);
  });

  it('#10 SPELLING streak=0 → 88', () => {
    const score = scoreWord({
      tiles: [
        t('S', 1), t('P', 3), t('E', 1), t('L', 1), t('L', 1), t('I', 1), t('N', 1), t('G', 2),
      ],
      streakLevel: 0,
    });
    expect(score).toBe(88);
  });

  it('#11 QUIXOTIC streak=0 → 208', () => {
    const score = scoreWord({
      tiles: [
        t('Q', 10), t('U', 1), t('I', 1), t('X', 8), t('O', 1), t('T', 1), t('I', 1), t('C', 3),
      ],
      streakLevel: 0,
    });
    expect(score).toBe(208);
  });

  it('#12 QUIXOTIC streak=4 → 416', () => {
    const score = scoreWord({
      tiles: [
        t('Q', 10), t('U', 1), t('I', 1), t('X', 8), t('O', 1), t('T', 1), t('I', 1), t('C', 3),
      ],
      streakLevel: 4,
    });
    expect(score).toBe(416);
  });

  it('#13 CAT streak=0 lengthFlatBonus=10 → 15', () => {
    const score = scoreWord({
      tiles: [t('C', 3), t('A', 1), t('T', 1)],
      streakLevel: 0,
      lengthFlatBonus: 10,
    });
    expect(score).toBe(15);
  });

  it('#14 CAT streak=0 relicFlatBonus=20 → 25', () => {
    const score = scoreWord({
      tiles: [t('C', 3), t('A', 1), t('T', 1)],
      streakLevel: 0,
      relicFlatBonus: 20,
    });
    expect(score).toBe(25);
  });

  it('#15 CAT streak=0 relicMult=3 → 15', () => {
    const score = scoreWord({
      tiles: [t('C', 3), t('A', 1), t('T', 1)],
      streakLevel: 0,
      relicMult: 3,
    });
    expect(score).toBe(15);
  });

  it('#16 HOUSE streak=1 relicFlatBonus=10 relicMult=2 → 90', () => {
    const score = scoreWord({
      tiles: [t('H', 4), t('O', 1), t('U', 1), t('S', 1), t('E', 1)],
      streakLevel: 1,
      relicFlatBonus: 10,
      relicMult: 2,
    });
    expect(score).toBe(90);
  });

  it('#17 AXE = A1 X(8×2) E1 streak=0 → 18', () => {
    const score = scoreWord({
      tiles: [t('A', 1), t('X', 8, 0, 2), t('E', 1)],
      streakLevel: 0,
    });
    expect(score).toBe(18);
  });

  it('#18 ZAP = Z(10×4) A1 P3 streak=0 → 44', () => {
    const score = scoreWord({
      tiles: [t('Z', 10, 0, 4), t('A', 1), t('P', 3)],
      streakLevel: 0,
    });
    expect(score).toBe(44);
  });

  it('#19 ZIT = Z(10+4×2) I1 T1 streak=0 → 30', () => {
    const score = scoreWord({
      tiles: [t('Z', 10, 4, 2), t('I', 1), t('T', 1)],
      streakLevel: 0,
    });
    expect(score).toBe(30);
  });

  it('#20 CAT(重复词,streak 被重置为 0) → 5', () => {
    const score = scoreWord({
      tiles: [t('C', 3), t('A', 1), t('T', 1)],
      streakLevel: 0,
    });
    expect(score).toBe(5);
  });

  it('#21 QUARTZ streak=3 relicMult=2 → 252', () => {
    const score = scoreWord({
      tiles: [t('Q', 10), t('U', 1), t('A', 1), t('R', 1), t('T', 1), t('Z', 10)],
      streakLevel: 3,
      relicMult: 2,
    });
    expect(score).toBe(252);
  });
});
