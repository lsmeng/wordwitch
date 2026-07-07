import { describe, it, expect } from 'vitest';
import { Round, type RoundConfig } from '@engine/round';
import { Deck, type Tile } from '@engine/tiles';
import { makeRng } from '@engine/rng';
import { makeEventBus, type EventBus, type GameEvents } from '@engine/events';
import { loadDict, type Dict } from '@engine/dict';
import { encodeWords, filterWords, normalizeWords } from '@engine/dictCodec';

/**
 * 小型内联词典夹具:覆盖 'cat'/'cats'/'dog'/'quiz'/'house' 等几十词 + 若干填充词,
 * 不依赖 172k 全量 dict.bin,保证 CI 稳定可复现(同 tests/dict.test.ts 的做法)。
 */
const FIXTURE_WORDS = normalizeWords(
  filterWords([
    'cat', 'cats', 'dog', 'dogs', 'quiz', 'quiet', 'house', 'houses',
    'witch', 'witches', 'wizard', 'bat', 'bats', 'rat', 'rats',
    'ab', 'ace', 'act', 'add', 'ado', 'adz', 'aft', 'age', 'ago', 'aid',
    'ail', 'aim', 'air', 'ale', 'all', 'ant', 'ape', 'arc', 'ark', 'art',
  ]),
);

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  return bytes.slice().buffer as ArrayBuffer;
}

function buildDict(): Dict {
  return loadDict(toArrayBuffer(encodeWords(FIXTURE_WORDS)));
}

/**
 * 可控小牌库:4 张 C/A/T/D/O/G + 2 张 B/N/R/S(共 32 张),baseScore 均设为 1 方便算分。
 * 用 makeRng(2) 洗牌后 draw(10) 得到的固定序列(已用探针脚本打印确认):
 *   O#20 D#15 A#8 G#21 C#4 O#17 A#7 T#12 T#10 C#2
 * 含 2×A/2×C/2×T/2×O/1×D/1×G,足以先后拼两次 'cat'(新词+重复词)和一次 'dog';
 * 牌库还剩 22 张(含 B/N/R/S 备用于 redraw 测试)。
 */
function makeControlledTiles(): Tile[] {
  const counts: Record<string, number> = { C: 4, A: 4, T: 4, D: 4, O: 4, G: 4, B: 2, N: 2, R: 2, S: 2 };
  const tiles: Tile[] = [];
  let n = 0;
  for (const letter of Object.keys(counts)) {
    for (let i = 0; i < counts[letter]; i++) {
      n += 1;
      tiles.push({ id: `${letter}#${n}`, letter, baseScore: 1, bonusScore: 0, mult: 1, enchants: [] });
    }
  }
  return tiles;
}

const EXPECTED_HAND_IDS = ['O#20', 'D#15', 'A#8', 'G#21', 'C#4', 'O#17', 'A#7', 'T#12', 'T#10', 'C#2'];

function baseConfig(overrides: Partial<RoundConfig> = {}): RoundConfig {
  return {
    targetScore: 1000, // 默认设高,避免测试中途意外获胜;需要获胜的测试单独覆盖
    maxPlays: 4,
    maxRedraws: 3,
    handSize: 10,
    ...overrides,
  };
}

/** 收集事件总线上某类事件的所有 payload,便于断言。 */
function collect<K extends keyof GameEvents>(bus: EventBus, event: K): GameEvents[K][] {
  const out: GameEvents[K][] = [];
  bus.on(event, (payload) => out.push(payload));
  return out;
}

function makeRoundHarness(config: Partial<RoundConfig> = {}) {
  const bus = makeEventBus();
  const deck = new Deck(makeControlledTiles(), makeRng(2));
  const dict = buildDict();
  const round = new Round(baseConfig(config), deck, dict, bus);
  return { round, bus, deck, dict };
}

/** 找 hand 中某字母的第一个 tile id(按 letter 前缀匹配 id)。 */
function idFor(round: Round, letter: string, occurrence = 0): string {
  const matches = round.hand.filter((t) => t.letter === letter);
  const t = matches[occurrence];
  if (!t) throw new Error(`hand 中找不到字母 ${letter} 的第 ${occurrence} 张`);
  return t.id;
}

