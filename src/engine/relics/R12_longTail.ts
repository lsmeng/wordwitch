/**
 * R12 Long Tail 长尾(docs/relics.md 规格表)。
 * uncommon / onScore:若词长≥6,multAdd += 0.5×(len−5)。
 */
import type { Relic, ScoreContext, ScoreMod } from './types';

function onScore(ctx: ScoreContext): ScoreMod {
  const len = ctx.word.length;
  if (len >= 6) {
    const bonus = 0.5 * (len - 5);
    return { multAdd: bonus };
  }
  return {};
}

const longTail: Relic = {
  id: 'long-tail',
  name: 'Long Tail',
  nameZh: '长尾',
  desc: 'If word length ≥6, +0.5×(length−5) mult add.',
  rarity: 'uncommon',
  hooks: {
    onScore,
  },
};

export default longTail;
