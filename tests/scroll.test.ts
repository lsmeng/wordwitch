import { describe, it, expect } from 'vitest';
import { Round, type RoundConfig } from '@engine/round';
import { Deck, type Tile } from '@engine/tiles';
import { makeRng } from '@engine/rng';
import { makeEventBus, type EventBus, type GameEvents } from '@engine/events';
import { loadDict, type Dict } from '@engine/dict';
import { encodeWords, filterWords, normalizeWords } from '@engine/dictCodec';
import { hasEnchant } from '@engine/enchants';
import { SCROLLS } from '@engine/scroll';
import { Run } from '@engine/run';

/**
 * 卷轴(T16)单测:Round 支撑方法各单测 + 每条 Scroll + Run 库存。
 * 沿用 tests/round.test.ts 的小型内联词典 + 可控牌库套路,保证可复现。
 */
const FIXTURE_WORDS = normalizeWords(
  filterWords([
    'cat', 'cats', 'dog', 'dogs', 'quiz', 'quiet', 'house', 'houses',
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
 * 可控小牌库:4 张 C/A/T/D/O/G + 2 张 B/N/R/S(共 32 张),baseScore 均设为 1。
 * 与 tests/round.test.ts 用同一套(makeRng(2) 洗牌后 draw(10) 固定序列已验证过),
 * 保证手牌里有 C/A/T/D/O/G 可拼词,且牌库还剩 22 张可用于 peekTop/reshuffleHand 断言。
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

function baseConfig(overrides: Partial<RoundConfig> = {}): RoundConfig {
  return {
    targetScore: 100000, // 高目标,避免中途意外获胜
    maxPlays: 4,
    maxRedraws: 3,
    handSize: 10,
    ...overrides,
  };
}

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

function idFor(round: Round, letter: string, occurrence = 0): string {
  const matches = round.hand.filter((t) => t.letter === letter);
  const t = matches[occurrence];
  if (!t) throw new Error(`hand 中找不到字母 ${letter} 的第 ${occurrence} 张`);
  return t.id;
}

function selectLetters(round: Round, letters: string): void {
  for (const letter of letters) {
    round.select(idFor(round, letter));
  }
}

// ---------------------------------------------------------------------------
// 一、Round 支撑方法
// ---------------------------------------------------------------------------

describe('Round.pendingMultTimes / pendingFlatBonus', () => {
  it('默认值为 1 / 0', () => {
    const { round } = makeRoundHarness();
    expect(round.pendingMultTimes).toBe(1);
    expect(round.pendingFlatBonus).toBe(0);
  });

  it('pendingMultTimes 生效于 play 计分,且 preview 与 play 口径一致,用后重置为 1', () => {
    const { round: base } = makeRoundHarness();
    base.select(idFor(base, 'C'));
    base.select(idFor(base, 'A'));
    base.select(idFor(base, 'T'));
    const baseline = base.preview().previewScore;

    const { round } = makeRoundHarness();
    round.select(idFor(round, 'C'));
    round.select(idFor(round, 'A'));
    round.select(idFor(round, 'T'));
    round.pendingMultTimes = 2;

    const preview = round.preview();
    expect(preview.previewScore).toBe(baseline * 2);

    expect(round.play()).toBe(true);
    expect(round.totalScore).toBe(baseline * 2);
    expect(round.pendingMultTimes).toBe(1); // 用后重置
  });

  it('pendingFlatBonus 生效于 play 计分,preview 与 play 口径一致,用后重置为 0', () => {
    const { round: base } = makeRoundHarness();
    base.select(idFor(base, 'C'));
    base.select(idFor(base, 'A'));
    base.select(idFor(base, 'T'));
    const baseline = base.preview().previewScore;

    const { round } = makeRoundHarness();
    round.select(idFor(round, 'C'));
    round.select(idFor(round, 'A'));
    round.select(idFor(round, 'T'));
    round.pendingFlatBonus = 30;

    const preview = round.preview();
    // chips 前 3(baseScore=1 each) + 30,乘上长度倍率(1)×连击倍率(1.25)
    expect(preview.previewScore).toBe(Math.round((3 + 30) * 1 * 1.25));
    expect(preview.previewScore).toBeGreaterThan(baseline);

    expect(round.play()).toBe(true);
    expect(round.totalScore).toBe(preview.previewScore);
    expect(round.pendingFlatBonus).toBe(0); // 用后重置
  });
});

describe('Round.skipDictNext', () => {
  it('为 true 时非词也视为合法(isLegal 与 preview 均反映),用后复原为 false', () => {
    const { round } = makeRoundHarness();
    // G+D+A 不是词典中的词
    round.select(idFor(round, 'G'));
    round.select(idFor(round, 'D'));
    round.select(idFor(round, 'A'));
    expect(round.isLegal()).toBe(false);

    round.skipDictNext = true;
    expect(round.isLegal()).toBe(true);
    const preview = round.preview();
    expect(preview.legal).toBe(true);
    expect(preview.previewScore).toBeGreaterThan(0);

    expect(round.play()).toBe(true);
    expect(round.skipDictNext).toBe(false); // 用后复原
  });

  it('skipDictNext 为 true 时 slot 为空仍不合法', () => {
    const { round } = makeRoundHarness();
    round.skipDictNext = true;
    expect(round.currentWord).toBe('');
    expect(round.isLegal()).toBe(false);
    expect(round.preview().legal).toBe(false);
  });
});

describe('Round.peekTop', () => {
  it('返回牌库顶部最多 n 张,不改变状态', () => {
    const { round, deck } = makeRoundHarness();
    const remainingBefore = deck.remaining();
    const handBefore = round.hand.map((t) => t.id);

    const peeked = round.peekTop(5);
    expect(peeked).toHaveLength(5);

    expect(deck.remaining()).toBe(remainingBefore);
    expect(round.hand.map((t) => t.id)).toEqual(handBefore);

    // 再次 peek 结果相同(未改变状态)
    const peeked2 = round.peekTop(5);
    expect(peeked2.map((t) => t.id)).toEqual(peeked.map((t) => t.id));
  });

  it('n 超过剩余数量时只返回现有的部分', () => {
    const { round, deck } = makeRoundHarness();
    const remaining = deck.remaining();
    const peeked = round.peekTop(remaining + 100);
    expect(peeked.length).toBe(remaining);
  });
});

describe('Round.reshuffleHand', () => {
  it('弃掉全部手牌并重抽满 handSize,不消耗 redraw 次数', () => {
    const { round, bus } = makeRoundHarness();
    const discards = collect(bus, 'onDiscard');
    const draws = collect(bus, 'onDraw');
    const oldHandIds = round.hand.map((t) => t.id);
    const redrawsBefore = round.redrawsLeft;

    round.reshuffleHand();

    expect(round.hand).toHaveLength(10);
    expect(round.redrawsLeft).toBe(redrawsBefore); // 不消耗

    const newHandIds = round.hand.map((t) => t.id);
    // 新旧手牌应完全不重叠(旧手牌被弃入弃牌堆,新抽的来自牌库剩余部分)
    const overlap = newHandIds.filter((id) => oldHandIds.includes(id));
    expect(overlap).toHaveLength(0);

    expect(discards).toHaveLength(1);
    expect(discards[0].tiles.map((t) => t.id).sort()).toEqual([...oldHandIds].sort());
    expect(draws.length).toBeGreaterThanOrEqual(1);
  });
});

describe('Round.addPlays / addRedraws', () => {
  it('addPlays 增加剩余出词次数', () => {
    const { round } = makeRoundHarness({ maxPlays: 2 });
    expect(round.playsLeft).toBe(2);
    round.addPlays(3);
    expect(round.playsLeft).toBe(5);
  });

  it('addRedraws 增加剩余换牌次数', () => {
    const { round } = makeRoundHarness({ maxRedraws: 1 });
    expect(round.redrawsLeft).toBe(1);
    round.addRedraws(2);
    expect(round.redrawsLeft).toBe(3);
  });
});

describe('Round.replaceTileInHand', () => {
  it('命中:弃掉该牌并抽 1 张补上', () => {
    const { round } = makeRoundHarness();
    const target = idFor(round, 'D');
    const handBefore = round.hand.map((t) => t.id);

    const ok = round.replaceTileInHand(target);
    expect(ok).toBe(true);
    expect(round.hand).toHaveLength(10);
    expect(round.hand.find((t) => t.id === target)).toBeUndefined();

    const newIds = round.hand.map((t) => t.id);
    const stillThere = handBefore.filter((id) => id !== target && newIds.includes(id));
    expect(stillThere).toHaveLength(9);
  });

  it('未命中(手牌中不存在该 id)返回 false,不改变手牌', () => {
    const { round } = makeRoundHarness();
    const handBefore = round.hand.map((t) => t.id);
    const ok = round.replaceTileInHand('NOPE#999');
    expect(ok).toBe(false);
    expect(round.hand.map((t) => t.id)).toEqual(handBefore);
  });
});

describe('Round.enchantHandTile', () => {
  it('命中:对该牌施加附魔', () => {
    const { round } = makeRoundHarness();
    const target = idFor(round, 'D');
    const ok = round.enchantHandTile(target, 'gold');
    expect(ok).toBe(true);
    const tile = round.hand.find((t) => t.id === target)!;
    expect(hasEnchant(tile, 'gold')).toBe(true);
  });

  it('未命中返回 false', () => {
    const { round } = makeRoundHarness();
    const ok = round.enchantHandTile('NOPE#999', 'gold');
    expect(ok).toBe(false);
  });
});

describe('Round.duplicateHandTile', () => {
  it('命中:复制该牌(新 id)加入手牌', () => {
    const { round } = makeRoundHarness();
    const target = idFor(round, 'D');
    const before = round.hand.length;

    const ok = round.duplicateHandTile(target);
    expect(ok).toBe(true);
    expect(round.hand).toHaveLength(before + 1);

    const original = round.hand.find((t) => t.id === target)!;
    const dupes = round.hand.filter((t) => t.letter === 'D' && t.id !== target);
    expect(dupes.length).toBeGreaterThanOrEqual(1);
    const dupe = dupes[dupes.length - 1];
    expect(dupe.letter).toBe(original.letter);
    expect(dupe.baseScore).toBe(original.baseScore);
    expect(dupe.id).not.toBe(original.id);
  });

  it('未命中返回 false,不改变手牌数量', () => {
    const { round } = makeRoundHarness();
    const before = round.hand.length;
    const ok = round.duplicateHandTile('NOPE#999');
    expect(ok).toBe(false);
    expect(round.hand).toHaveLength(before);
  });
});

describe('Round.removeTileFromDeckAndHand', () => {
  it('命中:从手牌移除且不补牌(手牌数减少 1)', () => {
    const { round } = makeRoundHarness();
    const target = idFor(round, 'D');
    const before = round.hand.length;

    const ok = round.removeTileFromDeckAndHand(target);
    expect(ok).toBe(true);
    expect(round.hand).toHaveLength(before - 1);
    expect(round.hand.find((t) => t.id === target)).toBeUndefined();
  });

  it('未命中返回 false,不改变手牌', () => {
    const { round } = makeRoundHarness();
    const handBefore = round.hand.map((t) => t.id);
    const ok = round.removeTileFromDeckAndHand('NOPE#999');
    expect(ok).toBe(false);
    expect(round.hand.map((t) => t.id)).toEqual(handBefore);
  });
});

// ---------------------------------------------------------------------------
// 二、每条 Scroll 的 use()
// ---------------------------------------------------------------------------

describe('SCROLLS 注册表', () => {
  it('包含全部已实现卷轴,needsTarget 标记正确', () => {
    const ids = ['S01', 'S02', 'S03', 'S04', 'S05', 'S06', 'S07', 'S08', 'S09', 'S10', 'S11', 'S12', 'S14', 'S15', 'S18', 'S19'];
    for (const id of ids) {
      expect(SCROLLS[id]).toBeDefined();
    }
    const needsTargetIds = ['S08', 'S09', 'S10', 'S11'];
    for (const id of ids) {
      expect(SCROLLS[id].needsTarget).toBe(needsTargetIds.includes(id));
    }
  });
});

describe('S01 rearrange', () => {
  it('调用 round.reshuffleHand():手牌变化、不消耗 redraw', () => {
    const { round } = makeRoundHarness();
    const before = round.hand.map((t) => t.id);
    const redrawsBefore = round.redrawsLeft;

    const result = SCROLLS.S01.use(round);
    expect(result.ok).toBe(true);
    expect(round.hand).toHaveLength(10);
    expect(round.redrawsLeft).toBe(redrawsBefore);
    const overlap = round.hand.map((t) => t.id).filter((id) => before.includes(id));
    expect(overlap).toHaveLength(0);
  });
});

describe('S02 foresight', () => {
  it('返回 peeked = round.peekTop(5),5 张,不改变状态', () => {
    const { round, deck } = makeRoundHarness();
    const remainingBefore = deck.remaining();
    const result = SCROLLS.S02.use(round);
    expect(result.ok).toBe(true);
    expect(result.peeked).toHaveLength(5);
    expect(deck.remaining()).toBe(remainingBefore);
  });
});

describe('S03 ignite', () => {
  it('round.pendingMultTimes *= 2', () => {
    const { round } = makeRoundHarness();
    expect(round.pendingMultTimes).toBe(1);
    const result = SCROLLS.S03.use(round);
    expect(result.ok).toBe(true);
    expect(round.pendingMultTimes).toBe(2);

    // 再用一次应变成 ×4(累乘)
    SCROLLS.S03.use(round);
    expect(round.pendingMultTimes).toBe(4);
  });
});

describe('S04 shorthand', () => {
  it('round.skipDictNext = true', () => {
    const { round } = makeRoundHarness();
    expect(round.skipDictNext).toBe(false);
    const result = SCROLLS.S04.use(round);
    expect(result.ok).toBe(true);
    expect(round.skipDictNext).toBe(true);
  });
});

describe('S05 extra-ink', () => {
  it('round.addPlays(1)', () => {
    const { round } = makeRoundHarness();
    const before = round.playsLeft;
    const result = SCROLLS.S05.use(round);
    expect(result.ok).toBe(true);
    expect(round.playsLeft).toBe(before + 1);
  });
});

describe('S06 quick-hands', () => {
  it('round.addRedraws(2)', () => {
    const { round } = makeRoundHarness();
    const before = round.redrawsLeft;
    const result = SCROLLS.S06.use(round);
    expect(result.ok).toBe(true);
    expect(round.redrawsLeft).toBe(before + 2);
  });
});

describe('S07 inspiration', () => {
  it('round.pendingFlatBonus += 30', () => {
    const { round } = makeRoundHarness();
    expect(round.pendingFlatBonus).toBe(0);
    const result = SCROLLS.S07.use(round);
    expect(result.ok).toBe(true);
    expect(round.pendingFlatBonus).toBe(30);

    SCROLLS.S07.use(round);
    expect(round.pendingFlatBonus).toBe(60);
  });
});

describe('S08 transmute', () => {
  it('命中目标:round.replaceTileInHand(target)', () => {
    const { round } = makeRoundHarness();
    const target = idFor(round, 'D');
    const result = SCROLLS.S08.use(round, target);
    expect(result.ok).toBe(true);
    expect(round.hand.find((t) => t.id === target)).toBeUndefined();
  });

  it('缺目标 → {ok:false},不消耗', () => {
    const { round } = makeRoundHarness();
    const handBefore = round.hand.map((t) => t.id);
    const result = SCROLLS.S08.use(round);
    expect(result.ok).toBe(false);
    expect(round.hand.map((t) => t.id)).toEqual(handBefore);
  });

  it('目标不存在 → {ok:false}', () => {
    const { round } = makeRoundHarness();
    const result = SCROLLS.S08.use(round, 'NOPE#999');
    expect(result.ok).toBe(false);
  });
});

describe('S09 gilding', () => {
  it('命中目标:round.enchantHandTile(target, "copper")', () => {
    const { round } = makeRoundHarness();
    const target = idFor(round, 'D');
    const result = SCROLLS.S09.use(round, target);
    expect(result.ok).toBe(true);
    const tile = round.hand.find((t) => t.id === target)!;
    expect(hasEnchant(tile, 'gold')).toBe(true);
  });

  it('缺目标 → {ok:false}', () => {
    const { round } = makeRoundHarness();
    const result = SCROLLS.S09.use(round);
    expect(result.ok).toBe(false);
  });
});

describe('S10 double-vision', () => {
  it('命中目标:round.duplicateHandTile(target)', () => {
    const { round } = makeRoundHarness();
    const target = idFor(round, 'D');
    const before = round.hand.length;
    const result = SCROLLS.S10.use(round, target);
    expect(result.ok).toBe(true);
    expect(round.hand).toHaveLength(before + 1);
  });

  it('缺目标 → {ok:false}', () => {
    const { round } = makeRoundHarness();
    const result = SCROLLS.S10.use(round);
    expect(result.ok).toBe(false);
  });
});

describe('S11 purge', () => {
  it('命中目标:round.removeTileFromDeckAndHand(target)', () => {
    const { round } = makeRoundHarness();
    const target = idFor(round, 'D');
    const before = round.hand.length;
    const result = SCROLLS.S11.use(round, target);
    expect(result.ok).toBe(true);
    expect(round.hand).toHaveLength(before - 1);
  });

  it('缺目标 → {ok:false}', () => {
    const { round } = makeRoundHarness();
    const result = SCROLLS.S11.use(round);
    expect(result.ok).toBe(false);
  });
});

describe('S12 windfall', () => {
  it('返回 moneyGain = 8', () => {
    const { round } = makeRoundHarness();
    const result = SCROLLS.S12.use(round);
    expect(result.ok).toBe(true);
    expect(result.moneyGain).toBe(8);
  });
});

describe('S14 copyist', () => {
  it('没有上一词时不消耗', () => {
    const { round } = makeRoundHarness();
    const result = SCROLLS.S14.use(round);
    expect(result.ok).toBe(false);
  });

  it('把上一词最终分数 25% 加到下次 pendingFlatBonus', () => {
    const { round } = makeRoundHarness();
    selectLetters(round, 'CAT');
    expect(round.play()).toBe(true);
    const copied = Math.round(round.lastPlayedScore * 0.25);

    const result = SCROLLS.S14.use(round);
    expect(result.ok).toBe(true);
    expect(round.pendingFlatBonus).toBe(copied);
  });
});

describe('S15 illumination', () => {
  it('返回当前手牌可拼的合法词提示', () => {
    const { round } = makeRoundHarness();
    const result = SCROLLS.S15.use(round);
    expect(result.ok).toBe(true);
    expect(result.hintWord).toBeTruthy();
    expect(result.hintWord).toBe(result.hintWord!.toUpperCase());
  });
});

describe('S18 echo', () => {
  it('没有上一词时不消耗', () => {
    const { round } = makeRoundHarness();
    const result = SCROLLS.S18.use(round);
    expect(result.ok).toBe(false);
  });

  it('下个词与上一词同长度时 preview 得分提高,play 后重置', () => {
    const { round } = makeRoundHarness();
    selectLetters(round, 'CAT');
    expect(round.play()).toBe(true);

    selectLetters(round, 'DOG');
    const baseline = round.preview().previewScore;
    round.clearSlot();

    const result = SCROLLS.S18.use(round);
    expect(result.ok).toBe(true);
    expect(round.pendingSameLengthMultAdd).toBe(1);
    selectLetters(round, 'DOG');
    expect(round.preview().previewScore).toBeGreaterThan(baseline);
    expect(round.play()).toBe(true);
    expect(round.pendingSameLengthMultAdd).toBe(0);
  });
});

describe('S19 letter-rain', () => {
  it('补满手牌到 12 张', () => {
    const { round } = makeRoundHarness();
    expect(round.hand).toHaveLength(10);
    const result = SCROLLS.S19.use(round);
    expect(result.ok).toBe(true);
    expect(round.hand).toHaveLength(12);
  });
});

// ---------------------------------------------------------------------------
// 三、Run 卷轴库存
// ---------------------------------------------------------------------------

function buildRunHarness() {
  const bus = makeEventBus();
  const dict = buildDict();
  const masterTiles = makeControlledTiles();
  const run = new Run(2, masterTiles, dict, bus);
  return { run, bus, dict };
}

describe('Run.addScroll', () => {
  it('库存未满时加入成功', () => {
    const { run } = buildRunHarness();
    expect(run.addScroll('S12')).toBe(true);
    expect(run.scrolls).toEqual(['S12']);
  });

  it('满容量(SCROLL_CAP=3)后返回 false,不改变库存', () => {
    const { run } = buildRunHarness();
    expect(run.addScroll('S01')).toBe(true);
    expect(run.addScroll('S02')).toBe(true);
    expect(run.addScroll('S03')).toBe(true);
    expect(run.addScroll('S04')).toBe(false);
    expect(run.scrolls).toEqual(['S01', 'S02', 'S03']);
  });
});

describe('Run.useScroll', () => {
  it('非 playing 状态(blind)→ {ok:false}', () => {
    const { run } = buildRunHarness();
    run.addScroll('S12');
    expect(run.status).toBe('blind');
    const result = run.useScroll('S12');
    expect(result.ok).toBe(false);
    expect(run.scrolls).toEqual(['S12']); // 未消耗
  });

  it('库存中无该卷轴 → {ok:false}', () => {
    const { run } = buildRunHarness();
    run.chooseBlind('safe');
    expect(run.status).toBe('playing');
    const result = run.useScroll('S12');
    expect(result.ok).toBe(false);
  });

  it('playing 时使用:消耗卷轴、应用到当前 round,moneyGain 加进 money(windfall)', () => {
    const { run } = buildRunHarness();
    run.addScroll('S12'); // windfall
    run.chooseBlind('safe');
    expect(run.status).toBe('playing');

    const moneyBefore = run.money;
    const result = run.useScroll('S12');
    expect(result.ok).toBe(true);
    expect(result.moneyGain).toBe(8);
    expect(run.money).toBe(moneyBefore + 8);
    expect(run.scrolls).toEqual([]); // 已消耗
  });

  it('playing 时使用 ignite:应用到当前 round 的 pendingMultTimes', () => {
    const { run } = buildRunHarness();
    run.addScroll('S03'); // ignite
    run.chooseBlind('safe');
    const round = run.round!;
    expect(round.pendingMultTimes).toBe(1);

    const result = run.useScroll('S03');
    expect(result.ok).toBe(true);
    expect(round.pendingMultTimes).toBe(2);
    expect(run.scrolls).toEqual([]);
  });

  it('needsTarget 卷轴缺目标 → {ok:false},库存不消耗', () => {
    const { run } = buildRunHarness();
    run.addScroll('S08'); // transmute,需要目标
    run.chooseBlind('safe');

    const result = run.useScroll('S08'); // 未传 targetTileId
    expect(result.ok).toBe(false);
    expect(run.scrolls).toEqual(['S08']); // 未消耗
  });
});
