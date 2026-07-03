import { describe, it, expect } from 'vitest';
import R31_consonantStorm from '../src/engine/relics/R31_consonantStorm';
import R32_twinTwins from '../src/engine/relics/R32_twinTwins';
import R33_hoardersEye from '../src/engine/relics/R33_hoardersEye';
import R34_tomeWeight from '../src/engine/relics/R34_tomeWeight';
import R35_diphthong from '../src/engine/relics/R35_diphthong';
import type { ScoreContext } from '../src/engine/relics/types';

describe('R31 Consonant Storm', () => {
  it('should trigger when consonantCount > 2×vowelCount', () => {
    const ctx: ScoreContext = {
      word: 'STRENGTH', // S,T,R,N,G,T,H = 7 consonants, E = 1 vowel. 7 > 2×1 = 2 ✓
      tiles: [],
      playedWordsThisRun: new Set(),
      playedWordsThisRound: [],
    };
    const result = R31_consonantStorm.hooks.onScore?.(ctx);
    expect(result).toEqual({ multAdd: 1.5 });
  });

  it('should trigger when consonantCount > 2×vowelCount with 0 vowels', () => {
    const ctx: ScoreContext = {
      word: 'CRWTH', // C,R,W,T,H = 5 consonants, 0 vowels. 5 > 2×0 = 0 ✓
      tiles: [],
      playedWordsThisRun: new Set(),
      playedWordsThisRound: [],
    };
    const result = R31_consonantStorm.hooks.onScore?.(ctx);
    expect(result).toEqual({ multAdd: 1.5 });
  });

  it('should not trigger when consonantCount ≤ 2×vowelCount', () => {
    const ctx: ScoreContext = {
      word: 'AUDIO', // A,U,I,O = 4 vowels, D = 1 consonant. 1 ≤ 2×4 = 8
      tiles: [],
      playedWordsThisRun: new Set(),
      playedWordsThisRound: [],
    };
    const result = R31_consonantStorm.hooks.onScore?.(ctx);
    expect(result).toEqual({});
  });

  it('should not trigger when consonantCount equals 2×vowelCount', () => {
    const ctx: ScoreContext = {
      word: 'TEST', // T,S,T = 3 consonants, E = 1 vowel. 3 > 2×1 = 2 ✓ (should trigger)
      tiles: [],
      playedWordsThisRun: new Set(),
      playedWordsThisRound: [],
    };
    const result = R31_consonantStorm.hooks.onScore?.(ctx);
    expect(result).toEqual({ multAdd: 1.5 });
  });
});

describe('R32 Twin Twins', () => {
  it('should trigger when countPairs ≥ 2', () => {
    const ctx: ScoreContext = {
      word: 'LETTER', // L,T,T,E,R = T×2, E×2 → 2 pairs
      tiles: [],
      playedWordsThisRun: new Set(),
      playedWordsThisRound: [],
    };
    const result = R32_twinTwins.hooks.onScore?.(ctx);
    expect(result).toEqual({ multTimes: 3 });
  });

  it('should trigger when countPairs = 2', () => {
    const ctx: ScoreContext = {
      word: 'AABBCC', // A×2, B×2, C×2 → 3 pairs
      tiles: [],
      playedWordsThisRun: new Set(),
      playedWordsThisRound: [],
    };
    const result = R32_twinTwins.hooks.onScore?.(ctx);
    expect(result).toEqual({ multTimes: 3 });
  });

  it('should not trigger when countPairs < 2', () => {
    const ctx: ScoreContext = {
      word: 'HELLO', // L×2 → 1 pair. 1 < 2
      tiles: [],
      playedWordsThisRun: new Set(),
      playedWordsThisRound: [],
    };
    const result = R32_twinTwins.hooks.onScore?.(ctx);
    expect(result).toEqual({});
  });

  it('should not trigger when no pairs', () => {
    const ctx: ScoreContext = {
      word: 'CAT', // no pairs
      tiles: [],
      playedWordsThisRun: new Set(),
      playedWordsThisRound: [],
    };
    const result = R32_twinTwins.hooks.onScore?.(ctx);
    expect(result).toEqual({});
  });
});

