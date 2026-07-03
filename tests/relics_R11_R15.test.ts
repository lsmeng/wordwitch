import { describe, it, expect } from 'vitest';
import eHoarder from '@engine/relics/R11_eHoarder';
import longTail from '@engine/relics/R12_longTail';
import consonantChain from '@engine/relics/R13_consonantChain';
import vowelChoir from '@engine/relics/R14_vowelChoir';
import doubleHex from '@engine/relics/R15_doubleHex';
import type { ScoreContext } from '@engine/relics/index';

/** 造一个最小 ScoreContext。 */
function ctxFor(word: string): ScoreContext {
  return {
    word,
    tiles: [],
    playedWordsThisRun: new Set(),
    playedWordsThisRound: [],
  };
}

describe('R11 e-hoarder', () => {
  it('触发:CHEESE 有 3 个 E → flatBonus 12', () => {
    const mod = eHoarder.hooks.onScore!(ctxFor('CHEESE'));
    expect(mod).toEqual({ flatBonus: 12 });
  });
  it('触发:ENGINEER 有 3 个 E → flatBonus 12', () => {
    const mod = eHoarder.hooks.onScore!(ctxFor('ENGINEER'));
    expect(mod).toEqual({ flatBonus: 12 });
  });
  it('不触发:HELLO 有 1 个 E → flatBonus 4', () => {
    const mod = eHoarder.hooks.onScore!(ctxFor('HELLO'));
    expect(mod).toEqual({ flatBonus: 4 });
  });
  it('不触发:RHYTHM 无 E → 无加成', () => {
    const mod = eHoarder.hooks.onScore!(ctxFor('RHYTHM'));
    expect(mod).toEqual({});
  });
});

describe('R12 long-tail', () => {
  it('触发:QUICKLY 长度 7 → multAdd 1', () => {
    const mod = longTail.hooks.onScore!(ctxFor('QUICKLY'));
    expect(mod).toEqual({ multAdd: 1 });
  });
  it('触发:ELEPHANT 长度 8 → multAdd 1.5', () => {
    const mod = longTail.hooks.onScore!(ctxFor('ELEPHANT'));
    expect(mod).toEqual({ multAdd: 1.5 });
  });
  it('触发:MONSTER 长度 7 → multAdd 1', () => {
    const mod = longTail.hooks.onScore!(ctxFor('MONSTER'));
    expect(mod).toEqual({ multAdd: 1 });
  });
  it('不触发:SPELL 长度 5 <6 → 无加成', () => {
    const mod = longTail.hooks.onScore!(ctxFor('SPELL'));
    expect(mod).toEqual({});
  });
  it('不触发:CAT 长度 3 <6 → 无加成', () => {
    const mod = longTail.hooks.onScore!(ctxFor('CAT'));
    expect(mod).toEqual({});
  });
});

describe('R13 consonant-chain', () => {
  it('触发:RHYTHM 全辅音 → multTimes 2.5', () => {
    const mod = consonantChain.hooks.onScore!(ctxFor('RHYTHM'));
    expect(mod).toEqual({ multTimes: 2.5 });
  });
  it('触发:CRWTH 全辅音 → multTimes 2.5', () => {
    const mod = consonantChain.hooks.onScore!(ctxFor('CRWTH'));
    expect(mod).toEqual({ multTimes: 2.5 });
  });
  it('不触发:HELLO 含元音 E,O → 无加成', () => {
    const mod = consonantChain.hooks.onScore!(ctxFor('HELLO'));
    expect(mod).toEqual({});
  });
  it('不触发:CAT 含元音 A → 无加成', () => {
    const mod = consonantChain.hooks.onScore!(ctxFor('CAT'));
    expect(mod).toEqual({});
  });
});

describe('R14 vowel-choir', () => {
  it('触发:AEIOU 全元音 → multTimes 4', () => {
    const mod = vowelChoir.hooks.onScore!(ctxFor('AEIOU'));
    expect(mod).toEqual({ multTimes: 4 });
  });
  it('触发:AE 全元音 → multTimes 4', () => {
    const mod = vowelChoir.hooks.onScore!(ctxFor('AE'));
    expect(mod).toEqual({ multTimes: 4 });
  });
  it('触发:A 单元音 → multTimes 4', () => {
    const mod = vowelChoir.hooks.onScore!(ctxFor('A'));
    expect(mod).toEqual({ multTimes: 4 });
  });
  it('不触发:HELLO 含辅音 H,L,L → 无加成', () => {
    const mod = vowelChoir.hooks.onScore!(ctxFor('HELLO'));
    expect(mod).toEqual({});
  });
  it('不触发:RHYTHM 全辅音 → 无加成', () => {
    const mod = vowelChoir.hooks.onScore!(ctxFor('RHYTHM'));
    expect(mod).toEqual({});
  });
});

describe('R15 double-hex', () => {
  it('触发:LETTER 有 2 对(T×2, E×2) → flatBonus 12', () => {
    const mod = doubleHex.hooks.onScore!(ctxFor('LETTER'));
    expect(mod).toEqual({ flatBonus: 12 });
  });
  it('触发:BALLOON 有 2 对(L×2, O×2) → flatBonus 12', () => {
    const mod = doubleHex.hooks.onScore!(ctxFor('BALLOON'));
    expect(mod).toEqual({ flatBonus: 12 });
  });
  it('触发:HELLO 有 1 对(L×2) → flatBonus 12', () => {
    const mod = doubleHex.hooks.onScore!(ctxFor('HELLO'));
    expect(mod).toEqual({ flatBonus: 12 });
  });
  it('不触发:CAT 无重复字母 → 无加成', () => {
    const mod = doubleHex.hooks.onScore!(ctxFor('CAT'));
    expect(mod).toEqual({});
  });
  it('不触发:WORD 无重复字母 → 无加成', () => {
    const mod = doubleHex.hooks.onScore!(ctxFor('WORD'));
    expect(mod).toEqual({});
  });
});