describe('Round 初始化', () => {
  it('构造时抽 handSize 张进 hand,内容为固定种子下的预期序列', () => {
    const { round } = makeRoundHarness();
    expect(round.hand).toHaveLength(10);
    expect(round.hand.map((t) => t.id)).toEqual(EXPECTED_HAND_IDS);
  });

  it('发 onDraw 事件({tiles, remaining})', () => {
    const bus = makeEventBus();
    const draws = collect(bus, 'onDraw');
    const deck = new Deck(makeControlledTiles(), makeRng(2));
    const dict = buildDict();
    const round = new Round(baseConfig(), deck, dict, bus);
    expect(draws).toHaveLength(1);
    expect(draws[0].tiles.map((t) => t.id)).toEqual(round.hand.map((t) => t.id));
    expect(draws[0].remaining).toBe(22); // 32 张牌库 - 10 张手牌
  });

  it('初始状态:playsLeft/redrawsLeft/totalScore/streakLevel/status', () => {
    const { round } = makeRoundHarness({ maxPlays: 4, maxRedraws: 3 });
    expect(round.playsLeft).toBe(4);
    expect(round.redrawsLeft).toBe(3);
    expect(round.totalScore).toBe(0);
    expect(round.streakLevel).toBe(0);
    expect(round.status).toBe('playing');
    expect(round.slot).toEqual([]);
    expect(round.currentWord).toBe('');
  });
});

describe('select / unselect / clearSlot', () => {
  it('select 把牌从 hand 移到 slot 末尾,更新 currentWord,发 onWordCheck', () => {
    const { round, bus } = makeRoundHarness();
    const checks = collect(bus, 'onWordCheck');

    const cId = idFor(round, 'C');
    const aId = idFor(round, 'A');
    const tId = idFor(round, 'T');

    round.select(cId);
    round.select(aId);
    round.select(tId);

    expect(round.slot.map((t) => t.id)).toEqual([cId, aId, tId]);
    expect(round.currentWord).toBe('CAT');
    expect(round.hand.find((t) => t.id === cId)).toBeUndefined();

    expect(checks).toHaveLength(3);
    expect(checks[2].word).toBe('CAT');
    expect(checks[2].legal).toBe(true);
  });

  it('unselect 把牌从 slot 移回 hand 末尾,发 onWordCheck', () => {
    const { round, bus } = makeRoundHarness();
    const cId = idFor(round, 'C');
    const aId = idFor(round, 'A');
    round.select(cId);
    round.select(aId);

    const checks = collect(bus, 'onWordCheck');
    round.unselect(cId);

    expect(round.slot.map((t) => t.id)).toEqual([aId]);
    expect(round.hand[round.hand.length - 1].id).toBe(cId);
    expect(round.currentWord).toBe('A');
    expect(checks).toHaveLength(1);
    expect(checks[0].word).toBe('A');
  });

  it('clearSlot 把 slot 全部移回 hand,发 onWordCheck', () => {
    const { round, bus } = makeRoundHarness();
    const cId = idFor(round, 'C');
    const aId = idFor(round, 'A');
    const tId = idFor(round, 'T');
    round.select(cId);
    round.select(aId);
    round.select(tId);

    const checks = collect(bus, 'onWordCheck');
    round.clearSlot();

    expect(round.slot).toEqual([]);
    expect(round.currentWord).toBe('');
    expect(round.hand).toHaveLength(10);
    expect(checks).toHaveLength(1);
    expect(checks[0].word).toBe('');
    expect(checks[0].legal).toBe(false);
  });

  it('select 越界 id(不存在)静默忽略,不抛错', () => {
    const { round } = makeRoundHarness();
    expect(() => round.select('NOPE#999')).not.toThrow();
    expect(round.slot).toEqual([]);
  });

  it('unselect 找不到 id 静默忽略,不抛错', () => {
    const { round } = makeRoundHarness();
    expect(() => round.unselect('NOPE#999')).not.toThrow();
    expect(round.slot).toEqual([]);
  });
});

describe('isLegal 边界', () => {
  it('<3 字母 → false', () => {
    const { round } = makeRoundHarness();
    round.select(idFor(round, 'C'));
    round.select(idFor(round, 'A'));
    expect(round.currentWord).toBe('CA');
    expect(round.isLegal()).toBe(false);
  });

  it('非词(字母够长但不在词典)→ false', () => {
    const { round } = makeRoundHarness();
    // 手牌 O,D,A,G,C,T 里凑 "GDA",不在词典中
    round.select(idFor(round, 'G'));
    round.select(idFor(round, 'D'));
    round.select(idFor(round, 'A'));
    expect(round.currentWord).toBe('GDA');
    expect(round.isLegal()).toBe(false);
  });

  it('真词 → true', () => {
    const { round } = makeRoundHarness();
    round.select(idFor(round, 'C'));
    round.select(idFor(round, 'A'));
    round.select(idFor(round, 'T'));
    expect(round.isLegal()).toBe(true);
  });
});

