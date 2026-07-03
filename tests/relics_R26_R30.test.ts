import { describe, it, expect } from 'vitest';
import virginWord from '@engine/relics/R26_virginWord';
import echoGlutton from '@engine/relics/R27_echoGlutton';
import tripleThreat from '@engine/relics/R28_tripleThreat';
import yinYang from '@engine/relics/R29_yinYang';
import vowelFlood from '@engine/relics/R30_vowelFlood';
import type { ScoreContext } from '@engine/relics/index';

/** 造一个最小 ScoreContext。 */
function ctxFor(word: string, playedWordsThisRun?: Set<string>): ScoreContext {
  return {
    word,
    tiles: [],
    playedWordsThisRun: playedWordsThisRun ?? new Set(),
    playedWordsThisRound: [],
  };
}

describe('R26 virgin-word', () => {
  it('触发:HELLO 未在 playedWordsThisRun 中 → flatBonus 8', () => {
    const mod = virginWord.hooks.onScore!(ctxFor('HELLO'));
    expect(mod).toEqual({ flatBonus: 8 });
  });
  it('触发:WORLD 未在 playedWordsThisRun 中 → flatBonus 8', () => {
    const mod = virginWord.hooks.onScore!(ctxFor('WORLD'));
    expect(mod).toEqual({ flatBonus: 8 });
  });
  it('不触发:CAT 已在 playedWordsThisRun 中 → 无加成', () => {
    const mod = virginWord.hooks.onScore!(ctxFor('CAT', new Set(['CAT'])));
    expect(mod).toEqual({});
  });
  it('不触发:CAT 在已有多词的集合中 → 无加成', () => {
    const mod = virginWord.hooks.onScore!(ctxFor('CAT', new Set(['DOG', 'CAT', 'BIRD'])));
    expect(mod).toEqual({});
  });
});

describe('R27 echo-glutton', () => {
  it('触发:CAT 已在 playedWordsThisRun 中 → multTimes 2', () => {
    const mod = echoGlutton.hooks.onScore!(ctxFor('CAT', new Set(['CAT'])));
    expect(mod).toEqual({ multTimes: 2 });
  });
  it('触发:DOG 在已有多词的集合中 → multTimes 2', () => {
    const mod = echoGlutton.hooks.onScore!(ctxFor('DOG', new Set(['CAT', 'DOG', 'BIRD'])));
    expect(mod).toEqual({ multTimes: 2 });
  });
  it('不触发:HELLO 未在 playedWordsThisRun 中 → 无加成', () => {
    const mod = echoGlutton.hooks.onScore!(ctxFor('HELLO'));
    expect(mod).toEqual({});
  });
  it('不触发:WORLD 未在 playedWordsThisRun 中 → 无加成', () => {
    const mod = echoGlutton.hooks.onScore!(ctxFor('WORLD', new Set(['OTHER'])));
    expect(mod).toEqual({});
  });
});

describe('R28 triple-threat', () => {
  it('触发:LETTER 最多字母数 2(T,E) → 无加成', () => {
    const mod = tripleThreat.hooks.onScore!(ctxFor('LETTER'));
    expect(mod).toEqual({});
  });
  it('触发:HELLO 最多字母数 2(L) 不足 3 → 无加成', () => {
    const mod = tripleThreat.hooks.onScore!(ctxFor('HELLO'));
    expect(mod).toEqual({});
  });
  it('触发:MISSISSIPPI 有多个字母出现 3+ 次 → multTimes 2.5', () => {
    const mod = tripleThreat.hooks.onScore!(ctxFor('MISSISSIPPI'));
    expect(mod).toEqual({ multTimes: 2.5 });
  });
  it('触发:AAA 字母 A 出现 3 次 → multTimes 2.5', () => {
    const mod = tripleThreat.hooks.onScore!(ctxFor('AAA'));
    expect(mod).toEqual({ multTimes: 2.5 });
  });
  it('触发:BOOKKEEPER 有多个字母出现 3+ 次 → multTimes 2.5', () => {
    const mod = tripleThreat.hooks.onScore!(ctxFor('BOOKKEEPER'));
    expect(mod).toEqual({ multTimes: 2.5 });
  });
  it('不触发:CAT 无重复字母超过 2 次 → 无加成', () => {
    const mod = tripleThreat.hooks.onScore!(ctxFor('CAT'));
    expect(mod).toEqual({});
  });
});

describe('R29 yin-yang', () => {
  it('触发:BEAT 元音 2(E,A),辅音 2(B,T) → multTimes 2', () => {
    const mod = yinYang.hooks.onScore!(ctxFor('BEAT'));
    expect(mod).toEqual({ multTimes: 2 });
  });
  it('触发:TIDE 元音 2(I,E),辅音 2(T,D) → multTimes 2', () => {
    const mod = yinYang.hooks.onScore!(ctxFor('TIDE'));
    expect(mod).toEqual({ multTimes: 2 });
  });
  it('触发:TOIL 元音 2(O,I),辅音 2(T,L) → multTimes 2', () => {
    const mod = yinYang.hooks.onScore!(ctxFor('TOIL'));
    expect(mod).toEqual({ multTimes: 2 });
  });
  it('不触发:A 长度 1 < 2 → 无加成', () => {
    const mod = yinYang.hooks.onScore!(ctxFor('A'));
    expect(mod).toEqual({});
  });
  it('不触发:HELLO 元音 2(E,O),辅音 3(H,L,L) → 无加成', () => {
    const mod = yinYang.hooks.onScore!(ctxFor('HELLO'));
    expect(mod).toEqual({});
  });
  it('不触发:STRENGTH 元音 1(E),辅音 7 → 无加成', () => {
    const mod = yinYang.hooks.onScore!(ctxFor('STRENGTH'));
    expect(mod).toEqual({});
  });
});

describe('R30 vowel-flood', () => {
  it('触发:AUDIO 元音 4(A,U,I,O),辅音 1(D) → multAdd 1.5', () => {
    const mod = vowelFlood.hooks.onScore!(ctxFor('AUDIO'));
    expect(mod).toEqual({ multAdd: 1.5 });
  });
  it('触发:EAU 元音 3(E,A,U),辅音 0 → multAdd 1.5', () => {
    const mod = vowelFlood.hooks.onScore!(ctxFor('EAU'));
    expect(mod).toEqual({ multAdd: 1.5 });
  });
  it('触发:AREA 元音 3(A,E,A),辅音 1(R) → multAdd 1.5', () => {
    const mod = vowelFlood.hooks.onScore!(ctxFor('AREA'));
    expect(mod).toEqual({ multAdd: 1.5 });
  });
  it('不触发:HELLO 元音 2(E,O),辅音 3(H,L,L) → 无加成', () => {
    const mod = vowelFlood.hooks.onScore!(ctxFor('HELLO'));
    expect(mod).toEqual({});
  });
  it('不触发:CAT 元音 1(A),辅音 2(C,T) → 无加成', () => {
    const mod = vowelFlood.hooks.onScore!(ctxFor('CAT'));
    expect(mod).toEqual({});
  });
  it('不触发:STRENGTH 元音 1(E),辅音 7 → 无加成', () => {
    const mod = vowelFlood.hooks.onScore!(ctxFor('STRENGTH'));
    expect(mod).toEqual({});
  });
});
