/**
 * R24 Gilded Tongue 镀金舌(docs/relics.md R21-R25 表格)。
 * uncommon / onScore:设 s = ctx.tiles 各元素 baseScore 之和;若 s≥15,multAdd +2。
 */
import type { Relic, ScoreContext, ScoreMod } from './types';

function onScore(ctx: ScoreContext): ScoreMod {
  const totalBaseScore = ctx.tiles.reduce((sum, tile) => sum + tile.baseScore, 0);
  return totalBaseScore >= 15 ? { multAdd: 2 } : {};
}

const gildedTongue: Relic = {
  id: 'gilded-tongue',
  name: 'Gilded Tongue',
  nameZh: '镀金舌',
  desc: 'If total baseScore of tiles is 15+, +2 mult add.',
  rarity: 'uncommon',
  hooks: {
    onScore,
  },
};

export default gildedTongue;
