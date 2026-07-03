/**
 * R19 Alphabet Walker 字母行者(docs/relics.md)。
 * rare / onScore:若 isStrictlyAscending(word) 且 word.length ≥2,multTimes ×3。
 */
import type { Relic, ScoreContext, ScoreMod } from './types';
import { isStrictlyAscending } from './predicates';

function onScore(ctx: ScoreContext): ScoreMod {
  return isStrictlyAscending(ctx.word) && ctx.word.length >= 2
    ? { multTimes: 3 }
    : {};
}

const alphaWalker: Relic = {
  id: 'alpha-walker',
  name: 'Alphabet Walker',
  nameZh: '字母行者',
  desc: 'If the word has letters in strictly ascending order and length ≥2, ×3 mult times.',
  rarity: 'rare',
  hooks: {
    onScore,
  },
};

export default alphaWalker;
