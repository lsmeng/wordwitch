import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import {
  META_VERSION,
  emptyMeta,
  recordWord,
  recordRun,
  unlockedTomes,
  tomeTargetMult,
  careerVocabCount,
  shareStatline,
  ACHIEVEMENTS,
  nextAchievements,
  dailyResult,
  challengeResult,
  recordChallengeResult,
  recordDailyResult,
  recordBossResult,
  bossResult,
  recordRelicOwned,
  relicResult,
  recordScrollUsed,
  scrollResult,
  recordRareLetterProgress,
  rareLetterResult,
  recordCharacterResult,
  characterResult,
  dailyWinCount,
  fixedChallengeWinCount,
  unlockedAchievements,
  type MetaProgress,
} from '@engine/meta';
import { Run, LEVELS } from '@engine/run';
import type { Round } from '@engine/round';
import { Shop, RELIC_PRICE, ENCHANT_PRICE } from '@engine/shop';
import { makeRng } from '@engine/rng';
import type { Relic } from '@engine/relics/types';
import type { Tile } from '@engine/tiles';
import { makeEventBus } from '@engine/events';
import { loadDict, type Dict } from '@engine/dict';
import { encodeWords, filterWords, normalizeWords } from '@engine/dictCodec';
import {
  writeMeta,
  readMeta,
  clearMeta,
  hasMeta,
  setStorageForTesting,
  type StorageLike,
} from '../src/save/storage';

// ---- 引擎纯函数测试 ----

describe('emptyMeta', () => {
  it('字段齐全,初始为空/0', () => {
    const meta = emptyMeta();
    expect(meta.version).toBe(META_VERSION);
    expect(meta.careerWords).toEqual([]);
    expect(meta.highestWordScore).toBe(0);
    expect(meta.longestWord).toBe('');
    expect(meta.runsPlayed).toBe(0);
    expect(meta.runsWon).toBe(0);
    expect(meta.highestTomeCleared).toBe(0);
    expect(meta.recentRuns).toEqual([]);
    expect(meta.dailyResults).toEqual({});
    expect(meta.challengeResults).toEqual({});
    expect(meta.bossResults).toEqual({});
    expect(meta.relicResults).toEqual({});
    expect(meta.scrollResults).toEqual({});
    expect(meta.rareLetterResults).toEqual({});
    expect(meta.characterResults).toEqual({});
  });
});

describe('recordWord', () => {
  it('careerWords 去重(大写存储),重复词不增加数量', () => {
    let meta = emptyMeta();
    meta = recordWord(meta, 'cat', 10);
    meta = recordWord(meta, 'CAT', 5);
    meta = recordWord(meta, 'dog', 8);

    expect(meta.careerWords).toEqual(['CAT', 'DOG']);
    expect(careerVocabCount(meta)).toBe(2);
  });

  it('更新 highestWordScore 为迄今最高分', () => {
    let meta = emptyMeta();
    meta = recordWord(meta, 'cat', 10);
    meta = recordWord(meta, 'dog', 50);
    meta = recordWord(meta, 'ox', 20);

    expect(meta.highestWordScore).toBe(50);
  });

  it('更新 longestWord 为迄今最长词', () => {
    let meta = emptyMeta();
    meta = recordWord(meta, 'cat', 10);
    meta = recordWord(meta, 'elephant', 5);
    meta = recordWord(meta, 'ox', 1);

    expect(meta.longestWord).toBe('ELEPHANT');
  });

  it('是纯函数:不修改传入的 meta 对象', () => {
    const original = emptyMeta();
    const snapshot = JSON.parse(JSON.stringify(original));
    recordWord(original, 'cat', 10);
    expect(original).toEqual(snapshot);
  });
});

