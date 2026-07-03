/**
 * R33 Hoarder's Eye 囤积之眼(docs/relics.md 第 33 个表格)。
 * common / onScore:若 uniqueLetterCount≤3 且 len≥3,flatBonus +18。
 */
import type { Relic, ScoreContext, ScoreMod } from './types';
import { uniqueLetterCount } from './predicates';

function onScore(ctx: ScoreContext): ScoreMod {
  return uniqueLetterCount(ctx.word) <= 3 && ctx.word.length >= 3
    ? { flatBonus: 18 }
    : {};
}

const hoardersEye: Relic = {
  id: 'hoarders-eye',
  name: "Hoarder's Eye",
  nameZh: '囤积之眼',
  desc: 'If unique letter count ≤ 3 and word length ≥ 3, +18 flat bonus.',
  rarity: 'common',
  hooks: {
    onScore,
  },
};

export default hoardersEye;
