/**
 * R26 Virgin Word 初见词(docs/relics.md R26)。
 * common / onScore:若 !playedWordsThisRun.has(word),flatBonus +8。
 */
import type { Relic, ScoreContext, ScoreMod } from './types';

function onScore(ctx: ScoreContext): ScoreMod {
  return !ctx.playedWordsThisRun.has(ctx.word) ? { flatBonus: 8 } : {};
}

const virginWord: Relic = {
  id: 'virgin-word',
  name: 'Virgin Word',
  nameZh: '初见词',
  desc: 'If the word has never been played in this run, +8 flat bonus.',
  rarity: 'common',
  hooks: {
    onScore,
  },
};

export default virginWord;