describe('recordRun', () => {
  function baseMeta(): MetaProgress {
    return emptyMeta();
  }

  it('runsPlayed 每次 +1', () => {
    let meta = baseMeta();
    meta = recordRun(meta, { wordsPlayed: [], wordScores: [], won: false, tomeLevel: 0 });
    meta = recordRun(meta, { wordsPlayed: [], wordScores: [], won: false, tomeLevel: 0 });
    expect(meta.runsPlayed).toBe(2);
    expect(meta.runsWon).toBe(0);
  });

  it('won 时 runsWon+1 且 highestTomeCleared 更新为 max(旧, tomeLevel)', () => {
    let meta = baseMeta();
    meta = recordRun(meta, { wordsPlayed: [], wordScores: [], won: true, tomeLevel: 1 });
    expect(meta.runsWon).toBe(1);
    expect(meta.highestTomeCleared).toBe(1);

    // 再赢一次难度更低的 tome,不应下降
    meta = recordRun(meta, { wordsPlayed: [], wordScores: [], won: true, tomeLevel: 0 });
    expect(meta.highestTomeCleared).toBe(1);

    // 赢更高难度的 tome,应提升
    meta = recordRun(meta, { wordsPlayed: [], wordScores: [], won: true, tomeLevel: 2 });
    expect(meta.highestTomeCleared).toBe(2);
  });

  it('输局不更新 highestTomeCleared、不增加 runsWon', () => {
    let meta = baseMeta();
    meta = recordRun(meta, { wordsPlayed: [], wordScores: [], won: false, tomeLevel: 2 });
    expect(meta.runsWon).toBe(0);
    expect(meta.highestTomeCleared).toBe(0);
  });

  it('合并 wordsPlayed 到 careerWords、更新最高分/最长词', () => {
    let meta = baseMeta();
    meta = recordRun(meta, {
      wordsPlayed: ['cat', 'elephant', 'cat'],
      wordScores: [10, 99, 15],
      won: true,
      tomeLevel: 0,
    });

    expect(meta.careerWords).toEqual(['CAT', 'ELEPHANT']);
    expect(meta.highestWordScore).toBe(99);
    expect(meta.longestWord).toBe('ELEPHANT');
    expect(meta.runsPlayed).toBe(1);
    expect(meta.runsWon).toBe(1);
    expect(meta.recentRuns?.[0]).toMatchObject({
      id: 'run-1',
      won: true,
      bestWord: 'ELEPHANT',
      bestWordScore: 99,
      wordsPlayed: 3,
    });
  });

  it('keeps only the latest ten run history entries and tolerates old v1 meta without recentRuns', () => {
    let meta: MetaProgress = { ...baseMeta(), recentRuns: undefined };
    for (let i = 0; i < 12; i++) {
      meta = recordRun(meta, {
        wordsPlayed: [`word${i}`],
        wordScores: [i],
        won: i % 2 === 0,
        tomeLevel: 0,
        label: `run ${i}`,
        seed: i,
      });
    }

    expect(meta.recentRuns).toHaveLength(10);
    expect(meta.recentRuns?.[0]?.id).toBe('run-12');
    expect(meta.recentRuns?.[0]?.label).toBe('run 11');
    expect(meta.recentRuns?.[9]?.id).toBe('run-3');
  });
});

describe('unlockedTomes', () => {
  it('随 highestTomeCleared 提升,封顶 3', () => {
    expect(unlockedTomes({ ...emptyMeta(), highestTomeCleared: 0 })).toBe(1);
    expect(unlockedTomes({ ...emptyMeta(), highestTomeCleared: 1 })).toBe(2);
    expect(unlockedTomes({ ...emptyMeta(), highestTomeCleared: 2 })).toBe(3);
    expect(unlockedTomes({ ...emptyMeta(), highestTomeCleared: 3 })).toBe(3);
    expect(unlockedTomes({ ...emptyMeta(), highestTomeCleared: 99 })).toBe(3);
  });
});

describe('tomeTargetMult', () => {
  it('返回 [1, 1.35, 1.7] 对应 level 0/1/2', () => {
    expect(tomeTargetMult(0)).toBe(1);
    expect(tomeTargetMult(1)).toBe(1.35);
    expect(tomeTargetMult(2)).toBe(1.7);
  });
});

