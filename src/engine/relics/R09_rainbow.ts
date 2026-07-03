/**
 * R09 Rainbow 全彩(docs/relics.md 首批 10 个表格)。
 * uncommon / onScore:若词内字母全不重复(uniqueLetters==len),multAdd +1.5。
 */
import type { Relic, ScoreContext, ScoreMod } from './types';
import { uniqueLetterCount } from './predicates';

function onScore(ctx: ScoreContext): ScoreMod {
  return uniqueLetterCount(ctx.word) === ctx.word.length ? { multAdd: 1.5 } : {};
}

const rainbow: Relic = {
  id: 'rainbow',
  name: 'Rainbow',
  nameZh: '全彩',
  desc: 'If the word has no repeated letters, +1.5 mult add.',
  rarity: 'uncommon',
  hooks: {
    onScore,
  },
};

export default rainbow;
