/**
 * R37 J Joker J弄臣(docs/relics.md)。
 * uncommon / onScore:若 countChar(word,'J') ≥1,multAdd +2。
 */
import type { Relic, ScoreContext, ScoreMod } from './types';
import { countChar } from './predicates';

function onScore(ctx: ScoreContext): ScoreMod {
  const jCount = countChar(ctx.word, 'J');
  if (jCount >= 1) {
    return {
      multAdd: 2,
    };
  }
  return {};
}

const jJoker: Relic = {
  id: 'j-joker',
  name: 'J Joker',
  nameZh: 'J弄臣',
  desc: 'If the word contains J, +2 mult add.',
  rarity: 'uncommon',
  hooks: {
    onScore,
  },
};

export default jJoker;