describe('shareStatline', () => {
  it('生成含生涯词汇/最高单词分/最长词的文案', () => {
    const meta: MetaProgress = {
      ...emptyMeta(),
      careerWords: ['CAT', 'QUIXOTIC'],
      highestWordScore: 4820,
      longestWord: 'QUIXOTIC',
    };
    const line = shareStatline(meta);
    expect(line).toContain('2');
    expect(line).toContain('4820');
    expect(line).toContain('QUIXOTIC');
  });
});

describe('achievements', () => {
  it('derives unlocked achievements from existing meta without extra save fields', () => {
    const meta: MetaProgress = {
      ...emptyMeta(),
      careerWords: Array.from({ length: 25 }, (_, i) => `WORD${i}`),
      highestWordScore: 120,
      longestWord: 'WITCHES',
      runsPlayed: 3,
      runsWon: 1,
      highestTomeCleared: 1,
    };
    const unlockedIds = unlockedAchievements(meta).map((a) => a.id);

    expect(ACHIEVEMENTS.length).toBeGreaterThanOrEqual(16);
    expect(unlockedIds).toContain('first-run');
    expect(unlockedIds).toContain('first-win');
    expect(unlockedIds).toContain('vocab-25');
    expect(unlockedIds).toContain('word-score-100');
    expect(unlockedIds).toContain('long-word-7');
    expect(unlockedIds).toContain('tome-ii');
  });

  it('returns the next locked achievements in definition order', () => {
    const meta = emptyMeta();
    expect(nextAchievements(meta, 2).map((a) => a.id)).toEqual(['first-run', 'first-win']);
  });

  it('unlocks daily and fixed challenge achievements from result maps', () => {
    let meta = emptyMeta();
    meta = recordDailyResult(meta, '2026-07-07', true, 1);
    meta = recordChallengeResult(meta, 'boss-rush', true, 100);

    expect(dailyWinCount(meta)).toBe(1);
    expect(fixedChallengeWinCount(meta)).toBe(1);
    const unlockedIds = unlockedAchievements(meta).map((a) => a.id);
    expect(unlockedIds).toContain('daily-first');
    expect(unlockedIds).toContain('challenge-first');
  });
});

describe('daily results', () => {
  it('records attempts and keeps a win once achieved for a date', () => {
    let meta = emptyMeta();
    meta = recordDailyResult(meta, '2026-07-07', false, 123);
    meta = recordDailyResult(meta, '2026-07-07', true, 123);
    meta = recordDailyResult(meta, '2026-07-07', false, 123);

    expect(dailyResult(meta, '2026-07-07')).toEqual({
      dateKey: '2026-07-07',
      seed: 123,
      won: true,
      attempts: 3,
    });
    expect(dailyResult(meta, '2026-07-08')).toBeUndefined();
  });

  it('tolerates old meta without dailyResults', () => {
    const oldMeta: MetaProgress = { ...emptyMeta(), dailyResults: undefined };
    const next = recordDailyResult(oldMeta, '2026-07-07', false, 7);
    expect(dailyResult(next, '2026-07-07')?.attempts).toBe(1);
  });
});

describe('boss results', () => {
  it('records encounters and defeats while tolerating old meta without bossResults', () => {
    let meta: MetaProgress = { ...emptyMeta(), bossResults: undefined };
    meta = recordBossResult(meta, 'B1', false, 10);
    meta = recordBossResult(meta, 'B1', true, 20);
    meta = recordBossResult(meta, 'B2', true, 15);

    expect(bossResult(meta, 'B1')).toEqual({
      bossId: 'B1',
      encounters: 2,
      defeats: 1,
      lastSeenAt: 20,
    });
    expect(bossResult(meta, 'B2')?.defeats).toBe(1);
    expect(bossResult(meta, 'B9')).toBeUndefined();
  });
});

