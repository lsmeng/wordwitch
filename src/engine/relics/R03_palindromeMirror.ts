/**
 * R03 Palindrome Mirror 回文镜(docs/relics.md 首批 10 个表格)。
 * rare / onScore:若词是回文,multTimes ×3。
 */
import type { Relic, ScoreContext, ScoreMod } from './types';
import { isPalindrome } from './predicates';

function onScore(ctx: ScoreContext): ScoreMod {
  return isPalindrome(ctx.word) ? { multTimes: 3 } : {};
}

const palindromeMirror: Relic = {
  id: 'palindrome-mirror',
  name: 'Palindrome Mirror',
  nameZh: '回文镜',
  desc: 'If the word is a palindrome, ×3 mult times.',
  rarity: 'rare',
  hooks: {
    onScore,
  },
};

export default palindromeMirror;
