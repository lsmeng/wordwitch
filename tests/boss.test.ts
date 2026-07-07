import { describe, it, expect } from 'vitest';
import { BOSS_RULES, type BossRule } from '@engine/boss';
import { Round, type RoundConfig } from '@engine/round';
import { Run, LEVELS } from '@engine/run';
import { Deck, type Tile } from '@engine/tiles';
import { makeRng } from '@engine/rng';
import { makeEventBus } from '@engine/events';
import { loadDict, type Dict } from '@engine/dict';
import { encodeWords, filterWords, normalizeWords } from '@engine/dictCodec';

/**
 * 小型内联词典夹具(同 tests/round.test.ts 的做法),覆盖本测试用到的词。
 */
const FIXTURE_WORDS = normalizeWords(
  filterWords([
    'cat', 'cats', 'dog', 'dogs', 'cast', 'cats', 'act', 'acts',
    'star', 'stars', 'cars', 'cart', 'carts', 'rat', 'rats', 'tar', 'tars',
    'bat', 'bats', 'nat', 'ab', 'ace', 'act', 'add', 'ado', 'adz', 'aft',
    'age', 'ago', 'aid', 'ail', 'aim', 'air', 'ale', 'all', 'ant', 'ape',
    'arc', 'ark', 'art',
  ]),
);

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  return bytes.slice().buffer as ArrayBuffer;
}

function buildDict(): Dict {
  return loadDict(toArrayBuffer(encodeWords(FIXTURE_WORDS)));
}

function findRule(id: string): BossRule {
  const rule = BOSS_RULES.find((r) => r.id === id);
  if (!rule) throw new Error(`BOSS_RULES 缺少 ${id}`);
  return rule;
}

function baseConfig(overrides: Partial<RoundConfig> = {}): RoundConfig {
  return {
    targetScore: 1000,
    maxPlays: 4,
    maxRedraws: 3,
    handSize: 10,
    ...overrides,
  };
}

let tileSeq = 0;
function makeTile(letter: string, baseScore = 1): Tile {
  tileSeq += 1;
  return { id: `${letter}#b${tileSeq}`, letter, baseScore, bonusScore: 0, mult: 1, enchants: [] };
}

/** 可控小牌库:C/A/T/D/O/G/S/R 各若干张,baseScore 均为 1(纯粹为了拼词,不测精确分)。 */
function makeControlledTiles(): Tile[] {
  const counts: Record<string, number> = { C: 6, A: 6, T: 6, D: 4, O: 4, G: 4, S: 6, R: 4 };
  const tiles: Tile[] = [];
  for (const letter of Object.keys(counts)) {
    for (let i = 0; i < counts[letter]; i++) tiles.push(makeTile(letter));
  }
  return tiles;
}

function makeRoundHarness(config: Partial<RoundConfig> = {}, boss?: BossRule) {
  const bus = makeEventBus();
  const deck = new Deck(makeControlledTiles(), makeRng(2));
  const dict = buildDict();
  const round = new Round(baseConfig(config), deck, dict, bus, [], undefined, boss);
  return { round, bus, deck, dict };
}

/** 找 hand 中某字母的第 occurrence 张 tile id。 */
function idFor(round: Round, letter: string, occurrence = 0): string {
  const matches = round.hand.filter((t) => t.letter === letter);
  const t = matches[occurrence];
  if (!t) throw new Error(`hand 中找不到字母 ${letter} 的第 ${occurrence} 张`);
  return t.id;
}

function selectWord(round: Round, word: string): void {
  const used = new Map<string, number>();
  for (const ch of word.toUpperCase()) {
    const occ = used.get(ch) ?? 0;
    round.select(idFor(round, ch, occ));
    used.set(ch, occ + 1);
  }
}