describe('relic results', () => {
  it('records relic ownership while tolerating old meta without relicResults', () => {
    let meta: MetaProgress = { ...emptyMeta(), relicResults: undefined };
    meta = recordRelicOwned(meta, 'word-scholar', 30);
    meta = recordRelicOwned(meta, 'word-scholar', 20);
    meta = recordRelicOwned(meta, 'tiny-titan', 40);

    expect(relicResult(meta, 'word-scholar')).toEqual({
      relicId: 'word-scholar',
      ownedCount: 2,
      firstOwnedAt: 20,
      lastOwnedAt: 30,
    });
    expect(relicResult(meta, 'tiny-titan')?.ownedCount).toBe(1);
    expect(relicResult(meta, 'missing')).toBeUndefined();
  });
});

describe('scroll results', () => {
  it('records scroll usage while tolerating old meta without scrollResults', () => {
    let meta: MetaProgress = { ...emptyMeta(), scrollResults: undefined };
    meta = recordScrollUsed(meta, 'S01', 50);
    meta = recordScrollUsed(meta, 'S01', 45);
    meta = recordScrollUsed(meta, 'S15', 60);

    expect(scrollResult(meta, 'S01')).toEqual({
      scrollId: 'S01',
      usedCount: 2,
      firstUsedAt: 45,
      lastUsedAt: 50,
    });
    expect(scrollResult(meta, 'S15')?.usedCount).toBe(1);
    expect(scrollResult(meta, 'S99')).toBeUndefined();
  });
});

describe('rare letter results', () => {
  it('records gained and played counts while tolerating old meta without rareLetterResults', () => {
    let meta: MetaProgress = { ...emptyMeta(), rareLetterResults: undefined };
    meta = recordRareLetterProgress(meta, 'q', { gained: 1 }, 70);
    meta = recordRareLetterProgress(meta, 'Q', { played: 2 }, 80);
    meta = recordRareLetterProgress(meta, 'Z', { gained: 1, played: 1 }, 75);

    expect(rareLetterResult(meta, 'Q')).toEqual({
      letter: 'Q',
      gainedCount: 1,
      playedCount: 2,
      firstSeenAt: 70,
      lastSeenAt: 80,
    });
    expect(rareLetterResult(meta, 'Z')?.playedCount).toBe(1);
    expect(rareLetterResult(meta, 'X')).toBeUndefined();
  });
});

describe('character results', () => {
  it('records attempts and wins while tolerating old meta without characterResults', () => {
    let meta: MetaProgress = { ...emptyMeta(), characterResults: undefined };
    meta = recordCharacterResult(meta, 'apprentice', false, 30, 2);
    meta = recordCharacterResult(meta, 'apprentice', true, 80, 1);
    meta = recordCharacterResult(meta, 'oracle', true, 40, 0);

    expect(characterResult(meta, 'apprentice')).toEqual({
      characterId: 'apprentice',
      attempts: 2,
      wins: 1,
      bestWordScore: 80,
      highestTomeCleared: 1,
    });
    expect(characterResult(meta, 'oracle')?.wins).toBe(1);
    expect(characterResult(meta, 'missing')).toBeUndefined();
  });
});

describe('fixed challenge results', () => {
  it('records attempts, keeps wins, and stores best word score', () => {
    let meta = emptyMeta();
    meta = recordChallengeResult(meta, 'boss-rush', false, 42);
    meta = recordChallengeResult(meta, 'boss-rush', true, 20);
    meta = recordChallengeResult(meta, 'boss-rush', false, 88);

    expect(challengeResult(meta, 'boss-rush')).toEqual({
      challengeId: 'boss-rush',
      won: true,
      attempts: 3,
      bestWordScore: 88,
    });
    expect(challengeResult(meta, 'shopkeeper')).toBeUndefined();
  });

  it('tolerates old meta without challengeResults', () => {
    const oldMeta: MetaProgress = { ...emptyMeta(), challengeResults: undefined };
    const next = recordChallengeResult(oldMeta, 'boss-rush', false, 10);
    expect(challengeResult(next, 'boss-rush')?.attempts).toBe(1);
  });
});

