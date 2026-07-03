/**
 * R30 Vowel Flood 元音潮(docs/relics.md R30)。
 * common / onScore:若 vowelCount(word)>consonantCount(word),multAdd +1.5。
 */
import type { Relic, ScoreContext, ScoreMod } from './types';
import { vowelCount, consonantCount } from './predicates';

function onScore(ctx: ScoreContext): ScoreMod {
  return vowelCount(ctx.word) > consonantCount(ctx.word) ? { multAdd: 1.5 } : {};
}

const vowelFlood: Relic = {
  id: 'vowel-flood',
  name: 'Vowel Flood',
  nameZh: '元音潮',
  desc: 'If vowel count exceeds consonant count, +1.5 mult add.',
  rarity: 'common',
  hooks: {
    onScore,
  },
};

export default vowelFlood;
