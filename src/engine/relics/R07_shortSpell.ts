/**
 * R07 Short Spell 速咒(docs/relics.md 首批 10 个表格)。
 * common / onScore:若词长 =3,multAdd +1(奖励短词流)。
 */
import type { Relic, ScoreContext, ScoreMod } from './types';

function onScore(ctx: ScoreContext): ScoreMod {
  return ctx.word.length === 3 ? { multAdd: 1 } : {};
}

const shortSpell: Relic = {
  id: 'short-spell',
  name: 'Short Spell',
  nameZh: '速咒',
  desc: 'If the word has exactly 3 letters, +1 mult add.',
  rarity: 'common',
  hooks: {
    onScore,
  },
};

export default shortSpell;