// ---- Tome 对 Run.chooseBlind targetScore 的放大 ----

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  return bytes.slice().buffer as ArrayBuffer;
}

/** 覆盖 C/A/T/D/O/G/R 七字母的多种 2-3 字母词组合,保证任意抽到的手牌几乎总能拼出至少一个。 */
const LOW_SCORE_WORDS = ['cat', 'dog', 'rat', 'car', 'cot', 'rot', 'art', 'tar', 'ago', 'rag', 'to', 'or', 'do', 'ad'];

function buildDict(): Dict {
  return loadDict(toArrayBuffer(encodeWords(normalizeWords(filterWords(LOW_SCORE_WORDS)))));
}

/** 字母覆盖 cat/dog/rat 所需的 C/A/T/D/O/G/R,baseScore=1(3 字母词长度倍率恒 ×1,总分极低)。 */
function makeMasterTiles(): Tile[] {
  const letters = ['C', 'A', 'T', 'D', 'O', 'G', 'R'];
  const tiles: Tile[] = [];
  let n = 0;
  for (const letter of letters) {
    for (let i = 0; i < 10; i++) {
      n += 1;
      tiles.push({ id: `${letter}#${n}`, letter, baseScore: 1, bonusScore: 0, mult: 1, enchants: [] });
    }
  }
  return tiles;
}

/**
 * Round.config 是私有字段,不对外暴露;targetScore 唯一的公开出口是
 * onRoundEnd 事件负载里的 target 字段(见 src/engine/round.ts handleRoundEnd 里
 * emit('onRoundEnd', { ..., target: this.config.targetScore })。
 *
 * 这里让 round 打满 maxPlays(=4)次必输的低分词(LOW_SCORE_WORDS,全部 2-3 字母、
 * baseScore=1 → 长度倍率恒 ×1,单次最多几分)来触发 onRoundEnd(won=false),
 * 从 payload.target 读回 chooseBlind 里算出的 targetScore 并与预期值比对。
 * 只要 targetScore(85 起,任何 Tome/盲注组合下都 >=85)远超 4 次短词的总分
 * (baseScore=1 时怎么打都到不了两位数),必然触发 lost 而不是 won。
 */
function loseAndCaptureTarget(run: Run, bus: ReturnType<typeof makeEventBus>): number {
  let captured = -1;
  const off = bus.on('onRoundEnd', (payload) => {
    captured = payload.target;
  });

  const words = LOW_SCORE_WORDS;
  let guard = 0;
  while (run.status === 'playing') {
    guard += 1;
    if (guard > 10) throw new Error('loseAndCaptureTarget: 出词次数超限,round 未如预期结束');
    const round = run.round!;
    const word = words.find((w) => canSpell(round.hand, w));
    if (!word) throw new Error('loseAndCaptureTarget: 手牌里找不到 LOW_SCORE_WORDS 中的任意一个');
    playWord(round, word);
  }

  off();
  if (captured === -1) throw new Error('loseAndCaptureTarget: 未捕获到 onRoundEnd(target)');
  return captured;
}

function canSpell(hand: readonly Tile[], word: string): boolean {
  const counts: Record<string, number> = {};
  for (const t of hand) counts[t.letter] = (counts[t.letter] ?? 0) + 1;
  const need: Record<string, number> = {};
  for (const c of word.toUpperCase()) need[c] = (need[c] ?? 0) + 1;
  for (const [c, n] of Object.entries(need)) {
    if ((counts[c] ?? 0) < n) return false;
  }
  return true;
}

function playWord(round: Round, word: string): void {
  const usedIds = new Set<string>();
  for (const letter of word.toUpperCase().split('')) {
    const tile = round.hand.find((t) => t.letter === letter && !usedIds.has(t.id));
    if (!tile) throw new Error(`playWord: 手牌里找不到字母 ${letter}(word=${word})`);
    usedIds.add(tile.id);
    round.select(tile.id);
  }
  round.play();
}

