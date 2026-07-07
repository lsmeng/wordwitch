/**
 * R42 Vowel Crown 元音冠冕。
 * rare / onScore:含 4 个以上元音时 multAdd +1.5。
 */
import type { Relic, ScoreContext, ScoreMod } from './types';
import { vowelCount } from './predicates';

function onScore(ctx: ScoreContext): ScoreMod {
  return vowelCount(ctx.word) > 3 ? { multAdd: 1.5 } : {};
}

const vowelCrown: Relic = {
  id: 'vowel-crown',
  name: 'Vowel Crown',
  nameZh: '元音冠冕',
  desc: 'If word has more than 3 vowels, +1.5 mult add.',
  rarity: 'rare',
  hooks: {
    onScore,
  },
};

export default vowelCrown;
