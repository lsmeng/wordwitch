/**
 * R35 Diphthong 双元音(docs/relics.md 第 35 个表格)。
 * common / onScore:若 hasAdjacentVowels,multAdd +1。
 */
import type { Relic, ScoreContext, ScoreMod } from './types';
import { hasAdjacentVowels } from './predicates';

function onScore(ctx: ScoreContext): ScoreMod {
  return hasAdjacentVowels(ctx.word) ? { multAdd: 1 } : {};
}

const diphthong: Relic = {
  id: 'diphthong',
  name: 'Diphthong',
  nameZh: '双元音',
  desc: 'If word has adjacent vowels, +1 mult add.',
  rarity: 'common',
  hooks: {
    onScore,
  },
};

export default diphthong;
