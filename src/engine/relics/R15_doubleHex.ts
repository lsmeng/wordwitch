/**
 * R15 Double Hex 双字诅咒(docs/relics.md 规格表)。
 * common / onScore:若 countPairs(word)≥1,flatBonus +12。
 */
import type { Relic, ScoreContext, ScoreMod } from './types';
import { countPairs } from './predicates';

function onScore(ctx: ScoreContext): ScoreMod {
  return countPairs(ctx.word) >= 1 ? { flatBonus: 12 } : {};
}

const doubleHex: Relic = {
  id: 'double-hex',
  name: 'Double Hex',
  nameZh: '双字诅咒',
  desc: 'If the word has 1+ letter pairs, +12 flat bonus.',
  rarity: 'common',
  hooks: {
    onScore,
  },
};

export default doubleHex;
