/**
 * R25 Streak Rider 连击骑士(docs/relics.md R21-R25 表格)。
 * uncommon / onScore:multAdd += 0.5×ctx.playedWordsThisRound.length。
 */
import type { Relic, ScoreContext, ScoreMod } from './types';

function onScore(ctx: ScoreContext): ScoreMod {
  const bonus = 0.5 * ctx.playedWordsThisRound.length;
  return bonus > 0 ? { multAdd: bonus } : {};
}

const streakRider: Relic = {
  id: 'streak-rider',
  name: 'Streak Rider',
  nameZh: '连击骑士',
  desc: 'Mult add increases by 0.5 for each word played this round.',
  rarity: 'uncommon',
  hooks: {
    onScore,
  },
};

export default streakRider;
