/**
 * R40 Witch's Favor 女巫恩宠(docs/relics.md)。
 * rare / onScore:无条件 multAdd +1。
 */
import type { Relic, ScoreContext, ScoreMod } from './types';

function onScore(_ctx: ScoreContext): ScoreMod {
  return {
    multAdd: 1,
  };
}

const witchFavor: Relic = {
  id: 'witch-favor',
  name: "Witch's Favor",
  nameZh: '女巫恩宠',
  desc: 'Always +1 mult add.',
  rarity: 'rare',
  hooks: {
    onScore,
  },
};

export default witchFavor;
