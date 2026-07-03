/**
 * R02 Consonant Wall 辅音壁垒(docs/relics.md 首批 10 个表格)。
 * common / onScore:若词中辅音 ≥4,multAdd +2。
 */
import type { Relic, ScoreContext, ScoreMod } from './types';
import { consonantCount } from './predicates';

function onScore(ctx: ScoreContext): ScoreMod {
  return consonantCount(ctx.word) >= 4 ? { multAdd: 2 } : {};
}

const consonantWall: Relic = {
  id: 'consonant-wall',
  name: 'Consonant Wall',
  nameZh: '辅音壁垒',
  desc: 'If the word has 4+ consonants, +2 mult add.',
  rarity: 'common',
  hooks: {
    onScore,
  },
};

export default consonantWall;
