/**
 * R22 Vowel Tax 元音税(docs/relics.md R21-R25 表格)。
 * common / onScore:每个辅音(consonantCount),flatBonus += 3×个数。
 */
import type { Relic, ScoreContext, ScoreMod } from './types';
import { consonantCount } from './predicates';

function onScore(ctx: ScoreContext): ScoreMod {
  const bonus = consonantCount(ctx.word) * 3;
  return bonus > 0 ? { flatBonus: bonus } : {};
}

const vowelTax: Relic = {
  id: 'vowel-tax',
  name: 'Vowel Tax',
  nameZh: '元音税',
  desc: 'Each consonant in the word adds +3 flat bonus.',
  rarity: 'common',
  hooks: {
    onScore,
  },
};

export default vowelTax;
