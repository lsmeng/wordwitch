import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { Run } from '@engine/run';
import type { Tile } from '@engine/tiles';
import { makeEventBus } from '@engine/events';
import { loadDict, type Dict } from '@engine/dict';
import { encodeWords, filterWords, normalizeWords } from '@engine/dictCodec';
import { RELICS } from '@engine/relics/index';
import { SAVE_VERSION, type SaveData } from '@engine/save';
import {
  writeSave,
  readSave,
  clearSave,
  hasSave,
  setStorageForTesting,
  type StorageLike,
} from '../src/save/storage';

/**
 * 词池/主牌库/出词工具沿用 tests/runStructure.test.ts 的做法(同一套已验证的
 * "必胜" seed + 词池),避免重复造一份新的可复现夹具。
 */
const WIN_WORDS = [
  'listen', 'silent', 'enlist', 'inlets', 'tinsel',
  'line', 'lens', 'nest', 'sent', 'lent', 'tens', 'test', 'lite', 'tile', 'isle', 'nite',
  'ties', 'site',
  'lie', 'lit', 'sit', 'nit', 'ten', 'let', 'net',
];

const FIXTURE_WORDS = normalizeWords(filterWords(WIN_WORDS));

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  return bytes.slice().buffer as ArrayBuffer;
}

function buildDict(): Dict {
  return loadDict(toArrayBuffer(encodeWords(FIXTURE_WORDS)));
}

/** 同 tests/runStructure.test.ts 的必胜主牌库:高 baseScore,保证能轻松越过关卡目标。 */
function makeWinningMasterTiles(): Tile[] {
  const letters = ['E', 'I', 'L', 'N', 'S', 'T'];
  const tiles: Tile[] = [];
  let n = 0;
  for (const letter of letters) {
    for (let i = 0; i < 40; i++) {
      n += 1;
      tiles.push({ id: `${letter}#${n}`, letter, baseScore: 20, bonusScore: 0, mult: 1, enchants: [] });
    }
  }
  return tiles;
}

/** 已验证的可复现 seed(同 runStructure.test.ts):8 关内 WIN_WORDS 贪心出词稳定获胜。 */
const WINNING_SEED = 7;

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

function pickBestWord(hand: readonly Tile[], pool: string[]): string | null {
  const playable = pool.filter((w) => canSpell(hand, w));
  if (playable.length === 0) return null;
  playable.sort((a, b) => b.length - a.length);
  return playable[0];
}

function playWord(run: Run, word: string): void {
  const round = run.round;
  if (!round) throw new Error('round 为空,无法出词');
  const usedIds = new Set<string>();
  for (const letter of word.toUpperCase().split('')) {
    const tile = round.hand.find((t) => t.letter === letter && !usedIds.has(t.id));
    if (!tile) throw new Error(`playWord: 手牌里找不到字母 ${letter}(word=${word})`);
    usedIds.add(tile.id);
    round.select(tile.id);
  }
  round.play();
}

/** 用 WIN_WORDS 贪心出词直到 round 结束(won 预期)。 */
function winRound(run: Run): void {
  let guard = 0;
  while (run.status === 'playing') {
    guard += 1;
    if (guard > 4) {
      throw new Error('winRound: 超过 4 次出词 round 仍未结束');
    }
    const word = pickBestWord(run.round!.hand, WIN_WORDS);
    if (!word) throw new Error('winRound: 当前手牌在 WIN_WORDS 词池里找不到可拼词');
    playWord(run, word);
  }
  if (run.status !== 'shop') {
    throw new Error(`winRound: round 结束但 status=${run.status}(预期 'shop')`);
  }
}

function makeRunHarness(seed: number, masterTiles: Tile[] = makeWinningMasterTiles(), tomeLevel = 0) {
  const bus = makeEventBus();
  const dict = buildDict();
  const run = new Run(seed, masterTiles, dict, bus, false, tomeLevel);
  return { run, bus, dict };
}

