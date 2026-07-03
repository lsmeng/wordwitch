/**
 * R31 Consonant Storm 辅音暴(docs/relics.md 第 31 个表格)。
 * common / onScore:若 consonantCount > 2×vowelCount,multAdd +1.5。
 */
import type { Relic, ScoreContext, ScoreMod } from './types';
import { consonantCount, vowelCount } from './predicates';

function onScore(ctx: ScoreContext): ScoreMod {
  const consonants = consonantCount(ctx.word);
  const vowels = vowelCount(ctx.word);
  return consonants > 2 * vowels ? { multAdd: 1.5 } : {};
}

const consonantStorm: Relic = {
  id: 'consonant-storm',
  name: 'Consonant Storm',
  nameZh: '辅音暴',
  desc: 'If consonant count > 2× vowel count, +1.5 mult add.',
  rarity: 'common',
  hooks: {
    onScore,
  },
};

export default consonantStorm;
