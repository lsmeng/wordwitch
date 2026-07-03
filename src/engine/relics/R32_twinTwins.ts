/**
 * R32 Twin Twins 双生双(docs/relics.md 第 32 个表格)。
 * rare / onScore:若 countPairs≥2,multTimes ×3。
 */
import type { Relic, ScoreContext, ScoreMod } from './types';
import { countPairs } from './predicates';

function onScore(ctx: ScoreContext): ScoreMod {
  return countPairs(ctx.word) >= 2 ? { multTimes: 3 } : {};
}

const twinTwins: Relic = {
  id: 'twin-twins',
  name: 'Twin Twins',
  nameZh: '双生双',
  desc: 'If word has 2+ pairs of identical letters, ×3 mult.',
  rarity: 'rare',
  hooks: {
    onScore,
  },
};

export default twinTwins;