/** 挑两个真实存在于 RELICS 里的遗物 id,避免硬编码可能已改名的具体遗物。 */
function pickTwoRelicIds(): [string, string] {
  const ids = Object.keys(RELICS);
  if (ids.length < 2) throw new Error('RELICS 注册表遗物数不足 2,测试假设不成立');
  return [ids[0], ids[1]];
}

describe('Run 往返序列化', () => {
  it('推进若干关 + 买遗物 + 加稀有字母牌后,serialize→deserialize 全字段一致', () => {
    const { run, dict } = makeRunHarness(WINNING_SEED, makeWinningMasterTiles(), 2);

    // 推进 2 关(打赢 idx0,再打赢 idx1),期间买遗物、加牌、攒钱。
    run.chooseBlind('safe');
    winRound(run);
    expect(run.status).toBe('shop');

    const [relicIdA, relicIdB] = pickTwoRelicIds();
    run.addRelic(RELICS[relicIdA]);
    run.addRelic(RELICS[relicIdB]);
    expect(run.addScroll('S15')).toBe(true);
    expect(run.addScroll('S19')).toBe(true);

    const rareTile: Tile = {
      id: 'Q#rare1',
      letter: 'Q',
      baseScore: 10,
      bonusScore: 4,
      mult: 2,
      enchants: ['copper', 'doubler'],
    };
    run.addTileToDeck(rareTile);

    run.leaveShop(); // -> idx1 blind
    expect(run.levelIndex).toBe(1);
    run.chooseBlind('safe');
    winRound(run);
    expect(run.status).toBe('shop');

    // 走到这里:levelIndex=1,status='shop',owned 2 个遗物,masterTiles 含 rareTile,
    // playedWordsThisRun 里已经有若干真实打出的词,money > 0。
    const data = run.serialize();

    expect(data.version).toBe(SAVE_VERSION);
    expect(data.seed).toBe(WINNING_SEED);
    expect(data.levelIndex).toBe(1);
    expect(data.status).toBe('shop');
    expect(data.money).toBe(run.money);
    expect(data.tomeLevel).toBe(2);
    expect(data.ownedRelicIds.sort()).toEqual([relicIdA, relicIdB].sort());
    expect(data.scrolls).toEqual(['S15', 'S19']);
    expect(data.playedWordsThisRun.sort()).toEqual([...run.playedWordsThisRun].sort());
    expect(data.masterTiles.some((t) => t.id === 'Q#rare1')).toBe(true);
    expect(data.round).toBeUndefined();

    const bus2 = makeEventBus();
    const restored = Run.deserialize(data, dict, bus2);

    expect(restored.levelIndex).toBe(run.levelIndex);
    expect(restored.money).toBe(run.money);
    expect(restored.tomeLevel).toBe(run.tomeLevel);
    expect(restored.status).toBe(run.status);
    expect(restored.owned.map((r) => r.id).sort()).toEqual(run.owned.map((r) => r.id).sort());
    expect(restored.scrolls).toEqual(run.scrolls);
    expect([...restored.playedWordsThisRun].sort()).toEqual([...run.playedWordsThisRun].sort());

    // masterTiles:长度与内容(按 id 排序比较,序列化直接存原始数组不保证顺序稳定性假设)。
    const origTileIds = data.masterTiles.map((t) => t.id).sort();
    // Run 没有直接暴露 masterTiles 的公开 getter;用 serialize() 再次读出来做二次校验,
    // 确认 deserialize 后的内部 masterTiles 与原 data 一致(而不仅仅是构造参数引用相同)。
    const restoredData = restored.serialize();
    expect(restoredData.masterTiles.map((t) => t.id).sort()).toEqual(origTileIds);
    expect(restoredData.masterTiles).toEqual(data.masterTiles);

    expect(restored.currentBoss?.id ?? null).toBe(data.bossId ?? null);

    // rng 状态确实恢复:两边 serialize() 出的 rngState 相等,且各自 next() 调用同步。
    expect(restoredData.rngState).toBe(data.rngState);
  });

  it('deserialize 后 rng.next() 与原 Run 同状态下 next() 相等(rng 状态确实恢复)', () => {
    const { run, dict } = makeRunHarness(WINNING_SEED);
    run.chooseBlind('safe');
    winRound(run);
    run.leaveShop();

    const data = run.serialize();
    const bus2 = makeEventBus();
    const restored = Run.deserialize(data, dict, bus2);

    // 两边都推进到下一关的 blind 状态,再各自 chooseBlind('safe') 触发 rng.pick(BOSS_RULES)
    // (仅 boss 关会用到 rng.pick,这里改用直接对比二者的下一次 chooseBlind 行为:
    // 同 rng 状态 + 同 masterTiles + 同 levelIndex 应该派生出完全相同的 round 手牌)。
    expect(run.status).toBe('blind');
    expect(restored.status).toBe('blind');

    run.chooseBlind('safe');
    restored.chooseBlind('safe');

    const handOrig = run.round!.hand.map((t) => t.id);
    const handRestored = restored.round!.hand.map((t) => t.id);
    expect(handRestored).toEqual(handOrig);
  });

  it('deserialize 兼容旧 v1 存档缺 tomeLevel 字段', () => {
    const { run, dict } = makeRunHarness(WINNING_SEED);
    const data: SaveData = run.serialize();
    delete data.tomeLevel;

    const restored = Run.deserialize(data, dict, makeEventBus());
    expect(restored.tomeLevel).toBe(0);
  });

  it('playing 中途 serialize→deserialize 精确恢复 hand/slot/次数/临时 buff', () => {
    const { run, dict } = makeRunHarness(WINNING_SEED);
    const [relicId] = pickTwoRelicIds();
    run.addRelic(RELICS[relicId]);
    run.addScroll('S03'); // ignite:下一次出词倍率×2,用于验证临时 pending buff 恢复

    run.chooseBlind('safe');
    expect(run.status).toBe('playing');
    expect(run.useScroll('S03').ok).toBe(true);

    const word = pickBestWord(run.round!.hand, WIN_WORDS);
    if (!word) throw new Error('当前手牌在 WIN_WORDS 词池里找不到可拼词');
    const usedIds = new Set<string>();
    for (const letter of word.toUpperCase().split('')) {
      const tile = run.round!.hand.find((t) => t.letter === letter && !usedIds.has(t.id));
      if (!tile) throw new Error(`手牌里找不到 ${letter}`);
      usedIds.add(tile.id);
      run.round!.select(tile.id);
    }

    const data = run.serialize();
    expect(data.status).toBe('playing');
    expect(data.round).toBeDefined();

    const bus2 = makeEventBus();
    const restored = Run.deserialize(data, dict, bus2);

    expect(restored.status).toBe('playing');
    expect(restored.levelIndex).toBe(data.levelIndex);
    expect(restored.money).toBe(data.money);
    expect(restored.owned.map((r) => r.id)).toEqual([relicId]);
    expect(restored.scrolls).toEqual([]);
    expect(restored.round).not.toBeNull();
    expect(restored.round!.hand.map((t) => t.id)).toEqual(run.round!.hand.map((t) => t.id));
    expect(restored.round!.slot.map((t) => t.id)).toEqual(run.round!.slot.map((t) => t.id));
    expect(restored.round!.currentWord).toBe(run.round!.currentWord);
    expect(restored.round!.playsLeft).toBe(run.round!.playsLeft);
    expect(restored.round!.redrawsLeft).toBe(run.round!.redrawsLeft);
    expect(restored.round!.totalScore).toBe(run.round!.totalScore);
    expect(restored.round!.pendingMultTimes).toBe(2);
    expect(restored.round!.preview()).toEqual(run.round!.preview());
  });

  it('兼容旧 playing 存档缺 round 快照时降级为 blind', () => {
    const { run, dict } = makeRunHarness(WINNING_SEED);
    run.chooseBlind('safe');

    const legacy = run.serialize();
    delete legacy.round;

    const restored = Run.deserialize(legacy, dict, makeEventBus());

    expect(restored.status).toBe('blind');
    expect(restored.levelIndex).toBe(legacy.levelIndex);
    expect(restored.money).toBe(legacy.money);
    expect(restored.round).toBeNull();
  });

  it('只广播一次恢复后状态对应的 onBlind(不残留构造期第 0 关的瞬时事件)', () => {
    const { run, dict } = makeRunHarness(WINNING_SEED);
    run.chooseBlind('skip'); // -> idx1 blind
    expect(run.levelIndex).toBe(1);

    const data = run.serialize();
    const bus2 = makeEventBus();
    const blinds: number[] = [];
    bus2.on('onBlind', (payload) => blinds.push(payload.levelIndex));

    const restored = Run.deserialize(data, dict, bus2);

    expect(blinds).toEqual([1]);
    expect(restored.levelIndex).toBe(1);
  });
});

