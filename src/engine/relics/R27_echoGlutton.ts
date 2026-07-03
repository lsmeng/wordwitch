/**
 * R27 Echo Glutton 回声饕餮(docs/relics.md R27)。
 * uncommon / onScore:若 playedWordsThisRun.has(word),multTimes ×2。
 */
import type { Relic, ScoreContext, ScoreMod } from './types';

function onScore(ctx: ScoreContext): ScoreMod {
  return ctx.playedWordsThisRun.has(ctx.word) ? { multTimes: 2 } : {};
}

const echoGlutton: Relic = {
  id: 'echo-glutton',
  name: 'Echo Glutton',
  nameZh: '回声饕餮',
  desc: 'If the word has been played before in this run, ×2 mult times.',
  rarity: 'uncommon',
  hooks: {
    onScore,
  },
};

export default echoGlutton;