describe('Run tomeLevel -> chooseBlind targetScore 放大', () => {
  it('tomeLevel=0(默认)时 targetScore 与 baseTarget*blindMult 一致,不受 Tome 影响', () => {
    const bus = makeEventBus();
    const dict = buildDict();
    const run = new Run(1, makeMasterTiles(), dict, bus);

    expect(run.tomeLevel).toBe(0);
    run.chooseBlind('safe');

    const expected = Math.round(LEVELS[0].baseTarget * 1.0 * 1);
    expect(loseAndCaptureTarget(run, bus)).toBe(expected);
  });

  it('tomeLevel=1(Tome II)时 targetScore 按 ×1.35 放大', () => {
    const bus = makeEventBus();
    const dict = buildDict();
    const run = new Run(1, makeMasterTiles(), dict, bus, false, 1);

    expect(run.tomeLevel).toBe(1);
    run.chooseBlind('safe');

    const expected = Math.round(LEVELS[0].baseTarget * 1.0 * 1.35);
    expect(loseAndCaptureTarget(run, bus)).toBe(expected);
  });

  it('tomeLevel=2(Tome III)时 targetScore 按 ×1.7 放大,risky 盲注叠加 targetMult', () => {
    const bus = makeEventBus();
    const dict = buildDict();
    const run = new Run(1, makeMasterTiles(), dict, bus, false, 2);

    expect(run.tomeLevel).toBe(2);
    run.chooseBlind('risky');

    const expected = Math.round(LEVELS[0].baseTarget * 1.3 * 1.7);
    expect(loseAndCaptureTarget(run, bus)).toBe(expected);
  });

  it('shopPriceBonus: Tome III(2)为 2,其余为 0', () => {
    const bus = makeEventBus();
    const dict = buildDict();

    expect(new Run(1, makeMasterTiles(), dict, bus, false, 0).shopPriceBonus).toBe(0);
    expect(new Run(1, makeMasterTiles(), dict, bus, false, 1).shopPriceBonus).toBe(0);
    expect(new Run(1, makeMasterTiles(), dict, bus, false, 2).shopPriceBonus).toBe(2);
  });

  it('既有 4 参构造调用不受影响(向后兼容)', () => {
    const bus = makeEventBus();
    const dict = buildDict();
    const run = new Run(1, makeMasterTiles(), dict, bus);
    expect(run.tomeLevel).toBe(0);
    expect(run.shopPriceBonus).toBe(0);
  });
});

// ---- Shop 加价叠加 run.shopPriceBonus ----

interface MockRun {
  money: number;
  owned: Relic[];
  shopPriceBonus?: number;
  addedTiles: Tile[];
  spend(n: number): boolean;
  addRelic(r: Relic): void;
  addTileToDeck(t: Tile): void;
}

function makeMockRun(money: number, shopPriceBonus: number | undefined, owned: Relic[] = []): MockRun {
  const ownedList = [...owned];
  const addedTiles: Tile[] = [];
  return {
    get money() {
      return money;
    },
    get owned() {
      return ownedList;
    },
    shopPriceBonus,
    addedTiles,
    spend(n: number) {
      if (money < n) return false;
      money -= n;
      return true;
    },
    addRelic(r: Relic) {
      if (!ownedList.some((o) => o.id === r.id)) ownedList.push(r);
    },
    addTileToDeck(t: Tile) {
      addedTiles.push(t);
    },
  };
}

