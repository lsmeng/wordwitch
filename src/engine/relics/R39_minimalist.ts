/**
 * R39 Minimalist 极简主义(docs/relics.md)。
 * rare / onScore:若 word.length ≤4 且 uniqueLetterCount(word)==word.length,multTimes ×2.5。
 */
import type { Relic, ScoreContext, ScoreMod } from './types';
import { uniqueLetterCount } from './predicates';

function onScore(ctx: ScoreContext): ScoreMod {
  if (ctx.word.length <= 4 && uniqueLetterCount(ctx.word) === ctx.word.length) {
    return {
      multTimes: 2.5,
    };
  }
  return {};
}

const minimalist: Relic = {
  id: 'minimalist',
  name: 'Minimalist',
  nameZh: '极简主义',
  desc: 'If the word has 4 or fewer letters and all letters are unique, ×2.5 mult times.',
  rarity: 'rare',
  hooks: {
    onScore,
  },
};

export default minimalist;
