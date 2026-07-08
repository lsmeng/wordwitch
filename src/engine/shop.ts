/**
 * 商店纯逻辑(docs/shop.md 第四节)。UI(ShopScene,T12-ui)只调用这里的方法,不自行算价/改钱。
 * 纯逻辑层:禁止 import 'phaser',禁止直接用 Math.random()(随机性走注入的 rng)。
 */
import { RELIC_SLOT_CAP, SCROLL_CAP, type Run } from './run';
import type { Rng } from './rng';
import type { Tile } from './tiles';
import { applyEnchant, type EnchantId } from './enchants';
import { RELICS } from './relics/index';
import type { Relic } from './relics/types';
import { SCROLLS } from './scroll';

/** 价格常量([平衡] 占位,docs/shop.md §一)。 */
export const RELIC_PRICE = 5;
export const ENCHANT_PRICE = 4;
export const RARE_LETTER_PRICE = 6;
export const SCROLL_PRICE = 4;
export const REROLL_BASE_PRICE = 1;
/** 每多刷一次 reroll 涨价的增量。 */
export const REROLL_PRICE_STEP = 1;

/** 本店可购买的附魔服务种类(docs/shop.md §四)。 */
const SHOP_ENCHANTS: EnchantId[] = ['copper', 'doubler', 'wild'];

/** 稀有字母池(docs/shop.md §四)。 */
export const RARE_LETTERS = ['Q', 'Z', 'X', 'J'] as const;

/** 稀有字母 baseScore(docs/scoring.md 字母分,docs/shop.md §四)。 */
const RARE_LETTER_BASE_SCORE: Record<string, number> = { Q: 10, Z: 10, X: 8, J: 8 };

const RELICS_PER_OFFERING = 3;
const RARE_LETTERS_MIN = 1;
const RARE_LETTERS_MAX = 2;

export interface ShopOffering {
  relics: Relic[]; // 3 个(从遗物池中排除已 owned,rng 取)
  lockedRelicIds: string[];
  enchants: EnchantId[]; // 可买的附魔服务种类
  rareLetters: string[]; // 可买稀有字母(rng 取 1-2 个)
  rerollCost: number; // 当前刷新价
}

let rareLetterSeq = 0;

/** 造一张稀有字母 Tile,id 唯一。 */
export function makeRareLetterTile(letter: string): Tile {
  const baseScore = RARE_LETTER_BASE_SCORE[letter];
  if (baseScore === undefined) {
    throw new Error(`未知稀有字母: ${letter}`);
  }
  rareLetterSeq += 1;
  return {
    id: `${letter}#rare${rareLetterSeq}`,
    letter,
    baseScore,
    bonusScore: 0,
    mult: 1,
    enchants: [],
  };
}

export class Shop {
  private readonly run: Run;
  private readonly rng: Rng;
  private readonly relicPool: Relic[];

  private offeringRelics: Relic[];
  private readonly lockedRelicIds = new Set<string>();
  private offeringEnchants: EnchantId[];
  private offeringRareLetters: string[];
  private rerollCostValue = REROLL_BASE_PRICE;

  constructor(run: Run, rng: Rng, relicPool: Relic[] = Object.values(RELICS)) {
    this.run = run;
    this.rng = rng;
    this.relicPool = relicPool;

    this.offeringRelics = this.rollRelics();
    this.offeringEnchants = [...SHOP_ENCHANTS];
    this.offeringRareLetters = this.rollRareLetters();
  }

  get offering(): ShopOffering {
    return {
      relics: this.offeringRelics,
      lockedRelicIds: [...this.lockedRelicIds],
      enchants: this.offeringEnchants,
      rareLetters: this.offeringRareLetters,
      rerollCost: this.rerollCostValue,
    };
  }

  /** 扣 $5(+Tome 加价)、加入 owned、从本店 relics 移除;钱不够或已售出(不在本店列表)返 false。 */
  buyRelic(id: string): boolean {
    const idx = this.offeringRelics.findIndex((r) => r.id === id);
    if (idx === -1) return false;
    if (this.run.owned.length >= RELIC_SLOT_CAP) return false;
    if (!this.run.spend(RELIC_PRICE + this.priceBonus())) return false;

    const [relic] = this.offeringRelics.splice(idx, 1);
    this.lockedRelicIds.delete(relic.id);
    this.run.addRelic(relic);
    return true;
  }

  /** 扣 $4(+Tome 加价)、对指定 tile 施加附魔;附魔种类不在本店供应中则返 false。 */
  buyEnchant(enchantId: EnchantId, tile: Tile): boolean {
    if (!this.offeringEnchants.includes(enchantId)) return false;
    if (!this.run.spend(ENCHANT_PRICE + this.priceBonus())) return false;

    applyEnchant(tile, enchantId);
    return true;
  }

  /** 扣 $6、造该字母 Tile 加入牌库;字母不在本店供应中则返 false。 */
  buyRareLetter(letter: string): boolean {
    if (!this.offeringRareLetters.includes(letter)) return false;
    if (!this.run.spend(RARE_LETTER_PRICE)) return false;

    this.run.addTileToDeck(makeRareLetterTile(letter));
    return true;
  }

  /** 扣 $4、把指定卷轴加入库存;卷轴不存在/库存满/钱不够返 false。 */
  buyScroll(id: string): boolean {
    if (!SCROLLS[id]) return false;
    if (this.run.scrolls.length >= SCROLL_CAP) return false;
    if (!this.run.spend(SCROLL_PRICE)) return false;
    return this.run.addScroll(id);
  }

  /** 扣当前刷新价、重新抽取遗物、刷新价 +1;钱不够返 false。 */
  reroll(): boolean {
    if (!this.run.spend(this.rerollCostValue)) return false;

    this.offeringRelics = this.rollRelics();
    this.rerollCostValue += REROLL_PRICE_STEP;
    return true;
  }

  toggleRelicLock(id: string): boolean {
    if (!this.offeringRelics.some((r) => r.id === id)) return false;
    if (this.lockedRelicIds.has(id)) this.lockedRelicIds.delete(id);
    else this.lockedRelicIds.add(id);
    return true;
  }

  // ---- 内部 ----

  /** run 上的 Tome 加价(docs/meta.md 第二节);run 未提供该字段(如测试 mock)时默认 0。 */
  private priceBonus(): number {
    return this.run.shopPriceBonus ?? 0;
  }

  private rollRelics(): Relic[] {
    const owned = new Set(this.run.owned.map((r) => r.id));
    const locked = this.offeringRelics?.filter((r) => this.lockedRelicIds.has(r.id) && !owned.has(r.id)) ?? [];
    const lockedIds = new Set(locked.map((r) => r.id));
    const available = this.relicPool.filter((r) => !owned.has(r.id) && !lockedIds.has(r.id));
    const shuffled = this.rng.shuffle(available);
    return [...locked, ...shuffled.slice(0, Math.min(RELICS_PER_OFFERING - locked.length, shuffled.length))];
  }

  private rollRareLetters(): string[] {
    const count = this.rng.range(RARE_LETTERS_MIN, RARE_LETTERS_MAX);
    const shuffled = this.rng.shuffle(RARE_LETTERS);
    return shuffled.slice(0, count);
  }
}
