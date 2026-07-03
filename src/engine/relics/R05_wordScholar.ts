/**
 * R05 Word Scholar 词根学者(docs/relics.md 首批 10 个表格)。
 * uncommon / onScore:若该词是本局已打出某词的前缀或后缀,multTimes ×2。
 */
import type { Relic, ScoreContext, ScoreMod } from './types';

function onScore(ctx: ScoreContext): ScoreMod {
  const word = ctx.word.toUpperCase();
  // 检查当前词是否为任一已打出词的前缀或后缀
  for (const playedWord of ctx.playedWordsThisRun) {
    const played = playedWord.toUpperCase();
    // 当前词是已打出词的前缀或后缀
    if (played.startsWith(word) || played.endsWith(word)) {
      return { multTimes: 2 };
    }
  }
  return {};
}

const wordScholar: Relic = {
  id: 'word-scholar',
  name: 'Word Scholar',
  nameZh: '词根学者',
  desc: 'If this word is a prefix or suffix of a previously played word, ×2 mult times.',
  rarity: 'uncommon',
  hooks: {
    onScore,
  },
};

export default wordScholar;