describe('preview', () => {
  it('非法词 → previewScore=0', () => {
    const { round } = makeRoundHarness();
    round.select(idFor(round, 'C'));
    round.select(idFor(round, 'A'));
    const p = round.preview();
    expect(p.legal).toBe(false);
    expect(p.previewScore).toBe(0);
    expect(p.illegalReason).toBe('至少需要 3 个字母');
  });

  it('合法词(新词)→ previewScore 与实际 play 得分一致', () => {
    const { round: roundA } = makeRoundHarness();
    roundA.select(idFor(roundA, 'C'));
    roundA.select(idFor(roundA, 'A'));
    roundA.select(idFor(roundA, 'T'));
    const preview = roundA.preview();
    expect(preview.legal).toBe(true);
    expect(preview.previewScore).toBeGreaterThan(0);
    expect(preview.illegalReason).toBeUndefined();
    expect(preview.breakdown).toMatchObject({
      chipsFromTiles: 3,
      chips: 3,
      lengthMult: 1,
      streakMult: 1.25,
      finalScore: preview.previewScore,
    });

    // 独立的第二个 round 用同样操作真正 play,核对分数一致
    const { round: roundB, bus: busB } = makeRoundHarness();
    const scores = collect(busB, 'onScore');
    roundB.select(idFor(roundB, 'C'));
    roundB.select(idFor(roundB, 'A'));
    roundB.select(idFor(roundB, 'T'));
    roundB.play();
    expect(scores[0].score).toBe(preview.previewScore);
  });

  it('新词与重复词的连击不同,previewScore 相应不同', () => {
    const { round, bus } = makeRoundHarness();
    // 第一次打 CAT(新词),streakLevel: 0 -> 1
    round.select(idFor(round, 'C'));
    round.select(idFor(round, 'A'));
    round.select(idFor(round, 'T'));
    round.play();
    expect(round.streakLevel).toBe(1);

    // 手牌补满后,再次拼出 CAT(重复词)看 preview
    const c2 = round.hand.find((t) => t.letter === 'C');
    const a2 = round.hand.find((t) => t.letter === 'A');
    const t2 = round.hand.find((t) => t.letter === 'T');
    expect(c2 && a2 && t2).toBeTruthy();
    round.select(c2!.id);
    round.select(a2!.id);
    round.select(t2!.id);

    const repeatPreview = round.preview();
    expect(repeatPreview.legal).toBe(true);
    // 重复词 streakLevel 归 0,新词本应是 streakLevel+1=2;二者分数应不同
    expect(repeatPreview.previewScore).toBeLessThan(
      // 手算新词分数:同样字母组合但 streak=2 的分数
      Math.round(3 * 2 * (1 + 0.25 * 2)),
    );

    const checks = collect(bus, 'onWordCheck');
    void checks; // 仅为触发类型检查,已在其它用例覆盖 onWordCheck 断言
  });
});

describe('play', () => {
  it('非法词 play() 返回 false,不消耗 playsLeft', () => {
    const { round } = makeRoundHarness();
    round.select(idFor(round, 'C'));
    round.select(idFor(round, 'A')); // 仅 2 字母,非法
    const before = round.playsLeft;
    const result = round.play();
    expect(result).toBe(false);
    expect(round.playsLeft).toBe(before);
    expect(round.totalScore).toBe(0);
  });

  it('合法词 play() 加分、消耗一次 play、补满 hand、发 onScore', () => {
    const { round, bus } = makeRoundHarness();
    const scores = collect(bus, 'onScore');
    const draws = collect(bus, 'onDraw');

    round.select(idFor(round, 'C'));
    round.select(idFor(round, 'A'));
    round.select(idFor(round, 'T'));
    const beforePlays = round.playsLeft;

    const result = round.play();

    expect(result).toBe(true);
    expect(round.playsLeft).toBe(beforePlays - 1);
    expect(round.totalScore).toBeGreaterThan(0);
    expect(round.slot).toEqual([]);
    expect(round.hand).toHaveLength(10); // 补满

    expect(scores).toHaveLength(1);
    expect(scores[0].word).toBe('CAT');
    expect(scores[0].score).toBe(round.totalScore);

    // play() 内部会 emit onDraw 补牌
    expect(draws.length).toBeGreaterThanOrEqual(1);
  });

  it('play() 后 status!=="playing" 时再次 play 返回 false', () => {
    const { round } = makeRoundHarness({ targetScore: 1 }); // 一打就赢
    round.select(idFor(round, 'C'));
    round.select(idFor(round, 'A'));
    round.select(idFor(round, 'T'));
    expect(round.play()).toBe(true);
    expect(round.status).toBe('won');

    round.select(idFor(round, 'D'));
    round.select(idFor(round, 'O'));
    round.select(idFor(round, 'G'));
    expect(round.play()).toBe(false);
  });
});

