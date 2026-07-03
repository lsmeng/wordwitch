/**
 * R06 Inkpot 墨水瓶(docs/relics.md 首批 10 个表格)。
 * common / onScore:若词长 ≥7,flatBonus +20(题材:长词溢墨)。
 */
import type { Relic, ScoreContext, ScoreMod } from './types';

function onScore(ctx: ScoreContext): ScoreMod {
  return ctx.word.length >= 7 ? { flatBonus: 20 } : {};
}

const inkpot: Relic = {
  id: 'inkpot',
  name: 'Inkpot',
  nameZh: '墨水瓶',
  desc: 'If the word has 7+ letters, +20 flat bonus.',
  rarity: 'common',
  hooks: {
    onScore,
  },
};

export default inkpot;
