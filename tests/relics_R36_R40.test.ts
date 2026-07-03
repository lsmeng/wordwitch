import { describe, it, expect } from 'vitest';
import xMarks from '@engine/relics/R36_xMarks';
import jJoker from '@engine/relics/R37_jJoker';
import grandWord from '@engine/relics/R38_grandWord';
import minimalist from '@engine/relics/R39_minimalist';
import witchFavor from '@engine/relics/R40_witchFavor';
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

describe('R36 x-marks', () => {
  it('触发:XBOX 含 1 个 X → multTimes 2, flatBonus 15', () => {
    const mod = xMarks.hooks.onScore!(ctxFor('XBOX'));
    expect(mod).toEqual({ multTimes: 2, flatBonus: 15 });
  });
  it('触发:EXAM 含 1 个 X → multTimes 2, flatBonus 15', () => {
    const mod = xMarks.hooks.onScore!(ctxFor('EXAM'));
    expect(mod).toEqual({ multTimes: 2, flatBonus: 15 });
  });
  it('触发:LATEX 含 1 个 X → multTimes 2, flatBonus 15', () => {
    const mod = xMarks.hooks.onScore!(ctxFor('LATEX'));
    expect(mod).toEqual({ multTimes: 2, flatBonus: 15 });
  });
  it('触发:APEX 含 1 个 X → multTimes 2, flatBonus 15', () => {
    const mod = xMarks.hooks.onScore!(ctxFor('APEX'));
    expect(mod).toEqual({ multTimes: 2, flatBonus: 15 });
  });
  it('不触发:WORD 不含 X → 无加成', () => {
    const mod = xMarks.hooks.onScore!(ctxFor('WORD'));
    expect(mod).toEqual({});
  });
  it('不触发:CAT 不含 X → 无加成', () => {
    const mod = xMarks.hooks.onScore!(ctxFor('CAT'));
    expect(mod).toEqual({});
  });
});

describe('R37 j-joker', () => {
  it('触发:JUMP 含 J → multAdd 2', () => {
    const mod = jJoker.hooks.onScore!(ctxFor('JUMP'));
    expect(mod).toEqual({ multAdd: 2 });
  });
  it('触发:JUST 含 J → multAdd 2', () => {
    const mod = jJoker.hooks.onScore!(ctxFor('JUST'));
    expect(mod).toEqual({ multAdd: 2 });
  });
  it('触发:JOY 含 J → multAdd 2', () => {
    const mod = jJoker.hooks.onScore!(ctxFor('JOY'));
    expect(mod).toEqual({ multAdd: 2 });
  });
  it('不触发:WORD 不含 J → 无加成', () => {
    const mod = jJoker.hooks.onScore!(ctxFor('WORD'));
    expect(mod).toEqual({});
  });
  it('不触发:CAT 不含 J → 无加成', () => {
    const mod = jJoker.hooks.onScore!(ctxFor('CAT'));
    expect(mod).toEqual({});
  });
});

describe('R38 grand-word', () => {
  it('触发:BIRTHDAY 长度 8 → multTimes 4', () => {
    const mod = grandWord.hooks.onScore!(ctxFor('BIRTHDAY'));
    expect(mod).toEqual({ multTimes: 4 });
  });
  it('触发:EXCELLENT 长度 9 → multTimes 4', () => {
    const mod = grandWord.hooks.onScore!(ctxFor('EXCELLENT'));
    expect(mod).toEqual({ multTimes: 4 });
  });
  it('触发:TELEPHONE 长度 9 → multTimes 4', () => {
    const mod = grandWord.hooks.onScore!(ctxFor('TELEPHONE'));
    expect(mod).toEqual({ multTimes: 4 });
  });
  it('不触发:PERFECT 长度 7 → 无加成', () => {
    const mod = grandWord.hooks.onScore!(ctxFor('PERFECT'));
    expect(mod).toEqual({});
  });
  it('不触发:SPELL 长度 5 → 无加成', () => {
    const mod = grandWord.hooks.onScore!(ctxFor('SPELL'));
    expect(mod).toEqual({});
  });
  it('不触发:CAT 长度 3 → 无加成', () => {
    const mod = grandWord.hooks.onScore!(ctxFor('CAT'));
    expect(mod).toEqual({});
  });
});

describe('R39 minimalist', () => {
  it('触发:CAT 长度 3,全不重复 → multTimes 2.5', () => {
    const mod = minimalist.hooks.onScore!(ctxFor('CAT'));
    expect(mod).toEqual({ multTimes: 2.5 });
  });
  it('触发:BIRD 长度 4,全不重复 → multTimes 2.5', () => {
    const mod = minimalist.hooks.onScore!(ctxFor('BIRD'));
    expect(mod).toEqual({ multTimes: 2.5 });
  });
  it('触发:DO 长度 2,全不重复 → multTimes 2.5', () => {
    const mod = minimalist.hooks.onScore!(ctxFor('DO'));
    expect(mod).toEqual({ multTimes: 2.5 });
  });
  it('触发:A 长度 1,全不重复 → multTimes 2.5', () => {
    const mod = minimalist.hooks.onScore!(ctxFor('A'));
    expect(mod).toEqual({ multTimes: 2.5 });
  });
  it('不触发:BOOK 长度 4,有重复 O → 无加成', () => {
    const mod = minimalist.hooks.onScore!(ctxFor('BOOK'));
    expect(mod).toEqual({});
  });
  it('不触发:LETTER 长度 6 > 4 → 无加成', () => {
    const mod = minimalist.hooks.onScore!(ctxFor('LETTER'));
    expect(mod).toEqual({});
  });
  it('不触发:PERFECT 长度 7,有重复 → 无加成', () => {
    const mod = minimalist.hooks.onScore!(ctxFor('PERFECT'));
    expect(mod).toEqual({});
  });
});

describe('R40 witch-favor', () => {
  it('触发:CAT 无条件 → multAdd 1', () => {
    const mod = witchFavor.hooks.onScore!(ctxFor('CAT'));
    expect(mod).toEqual({ multAdd: 1 });
  });
  it('触发:WORD 无条件 → multAdd 1', () => {
    const mod = witchFavor.hooks.onScore!(ctxFor('WORD'));
    expect(mod).toEqual({ multAdd: 1 });
  });
  it('触发:SPELL 无条件 → multAdd 1', () => {
    const mod = witchFavor.hooks.onScore!(ctxFor('SPELL'));
    expect(mod).toEqual({ multAdd: 1 });
  });
  it('触发:ANYTHING 无条件 → multAdd 1', () => {
    const mod = witchFavor.hooks.onScore!(ctxFor('ANYTHING'));
    expect(mod).toEqual({ multAdd: 1 });
  });
});
