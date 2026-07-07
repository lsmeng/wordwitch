/**
 * R41 Cursed Dictionary 诅咒词典。
 * cursed / onScore:6+ 字母词 ×2;3 字母词 -10 chips。
 */
import type { Relic, ScoreContext, ScoreMod } from './types';

function onScore(ctx: ScoreContext): ScoreMod {
  if (ctx.word.length >= 6) return { multTimes: 2 };
  if (ctx.word.length === 3) return { flatBonus: -10 };
  return {};
}

const cursedDictionary: Relic = {
  id: 'cursed-dictionary',
  name: 'Cursed Dictionary',
  nameZh: '诅咒词典',
  desc: '6+ letter words ×2. 3-letter words -10 chips.',
  rarity: 'rare',
  hooks: {
    onScore,
  },
};

export default cursedDictionary;
