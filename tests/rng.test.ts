import { describe, it, expect } from 'vitest';
import { makeRng, hashSeed } from '@engine/rng';

describe('makeRng', () => {
  it('同种子产生完全相同的序列(可复现)', () => {
    const a = makeRng(12345);
    const b = makeRng(12345);
    const seqA = Array.from({ length: 20 }, () => a.next());
    const seqB = Array.from({ length: 20 }, () => b.next());
    expect(seqA).toEqual(seqB);
  });

  it('不同种子产生不同序列', () => {
    const a = makeRng(1);
    const b = makeRng(2);
    expect(a.next()).not.toBe(b.next());
  });

  it('next() 落在 [0,1)', () => {
    const r = makeRng(7);
    for (let i = 0; i < 1000; i++) {
      const v = r.next();
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });

  it('int(max) 落在 [0,max)', () => {
    const r = makeRng(99);
    for (let i = 0; i < 1000; i++) {
      const v = r.int(6);
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(6);
      expect(Number.isInteger(v)).toBe(true);
    }
  });

  it('range(min,max) 是闭区间', () => {
    const r = makeRng(3);
    const seen = new Set<number>();
    for (let i = 0; i < 2000; i++) seen.add(r.range(3, 5));
    expect([...seen].sort()).toEqual([3, 4, 5]);
  });

  it('shuffle 不改原数组且为排列(同种子可复现)', () => {
    const src = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
    const a = makeRng(42).shuffle(src);
    const b = makeRng(42).shuffle(src);
    expect(a).toEqual(b);
    expect(src).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    expect([...a].sort((x, y) => x - y)).toEqual(src);
  });

  it('pick 从数组取元素', () => {
    const r = makeRng(5);
    const arr = ['a', 'b', 'c'] as const;
    for (let i = 0; i < 100; i++) expect(arr).toContain(r.pick(arr));
  });
});

describe('hashSeed', () => {
  it('同字符串同哈希,不同字符串不同哈希', () => {
    expect(hashSeed('2026-07-03')).toBe(hashSeed('2026-07-03'));
    expect(hashSeed('2026-07-03')).not.toBe(hashSeed('2026-07-04'));
  });
});
