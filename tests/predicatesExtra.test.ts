import { describe, it, expect } from 'vitest';
import {
  endsWith,
  isStrictlyAscending,
  firstEqualsLast,
  maxSameLetterCount,
  hasAdjacentVowels,
} from '@engine/relics/predicates';

describe('endsWith', () => {
  it('大小写不敏感匹配末字母', () => {
    expect(endsWith('CATS', 's')).toBe(true);
    expect(endsWith('cat', 'T')).toBe(true);
    expect(endsWith('CAT', 'S')).toBe(false);
  });
  it('空串返回 false', () => {
    expect(endsWith('', 'A')).toBe(false);
  });
});

describe('isStrictlyAscending', () => {
  it('严格升序为 true', () => {
    expect(isStrictlyAscending('ABC')).toBe(true);
    expect(isStrictlyAscending('ACE')).toBe(true);
  });
  it('有相等或降序为 false', () => {
    expect(isStrictlyAscending('AAB')).toBe(false); // 相等不算严格
    expect(isStrictlyAscending('CAT')).toBe(false);
  });
  it('长度 ≤1 视为 true', () => {
    expect(isStrictlyAscending('A')).toBe(true);
    expect(isStrictlyAscending('')).toBe(true);
  });
});

describe('firstEqualsLast', () => {
  it('首末相同为 true', () => {
    expect(firstEqualsLast('GONG')).toBe(true);
    expect(firstEqualsLast('level')).toBe(true);
  });
  it('首末不同为 false', () => {
    expect(firstEqualsLast('CAT')).toBe(false);
  });
  it('长度 <2 为 false', () => {
    expect(firstEqualsLast('A')).toBe(false);
    expect(firstEqualsLast('')).toBe(false);
  });
});

describe('maxSameLetterCount', () => {
  it('返回出现最多字母的次数', () => {
    expect(maxSameLetterCount('LETTER')).toBe(2); // T×2 或 E×2
    expect(maxSameLetterCount('MISSISSIPPI')).toBe(4); // S×4=I×4
    expect(maxSameLetterCount('ABC')).toBe(1);
  });
  it('空串返回 0', () => {
    expect(maxSameLetterCount('')).toBe(0);
  });
});

describe('hasAdjacentVowels', () => {
  it('存在相邻元音为 true', () => {
    expect(hasAdjacentVowels('QUEUE')).toBe(true);
    expect(hasAdjacentVowels('BOAT')).toBe(true);
  });
  it('无相邻元音为 false', () => {
    expect(hasAdjacentVowels('CAT')).toBe(false);
    expect(hasAdjacentVowels('BANANA')).toBe(false);
  });
});
