/**
 * R38 Grand Word 宏词(docs/relics.md)。
 * rare / onScore:若 word.length ≥8,multTimes ×4。
 */
import type { Relic, ScoreContext, ScoreMod } from './types';

function onScore(ctx: ScoreContext): ScoreMod {
  return ctx.word.length >= 8 ? { multTimes: 4 } : {};
}

const grandWord: Relic = {
  id: 'grand-word',
  name: 'Grand Word',
  nameZh: '宏词',
  desc: 'If the word has 8 or more letters, ×4 mult times.',
  rarity: 'rare',
  hooks: {
    onScore,
  },
};

export default grandWord;
