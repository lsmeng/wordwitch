import { describe, it, expect } from 'vitest';
import cursedDictionary from '@engine/relics/R41_cursedDictionary';
import vowelCrown from '@engine/relics/R42_vowelCrown';
import consonantAnvil from '@engine/relics/R43_consonantAnvil';
import tinyLibrary from '@engine/relics/R44_tinyLibrary';
import wildContract from '@engine/relics/R45_wildContract';
import { RELICS } from '@engine/relics/index';
import type { ScoreContext, ScoredTile } from '@engine/relics/index';

function tile(letter: string, enchants: string[] = []): ScoredTile {
  return {
    id: `${letter}#test-${enchants.join('-')}`,
    letter,
    baseScore: 1,
    bonusScore: 0,
    mult: 1,
    enchants,
  };
}

function ctxFor(word: string, opts: { tiles?: ScoredTile[]; played?: string[] } = {}): ScoreContext {
  return {
    word,
    tiles: opts.tiles ?? [],
    playedWordsThisRun: new Set(opts.played ?? []),
    playedWordsThisRound: [],
  };
}

describe('R41 cursed-dictionary', () => {
  it('6+ 字母词触发 ×2', () => {
    expect(cursedDictionary.hooks.onScore!(ctxFor('WITCHES'))).toEqual({ multTimes: 2 });
  });

  it('3 字母词触发 -10 chips', () => {
    expect(cursedDictionary.hooks.onScore!(ctxFor('CAT'))).toEqual({ flatBonus: -10 });
  });

  it('4-5 字母词无效果', () => {
    expect(cursedDictionary.hooks.onScore!(ctxFor('SPELL'))).toEqual({});
  });
});

describe('R42 vowel-crown', () => {
  it('超过 3 个元音触发 +1.5 multAdd', () => {
    expect(vowelCrown.hooks.onScore!(ctxFor('QUEUE'))).toEqual({ multAdd: 1.5 });
  });

  it('3 个元音不触发', () => {
    expect(vowelCrown.hooks.onScore!(ctxFor('HOUSE'))).toEqual({});
  });
});

describe('R43 consonant-anvil', () => {
  it('连续 4 个辅音触发 +40 chips', () => {
    expect(consonantAnvil.hooks.onScore!(ctxFor('STRENGTH'))).toEqual({ flatBonus: 40 });
  });

  it('辅音不连续到 4 个不触发', () => {
    expect(consonantAnvil.hooks.onScore!(ctxFor('CONSONANT'))).toEqual({});
  });
});

describe('R44 tiny-library', () => {
  it('每 5 个本局已打不同词给 +0.25 multAdd', () => {
    expect(tinyLibrary.hooks.onScore!(ctxFor('WORD', { played: ['A', 'B', 'C', 'D', 'E'] }))).toEqual({ multAdd: 0.25 });
    expect(tinyLibrary.hooks.onScore!(ctxFor('WORD', { played: ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J'] }))).toEqual({ multAdd: 0.5 });
  });

  it('不足 5 个本局不同词不触发', () => {
    expect(tinyLibrary.hooks.onScore!(ctxFor('WORD', { played: ['A', 'B', 'C', 'D'] }))).toEqual({});
  });
});

describe('R45 wild-contract', () => {
  it('每张 wild 牌 +15 chips', () => {
    expect(wildContract.hooks.onScore!(ctxFor('CAT', { tiles: [tile('C', ['wild']), tile('A'), tile('T', ['wild'])] }))).toEqual({ flatBonus: 30 });
  });

  it('没有 wild 牌不触发', () => {
    expect(wildContract.hooks.onScore!(ctxFor('CAT', { tiles: [tile('C'), tile('A'), tile('T')] }))).toEqual({});
  });
});

describe('R41-R45 registry', () => {
  it('新遗物注册进 RELICS', () => {
    expect(RELICS['cursed-dictionary']).toBe(cursedDictionary);
    expect(RELICS['vowel-crown']).toBe(vowelCrown);
    expect(RELICS['consonant-anvil']).toBe(consonantAnvil);
    expect(RELICS['tiny-library']).toBe(tinyLibrary);
    expect(RELICS['wild-contract']).toBe(wildContract);
  });
});
