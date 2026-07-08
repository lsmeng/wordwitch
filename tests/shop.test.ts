import { describe, it, expect } from 'vitest';
import {
  Shop,
  RELIC_PRICE,
  ENCHANT_PRICE,
  RARE_LETTER_PRICE,
  SCROLL_PRICE,
  REROLL_BASE_PRICE,
  REROLL_PRICE_STEP,
} from '@engine/shop';
import { RELIC_SLOT_CAP, SCROLL_CAP } from '@engine/run';
import type { Run } from '@engine/run';
import { makeRng } from '@engine/rng';
import { hasEnchant, type EnchantId } from '@engine/enchants';
import { RELICS } from '@engine/relics/index';
import type { Relic } from '@engine/relics/types';
import type { Tile } from '@engine/tiles';

/**
 * Shop 纯逻辑单测(docs/shop.md 第六节)。
 * Shop 只通过 Run 的公开子集交互(money/owned/scrolls/spend/addRelic/addTileToDeck/addScroll),
 * 用轻量 mock 隔离测试,避免依赖 Run 内部金钱累积流程。
 */
interface MockRun {
  money: number;
  owned: Relic[];
  scrolls: string[];
  addedTiles: Tile[];
  spend(n: number): boolean;
  addRelic(r: Relic): boolean;
  addTileToDeck(t: Tile): void;
  addScroll(id: string): boolean;
}

function makeMockRun(money: number, owned: Relic[] = []): MockRun {
  const ownedList = [...owned];
  const scrollList: string[] = [];
  const addedTiles: Tile[] = [];
  return {
    get money() {
      return money;
    },
    get owned() {
      return ownedList;
    },
    get scrolls() {
      return scrollList;
    },
    addedTiles,
    spend(n: number) {
      if (money < n) return false;
      money -= n;
      return true;
    },
    addRelic(r: Relic) {
      if (ownedList.some((o) => o.id === r.id) || ownedList.length >= RELIC_SLOT_CAP) return false;
      ownedList.push(r);
      return true;
    },
    addTileToDeck(t: Tile) {
      addedTiles.push(t);
    },
    addScroll(id: string) {
      if (scrollList.length >= SCROLL_CAP) return false;
      scrollList.push(id);
      return true;
    },
  };
}

function makeShop(run: MockRun, seed = 1, pool: Relic[] = Object.values(RELICS)): Shop {
  return new Shop(run as unknown as Run, makeRng(seed), pool);
}

describe('Shop offering', () => {
  it('提供 3 个不重复且非 owned 的遗物', () => {
    const run = makeMockRun(100);
    const shop = makeShop(run);
    const { relics } = shop.offering;
    expect(relics).toHaveLength(3);
    const ids = relics.map((r) => r.id);
    expect(new Set(ids).size).toBe(3); // 不重复
  });

  it('排除已 owned 的遗物', () => {
    const allRelics = Object.values(RELICS);
    const ownedRelic = allRelics[0];
    const run = makeMockRun(100, [ownedRelic]);
    const shop = makeShop(run);
    expect(shop.offering.relics.some((r) => r.id === ownedRelic.id)).toBe(false);
  });

  it('遗物池不足 3 个时按可用数量给', () => {
    const pool = Object.values(RELICS).slice(0, 2);
    const run = makeMockRun(100);
    const shop = makeShop(run, 1, pool);
    expect(shop.offering.relics.length).toBe(2);
  });

  it('稀有字母数量在 1-2 之间', () => {
    const run = makeMockRun(100);
    const shop = makeShop(run);
    const n = shop.offering.rareLetters.length;
    expect(n).toBeGreaterThanOrEqual(1);
    expect(n).toBeLessThanOrEqual(2);
  });
});