describe('Shop 价格叠加 run.shopPriceBonus', () => {
  it('shopPriceBonus=undefined(默认)时行为不变:价格就是常量', () => {
    const run = makeMockRun(RELIC_PRICE, undefined);
    const shop = new Shop(run as unknown as Run, makeRng(1));
    const relicId = shop.offering.relics[0].id;

    expect(shop.buyRelic(relicId)).toBe(true);
    expect(run.money).toBe(0);
  });

  it('shopPriceBonus=2(Tome III)时 buyRelic 需要 RELIC_PRICE+2', () => {
    const run = makeMockRun(RELIC_PRICE + 1, 2); // 差 1 块,应该买不起
    const shop = new Shop(run as unknown as Run, makeRng(1));
    const relicId = shop.offering.relics[0].id;

    expect(shop.buyRelic(relicId)).toBe(false);
    expect(run.money).toBe(RELIC_PRICE + 1);

    const run2 = makeMockRun(RELIC_PRICE + 2, 2);
    const shop2 = new Shop(run2 as unknown as Run, makeRng(1));
    const relicId2 = shop2.offering.relics[0].id;
    expect(shop2.buyRelic(relicId2)).toBe(true);
    expect(run2.money).toBe(0);
  });

  it('shopPriceBonus=2 时 buyEnchant 需要 ENCHANT_PRICE+2', () => {
    const run = makeMockRun(ENCHANT_PRICE + 2, 2);
    const shop = new Shop(run as unknown as Run, makeRng(1));
    const tile: Tile = { id: 'A#1', letter: 'A', baseScore: 1, bonusScore: 0, mult: 1, enchants: [] };

    expect(shop.buyEnchant('copper', tile)).toBe(true);
    expect(run.money).toBe(0);
  });
});

// ---- 持久化往返 ----

describe('元进度持久化(src/save/storage.ts writeMeta/readMeta)', () => {
  function makeMemoryStorage(): StorageLike {
    const map = new Map<string, string>();
    return {
      getItem: (k) => map.get(k) ?? null,
      setItem: (k, v) => {
        map.set(k, v);
      },
      removeItem: (k) => {
        map.delete(k);
      },
    };
  }

  beforeEach(() => {
    setStorageForTesting(makeMemoryStorage());
  });

  afterEach(() => {
    setStorageForTesting(null);
  });

  function sampleMeta(): MetaProgress {
    return {
      version: META_VERSION,
      careerWords: ['CAT', 'DOG'],
      highestWordScore: 123,
      longestWord: 'ELEPHANT',
      runsPlayed: 5,
      runsWon: 2,
      highestTomeCleared: 1,
    };
  }

  it('hasMeta 初始为 false;writeMeta 后 readMeta 往返相等,hasMeta 变 true', () => {
    expect(hasMeta()).toBe(false);
    expect(readMeta()).toBeNull();

    const meta = sampleMeta();
    writeMeta(meta);

    expect(hasMeta()).toBe(true);
    expect(readMeta()).toEqual(meta);
  });

  it('readMeta 遇到非法 JSON 返回 null(不抛)', () => {
    const storage = makeMemoryStorage();
    setStorageForTesting(storage);
    storage.setItem('wordwitch.meta.v1', '{not valid json');

    expect(() => readMeta()).not.toThrow();
    expect(readMeta()).toBeNull();
  });

  it('readMeta 遇到版本不符返回 null', () => {
    const meta = { ...sampleMeta(), version: META_VERSION + 1 };
    writeMeta(meta);
    expect(readMeta()).toBeNull();
  });

  it('clearMeta 后 hasMeta 为 false、readMeta 为 null', () => {
    writeMeta(sampleMeta());
    expect(hasMeta()).toBe(true);
    clearMeta();
    expect(hasMeta()).toBe(false);
    expect(readMeta()).toBeNull();
  });

  it('元进度存档与单局存档使用不同 KEY,互不干扰', () => {
    writeMeta(sampleMeta());
    // wordwitch.save.v1 应该完全不受影响(仍不存在)
    const storage = makeMemoryStorage();
    setStorageForTesting(storage);
    writeMeta(sampleMeta());
    expect(storage.getItem('wordwitch.save.v1')).toBeNull();
    expect(storage.getItem('wordwitch.meta.v1')).not.toBeNull();
  });
});
