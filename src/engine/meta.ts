/**
 * 跨局元进度(docs/meta.md T19)。纯逻辑层:禁止 import 'phaser',禁止 Math.random()。
 * 与单局存档(src/engine/save.ts / src/save/storage.ts 的 wordwitch.save.v1)分开持久化。
 */

export const META_VERSION = 1;

export interface MetaProgress {
  version: number;
  careerWords: string[]; // 生涯打出过的不同单词(去重,大写)
  highestWordScore: number; // 单词最高得分
  longestWord: string; // 最长打出词
  runsPlayed: number;
  runsWon: number;
  highestTomeCleared: number; // 已通关的最高卷册(0=还没通关;通关 Tome I 记 1……)
  recentRuns?: RunHistoryEntry[]; // 兼容旧 v1 存档:缺失时按 [] 处理
  dailyResults?: Record<string, DailyResult>; // UTC 日期 key -> 当日最好结果;兼容旧 v1 存档
  challengeResults?: Record<string, ChallengeResult>; // fixed challenge id -> 最好结果;兼容旧 v1 存档
  bossResults?: Record<string, BossResult>; // boss id -> 遇到/击败统计;兼容旧 v1 存档
  relicResults?: Record<string, RelicResult>; // relic id -> 拥有过统计;兼容旧 v1 存档
  scrollResults?: Record<string, ScrollResult>; // scroll id -> 使用统计;兼容旧 v1 存档
  rareLetterResults?: Record<string, RareLetterResult>; // Q/Z/X/J -> 获得/打出统计;兼容旧 v1 存档
  characterResults?: Record<string, CharacterResult>; // character id -> 角色通关统计;兼容旧 v1 存档
}

export interface RunHistoryEntry {
  id: string;
  won: boolean;
  tomeLevel: number;
  wordsPlayed: number;
  bestWord: string;
  bestWordScore: number;
  label?: string;
  seed?: number;
}

export interface DailyResult {
  dateKey: string;
  seed: number;
  won: boolean;
  attempts: number;
}

export interface ChallengeResult {
  challengeId: string;
  won: boolean;
  attempts: number;
  bestWordScore: number;
}

export interface BossResult {
  bossId: string;
  encounters: number;
  defeats: number;
  lastSeenAt: number;
}

export interface RelicResult {
  relicId: string;
  ownedCount: number;
  firstOwnedAt: number;
  lastOwnedAt: number;
}

export interface ScrollResult {
  scrollId: string;
  usedCount: number;
  firstUsedAt: number;
  lastUsedAt: number;
}

export interface RareLetterResult {
  letter: string;
  gainedCount: number;
  playedCount: number;
  firstSeenAt: number;
  lastSeenAt: number;
}

export interface CharacterResult {
  characterId: string;
  attempts: number;
  wins: number;
  bestWordScore: number;
  highestTomeCleared: number;
}

export interface Achievement {
  id: string;
  title: string;
  desc: string;
  isUnlocked(meta: MetaProgress): boolean;
  progress(meta: MetaProgress): string;
}

export function emptyMeta(): MetaProgress {
  return {
    version: META_VERSION,
    careerWords: [],
    highestWordScore: 0,
    longestWord: '',
    runsPlayed: 0,
    runsWon: 0,
    highestTomeCleared: 0,
    recentRuns: [],
    dailyResults: {},
    challengeResults: {},
    bossResults: {},
    relicResults: {},
    scrollResults: {},
    rareLetterResults: {},
    characterResults: {},
  };
}

/**
 * 单个打出词的即时并入(careerWords/highest/longest),供 Run 在 onScore 累积。
 * 纯函数,返回新对象;word 按大写去重存入 careerWords。
 */
export function recordWord(meta: MetaProgress, word: string, score: number): MetaProgress {
  const upper = word.toUpperCase();
  const careerWords = meta.careerWords.includes(upper)
    ? meta.careerWords
    : [...meta.careerWords, upper];

  const highestWordScore = Math.max(meta.highestWordScore, score);
  const longestWord = upper.length > meta.longestWord.length ? upper : meta.longestWord;

  return {
    ...meta,
    careerWords,
    highestWordScore,
    longestWord,
  };
}