describe('胜负结算', () => {
  it('累计达 target → status=won,emit onRoundEnd(won=true)', () => {
    const { round, bus } = makeRoundHarness({ targetScore: 1 });
    const ends = collect(bus, 'onRoundEnd');

    round.select(idFor(round, 'C'));
    round.select(idFor(round, 'A'));
    round.select(idFor(round, 'T'));
    round.play();

    expect(round.status).toBe('won');
    expect(ends).toHaveLength(1);
    expect(ends[0].won).toBe(true);
    expect(ends[0].totalScore).toBe(round.totalScore);
    expect(ends[0].target).toBe(1);
  });

  it('playsLeft 耗尽未达标 → status=lost,emit onRoundEnd(won=false)', () => {
    const { round, bus } = makeRoundHarness({ targetScore: 100000, maxPlays: 1 });
    const ends = collect(bus, 'onRoundEnd');

    round.select(idFor(round, 'C'));
    round.select(idFor(round, 'A'));
    round.select(idFor(round, 'T'));
    round.play();

    expect(round.status).toBe('lost');
    expect(round.playsLeft).toBe(0);
    expect(ends).toHaveLength(1);
    expect(ends[0].won).toBe(false);
    expect(ends[0].totalScore).toBe(round.totalScore);
  });
});

describe('连击', () => {
  it('连打不同词 streakLevel 递增', () => {
    const { round } = makeRoundHarness();
    expect(round.streakLevel).toBe(0);

    round.select(idFor(round, 'C'));
    round.select(idFor(round, 'A'));
    round.select(idFor(round, 'T'));
    round.play();
    expect(round.streakLevel).toBe(1);

    round.select(idFor(round, 'D'));
    round.select(idFor(round, 'O'));
    round.select(idFor(round, 'G'));
    round.play();
    expect(round.streakLevel).toBe(2);
  });

  it('打重复词 streakLevel 归 0', () => {
    const { round } = makeRoundHarness();
    round.select(idFor(round, 'C'));
    round.select(idFor(round, 'A'));
    round.select(idFor(round, 'T'));
    round.play();
    expect(round.streakLevel).toBe(1);

    const c2 = round.hand.find((t) => t.letter === 'C')!;
    const a2 = round.hand.find((t) => t.letter === 'A')!;
    const t2 = round.hand.find((t) => t.letter === 'T')!;
    round.select(c2.id);
    round.select(a2.id);
    round.select(t2.id);
    round.play();
    expect(round.streakLevel).toBe(0);
  });
});

describe('redraw', () => {
  it('消耗一次 redraw、换等量牌,发 onDiscard 与 onDraw', () => {
    const { round, bus } = makeRoundHarness();
    const discards = collect(bus, 'onDiscard');
    const draws = collect(bus, 'onDraw');

    const id1 = idFor(round, 'D');
    const id2 = idFor(round, 'G');
    const beforeRedraws = round.redrawsLeft;

    const result = round.redraw([id1, id2]);

    expect(result).toBe(true);
    expect(round.redrawsLeft).toBe(beforeRedraws - 1);
    expect(round.hand).toHaveLength(10);
    expect(round.hand.find((t) => t.id === id1)).toBeUndefined();
    expect(round.hand.find((t) => t.id === id2)).toBeUndefined();

    expect(discards).toHaveLength(1);
    expect(discards[0].tiles.map((t) => t.id).sort()).toEqual([id1, id2].sort());
    expect(draws).toHaveLength(1);
  });

  it('redraw 命中 slot 中的牌:先移出 slot 再弃置换新牌', () => {
    const { round } = makeRoundHarness();
    const cId = idFor(round, 'C');
    round.select(cId);
    expect(round.slot.map((t) => t.id)).toEqual([cId]);

    const result = round.redraw([cId]);
    expect(result).toBe(true);
    expect(round.slot).toEqual([]);
    expect(round.hand.find((t) => t.id === cId)).toBeUndefined();
    expect(round.hand).toHaveLength(10);
  });

  it('redrawsLeft=0 时返回 false,不改变 hand', () => {
    const { round } = makeRoundHarness({ maxRedraws: 1 });
    const id1 = idFor(round, 'D');
    expect(round.redraw([id1])).toBe(true);
    expect(round.redrawsLeft).toBe(0);

    const handBefore = round.hand.map((t) => t.id);
    const id2 = idFor(round, 'G');
    const result = round.redraw([id2]);
    expect(result).toBe(false);
    expect(round.redrawsLeft).toBe(0);
    expect(round.hand.map((t) => t.id)).toEqual(handBefore);
  });

  it('tileIds 为空数组 → 返回 false', () => {
    const { round } = makeRoundHarness();
    expect(round.redraw([])).toBe(false);
  });
});
