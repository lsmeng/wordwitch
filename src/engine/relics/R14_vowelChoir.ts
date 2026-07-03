/**
 * R14 Vowel Choir 元音合唱(docs/relics.md 规格表)。
 * rare / onScore:若全元音(vowelCount(word)==word.length 且 length≥1),multTimes ×4。
 */
import type { Relic, ScoreContext, ScoreMod } from './types';
import { vowelCount } from './predicates';

function onScore(ctx: ScoreContext): ScoreMod {
  if (ctx.word.length >= 1 && vowelCount(ctx.word) === ctx.word.length) {
    return { multTimes: 4 };
  }
  return {};
}

const vowelChoir: Relic = {
  id: 'vowel-choir',
  name: 'Vowel Choir',
  nameZh: '元音合唱',
  desc: 'If the word contains only vowels (AEIOU), ×4 mult times.',
  rarity: 'rare',
  hooks: {
    onScore,
  },
};

export default vowelChoir;
