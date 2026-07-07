/**
 * R43 Consonant Anvil 辅音铁砧。
 * uncommon / onScore:存在连续 4 个辅音时 +40 chips。
 */
import type { Relic, ScoreContext, ScoreMod } from './types';
import { hasConsonantRun } from './predicates';

function onScore(ctx: ScoreContext): ScoreMod {
  return hasConsonantRun(ctx.word, 4) ? { flatBonus: 40 } : {};
}

const consonantAnvil: Relic = {
  id: 'consonant-anvil',
  name: 'Consonant Anvil',
  nameZh: '辅音铁砧',
  desc: 'If word has 4 consecutive consonants, +40 chips.',
  rarity: 'uncommon',
  hooks: {
    onScore,
  },
};

export default consonantAnvil;
