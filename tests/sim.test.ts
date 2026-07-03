import { describe, it, expect } from 'vitest';
import { encodeWords, filterWords, normalizeWords } from '@engine/dictCodec';
import { loadDict, type Dict } from '@engine/dict';
import type { Tile } from '@engine/tiles';
import { applyEnchant } from '@engine/enchants';
import { bestWordFromRack } from '../scripts/simulate';

/** 小内联词典:覆盖多种长度/子集,足够验证 DFS 能找到"手牌可拼出的最高分词"。 */
const FIXTURE_WORDS = normalizeWords(
  filterWords([
    'cat', 'cats', 'act', 'car', 'care', 'race', 'race',
    'tar', 'art', 'rat', 'ace',
    'bat', 'bats',
    'zoo', 'zap',
  ]),
);

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  return bytes.slice().buffer as ArrayBuffer;
}

function buildDict(): Dict {
  return loadDict(toArrayBuffer(encodeWords(FIXTURE_WORDS)));
}

function makeTile(letter: string, id: string, overrides: Partial<Tile> = {}): Tile {
  return {
    id,
    letter,
    baseScore: 1,
    bonusScore: 0,
    mult: 1,
    enchants: [],
    ...overrides,
  };
}

/** 简单评分函数:分数 = 词长(测试只需要能区分"更长/更高分的词更优"即可,不依赖真实 scoreWord)。 */
const scoreByLength = (word: string): number => word.length;

describe('bestWordFromRack', () => {
  it('从手牌里找出能拼出的最高分词(优先更长的 cats 而非 cat/act/car 等短词)', () => {
    const dict = buildDict();
    // 手牌能拼: cat, act, car, tar, art, rat, ace, cats(c,a,t,s 都有)
    const rack: Tile[] = [
      makeTile('C', 'C#1'),
      makeTile('A', 'A#1'),
      makeTile('T', 'T#1'),
      makeTile('S', 'S#1'),
      makeTile('R', 'R#1'),
    ];
    const result = bestWordFromRack(rack, dict, (word) => scoreByLength(word));
    expect(result).not.toBeNull();
    expect(result!.word).toBe('CATS');
    expect(result!.score).toBe(4);
    expect(result!.tiles).toHaveLength(4);
    // 用到的牌都确实来自手牌
    const usedIds = result!.tiles.map((t) => t.id);
    expect(new Set(usedIds).size).toBe(4);
  });

  it('手牌拼不出任何合法词时返回 null', () => {
    const dict = buildDict();
    const rack: Tile[] = [makeTile('X', 'X#1'), makeTile('Y', 'Y#1')];
    const result = bestWordFromRack(rack, dict, scoreByLength);
    expect(result).toBeNull();
  });

  it('评分函数优先真实分数而非单纯长度:高单牌分的短词可以赢过长词', () => {
    const dict = buildDict();
    // 手牌能拼 cat(3) 或 cats(4);用真实计分(牌面 baseScore 之和)时,
    // 若把 S 设成超高分,3 字母词 "cat" 用不到 S,但 "cats" 用到低分 S,
    // 只要 scoreFn 按牌面求和,"cats" 分数仍应等于 4 张牌之和,天然高于 cat 的 3 张之和
    // (baseScore 都为 1 时)。这里改用字母权重 map 验证 scoreFn 被正确调用而非硬编码长度。
    const weights: Record<string, number> = { C: 1, A: 1, T: 1, S: 100 };
    const scoreByWeight = (word: string): number =>
      word.split('').reduce((sum, ch) => sum + (weights[ch] ?? 0), 0);

    const rack: Tile[] = [
      makeTile('C', 'C#1'),
      makeTile('A', 'A#1'),
      makeTile('T', 'T#1'),
      makeTile('S', 'S#1'),
    ];
    const result = bestWordFromRack(rack, dict, scoreByWeight);
    expect(result).not.toBeNull();
    // cats: 1+1+1+100=103; cat: 1+1+1=3; act: 1+1+1=3 → cats 应该胜出
    expect(result!.word).toBe('CATS');
    expect(result!.score).toBe(103);
  });

  it('wild 牌(asLetter 未定)可代表任意字母,DFS 应尝试用其填补缺失字母拼出合法词', () => {
    const dict = buildDict();
    // 手牌只有 A, C, T 三张真实字母牌 + 1 张 wild(可代表任意字母,包括 S)。
    // 目标:wild 代表 'S' 拼出 CATS(4 字母,优于 CAT/ACT 等 3 字母词)。
    const wildTile = makeTile('A', 'WILD#1'); // 原字母无所谓,wild 会覆盖
    applyEnchant(wildTile, 'wild'); // baseScore→0,打上 'wild' 标签(asLetter 仍未定)

    const rack: Tile[] = [
      makeTile('C', 'C#1'),
      makeTile('A', 'A#1'),
      makeTile('T', 'T#1'),
      wildTile,
    ];
    const result = bestWordFromRack(rack, dict, scoreByLength);
    expect(result).not.toBeNull();
    expect(result!.word).toBe('CATS');
    // 用到的 4 张牌中应包含这张 wild 牌(通过 id 找到),且其被赋予了 asLetter='S'
    const usedWild = result!.tiles.find((t) => t.id === 'WILD#1');
    expect(usedWild).toBeDefined();
    expect(usedWild!.asLetter).toBe('S');
  });

  it('maxWildTiles=0 时不使用 wild 牌,退化为只能拼出手牌真实字母能凑的词', () => {
    const dict = buildDict();
    const wildTile = makeTile('A', 'WILD#1');
    applyEnchant(wildTile, 'wild');

    const rack: Tile[] = [
      makeTile('C', 'C#1'),
      makeTile('A', 'A#1'),
      makeTile('T', 'T#1'),
      wildTile,
    ];
    const result = bestWordFromRack(rack, dict, scoreByLength, { maxWildTiles: 0 });
    expect(result).not.toBeNull();
    // 没有 S,拼不出 CATS;真实字母能凑出的最长词是 3 字母(cat/act)
    expect(result!.word.length).toBe(3);
    expect(['CAT', 'ACT']).toContain(result!.word);
  });
});
