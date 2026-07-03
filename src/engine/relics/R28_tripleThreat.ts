/**
 * R28 Triple Threat 三连威胁(docs/relics.md R28)。
 * rare / onScore:若 maxSameLetterCount(word)≥3,multTimes ×2.5。
 */
import type { Relic, ScoreContext, ScoreMod } from './types';
import { maxSameLetterCount } from './predicates';

function onScore(ctx: ScoreContext): ScoreMod {
  return maxSameLetterCount(ctx.word) >= 3 ? { multTimes: 2.5 } : {};
}

const tripleThreat: Relic = {
  id: 'triple-threat',
  name: 'Triple Threat',
  nameZh: '三连威胁',
  desc: 'If the word has 3+ of the same letter, ×2.5 mult times.',
  rarity: 'rare',
  hooks: {
    onScore,
  },
};

export default tripleThreat;