describe('Shop.buyRelic', () => {
  it('扣 $5、加入 owned、从本店移除', () => {
    const run = makeMockRun(10);
    const shop = makeShop(run);
    const target = shop.offering.relics[0];
    const ok = shop.buyRelic(target.id);
    expect(ok).toBe(true);
    expect(run.money).toBe(10 - RELIC_PRICE);
    expect(run.owned.some((r) => r.id === target.id)).toBe(true);
    expect(shop.offering.relics.some((r) => r.id === target.id)).toBe(false);
  });

  it('重复购买同一遗物(已不在本店)返 false', () => {
    const run = makeMockRun(20);
    const shop = makeShop(run);
    const target = shop.offering.relics[0];
    expect(shop.buyRelic(target.id)).toBe(true);
    expect(shop.buyRelic(target.id)).toBe(false); // 已移除
  });

  it('钱不够返 false,不扣钱不改库存', () => {
    const run = makeMockRun(RELIC_PRICE - 1);
    const shop = makeShop(run);
    const before = shop.offering.relics.length;
    const target = shop.offering.relics[0];
    expect(shop.buyRelic(target.id)).toBe(false);
    expect(run.money).toBe(RELIC_PRICE - 1);
    expect(shop.offering.relics.length).toBe(before);
  });

  it('遗物槽满时返 false,不扣钱', () => {
    const allRelics = Object.values(RELICS);
    const run = makeMockRun(100, allRelics.slice(0, RELIC_SLOT_CAP));
    const pool = allRelics.slice(RELIC_SLOT_CAP, RELIC_SLOT_CAP + 3);
    const shop = makeShop(run, 1, pool);
    const target = shop.offering.relics[0];
    expect(shop.buyRelic(target.id)).toBe(false);
    expect(run.money).toBe(100);
    expect(run.owned).toHaveLength(RELIC_SLOT_CAP);
  });

  it('买不存在的 id 返 false', () => {
    const run = makeMockRun(100);
    const shop = makeShop(run);
    expect(shop.buyRelic('__nope__')).toBe(false);
    expect(run.money).toBe(100);
  });
});

describe('Shop.reroll', () => {
  it('扣当前刷新价、刷新价 +step、换遗物', () => {
    const run = makeMockRun(100);
    const shop = makeShop(run);
    const before = shop.offering.relics.map((r) => r.id);
    expect(shop.offering.rerollCost).toBe(REROLL_BASE_PRICE);
    const ok = shop.reroll();
    expect(ok).toBe(true);
    expect(run.money).toBe(100 - REROLL_BASE_PRICE);
    expect(shop.offering.rerollCost).toBe(REROLL_BASE_PRICE + REROLL_PRICE_STEP);
    // 换了一批(不同 seed 位置,极大概率不同;至少调用成功且价格递增)
    const after = shop.offering.relics.map((r) => r.id);
    expect(after).not.toEqual(before);
  });

  it('连续 reroll 价格逐次递增', () => {
    const run = makeMockRun(100);
    const shop = makeShop(run);
    shop.reroll();
    expect(shop.offering.rerollCost).toBe(REROLL_BASE_PRICE + REROLL_PRICE_STEP);
    shop.reroll();
    expect(shop.offering.rerollCost).toBe(REROLL_BASE_PRICE + 2 * REROLL_PRICE_STEP);
  });

  it('钱不够返 false', () => {
    const run = makeMockRun(0);
    const shop = makeShop(run);
    expect(shop.reroll()).toBe(false);
  });

  it('锁定遗物后 reroll 会保留该遗物,再次点击可取消锁定', () => {
    const run = makeMockRun(100);
    const shop = makeShop(run);
    const locked = shop.offering.relics[0];
    expect(shop.toggleRelicLock(locked.id)).toBe(true);
    expect(shop.offering.lockedRelicIds).toContain(locked.id);
    expect(shop.reroll()).toBe(true);
    expect(shop.offering.relics.map((r) => r.id)).toContain(locked.id);
    expect(shop.toggleRelicLock(locked.id)).toBe(true);
    expect(shop.offering.lockedRelicIds).not.toContain(locked.id);
  });
});

