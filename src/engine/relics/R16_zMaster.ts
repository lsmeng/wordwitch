/**
 * R16 Z Master 之字大师(docs/relics.md)。
 * uncommon / onScore:若 countChar(word,'Z') ≥1,multTimes ×2 且 multAdd += 0.5×z个数。
 */
import type { Relic, ScoreContext, ScoreMod } from './types';
import { countChar } from './predicates';

function onScore(ctx: ScoreContext): ScoreMod {
  const zCount = countChar(ctx.word, 'Z');
  if (zCount >= 1) {
    return {
      multTimes: 2,
      multAdd: 0.5 * zCount,
    };
  }
  return {};
}

const zMaster: Relic = {
  id: 'z-master',
  name: 'Z Master',
  nameZh: '之字大师',
  desc: 'If the word contains Z, ×2 mult times and +0.5 mult add per Z.',
  rarity: 'uncommon',
  hooks: {
    onScore,
  },
};

export default zMaster;
