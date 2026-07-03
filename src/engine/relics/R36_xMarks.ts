/**
 * R36 X Marks X标记(docs/relics.md)。
 * uncommon / onScore:若 countChar(word,'X') ≥1,multTimes ×2 且 flatBonus +15。
 */
import type { Relic, ScoreContext, ScoreMod } from './types';
import { countChar } from './predicates';

function onScore(ctx: ScoreContext): ScoreMod {
  const xCount = countChar(ctx.word, 'X');
  if (xCount >= 1) {
    return {
      multTimes: 2,
      flatBonus: 15,
    };
  }
  return {};
}

const xMarks: Relic = {
  id: 'x-marks',
  name: 'X Marks',
  nameZh: 'X标记',
  desc: 'If the word contains X, ×2 mult times and +15 flat bonus.',
  rarity: 'uncommon',
  hooks: {
    onScore,
  },
};

export default xMarks;
