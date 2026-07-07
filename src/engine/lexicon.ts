/**
 * 轻量词汇体验层。完整释义库需要外部授权数据;这里先内置常见/教程词的小词库,
 * 并提供罕见词标记与展示文案,供统计页/结算页/未来词汇本复用。
 */

export interface WordInsight {
  word: string;
  known: boolean;
  definition?: string;
  rarity: 'common' | 'uncommon' | 'rare';
  label: string;
}

const DEFINITIONS: Record<string, string> = {
  CAT: 'a small domesticated animal',
  DOG: 'a common domesticated animal',
  BAT: 'a club used in games; also a flying mammal',
  RAT: 'a small rodent',
  WITCH: 'a person associated with magic',
  WIZARD: 'a magic user',
  HOUSE: 'a building where people live',
  QUIET: 'making little or no noise',
  QUIZ: 'a short test',
  WORD: 'a unit of language',
  SPELL: 'to form a word from letters; also magic',
  MAGIC: 'supernatural power in stories',
  LETTER: 'a written symbol used in words',
  SCORE: 'points earned in a game',
  TRAIN: 'a connected line of railway cars; also to practice',
  LEARN: 'to gain knowledge',
  ALTER: 'to change',
  ALERT: 'watchful; quick to notice',
  ALIEN: 'foreign or unfamiliar',
  LATER: 'at a future time',
};

const COMMON_WORDS = new Set(Object.keys(DEFINITIONS));

export function wordRarity(word: string): WordInsight['rarity'] {
  const upper = word.toUpperCase();
  if (COMMON_WORDS.has(upper) || upper.length <= 4) return 'common';
  if (upper.length <= 6) return 'uncommon';
  return 'rare';
}

export function wordInsight(word: string): WordInsight {
  const upper = word.toUpperCase();
  const definition = DEFINITIONS[upper];
  const rarity = wordRarity(upper);
  const rarityLabel = rarity === 'rare' ? '罕见词' : rarity === 'uncommon' ? '进阶词' : '常见词';
  return {
    word: upper,
    known: definition !== undefined,
    definition,
    rarity,
    label: definition ? `${upper}: ${definition}` : `${upper}: ${rarityLabel}`,
  };
}

export function summarizeNewWords(words: readonly string[], knownWords: readonly string[] = []): string {
  const known = new Set(knownWords.map((w) => w.toUpperCase()));
  const fresh = [...new Set(words.map((w) => w.toUpperCase()))].filter((w) => !known.has(w));
  if (fresh.length === 0) return '本局没有新增生涯词。';
  const rareCount = fresh.filter((w) => wordRarity(w) === 'rare').length;
  return `本局新增 ${fresh.length} 个生涯词${rareCount > 0 ? `,其中 ${rareCount} 个罕见词` : ''}。`;
}
