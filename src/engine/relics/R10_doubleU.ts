/**
 * R10 Double-U 双生 U(docs/relics.md 首批 10 个表格)。
 * common / onScore:词中每个 U,multAdd +0.5。
 */
import type { Relic, ScoreContext, ScoreMod } from './types';
import { countChar } from './predicates';

function onScore(ctx: ScoreContext): ScoreMod {
  const uCount = countChar(ctx.word, 'U');
  return uCount > 0 ? { multAdd: uCount * 0.5 } : {};
}

const doubleU: Relic = {
  id: 'double-u',
  name: 'Double-U',
  nameZh: '双生 U',
  desc: 'Each U in the word adds +0.5 mult add.',
  rarity: 'common',
  hooks: {
    onScore,
  },
};

export default doubleU;
