import { describe, it, expect } from 'vitest';
import {
  vowelCount,
  consonantCount,
  isPalindrome,
  startsWith,
  allConsonants,
  uniqueLetterCount,
  countPairs,
} from '@engine/relics/predicates';
import vowelStorm from '@engine/relics/R01_vowelStorm';
import consonantWall from '@engine/relics/R02_consonantWall';
import palindromeMirror from '@engine/relics/R03_palindromeMirror';
import { RELICS, aggregateScoreMods, type ScoreContext, type Relic } from '@engine/relics/index';

/** 造一个最小 ScoreContext,只关心 word(现有 R01-R03 只用到 word)。 */
function ctxFor(word: string): ScoreContext {
  return {
    word,
    tiles: [],
    playedWordsThisRun: new Set(),
    playedWordsThisRound: [],
  };
}

describe('predicates', () => {
  describe('vowelCount', () => {
    it('计数元音', () => {
      expect(vowelCount('HOUSE')).toBe(3);
      expect(vowelCount('CAT')).toBe(1);
    });
    it('全辅音词返回 0', () => {
      expect(vowelCount('RHYTHM')).toBe(0);
    });
    it('忽略大小写', () => {
      expect(vowelCount('house')).toBe(3);
    });
  });

  describe('consonantCount', () => {
    it('计数辅音', () => {
      expect(consonantCount('HOUSE')).toBe(2);
      expect(consonantCount('SPRINT')).toBe(5);
    });
    it('全元音词返回 0', () => {
      expect(consonantCount('AEIOU')).toBe(0);
    });
  });

  describe('isPalindrome', () => {
    it('回文词返回 true', () => {
      expect(isPalindrome('LEVEL')).toBe(true);
      expect(isPalindrome('level')).toBe(true);
    });
    it('非回文词返回 false', () => {
      expect(isPalindrome('WORD')).toBe(false);
    });
    it('空串/单字母视为回文', () => {
      expect(isPalindrome('')).toBe(true);
      expect(isPalindrome('A')).toBe(true);
    });
  });

  describe('startsWith', () => {
    it('匹配首字母(忽略大小写)', () => {
      expect(startsWith('SPELL', 'S')).toBe(true);
      expect(startsWith('spell', 's')).toBe(true);
    });
    it('不匹配返回 false', () => {
      expect(startsWith('SPELL', 'P')).toBe(false);
    });
    it('空串返回 false', () => {
      expect(startsWith('', 'A')).toBe(false);
    });
  });

  describe('allConsonants', () => {
    it('全辅音返回 true', () => {
      expect(allConsonants('RHYTHM')).toBe(true);
    });
    it('含元音返回 false', () => {
      expect(allConsonants('CAT')).toBe(false);
    });
    it('空串返回 false', () => {
      expect(allConsonants('')).toBe(false);
    });
  });

  describe('uniqueLetterCount', () => {
    it('去重计数', () => {
      expect(uniqueLetterCount('LETTER')).toBe(4); // L,E,T,R
      expect(uniqueLetterCount('CAT')).toBe(3);
    });
    it('全不重复词等于词长', () => {
      expect(uniqueLetterCount('WORD')).toBe(4);
    });
  });

  describe('countPairs', () => {
    it('计数成对字母', () => {
      expect(countPairs('LETTER')).toBe(2); // T×2, E×2
      expect(countPairs('CAT')).toBe(0);
    });
    it('三次出现只贡献一对', () => {
      expect(countPairs('AAA')).toBe(1);
    });
    it('四次出现贡献两对', () => {
      expect(countPairs('AAAA')).toBe(2);
    });
  });
});

describe('R01 vowel-storm', () => {
  it('触发:HOUSE 有 3 个元音 → flatBonus 9', () => {
    const mod = vowelStorm.hooks.onScore!(ctxFor('HOUSE'));
    expect(mod).toEqual({ flatBonus: 9 });
  });
  it('不触发:全辅音词无元音 → 无加成', () => {
    const mod = vowelStorm.hooks.onScore!(ctxFor('RHYTHM'));
    expect(mod).toEqual({});
  });
});

