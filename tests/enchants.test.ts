import { describe, it, expect } from 'vitest';
import { applyEnchant, setWildLetter, hasEnchant, type EnchantId } from '@engine/enchants';
import type { Tile } from '@engine/tiles';
import { scoreWord } from '@engine/scoring';

let tileSeq = 0;
function t(letter: string, baseScore: number, bonusScore = 0, mult = 1): Tile {
  tileSeq += 1;
  return { id: `${letter}#test${tileSeq}`, letter, baseScore, bonusScore, mult, enchants: [] };
}

describe('applyEnchant: copper', () => {
  it('bonusScore += 4', () => {
    const tile = t('Q', 10);
    applyEnchant(tile, 'copper');
    expect(tile.bonusScore).toBe(4);
    expect(hasEnchant(tile, 'copper')).toBe(true);
  });

  it('可叠加:两次 copper → +8', () => {
    const tile = t('Q', 10);
    applyEnchant(tile, 'copper');
    applyEnchant(tile, 'copper');
    expect(tile.bonusScore).toBe(8);
    expect(tile.enchants.filter((e) => e === 'copper').length).toBe(2);
  });
});

describe('applyEnchant: doubler', () => {
  it('mult 1→2→4', () => {
    const tile = t('U', 1);
    applyEnchant(tile, 'doubler');
    expect(tile.mult).toBe(2);
    applyEnchant(tile, 'doubler');
    expect(tile.mult).toBe(4);
  });

  it('封顶:第三次 doubler 保持 4(忽略,不追加标签)', () => {
    const tile = t('U', 1);
    applyEnchant(tile, 'doubler');
    applyEnchant(tile, 'doubler');
    applyEnchant(tile, 'doubler');
    expect(tile.mult).toBe(4);
    expect(tile.enchants.filter((e) => e === 'doubler').length).toBe(2);
  });
});

describe('applyEnchant: wild', () => {
  it('baseScore → 0,hasEnchant wild', () => {
    const tile = t('E', 1);
    applyEnchant(tile, 'wild');
    expect(tile.baseScore).toBe(0);
    expect(hasEnchant(tile, 'wild')).toBe(true);
  });
});

describe('setWildLetter', () => {
  it('设置 asLetter 正确', () => {
    const tile = t('E', 1);
    applyEnchant(tile, 'wild');
    setWildLetter(tile, 'Z');
    expect(tile.asLetter).toBe('Z');
    expect(tile.baseScore).toBe(0);
  });
});

describe('与 scoring 集成(对齐 scoring.md 样例19)', () => {
  it('铜边+双倍位 Z: (10+4)×2=28,ZIT chips=28+1+1=30', () => {
    const zTile = t('Z', 10);
    applyEnchant(zTile, 'copper');
    applyEnchant(zTile, 'doubler');
    expect(zTile.bonusScore).toBe(4);
    expect(zTile.mult).toBe(2);

    const score = scoreWord({
      tiles: [zTile, t('I', 1), t('T', 1)],
      streakLevel: 0,
    });
    expect(score).toBe(30);
  });
});

describe('applyEnchant: silver/gold 只打标签', () => {
  it('silver 不改 bonusScore/mult', () => {
    const tile = t('Q', 10);
    applyEnchant(tile, 'silver');
    expect(tile.bonusScore).toBe(0);
    expect(tile.mult).toBe(1);
    expect(hasEnchant(tile, 'silver')).toBe(true);
  });

  it('gold 不改 bonusScore/mult,可叠加', () => {
    const tile = t('Q', 10);
    applyEnchant(tile, 'gold');
    applyEnchant(tile, 'gold');
    expect(tile.bonusScore).toBe(0);
    expect(tile.mult).toBe(1);
    expect(tile.enchants.filter((e) => e === 'gold').length).toBe(2);
  });
});

describe('applyEnchant: 链式调用', () => {
  it('返回同一个 tile 引用', () => {
    const tile = t('Q', 10);
    const result = applyEnchant(tile, 'copper');
    expect(result).toBe(tile);
  });

  it('EnchantId 类型覆盖全部五种', () => {
    const ids: EnchantId[] = ['copper', 'silver', 'gold', 'doubler', 'wild'];
    expect(ids.length).toBe(5);
  });
});
