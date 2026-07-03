/**
 * R20 Seven Seal 七封印(docs/relics.md)。
 * uncommon / onScore:若 word.length==7,multTimes ×2 且 flatBonus +30。
 */
import type { Relic, ScoreContext, ScoreMod } from './types';

function onScore(ctx: ScoreContext): ScoreMod {
  return ctx.word.length === 7
    ? { multTimes: 2, flatBonus: 30 }
    : {};
}

const sevenSeal: Relic = {
  id: 'seven-seal',
  name: 'Seven Seal',
  nameZh: '七封印',
  desc: 'If the word has exactly 7 letters, ×2 mult times and +30 flat bonus.',
  rarity: 'uncommon',
  hooks: {
    onScore,
  },
};

export default sevenSeal;