describe('BOSS_RULES 规则单测', () => {
  it('B1 no-s: 含 S 的词 extraLegal=false,不含 S 的词 =true', () => {
    const b1 = findRule('B1');
    expect(b1.extraLegal).toBeDefined();
    expect(b1.extraLegal!('CATS')).toBe(false);
    expect(b1.extraLegal!('CAT')).toBe(true);
  });

  it('B2 vowels-zero: 元音牌 tileScore=0,辅音牌 tileScore=null', () => {
    const b2 = findRule('B2');
    expect(b2.tileScore).toBeDefined();
    const vowelTile = makeTile('A', 1);
    const consonantTile = makeTile('T', 1);
    expect(b2.tileScore!(vowelTile)).toBe(0);
    expect(b2.tileScore!(consonantTile)).toBeNull();
  });

  it('B3 min-five: 词长 <5 时 extraLegal=false,>=5 时 true', () => {
    const b3 = findRule('B3');
    expect(b3.extraLegal).toBeDefined();
    expect(b3.extraLegal!('CAST')).toBe(false); // 4 字母
    expect(b3.extraLegal!('CARTS')).toBe(true); // 5 字母
  });

  it('B4 small-hand: modifyConfig 使 handSize -3,不低于 5', () => {
    const b4 = findRule('B4');
    expect(b4.modifyConfig).toBeDefined();
    expect(b4.modifyConfig!(baseConfig({ handSize: 10 })).handSize).toBe(7);
    // 下限钳制:handSize=6 时 -3=3,应钳制到 5
    expect(b4.modifyConfig!(baseConfig({ handSize: 6 })).handSize).toBe(5);
    // handSize=5 已在下限,-3 后仍应钳制到 5
    expect(b4.modifyConfig!(baseConfig({ handSize: 5 })).handSize).toBe(5);
  });

  it('B5 few-redraws: modifyConfig 使 maxRedraws -2,不低于 0', () => {
    const b5 = findRule('B5');
    expect(b5.modifyConfig).toBeDefined();
    expect(b5.modifyConfig!(baseConfig({ maxRedraws: 3 })).maxRedraws).toBe(1);
    // 下限钳制:maxRedraws=1 时 -2=-1,应钳制到 0
    expect(b5.modifyConfig!(baseConfig({ maxRedraws: 1 })).maxRedraws).toBe(0);
    expect(b5.modifyConfig!(baseConfig({ maxRedraws: 0 })).maxRedraws).toBe(0);
  });

  it('B6 no-repeats: 有重复字母的词 extraLegal=false,无重复的 =true', () => {
    const b6 = findRule('B6');
    expect(b6.extraLegal).toBeDefined();
    expect(b6.extraLegal!('CATS')).toBe(true); // 无重复
    expect(b6.extraLegal!('CAST')).toBe(true); // 无重复
    expect(b6.extraLegal!('ACCT')).toBe(false); // C 重复
  });

  it('B7 short-fuse: modifyConfig 把出词次数限制到 3', () => {
    const b7 = findRule('B7');
    expect(b7.modifyConfig).toBeDefined();
    expect(b7.modifyConfig!(baseConfig({ maxPlays: 4 })).maxPlays).toBe(3);
    expect(b7.modifyConfig!(baseConfig({ maxPlays: 2 })).maxPlays).toBe(2);
  });

  it('BOSS_RULES 含 7 条规则,id 各异', () => {
    expect(BOSS_RULES).toHaveLength(7);
    const ids = new Set(BOSS_RULES.map((r) => r.id));
    expect(ids.size).toBe(BOSS_RULES.length);
  });
});

