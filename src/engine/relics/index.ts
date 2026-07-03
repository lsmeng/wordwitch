import type { Relic, ScoreContext } from './types';
import vowelStorm from './R01_vowelStorm';
import consonantWall from './R02_consonantWall';
import palindromeMirror from './R03_palindromeMirror';

export type { Relic, ScoreContext, ScoreMod, DrawContext, DiscardContext, ShopContext, WordCheckContext, ScoredTile, Rarity } from './types';
export * as predicates from './predicates';

/** 遗物注册表:id → Relic。 */
export const RELICS: Record<string, Relic> = {
  [vowelStorm.id]: vowelStorm,
  [consonantWall.id]: consonantWall,
  [palindromeMirror.id]: palindromeMirror,
};

/**
 * 把一组持有的遗物在 onScore 的修改聚合成 scoreWord 需要的输入。
 * relicFlatBonus = Σ flatBonus;relicMult = (1 + Σ multAdd) × Π multTimes。
 * 不触发 onScore(或未提供该钩子)的遗物贡献 flatBonus 0 / multAdd 0 / multTimes 1。
 */
export function aggregateScoreMods(
  owned: Relic[],
  ctx: ScoreContext,
): { relicFlatBonus: number; relicMult: number } {
  let relicFlatBonus = 0;
  let multAddSum = 0;
  let multTimesProduct = 1;

  for (const relic of owned) {
    const mod = relic.hooks.onScore?.(ctx) ?? {};
    relicFlatBonus += mod.flatBonus ?? 0;
    multAddSum += mod.multAdd ?? 0;
    multTimesProduct *= mod.multTimes ?? 1;
  }

  const relicMult = (1 + multAddSum) * multTimesProduct;

  return { relicFlatBonus, relicMult };
}