describe('Shop.buyEnchant', () => {
  it('扣 $4 并对 tile 施加附魔', () => {
    const run = makeMockRun(10);
    const shop = makeShop(run);
    const enchantId: EnchantId = shop.offering.enchants[0];
    const tile: Tile = { id: 'X#1', letter: 'A', baseScore: 1, bonusScore: 0, mult: 1, enchants: [] };
    const ok = shop.buyEnchant(enchantId, tile);
    expect(ok).toBe(true);
    expect(run.money).toBe(10 - ENCHANT_PRICE);
    expect(hasEnchant(tile, enchantId)).toBe(true);
  });

  it('附魔不在本店供应中返 false', () => {
    const run = makeMockRun(10);
    const shop = makeShop(run);
    const tile: Tile = { id: 'X#2', letter: 'A', baseScore: 1, bonusScore: 0, mult: 1, enchants: [] };
    expect(shop.buyEnchant('__bad__' as EnchantId, tile)).toBe(false);
    expect(run.money).toBe(10);
  });

  it('钱不够返 false 且不施加附魔', () => {
    const run = makeMockRun(ENCHANT_PRICE - 1);
    const shop = makeShop(run);
    const enchantId = shop.offering.enchants[0];
    const tile: Tile = { id: 'X#3', letter: 'A', baseScore: 1, bonusScore: 0, mult: 1, enchants: [] };
    expect(shop.buyEnchant(enchantId, tile)).toBe(false);
    expect(tile.enchants).toEqual([]);
  });
});

describe('Shop.buyRareLetter', () => {
  it('扣 $6、把该字母牌加入牌库,baseScore 正确', () => {
    const run = makeMockRun(10);
    const shop = makeShop(run);
    const letter = shop.offering.rareLetters[0];
    const ok = shop.buyRareLetter(letter);
    expect(ok).toBe(true);
    expect(run.money).toBe(10 - RARE_LETTER_PRICE);
    expect(run.addedTiles).toHaveLength(1);
    const added = run.addedTiles[0];
    expect(added.letter).toBe(letter);
    const expectedScore: Record<string, number> = { Q: 10, Z: 10, X: 8, J: 8 };
    expect(added.baseScore).toBe(expectedScore[letter]);
  });

  it('字母不在本店供应中返 false', () => {
    const run = makeMockRun(10);
    const shop = makeShop(run);
    const notOffered = ['Q', 'Z', 'X', 'J'].find((l) => !shop.offering.rareLetters.includes(l));
    if (notOffered) {
      expect(shop.buyRareLetter(notOffered)).toBe(false);
      expect(run.addedTiles).toHaveLength(0);
    }
  });

  it('钱不够返 false', () => {
    const run = makeMockRun(RARE_LETTER_PRICE - 1);
    const shop = makeShop(run);
    const letter = shop.offering.rareLetters[0];
    expect(shop.buyRareLetter(letter)).toBe(false);
    expect(run.addedTiles).toHaveLength(0);
  });
});

describe('Shop.buyScroll', () => {
  it('扣 $4、加入卷轴库存', () => {
    const run = makeMockRun(SCROLL_PRICE);
    const shop = makeShop(run);

    expect(shop.buyScroll('S12')).toBe(true);
    expect(run.money).toBe(0);
    expect(run.scrolls).toEqual(['S12']);
  });

  it('卷轴不存在/库存满/钱不够时返 false 且不改变状态', () => {
    const bad = makeMockRun(SCROLL_PRICE);
    const badShop = makeShop(bad);
    expect(badShop.buyScroll('__nope__')).toBe(false);
    expect(bad.money).toBe(SCROLL_PRICE);
    expect(bad.scrolls).toEqual([]);

    const full = makeMockRun(SCROLL_PRICE);
    full.addScroll('S01');
    full.addScroll('S02');
    full.addScroll('S03');
    const fullShop = makeShop(full);
    expect(fullShop.buyScroll('S12')).toBe(false);
    expect(full.money).toBe(SCROLL_PRICE);
    expect(full.scrolls).toEqual(['S01', 'S02', 'S03']);

    const poor = makeMockRun(SCROLL_PRICE - 1);
    const poorShop = makeShop(poor);
    expect(poorShop.buyScroll('S12')).toBe(false);
    expect(poor.money).toBe(SCROLL_PRICE - 1);
    expect(poor.scrolls).toEqual([]);
  });
});
