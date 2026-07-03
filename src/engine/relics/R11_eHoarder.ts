/**
 * R11 E Hoarder 囤E者(docs/relics.md 规格表)。
 * common / onScore:flatBonus += 4×(词中 E 的个数)。
 */
import type { Relic, ScoreContext, ScoreMod } from './types';
import { countChar } from './predicates';

function onScore(ctx: ScoreContext): ScoreMod {
  const eCount = countChar(ctx.word, 'E');
  const bonus = eCount * 4;
  return bonus > 0 ? { flatBonus: bonus } : {};
}

const eHoarder: Relic = {
  id: 'e-hoarder',
  name: 'E Hoarder',
  nameZh: '囤E者',
  desc: 'Each letter E in the word adds +4 flat bonus.',
  rarity: 'common',
  hooks: {
    onScore,
  },
};

export default eHoarder;
