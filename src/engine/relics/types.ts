import type { Tile } from '../tiles';

/**
 * 遗物类型 + 钩子契约(docs/relics.md「钩子契约」唯一真源)。
 * 钩子是纯函数:读上下文、返回对计分/经济的修改,不直接改状态。
 */

export type ScoredTile = Tile;

export interface ScoreContext {
  word: string; // 大写单词
  tiles: ScoredTile[]; // 当前词的牌
  playedWordsThisRun: Set<string>;
  playedWordsThisRound: string[];
}

export interface ScoreMod {
  flatBonus?: number; // 累加进 relicFlatBonus
  multAdd?: number; // 累加进 relicMult(多个遗物相加后作为一个乘数)
  multTimes?: number; // 直接累乘进 relicMult
}

/** 抽牌时的上下文(T13 仅落地类型,尚无遗物使用 onDraw)。 */
export interface DrawContext {
  drawn: ScoredTile[];
}

/** 弃牌/换牌时的上下文(T13 仅落地类型,尚无遗物使用 onDiscard)。 */
export interface DiscardContext {
  discarded: ScoredTile[];
}

/** 进商店时的上下文(T13 仅落地类型,尚无遗物使用 onShopEnter)。 */
export interface ShopContext {
  money: number;
}

/** 合法性判定时的上下文(T13 仅落地类型,尚无遗物使用 onWordCheck)。 */
export interface WordCheckContext {
  word: string;
}

export type Rarity = 'common' | 'uncommon' | 'rare';

export interface Relic {
  id: string; // 'vowel-storm'
  name: string; // 显示名(英文)
  nameZh: string; // 中文名
  desc: string; // 一行规则文本(英文)
  rarity: Rarity;
  hooks: {
    // 计分时被调用,可累加 relicFlatBonus / 累乘 relicMult / 改单牌
    onScore?(ctx: ScoreContext): ScoreMod;
    // 抽牌时
    onDraw?(ctx: DrawContext): void;
    // 弃牌/换牌时
    onDiscard?(ctx: DiscardContext): void;
    // 进商店时(常给钱/打折)
    onShopEnter?(ctx: ShopContext): void;
    // 合法性判定时(可放宽/收紧)
    onWordCheck?(ctx: WordCheckContext): void;
  };
}
