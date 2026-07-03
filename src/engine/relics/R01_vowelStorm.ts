/**
 * R01 Vowel Storm 元音风暴(docs/relics.md 首批 10 个表格)。
 * common / onScore:计分时每个元音(AEIOU)额外 flatBonus +3。
 */
import type { Relic, ScoreContext, ScoreMod } from './types';
import { vowelCount } from './predicates';

function onScore(ctx: ScoreContext): ScoreMod {
  const bonus = vowelCount(ctx.word) * 3;
  return bonus > 0 ? { flatBonus: bonus } : {};
}

const vowelStorm: Relic = {
  id: 'vowel-storm',
  name: 'Vowel Storm',
  nameZh: '元音风暴',
  desc: 'Each vowel (AEIOU) in the word adds +3 flat bonus.',
  rarity: 'common',
  hooks: {
    onScore,
  },
};

export default vowelStorm;
