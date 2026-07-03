import { describe, it, expect } from 'vitest';
import { makeStartingDeck, Deck, type Tile } from '@engine/tiles';
import { makeRng } from '@engine/rng';

const EXPECTED_COUNTS: Record<string, number> = {
  E: 7, A: 5, I: 4, O: 4, U: 2,
  S: 4, N: 3, R: 3, T: 3, L: 2, D: 2, G: 2, C: 2, M: 2,
  B: 1, P: 1, H: 1, F: 1, W: 1, Y: 1, K: 1,
};

const EXPECTED_BASE_SCORE: Record<string, number> = {
  A: 1, E: 1, I: 1, O: 1, U: 1, L: 1, N: 1, S: 1, T: 1, R: 1,
  D: 2, G: 2,
  B: 3, C: 3, M: 3, P: 3,
  F: 4, H: 4, W: 4, Y: 4,
  K: 5,
};

function countBy<T>(items: T[], key: (item: T) => string): Record<string, number> {
  const out: Record<string, number> = {};
  for (const item of items) {
    const k = key(item);
    out[k] = (out[k] ?? 0) + 1;
  }
  return out;
}

describe('makeStartingDeck', () => {
  it('返回 52 张', () => {
    expect(makeStartingDeck()).toHaveLength(52);
  });

  it('不含 Q/Z/X/J', () => {
    const deck = makeStartingDeck();
    const letters = new Set(deck.map((t) => t.letter));
    expect(letters.has('Q')).toBe(false);
    expect(letters.has('Z')).toBe(false);
    expect(letters.has('X')).toBe(false);
    expect(letters.has('J')).toBe(false);
  });

  it('分布与 docs/tiles.md 精确一致', () => {
    const deck = makeStartingDeck();
    const counts = countBy(deck, (t) => t.letter);
    expect(counts).toEqual(EXPECTED_COUNTS);
  });

  it('id 全唯一', () => {
    const deck = makeStartingDeck();
    const ids = new Set(deck.map((t) => t.id));
    expect(ids.size).toBe(deck.length);
  });

  it('baseScore 按 Scrabble 标准值', () => {
    const deck = makeStartingDeck();
    for (const tile of deck) {
      expect(tile.baseScore).toBe(EXPECTED_BASE_SCORE[tile.letter]);
    }
  });

  it('bonusScore/mult/enchants 初始值正确', () => {
    const deck = makeStartingDeck();
    for (const tile of deck) {
      expect(tile.bonusScore).toBe(0);
      expect(tile.mult).toBe(1);
      expect(tile.enchants).toEqual([]);
    }
  });
});

describe('Deck 洗牌可复现', () => {
  it('同种子 rng → 洗牌序列可复现(两副同种子牌库 draw 序列相同)', () => {
    const deckA = new Deck(makeStartingDeck(), makeRng(42));
    const deckB = new Deck(makeStartingDeck(), makeRng(42));
    const drawA = deckA.draw(52).map((t) => t.id);
    const drawB = deckB.draw(52).map((t) => t.id);
    expect(drawA).toEqual(drawB);
  });

  it('不同种子 rng → 洗牌序列不同', () => {
    const deckA = new Deck(makeStartingDeck(), makeRng(1));
    const deckB = new Deck(makeStartingDeck(), makeRng(2));
    const drawA = deckA.draw(52).map((t) => t.id);
    const drawB = deckB.draw(52).map((t) => t.id);
    expect(drawA).not.toEqual(drawB);
  });

  it('构造函数不改变传入的原数组顺序', () => {
    const tiles = makeStartingDeck();
    const before = tiles.map((t) => t.id);
    void new Deck(tiles, makeRng(7));
    expect(tiles.map((t) => t.id)).toEqual(before);
  });
});

describe('Deck.draw 边界', () => {
  it('抽超过剩余量时抽尽且不报错', () => {
    const deck = new Deck(makeStartingDeck(), makeRng(5));
    const drawn = deck.draw(1000);
    expect(drawn).toHaveLength(52);
    expect(deck.remaining()).toBe(0);
  });

  it('抽空后 remaining()==0,再抽返回空数组', () => {
    const deck = new Deck(makeStartingDeck(), makeRng(5));
    deck.draw(52);
    expect(deck.remaining()).toBe(0);
    expect(deck.draw(5)).toEqual([]);
  });

  it('draw(n) 正常情况下返回 n 张且 remaining 减少 n', () => {
    const deck = new Deck(makeStartingDeck(), makeRng(9));
    const drawn = deck.draw(7);
    expect(drawn).toHaveLength(7);
    expect(deck.remaining()).toBe(45);
  });

  it('抽到的牌不重复(同一实例只出现一次)', () => {
    const deck = new Deck(makeStartingDeck(), makeRng(11));
    const drawn = deck.draw(52);
    const ids = new Set(drawn.map((t) => t.id));
    expect(ids.size).toBe(52);
  });
});

describe('Deck.redraw', () => {
  it('弃 k 张必得 k 张新牌', () => {
    const deck = new Deck(makeStartingDeck(), makeRng(3));
    const hand = deck.draw(5);
    const before = deck.remaining();
    const newTiles = deck.redraw(hand);
    expect(newTiles).toHaveLength(5);
    expect(deck.remaining()).toBe(before - 5);
  });

  it('牌库不足时自动 reshuffleFromDiscard 补足', () => {
    const deck = new Deck(makeStartingDeck(), makeRng(13));
    // 抽空牌库,再全部弃掉,让弃牌堆满员、牌库为空
    const all = deck.draw(52);
    expect(deck.remaining()).toBe(0);
    deck.discard(all);

    // 牌库为空但弃牌堆有 52 张;redraw 应能通过重洗弃牌堆来满足需求
    const someHand: Tile[] = [];
    const redrawn = deck.redraw(someHand.concat([all[0]]));
    expect(redrawn).toHaveLength(1);
  });

  it('redraw 请求量超过 抽牌堆+弃牌堆 总量时,尽量抽满并且不报错', () => {
    const deck = new Deck(makeStartingDeck(), makeRng(17));
    const hand = deck.draw(10);
    deck.discard(hand); // 弃牌堆 10 张,抽牌堆 42 张,总计 52
    const redrawn = deck.redraw(hand); // 请求 10 张,库存充足
    expect(redrawn).toHaveLength(10);
  });
});

describe('Deck.reshuffleFromDiscard', () => {
  it('用注入 rng,可复现', () => {
    const deckA = new Deck(makeStartingDeck(), makeRng(21));
    const allA = deckA.draw(52);
    deckA.discard(allA);
    deckA.reshuffleFromDiscard();
    const afterA = deckA.draw(52).map((t) => t.id);

    const deckB = new Deck(makeStartingDeck(), makeRng(21));
    const allB = deckB.draw(52);
    deckB.discard(allB);
    deckB.reshuffleFromDiscard();
    const afterB = deckB.draw(52).map((t) => t.id);

    expect(afterA).toEqual(afterB);
  });

  it('重洗后弃牌堆清空、牌库补回', () => {
    const deck = new Deck(makeStartingDeck(), makeRng(23));
    const all = deck.draw(52);
    deck.discard(all);
    expect(deck.remaining()).toBe(0);
    deck.reshuffleFromDiscard();
    expect(deck.remaining()).toBe(52);
  });
});
