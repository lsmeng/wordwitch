/**
 * R04 S Cultist 首字母崇拜(docs/relics.md 首批 10 个表格)。
 * common / onScore:若词以 S 开头,flatBonus +15。
 */
import type { Relic, ScoreContext, ScoreMod } from './types';
import { startsWith } from './predicates';

function onScore(ctx: ScoreContext): ScoreMod {
  return startsWith(ctx.word, 'S') ? { flatBonus: 15 } : {};
}

const sCult: Relic = {
  id: 's-cult',
  name: 'S Cultist',
  nameZh: '首字母崇拜',
  desc: 'If the word starts with S, +15 flat bonus.',
  rarity: 'common',
  hooks: {
    onScore,
  },
};

export default sCult;
