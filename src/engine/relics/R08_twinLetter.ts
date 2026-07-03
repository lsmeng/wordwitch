/**
 * R08 Twin Letters 叠字符(docs/relics.md 首批 10 个表格)。
 * uncommon / onScore:词中每有一对相同字母,flatBonus +8。
 */
import type { Relic, ScoreContext, ScoreMod } from './types';
import { countPairs } from './predicates';

function onScore(ctx: ScoreContext): ScoreMod {
  const pairs = countPairs(ctx.word);
  return pairs > 0 ? { flatBonus: pairs * 8 } : {};
}

const twinLetter: Relic = {
  id: 'twin-letter',
  name: 'Twin Letters',
  nameZh: '叠字符',
  desc: 'Each pair of identical letters adds +8 flat bonus.',
  rarity: 'uncommon',
  hooks: {
    onScore,
  },
};

export default twinLetter;