describe('Round 集成 boss', () => {
  it('B1 no-s: 含 S 的合法词 preview.legal=false 且不能 play', () => {
    const { round } = makeRoundHarness({}, findRule('B1'));
    selectWord(round, 'CATS');
    expect(round.currentWord).toBe('CATS');
    expect(round.isLegal()).toBe(false);
    const preview = round.preview();
    expect(preview.legal).toBe(false);
    expect(preview.previewScore).toBe(0);
    expect(round.play()).toBe(false);
    expect(round.totalScore).toBe(0);
  });

  it('B1 no-s: 不含 S 的合法词仍可正常打出', () => {
    const { round } = makeRoundHarness({}, findRule('B1'));
    selectWord(round, 'CAT');
    expect(round.isLegal()).toBe(true);
    expect(round.play()).toBe(true);
    expect(round.totalScore).toBeGreaterThan(0);
  });

  it('B2 vowels-zero: 同词得分低于无 boss(元音不计分),preview 与 play 口径一致', () => {
    const { round: plain } = makeRoundHarness();
    selectWord(plain, 'CAT');
    const plainPreview = plain.preview();
    expect(plainPreview.legal).toBe(true);

    const { round: bossed } = makeRoundHarness({}, findRule('B2'));
    selectWord(bossed, 'CAT');
    const bossedPreview = bossed.preview();
    expect(bossedPreview.legal).toBe(true);
    expect(bossedPreview.previewScore).toBeLessThan(plainPreview.previewScore);

    expect(bossed.play()).toBe(true);
    expect(bossed.totalScore).toBe(bossedPreview.previewScore);
  });

  it('B3 min-five: 词长 <5 的合法词被禁止(preview 与 play 一致)', () => {
    const { round } = makeRoundHarness({}, findRule('B3'));
    selectWord(round, 'CAT'); // 3 字母,词典合法但 boss 禁
    expect(round.isLegal()).toBe(false);
    expect(round.preview().legal).toBe(false);
    expect(round.play()).toBe(false);
  });

  it('B4 small-hand: 构造时 handSize 被钳制,初始抽牌数随之减少', () => {
    const { round } = makeRoundHarness({ handSize: 10 }, findRule('B4'));
    expect(round.hand).toHaveLength(7); // 10-3
  });

  it('B5 few-redraws: 构造时 redrawsLeft 被钳制', () => {
    const { round } = makeRoundHarness({ maxRedraws: 1 }, findRule('B5'));
    expect(round.redrawsLeft).toBe(0); // max(0, 1-2)
  });

  it('B6 no-repeats: 无重复字母的合法词仍可打出', () => {
    const { round } = makeRoundHarness({}, findRule('B6'));
    selectWord(round, 'CAT'); // C/A/T 各唯一
    expect(round.isLegal()).toBe(true);
    expect(round.preview().legal).toBe(true);
    expect(round.play()).toBe(true);
  });

  it('B7 short-fuse: 构造时 playsLeft 被限制到 3', () => {
    const { round } = makeRoundHarness({ maxPlays: 4 }, findRule('B7'));
    expect(round.playsLeft).toBe(3);
  });
});

describe('B6 no-repeats 边界(不依赖具体词典词)', () => {
  it('extraLegal 直接判定重复字母场景(与 Round.isLegal 逻辑一致)', () => {
    const b6 = findRule('B6');
    // 'CACTUS' 含两个 C,重复
    expect(b6.extraLegal!('CACTUS')).toBe(false);
    // 'ACTORS' 各字母唯一
    expect(b6.extraLegal!('ACTORS')).toBe(true);
  });
});

describe('Run 集成 boss', () => {
  function makeRunHarness(seed: number) {
    const bus = makeEventBus();
    const dict = buildDict();
    const letters = ['C', 'A', 'T', 'D', 'O', 'G', 'S', 'R'];
    const masterTiles: Tile[] = [];
    let n = 0;
    for (const letter of letters) {
      for (let i = 0; i < 8; i++) {
        n += 1;
        masterTiles.push({ id: `${letter}#run${n}`, letter, baseScore: 1, bonusScore: 0, mult: 1, enchants: [] });
      }
    }
    const run = new Run(seed, masterTiles, dict, bus);
    return { run, bus };
  }

  it('普通关(idx 0)currentBoss 为 null', () => {
    const { run } = makeRunHarness(1);
    expect(LEVELS[run.levelIndex].kind).toBe('normal');
    run.chooseBlind('safe');
    expect(run.currentBoss).toBeNull();
  });

  it('Boss 关(idx 2)currentBoss 非 null,且同 seed 可复现', () => {
    const { run: runA } = makeRunHarness(42);
    // 推进到 idx 2:先过 idx0/1(用 skip 快速跳过,不触发 Round)
    runA.chooseBlind('skip'); // idx0 -> idx1
    runA.chooseBlind('skip'); // idx1 -> idx2
    expect(runA.levelIndex).toBe(2);
    expect(LEVELS[2].kind).toBe('boss');
    runA.chooseBlind('safe');
    expect(runA.currentBoss).not.toBeNull();
    const bossIdA = runA.currentBoss!.id;

    const { run: runB } = makeRunHarness(42);
    runB.chooseBlind('skip');
    runB.chooseBlind('skip');
    runB.chooseBlind('safe');
    expect(runB.currentBoss!.id).toBe(bossIdA);
  });

  it('Boss 预告有例子,且不消耗实际抽取 RNG', () => {
    for (const boss of BOSS_RULES) {
      expect(boss.example.length).toBeGreaterThan(0);
    }

    const { run } = makeRunHarness(42);
    run.chooseBlind('skip');
    run.chooseBlind('skip');
    const preview = run.upcomingBossRule;
    expect(preview).not.toBeNull();
    expect(run.upcomingBossRule?.id).toBe(preview!.id);

    run.chooseBlind('safe');
    expect(run.currentBoss?.id).toBe(preview!.id);
  });
});
