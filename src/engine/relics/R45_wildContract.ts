/**
 * R45 Wild Contract 百搭契约。
 * rare / onScore:每张 wild 牌 +15 chips。
 */
import type { Relic, ScoreContext, ScoreMod } from './types';

function onScore(ctx: ScoreContext): ScoreMod {
  const wildCount = ctx.tiles.filter((tile) => tile.enchants.includes('wild')).length;
  return wildCount > 0 ? { flatBonus: wildCount * 15 } : {};
}

const wildContract: Relic = {
  id: 'wild-contract',
  name: 'Wild Contract',
  nameZh: '百搭契约',
  desc: 'Each wild tile in the word gives +15 chips.',
  rarity: 'rare',
  hooks: {
    onScore,
  },
};

export default wildContract;