describe('localStorage 存档往返', () => {
  /**
   * vitest.config.ts 用的是 `environment: 'node'`(非 jsdom),Node 的全局 localStorage
   * (22+)默认是无实际存储的空壳(需要 --localstorage-file 才是真实实现,见 `node --help`)。
   * 为了不新增 jsdom 依赖 / 不改动 vitest.config.ts(超出本任务范围),这里注入一个内存
   * Storage 实现(src/save/storage.ts 的 setStorageForTesting),验证 storage.ts 的逻辑
   * 本身(JSON 序列化/版本校验/异常处理),不依赖真实浏览器环境。
   */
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

  function makeSampleSaveData(): SaveData {
    return {
      version: SAVE_VERSION,
      seed: 42,
      levelIndex: 3,
      status: 'shop',
      money: 17,
      ownedRelicIds: Object.keys(RELICS).slice(0, 2),
      scrolls: ['S15'],
      playedWordsThisRun: ['cat', 'dog'],
      masterTiles: [
        { id: 'A#1', letter: 'A', baseScore: 1, bonusScore: 0, mult: 1, enchants: [] },
      ],
      bossId: null,
      rngState: 123456,
      round: undefined,
    };
  }

  it('hasSave 初始为 false;writeSave 后 readSave 往返相等,hasSave 变 true', () => {
    expect(hasSave()).toBe(false);
    expect(readSave()).toBeNull();

    const data = makeSampleSaveData();
    writeSave(data);

    expect(hasSave()).toBe(true);
    expect(readSave()).toEqual(data);
  });

  it('readSave 遇到非法 JSON 返回 null(不抛)', () => {
    const storage = makeMemoryStorage();
    setStorageForTesting(storage);
    storage.setItem('wordwitch.save.v1', '{not valid json');

    expect(() => readSave()).not.toThrow();
    expect(readSave()).toBeNull();
  });

  it('readSave 遇到版本不符返回 null', () => {
    const data = { ...makeSampleSaveData(), version: SAVE_VERSION + 1 };
    writeSave(data);
    expect(readSave()).toBeNull();
  });

  it('readSave 兼容旧存档缺少 scrolls 字段', () => {
    const data = makeSampleSaveData();
    const legacy = { ...data };
    delete legacy.scrolls;

    writeSave(legacy);
    expect(readSave()).toEqual(legacy);
  });

  it('clearSave 后 hasSave=false 且 readSave=null', () => {
    writeSave(makeSampleSaveData());
    expect(hasSave()).toBe(true);

    clearSave();

    expect(hasSave()).toBe(false);
    expect(readSave()).toBeNull();
  });
});
