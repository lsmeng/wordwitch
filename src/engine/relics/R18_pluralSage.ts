/**
 * R18 Plural Sage 复数贤者(docs/relics.md)。
 * common / onScore:若 endsWith(word,'S'),flatBonus +10。
 */
import type { Relic, ScoreContext, ScoreMod } from './types';
import { endsWith } from './predicates';

function onScore(ctx: ScoreContext): ScoreMod {
  return endsWith(ctx.word, 'S') ? { flatBonus: 10 } : {};
}

const pluralSage: Relic = {
  id: 'plural-sage',
  name: 'Plural Sage',
  nameZh: '复数贤者',
  desc: 'If the word ends with S, +10 flat bonus.',
  rarity: 'common',
  hooks: {
    onScore,
  },
};

export default pluralSage;
