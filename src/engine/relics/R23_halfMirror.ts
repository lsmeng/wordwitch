/**
 * R23 Half Mirror 半镜(docs/relics.md R21-R25 表格)。
 * rare / onScore:若 firstEqualsLast(word),multTimes ×2。
 */
import type { Relic, ScoreContext, ScoreMod } from './types';
import { firstEqualsLast } from './predicates';

function onScore(ctx: ScoreContext): ScoreMod {
  return firstEqualsLast(ctx.word) ? { multTimes: 2 } : {};
}

const halfMirror: Relic = {
  id: 'half-mirror',
  name: 'Half Mirror',
  nameZh: '半镜',
  desc: 'If first and last letters match, ×2 mult times.',
  rarity: 'rare',
  hooks: {
    onScore,
  },
};

export default halfMirror;
