/**
 * R21 Tiny Titan 微巨人(docs/relics.md R21-R25 表格)。
 * uncommon / onScore:若词长==3,multTimes ×1.5。
 */
import type { Relic, ScoreContext, ScoreMod } from './types';

function onScore(ctx: ScoreContext): ScoreMod {
  return ctx.word.length === 3 ? { multTimes: 1.5 } : {};
}

const tinyTitan: Relic = {
  id: 'tiny-titan',
  name: 'Tiny Titan',
  nameZh: '微巨人',
  desc: 'If the word has exactly 3 letters, ×1.5 mult times.',
  rarity: 'uncommon',
  hooks: {
    onScore,
  },
};

export default tinyTitan;
