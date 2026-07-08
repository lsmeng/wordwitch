import type { Rng } from './rng';
import { makeRngFromState } from './rng';
import type { DeckSnapshot } from './save';

/**
 * 字母牌类型(全项目共用)。见 docs/tiles.md。
 */
export interface Tile {
  id: string; // 唯一实例 id(同字母多张要区分),如 'E#3'
  letter: string; // 'A'..'Z' 大写
  baseScore: number; // Scrabble 字母基础分
  bonusScore: number; // 附魔加到字母分的固定值(铜边 +4 等),初始 0
  mult: number; // 单牌倍率(双倍位 ×2),初始 1
  enchants: string[]; // 已附魔标签(如 ['copper','doubler']),初始 []
  asLetter?: string; // Wild 指定代表字母(拼词时用),见 docs/enchants.md
}

/** Scrabble 字母基础分(docs/scoring.md §1)。起始库只用到 1/2/3/4/5 分字母。 */
const BASE_SCORE: Record<string, number> = {
  A: 1, E: 1, I: 1, O: 1, U: 1, L: 1, N: 1, S: 1, T: 1, R: 1,
  D: 2, G: 2,
  B: 3, C: 3, M: 3, P: 3,
  F: 4, H: 4, V: 4, W: 4, Y: 4,
  K: 5,
  J: 8, X: 8,
  Q: 10, Z: 10,
};

/** 起始牌库分布(docs/tiles.md):元音 22 + 辅音 30 = 52 张,不含 Q/Z/X/J。 */
const STARTING_DECK_COUNTS: Record<string, number> = {
  E: 7, A: 5, I: 4, O: 4, U: 2,
  S: 4, N: 3, R: 3, T: 3, L: 2, D: 2, G: 2, C: 2, M: 2,
  B: 1, P: 1, H: 1, F: 1, W: 1, Y: 1, K: 1,
};

function baseScoreFor(letter: string): number {
  const score = BASE_SCORE[letter];
  if (score === undefined) {
    throw new Error(`未知字母: ${letter}`);
  }
  return score;
}

function makeTile(letter: string, index: number): Tile {
  return {
    id: `${letter}#${index}`,
    letter,
    baseScore: baseScoreFor(letter),
    bonusScore: 0,
    mult: 1,
    enchants: [],
  };
}

/** 生成 52 张起始牌库,分布精确按 docs/tiles.md,id 唯一。 */
export function makeStartingDeck(): Tile[] {
  const tiles: Tile[] = [];
  for (const letter of Object.keys(STARTING_DECK_COUNTS)) {
    const count = STARTING_DECK_COUNTS[letter];
    for (let i = 1; i <= count; i++) {
      tiles.push(makeTile(letter, i));
    }
  }
  const total = tiles.length;
  if (total !== 52) {
    throw new Error(`起始牌库总数应为 52,实际 ${total}`);
  }
  return tiles;
}

/**
 * 牌库:抽牌堆 + 弃牌堆。洗牌/重洗均使用注入的 rng,保证可复现。
 */
export class Deck {
  private drawPile: Tile[];
  private discardPile: Tile[] = [];
  private rng: Rng;

  constructor(tiles: Tile[], rng: Rng) {
    this.rng = rng;
    this.drawPile = rng.shuffle(tiles);
  }

  /** 从牌库顶抽 n 张;不足则先尝试从弃牌堆重洗补足,仍不足则抽尽剩余。 */
  draw(n: number): Tile[] {
    const result: Tile[] = [];
    while (result.length < n) {
      if (this.drawPile.length === 0) {
        if (this.discardPile.length === 0) {
          break; // 牌库和弃牌堆都空,抽尽即止
        }
        this.reshuffleFromDiscard();
      }
      const next = this.drawPile.shift();
      if (next === undefined) break;
      result.push(next);
    }
    return result;
  }

  /** 弃牌进弃牌堆。 */
  discard(tiles: Tile[]): void {
    this.discardPile.push(...tiles);
  }

  /** 换牌:弃入 discard 并抽等量新牌(牌库不足时自动回收弃牌堆重洗)。 */
  redraw(tiles: Tile[]): Tile[] {
    this.discard(tiles);
    return this.draw(tiles.length);
  }

  /** 牌库(抽牌堆)剩余数量。 */
  remaining(): number {
    return this.drawPile.length;
  }

  /**
   * 只读返回抽牌堆顶部最多 n 张,不改变状态(T16 foresight 卷轴用)。
   * 注:若抽牌堆当前张数少于 n,不触发弃牌堆重洗——peek 定义为"不改变状态",
   * 重洗会改变 drawPile/discardPile 划分,故只返回抽牌堆现有的部分。
   */
  peekTop(n: number): Tile[] {
    return this.drawPile.slice(0, n);
  }

  /** 存档用:完整记录抽牌堆/弃牌堆与 rng 内部状态。 */
  serialize(): DeckSnapshot {
    return {
      drawPile: this.drawPile.map((tile) => ({ ...tile, enchants: [...tile.enchants] })),
      discardPile: this.discardPile.map((tile) => ({ ...tile, enchants: [...tile.enchants] })),
      rngState: this.rng.state(),
    };
  }

  /** 从存档快照恢复 Deck,不重新洗牌、不抽牌。 */
  static deserialize(snapshot: DeckSnapshot): Deck {
    const deck = Object.create(Deck.prototype) as Deck;
    deck.rng = makeRngFromState(snapshot.rngState);
    deck.drawPile = snapshot.drawPile.map((tile) => ({ ...tile, enchants: [...tile.enchants] }));
    deck.discardPile = snapshot.discardPile.map((tile) => ({ ...tile, enchants: [...tile.enchants] }));
    return deck;
  }

  /** 把弃牌堆洗回牌库(用注入 rng),弃牌堆清空。 */
  reshuffleFromDiscard(): void {
    const recycled = this.rng.shuffle(this.discardPile);
    this.discardPile = [];
    this.drawPile = this.drawPile.concat(recycled);
  }
}