describe('R02 consonant-wall', () => {
  it('触发:SPRINT 有 5 个辅音(≥4) → multAdd 2', () => {
    const mod = consonantWall.hooks.onScore!(ctxFor('SPRINT'));
    expect(mod).toEqual({ multAdd: 2 });
  });
  it('不触发:CAT 只有 2 个辅音 → 无加成', () => {
    const mod = consonantWall.hooks.onScore!(ctxFor('CAT'));
    expect(mod).toEqual({});
  });
});

describe('R03 palindrome-mirror', () => {
  it('触发:LEVEL 是回文 → multTimes 3', () => {
    const mod = palindromeMirror.hooks.onScore!(ctxFor('LEVEL'));
    expect(mod).toEqual({ multTimes: 3 });
  });
  it('不触发:WORD 不是回文 → 无加成', () => {
    const mod = palindromeMirror.hooks.onScore!(ctxFor('WORD'));
    expect(mod).toEqual({});
  });
});

describe('RELICS 注册表', () => {
  it('包含 R01-R03', () => {
    expect(RELICS['vowel-storm']).toBe(vowelStorm);
    expect(RELICS['consonant-wall']).toBe(consonantWall);
    expect(RELICS['palindrome-mirror']).toBe(palindromeMirror);
  });
});

describe('aggregateScoreMods', () => {
  it('单遗物:flatBonus 直接透传', () => {
    const result = aggregateScoreMods([vowelStorm], ctxFor('HOUSE'));
    expect(result.relicFlatBonus).toBe(9);
    expect(result.relicMult).toBe(1);
  });

  it('无遗物:flatBonus=0, mult=1', () => {
    const result = aggregateScoreMods([], ctxFor('HOUSE'));
    expect(result).toEqual({ relicFlatBonus: 0, relicMult: 1 });
  });

  it('multAdd 相加:两个 consonant-wall 触发 → (1+2+2)=5', () => {
    const result = aggregateScoreMods([consonantWall, consonantWall], ctxFor('SPRINT'));
    expect(result.relicFlatBonus).toBe(0);
    expect(result.relicMult).toBe(5);
  });

  it('multTimes 相乘:两个 palindrome-mirror 触发 → 3×3=9', () => {
    const result = aggregateScoreMods([palindromeMirror, palindromeMirror], ctxFor('LEVEL'));
    expect(result.relicMult).toBe(9);
  });

  it('flatBonus 累加:vowel-storm × 2 → 9+9=18', () => {
    const result = aggregateScoreMods([vowelStorm, vowelStorm], ctxFor('HOUSE'));
    expect(result.relicFlatBonus).toBe(18);
  });

  it('多遗物混合叠加:flatBonus 累加,multAdd 相加,multTimes 相乘', () => {
    // HOUSE: vowelStorm 触发(+9 flat),consonantWall 不触发(2 辅音<4),palindromeMirror 不触发(非回文)
    const result = aggregateScoreMods(
      [vowelStorm, consonantWall, palindromeMirror],
      ctxFor('HOUSE'),
    );
    expect(result.relicFlatBonus).toBe(9);
    expect(result.relicMult).toBe(1); // (1+0)×1

    // LEVEL: vowelStorm +9(3 元音 E,E... 实际 L,E,V,E,L → E×2 → +6),不重要,只验证聚合逻辑
    const result2 = aggregateScoreMods(
      [consonantWall, palindromeMirror],
      ctxFor('LEVEL'),
    );
    // LEVEL 辅音: L,V,L = 3 个 <4,不触发 consonantWall;是回文,触发 palindromeMirror ×3
    expect(result2.relicFlatBonus).toBe(0);
    expect(result2.relicMult).toBe(3); // (1+0)×3
  });

  it('遗物无 onScore 钩子时贡献为 0/1(不报错)', () => {
    const noHookRelic: Relic = {
      id: 'no-op',
      name: 'No Op',
      nameZh: '无操作',
      desc: 'Does nothing.',
      rarity: 'common',
      hooks: {},
    };
    const result = aggregateScoreMods([noHookRelic], ctxFor('HOUSE'));
    expect(result).toEqual({ relicFlatBonus: 0, relicMult: 1 });
  });
});
