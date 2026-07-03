import type { Tile } from './tiles';

/**
 * 附魔系统(docs/enchants.md 唯一真源)。
 * Phase 3 首批:copper / silver / gold / doubler / wild。
 * 纯 tile 级效果(copper/doubler/wild)直接改字段;
 * silver/gold 只打标签,效果结算留给 scoring/run 侧(见 docs/enchants.md 注)。
 */
export type EnchantId = 'copper' | 'silver' | 'gold' | 'doubler' | 'wild';

const DOUBLER_CAP = 4;

/**
 * 就地给 tile 施加附魔并返回它(便于链式)。
 * 非法叠加(如 doubler 超 ×4)则忽略该次施加并保持 tile 不变(不追加标签)。
 */
export function applyEnchant(tile: Tile, id: EnchantId): Tile {
  switch (id) {
    case 'copper':
      tile.bonusScore += 4;
      tile.enchants.push('copper');
      break;
    case 'doubler':
      if (tile.mult * 2 > DOUBLER_CAP) {
        // 已达封顶,忽略本次叠加
        break;
      }
      tile.mult *= 2;
      tile.enchants.push('doubler');
      break;
    case 'wild':
      tile.baseScore = 0;
      tile.enchants.push('wild');
      break;
    case 'silver':
      // 银边:全词倍率类效果,不改单牌字段,只打标签(下游由 scoring/run 结算)。
      tile.enchants.push('silver');
      break;
    case 'gold':
      // 金边:经济类效果,不改分,只打标签(下游由 Round.play onScore 结算)。
      tile.enchants.push('gold');
      break;
    default: {
      const _exhaustive: never = id;
      return _exhaustive;
    }
  }
  return tile;
}

/**
 * Wild 指定代表字母(拼词时用):给 wild tile 设 asLetter 字段。
 * baseScore 保持 0(不因指定字母而恢复分值)。
 */
export function setWildLetter(tile: Tile, letter: string): Tile {
  tile.asLetter = letter;
  return tile;
}

/** 便捷查询:tile 是否已带某附魔标签。 */
export function hasEnchant(tile: Tile, id: EnchantId): boolean {
  return tile.enchants.includes(id);
}
