/**
 * R13 Consonant Chain 辅音链(docs/relics.md 规格表)。
 * uncommon / onScore:若 allConsonants(word),multTimes ×2.5。
 */
import type { Relic, ScoreContext, ScoreMod } from './types';
import { allConsonants } from './predicates';

function onScore(ctx: ScoreContext): ScoreMod {
  return allConsonants(ctx.word) ? { multTimes: 2.5 } : {};
}

const consonantChain: Relic = {
  id: 'consonant-chain',
  name: 'Consonant Chain',
  nameZh: '辅音链',
  desc: 'If the word contains only consonants, ×2.5 mult times.',
  rarity: 'uncommon',
  hooks: {
    onScore,
  },
};

export default consonantChain;