/** 用一局结束时的数据更新元进度(纯函数,返回新对象)。 */
export function recordRun(
  meta: MetaProgress,
  r: { wordsPlayed: string[]; wordScores: number[]; won: boolean; tomeLevel: number; label?: string; seed?: number },
): MetaProgress {
  let next = meta;

  for (let i = 0; i < r.wordsPlayed.length; i++) {
    next = recordWord(next, r.wordsPlayed[i], r.wordScores[i] ?? 0);
  }

  next = {
    ...next,
    runsPlayed: next.runsPlayed + 1,
  };

  if (r.won) {
    next = {
      ...next,
      runsWon: next.runsWon + 1,
      highestTomeCleared: Math.max(next.highestTomeCleared, r.tomeLevel),
    };
  }

  return {
    ...next,
    recentRuns: [buildRunHistoryEntry(r, next.runsPlayed), ...(next.recentRuns ?? [])].slice(0, 10),
  };
}

function buildRunHistoryEntry(
  r: { wordsPlayed: string[]; wordScores: number[]; won: boolean; tomeLevel: number; label?: string; seed?: number },
  runNumber: number,
): RunHistoryEntry {
  let bestWord = '';
  let bestWordScore = 0;
  for (let i = 0; i < r.wordsPlayed.length; i++) {
    const score = r.wordScores[i] ?? 0;
    if (score > bestWordScore) {
      bestWord = r.wordsPlayed[i]?.toUpperCase() ?? '';
      bestWordScore = score;
    }
  }
  return {
    id: `run-${runNumber}`,
    won: r.won,
    tomeLevel: r.tomeLevel,
    wordsPlayed: r.wordsPlayed.length,
    bestWord,
    bestWordScore,
    label: r.label,
    seed: r.seed,
  };
}

/** Tome N+1 在 highestTomeCleared>=N 时可选,封顶 3(0=Tome I,1=Tome II,2=Tome III)。 */
export function unlockedTomes(meta: MetaProgress): number {
  return Math.min(meta.highestTomeCleared + 1, 3);
}

/** Tome 目标分放大系数 [1, 1.35, 1.7][level]。 */
export function tomeTargetMult(level: number): number {
  const mults = [1, 1.35, 1.7];
  return mults[level] ?? 1;
}

/** 生涯词汇量(去重后的 careerWords 数量)。 */
export function careerVocabCount(meta: MetaProgress): number {
  return meta.careerWords.length;
}

/** 分享文案纯函数,如 "生涯词汇 320 · 最高单词分 4820 · 最长词 QUIXOTIC"。 */
export function shareStatline(meta: MetaProgress): string {
  return `生涯词汇 ${careerVocabCount(meta)} · 最高单词分 ${meta.highestWordScore} · 最长词 ${meta.longestWord}`;
}

