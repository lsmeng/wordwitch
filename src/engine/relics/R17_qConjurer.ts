/**
 * R17 Q Conjurer Q法师(docs/relics.md)。
 * rare / onScore:若 countChar(word,'Q') ≥1,flatBonus +25。
 */
import type { Relic, ScoreContext, ScoreMod } from './types';
import { countChar } from './predicates';

function onScore(ctx: ScoreContext): ScoreMod {
  return countChar(ctx.word, 'Q') >= 1 ? { flatBonus: 25 } : {};
}

const qConjurer: Relic = {
  id: 'q-conjurer',
  name: 'Q Conjurer',
  nameZh: 'Q法师',
  desc: 'If the word contains Q, +25 flat bonus.',
  rarity: 'rare',
  hooks: {
    onScore,
  },
};

export default qConjurer;
