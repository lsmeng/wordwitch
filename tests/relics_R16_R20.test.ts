import { describe, it, expect } from 'vitest';
import zMaster from '@engine/relics/R16_zMaster';
import qConjurer from '@engine/relics/R17_qConjurer';
import pluralSage from '@engine/relics/R18_pluralSage';
import alphaWalker from '@engine/relics/R19_alphaWalker';
import sevenSeal from '@engine/relics/R20_sevenSeal';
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

describe('R16 z-master', () => {
  it('触发:ZERO 含 1 个 Z → multTimes 2, multAdd 0.5', () => {
    const mod = zMaster.hooks.onScore!(ctxFor('ZERO'));
    expect(mod).toEqual({ multTimes: 2, multAdd: 0.5 });
  });
  it('触发:ZULU 含 1 个 Z → multTimes 2, multAdd 0.5', () => {
    const mod = zMaster.hooks.onScore!(ctxFor('ZULU'));
    expect(mod).toEqual({ multTimes: 2, multAdd: 0.5 });
  });
  it('触发:ZIGZAG 含 2 个 Z → multTimes 2, multAdd 1', () => {
    const mod = zMaster.hooks.onScore!(ctxFor('ZIGZAG'));
    expect(mod).toEqual({ multTimes: 2, multAdd: 1 });
  });
  it('不触发:WORD 不含 Z → 无加成', () => {
    const mod = zMaster.hooks.onScore!(ctxFor('WORD'));
    expect(mod).toEqual({});
  });
  it('不触发:CAT 不含 Z → 无加成', () => {
    const mod = zMaster.hooks.onScore!(ctxFor('CAT'));
    expect(mod).toEqual({});
  });
});

describe('R17 q-conjurer', () => {
  it('触发:QUEEN 含 Q → flatBonus 25', () => {
    const mod = qConjurer.hooks.onScore!(ctxFor('QUEEN'));
    expect(mod).toEqual({ flatBonus: 25 });
  });
  it('触发:QUICK 含 Q → flatBonus 25', () => {
    const mod = qConjurer.hooks.onScore!(ctxFor('QUICK'));
    expect(mod).toEqual({ flatBonus: 25 });
  });
  it('触发:QI 含 Q → flatBonus 25', () => {
    const mod = qConjurer.hooks.onScore!(ctxFor('QI'));
    expect(mod).toEqual({ flatBonus: 25 });
  });
  it('不触发:WORD 不含 Q → 无加成', () => {
    const mod = qConjurer.hooks.onScore!(ctxFor('WORD'));
    expect(mod).toEqual({});
  });
  it('不触发:CAT 不含 Q → 无加成', () => {
    const mod = qConjurer.hooks.onScore!(ctxFor('CAT'));
    expect(mod).toEqual({});
  });
});

describe('R18 plural-sage', () => {
  it('触发:CATS 以 S 结尾 → flatBonus 10', () => {
    const mod = pluralSage.hooks.onScore!(ctxFor('CATS'));
    expect(mod).toEqual({ flatBonus: 10 });
  });
  it('触发:WORDS 以 S 结尾 → flatBonus 10', () => {
    const mod = pluralSage.hooks.onScore!(ctxFor('WORDS'));
    expect(mod).toEqual({ flatBonus: 10 });
  });
  it('触发:S 单字母 S 结尾 → flatBonus 10', () => {
    const mod = pluralSage.hooks.onScore!(ctxFor('S'));
    expect(mod).toEqual({ flatBonus: 10 });
  });
  it('不触发:CAT 不以 S 结尾 → 无加成', () => {
    const mod = pluralSage.hooks.onScore!(ctxFor('CAT'));
    expect(mod).toEqual({});
  });
  it('不触发:WORD 不以 S 结尾 → 无加成', () => {
    const mod = pluralSage.hooks.onScore!(ctxFor('WORD'));
    expect(mod).toEqual({});
  });
});

describe('R19 alpha-walker', () => {
  it('触发:ABC 严格升序且长度 ≥2 → multTimes 3', () => {
    const mod = alphaWalker.hooks.onScore!(ctxFor('ABC'));
    expect(mod).toEqual({ multTimes: 3 });
  });
  it('触发:ACE 严格升序且长度 ≥2 → multTimes 3', () => {
    const mod = alphaWalker.hooks.onScore!(ctxFor('ACE'));
    expect(mod).toEqual({ multTimes: 3 });
  });
  it('触发:BDFH 严格升序且长度 ≥2 → multTimes 3', () => {
    const mod = alphaWalker.hooks.onScore!(ctxFor('BDFH'));
    expect(mod).toEqual({ multTimes: 3 });
  });
  it('不触发:A 单字母(长度 <2) → 无加成', () => {
    const mod = alphaWalker.hooks.onScore!(ctxFor('A'));
    expect(mod).toEqual({});
  });
  it('不触发:CAT 非升序 → 无加成', () => {
    const mod = alphaWalker.hooks.onScore!(ctxFor('CAT'));
    expect(mod).toEqual({});
  });
  it('不触发:AAB 非严格升序(有相等) → 无加成', () => {
    const mod = alphaWalker.hooks.onScore!(ctxFor('AAB'));
    expect(mod).toEqual({});
  });
});

describe('R20 seven-seal', () => {
  it('触发:QUICKLY 长度 7 → multTimes 2, flatBonus 30', () => {
    const mod = sevenSeal.hooks.onScore!(ctxFor('QUICKLY'));
    expect(mod).toEqual({ multTimes: 2, flatBonus: 30 });
  });
  it('触发:PERFECT 长度 7 → multTimes 2, flatBonus 30', () => {
    const mod = sevenSeal.hooks.onScore!(ctxFor('PERFECT'));
    expect(mod).toEqual({ multTimes: 2, flatBonus: 30 });
  });
  it('触发:AMAZING 长度 7 → multTimes 2, flatBonus 30', () => {
    const mod = sevenSeal.hooks.onScore!(ctxFor('AMAZING'));
    expect(mod).toEqual({ multTimes: 2, flatBonus: 30 });
  });
  it('不触发:SPELL 长度 5 → 无加成', () => {
    const mod = sevenSeal.hooks.onScore!(ctxFor('SPELL'));
    expect(mod).toEqual({});
  });
  it('不触发:ELEPHANT 长度 8 → 无加成', () => {
    const mod = sevenSeal.hooks.onScore!(ctxFor('ELEPHANT'));
    expect(mod).toEqual({});
  });
  it('不触发:CAT 长度 3 → 无加成', () => {
    const mod = sevenSeal.hooks.onScore!(ctxFor('CAT'));
    expect(mod).toEqual({});
  });
});