export const ACHIEVEMENTS: readonly Achievement[] = [
  {
    id: 'first-run',
    title: '翻开书页',
    desc: '完成 1 局游戏。',
    isUnlocked: (meta) => meta.runsPlayed >= 1,
    progress: (meta) => `${Math.min(meta.runsPlayed, 1)}/1`,
  },
  {
    id: 'first-win',
    title: '初次通关',
    desc: '赢得 1 局完整 run。',
    isUnlocked: (meta) => meta.runsWon >= 1,
    progress: (meta) => `${Math.min(meta.runsWon, 1)}/1`,
  },
  {
    id: 'vocab-25',
    title: '词袋鼓起',
    desc: '生涯打出 25 个不同单词。',
    isUnlocked: (meta) => careerVocabCount(meta) >= 25,
    progress: (meta) => `${Math.min(careerVocabCount(meta), 25)}/25`,
  },
  {
    id: 'vocab-100',
    title: '小型词典',
    desc: '生涯打出 100 个不同单词。',
    isUnlocked: (meta) => careerVocabCount(meta) >= 100,
    progress: (meta) => `${Math.min(careerVocabCount(meta), 100)}/100`,
  },
  {
    id: 'vocab-250',
    title: '随身辞海',
    desc: '生涯打出 250 个不同单词。',
    isUnlocked: (meta) => careerVocabCount(meta) >= 250,
    progress: (meta) => `${Math.min(careerVocabCount(meta), 250)}/250`,
  },
  {
    id: 'word-score-100',
    title: '一词破百',
    desc: '单词最高得分达到 100。',
    isUnlocked: (meta) => meta.highestWordScore >= 100,
    progress: (meta) => `${Math.min(meta.highestWordScore, 100)}/100`,
  },
  {
    id: 'word-score-500',
    title: '爆分咒语',
    desc: '单词最高得分达到 500。',
    isUnlocked: (meta) => meta.highestWordScore >= 500,
    progress: (meta) => `${Math.min(meta.highestWordScore, 500)}/500`,
  },
  {
    id: 'long-word-7',
    title: '七字灵光',
    desc: '打出至少 7 个字母的词。',
    isUnlocked: (meta) => meta.longestWord.length >= 7,
    progress: (meta) => `${Math.min(meta.longestWord.length, 7)}/7`,
  },
  {
    id: 'tome-ii',
    title: '第二卷',
    desc: '解锁 Tome II。',
    isUnlocked: (meta) => unlockedTomes(meta) >= 2,
    progress: (meta) => `${Math.min(unlockedTomes(meta), 2)}/2`,
  },
  {
    id: 'tome-iii',
    title: '第三卷',
    desc: '解锁 Tome III。',
    isUnlocked: (meta) => unlockedTomes(meta) >= 3,
    progress: (meta) => `${Math.min(unlockedTomes(meta), 3)}/3`,
  },
  {
    id: 'daily-first',
    title: '今日占卜',
    desc: '通关 1 次每日挑战。',
    isUnlocked: (meta) => dailyWinCount(meta) >= 1,
    progress: (meta) => `${Math.min(dailyWinCount(meta), 1)}/1`,
  },
  {
    id: 'challenge-first',
    title: '挑战入门',
    desc: '通关 1 个固定挑战。',
    isUnlocked: (meta) => fixedChallengeWinCount(meta) >= 1,
    progress: (meta) => `${Math.min(fixedChallengeWinCount(meta), 1)}/1`,
  },
  {
    id: 'challenge-five',
    title: '挑战老手',
    desc: '通关 5 个不同固定挑战。',
    isUnlocked: (meta) => fixedChallengeWinCount(meta) >= 5,
    progress: (meta) => `${Math.min(fixedChallengeWinCount(meta), 5)}/5`,
  },
  {
    id: 'ten-runs',
    title: '常驻读者',
    desc: '完成 10 局游戏。',
    isUnlocked: (meta) => meta.runsPlayed >= 10,
    progress: (meta) => `${Math.min(meta.runsPlayed, 10)}/10`,
  },
  {
    id: 'three-wins',
    title: '稳定施法',
    desc: '累计通关 3 局。',
    isUnlocked: (meta) => meta.runsWon >= 3,
    progress: (meta) => `${Math.min(meta.runsWon, 3)}/3`,
  },
  {
    id: 'word-score-1000',
    title: '千分一词',
    desc: '单词最高得分达到 1000。',
    isUnlocked: (meta) => meta.highestWordScore >= 1000,
    progress: (meta) => `${Math.min(meta.highestWordScore, 1000)}/1000`,
  },
];

export function unlockedAchievements(meta: MetaProgress): Achievement[] {
  return ACHIEVEMENTS.filter((achievement) => achievement.isUnlocked(meta));
}

export function nextAchievements(meta: MetaProgress, limit = 3): Achievement[] {
  return ACHIEVEMENTS.filter((achievement) => !achievement.isUnlocked(meta)).slice(0, limit);
}

export function recordDailyResult(meta: MetaProgress, dateKey: string, won: boolean, seed: number): MetaProgress {
  const prev = meta.dailyResults?.[dateKey];
  const next: DailyResult = {
    dateKey,
    seed,
    won: Boolean(prev?.won || won),
    attempts: (prev?.attempts ?? 0) + 1,
  };
  return {
    ...meta,
    dailyResults: {
      ...(meta.dailyResults ?? {}),
      [dateKey]: next,
    },
  };
}

export function dailyResult(meta: MetaProgress, dateKey: string): DailyResult | undefined {
  return meta.dailyResults?.[dateKey];
}

export function recordChallengeResult(
  meta: MetaProgress,
  challengeId: string,
  won: boolean,
  bestWordScore: number,
): MetaProgress {
  const prev = meta.challengeResults?.[challengeId];
  const next: ChallengeResult = {
    challengeId,
    won: Boolean(prev?.won || won),
    attempts: (prev?.attempts ?? 0) + 1,
    bestWordScore: Math.max(prev?.bestWordScore ?? 0, bestWordScore),
  };
  return {
    ...meta,
    challengeResults: {
      ...(meta.challengeResults ?? {}),
      [challengeId]: next,
    },
  };
}

export function challengeResult(meta: MetaProgress, challengeId: string): ChallengeResult | undefined {
  return meta.challengeResults?.[challengeId];
}

