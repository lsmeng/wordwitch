/**
 * R34 Tome Weight 卷册之重(docs/relics.md 第 34 个表格)。
 * uncommon / onScore:flatBonus += 2×word.length。
 */
import type { Relic, ScoreContext, ScoreMod } from './types';

function onScore(ctx: ScoreContext): ScoreMod {
  return { flatBonus: 2 * ctx.word.length };
}

const tomeWeight: Relic = {
  id: 'tome-weight',
  name: 'Tome Weight',
  nameZh: '卷册之重',
  desc: 'Add +2× word length as flat bonus.',
  rarity: 'uncommon',
  hooks: {
    onScore,
  },
};

export default tomeWeight;
