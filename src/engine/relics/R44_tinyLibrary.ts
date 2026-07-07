/**
 * R44 Tiny Library 袖珍书库。
 * uncommon / onScore:本局每打出 5 个不同词, multAdd +0.25。
 */
import type { Relic, ScoreContext, ScoreMod } from './types';

function onScore(ctx: ScoreContext): ScoreMod {
  const tiers = Math.floor(ctx.playedWordsThisRun.size / 5);
  return tiers > 0 ? { multAdd: tiers * 0.25 } : {};
}

const tinyLibrary: Relic = {
  id: 'tiny-library',
  name: 'Tiny Library',
  nameZh: '袖珍书库',
  desc: 'For every 5 unique words played this run, +0.25 mult add.',
  rarity: 'uncommon',
  hooks: {
    onScore,
  },
};

export default tinyLibrary;