export function recordBossResult(
  meta: MetaProgress,
  bossId: string,
  defeated: boolean,
  seenAt = Date.now(),
): MetaProgress {
  const prev = meta.bossResults?.[bossId];
  const next: BossResult = {
    bossId,
    encounters: (prev?.encounters ?? 0) + 1,
    defeats: (prev?.defeats ?? 0) + (defeated ? 1 : 0),
    lastSeenAt: Math.max(prev?.lastSeenAt ?? 0, seenAt),
  };
  return {
    ...meta,
    bossResults: {
      ...(meta.bossResults ?? {}),
      [bossId]: next,
    },
  };
}

export function bossResult(meta: MetaProgress, bossId: string): BossResult | undefined {
  return meta.bossResults?.[bossId];
}

export function recordRelicOwned(meta: MetaProgress, relicId: string, ownedAt = Date.now()): MetaProgress {
  const prev = meta.relicResults?.[relicId];
  const next: RelicResult = {
    relicId,
    ownedCount: (prev?.ownedCount ?? 0) + 1,
    firstOwnedAt: prev ? Math.min(prev.firstOwnedAt, ownedAt) : ownedAt,
    lastOwnedAt: Math.max(prev?.lastOwnedAt ?? 0, ownedAt),
  };
  return {
    ...meta,
    relicResults: {
      ...(meta.relicResults ?? {}),
      [relicId]: next,
    },
  };
}

export function relicResult(meta: MetaProgress, relicId: string): RelicResult | undefined {
  return meta.relicResults?.[relicId];
}

export function recordScrollUsed(meta: MetaProgress, scrollId: string, usedAt = Date.now()): MetaProgress {
  const prev = meta.scrollResults?.[scrollId];
  const next: ScrollResult = {
    scrollId,
    usedCount: (prev?.usedCount ?? 0) + 1,
    firstUsedAt: prev ? Math.min(prev.firstUsedAt, usedAt) : usedAt,
    lastUsedAt: Math.max(prev?.lastUsedAt ?? 0, usedAt),
  };
  return {
    ...meta,
    scrollResults: {
      ...(meta.scrollResults ?? {}),
      [scrollId]: next,
    },
  };
}

export function scrollResult(meta: MetaProgress, scrollId: string): ScrollResult | undefined {
  return meta.scrollResults?.[scrollId];
}

export function recordRareLetterProgress(
  meta: MetaProgress,
  letter: string,
  progress: { gained?: number; played?: number },
  seenAt = Date.now(),
): MetaProgress {
  const upper = letter.toUpperCase();
  const prev = meta.rareLetterResults?.[upper];
  const gained = progress.gained ?? 0;
  const played = progress.played ?? 0;
  const next: RareLetterResult = {
    letter: upper,
    gainedCount: (prev?.gainedCount ?? 0) + gained,
    playedCount: (prev?.playedCount ?? 0) + played,
    firstSeenAt: prev ? Math.min(prev.firstSeenAt, seenAt) : seenAt,
    lastSeenAt: Math.max(prev?.lastSeenAt ?? 0, seenAt),
  };
  return {
    ...meta,
    rareLetterResults: {
      ...(meta.rareLetterResults ?? {}),
      [upper]: next,
    },
  };
}

export function rareLetterResult(meta: MetaProgress, letter: string): RareLetterResult | undefined {
  return meta.rareLetterResults?.[letter.toUpperCase()];
}

export function recordCharacterResult(
  meta: MetaProgress,
  characterId: string,
  won: boolean,
  bestWordScore = 0,
  tomeLevel = 0,
): MetaProgress {
  const prev = meta.characterResults?.[characterId];
  const next: CharacterResult = {
    characterId,
    attempts: (prev?.attempts ?? 0) + 1,
    wins: (prev?.wins ?? 0) + (won ? 1 : 0),
    bestWordScore: Math.max(prev?.bestWordScore ?? 0, bestWordScore),
    highestTomeCleared: won ? Math.max(prev?.highestTomeCleared ?? 0, tomeLevel) : (prev?.highestTomeCleared ?? 0),
  };
  return {
    ...meta,
    characterResults: {
      ...(meta.characterResults ?? {}),
      [characterId]: next,
    },
  };
}

export function characterResult(meta: MetaProgress, characterId: string): CharacterResult | undefined {
  return meta.characterResults?.[characterId];
}

export function dailyWinCount(meta: MetaProgress): number {
  return Object.values(meta.dailyResults ?? {}).filter((result) => result.won).length;
}

export function fixedChallengeWinCount(meta: MetaProgress): number {
  return Object.values(meta.challengeResults ?? {}).filter((result) => result.won).length;
}
