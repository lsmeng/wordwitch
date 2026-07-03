/**
 * R29 Yin-Yang 阴阳调和(docs/relics.md R29)。
 * uncommon / onScore:若 vowelCount==consonantCount 且 word.length≥2,multTimes ×2。
 */
import type { Relic, ScoreContext, ScoreMod } from './types';
import { vowelCount, consonantCount } from './predicates';

function onScore(ctx: ScoreContext): ScoreMod {
  const vc = vowelCount(ctx.word);
  const cc = consonantCount(ctx.word);
  return vc === cc && ctx.word.length >= 2 ? { multTimes: 2 } : {};
}

const yinYang: Relic = {
  id: 'yin-yang',
  name: 'Yin-Yang',
  nameZh: '阴阳调和',
  desc: 'If vowel count equals consonant count and length ≥2, ×2 mult times.',
  rarity: 'uncommon',
  hooks: {
    onScore,
  },
};

export default yinYang;