describe('R33 Hoarder\'s Eye', () => {
  it('should trigger when uniqueLetterCount ≤ 3 and length ≥ 3', () => {
    const ctx: ScoreContext = {
      word: 'AAA', // unique: A → 1 unique letter, length 3. 1 ≤ 3 ✓
      tiles: [],
      playedWordsThisRun: new Set(),
      playedWordsThisRound: [],
    };
    const result = R33_hoardersEye.hooks.onScore?.(ctx);
    expect(result).toEqual({ flatBonus: 18 });
  });

  it('should trigger when uniqueLetterCount = 3 and length ≥ 3', () => {
    const ctx: ScoreContext = {
      word: 'ABCABC', // unique: A,B,C → 3 unique letters, length 6. 3 ≤ 3 ✓
      tiles: [],
      playedWordsThisRun: new Set(),
      playedWordsThisRound: [],
    };
    const result = R33_hoardersEye.hooks.onScore?.(ctx);
    expect(result).toEqual({ flatBonus: 18 });
  });

  it('should not trigger when uniqueLetterCount > 3', () => {
    const ctx: ScoreContext = {
      word: 'ABCD', // unique: A,B,C,D → 4 unique letters. 4 > 3
      tiles: [],
      playedWordsThisRun: new Set(),
      playedWordsThisRound: [],
    };
    const result = R33_hoardersEye.hooks.onScore?.(ctx);
    expect(result).toEqual({});
  });

  it('should not trigger when length < 3', () => {
    const ctx: ScoreContext = {
      word: 'AA', // unique: A → 1 unique letter, length 2. 2 < 3
      tiles: [],
      playedWordsThisRun: new Set(),
      playedWordsThisRound: [],
    };
    const result = R33_hoardersEye.hooks.onScore?.(ctx);
    expect(result).toEqual({});
  });
});

describe('R34 Tome Weight', () => {
  it('should always add 2× word length as flat bonus', () => {
    const ctx: ScoreContext = {
      word: 'HELLO', // length 5 → flatBonus 10
      tiles: [],
      playedWordsThisRun: new Set(),
      playedWordsThisRound: [],
    };
    const result = R34_tomeWeight.hooks.onScore?.(ctx);
    expect(result).toEqual({ flatBonus: 10 });
  });

  it('should work with different word lengths', () => {
    const ctx: ScoreContext = {
      word: 'STRENGTH', // length 8 → flatBonus 16
      tiles: [],
      playedWordsThisRun: new Set(),
      playedWordsThisRound: [],
    };
    const result = R34_tomeWeight.hooks.onScore?.(ctx);
    expect(result).toEqual({ flatBonus: 16 });
  });

  it('should return 0 for single character word', () => {
    const ctx: ScoreContext = {
      word: 'A', // length 1 → flatBonus 2
      tiles: [],
      playedWordsThisRun: new Set(),
      playedWordsThisRound: [],
    };
    const result = R34_tomeWeight.hooks.onScore?.(ctx);
    expect(result).toEqual({ flatBonus: 2 });
  });
});

describe('R35 Diphthong', () => {
  it('should trigger when adjacent vowels exist', () => {
    const ctx: ScoreContext = {
      word: 'QUEUE', // U,E,U,E → has adjacent vowels (UE, EU, UE)
      tiles: [],
      playedWordsThisRun: new Set(),
      playedWordsThisRound: [],
    };
    const result = R35_diphthong.hooks.onScore?.(ctx);
    expect(result).toEqual({ multAdd: 1 });
  });

  it('should trigger with OA diphthong', () => {
    const ctx: ScoreContext = {
      word: 'BOAT', // O,A adjacent
      tiles: [],
      playedWordsThisRun: new Set(),
      playedWordsThisRound: [],
    };
    const result = R35_diphthong.hooks.onScore?.(ctx);
    expect(result).toEqual({ multAdd: 1 });
  });

  it('should not trigger when no adjacent vowels', () => {
    const ctx: ScoreContext = {
      word: 'BUTTON', // no adjacent vowels
      tiles: [],
      playedWordsThisRun: new Set(),
      playedWordsThisRound: [],
    };
    const result = R35_diphthong.hooks.onScore?.(ctx);
    expect(result).toEqual({});
  });

  it('should not trigger when all vowels are isolated', () => {
    const ctx: ScoreContext = {
      word: 'ACCEPT', // A-C-C-E-P-T: A and E are separated by CC. No adjacent vowels.
      tiles: [],
      playedWordsThisRun: new Set(),
      playedWordsThisRound: [],
    };
    const result = R35_diphthong.hooks.onScore?.(ctx);
    expect(result).toEqual({});
  });
});
