import { describe, it, expect } from 'vitest';
import { Round, type RoundConfig } from '@engine/round';
import { Deck, type Tile } from '@engine/tiles';
import { makeRng } from '@engine/rng';
import { makeEventBus, type EventBus, type GameEvents } from '@engine/events';
import { loadDict, type Dict } from '@engine/dict';
import { encodeWords, filterWords, normalizeWords } from '@engine/dictCodec';
import { applyEnchant } from '@engine/enchants';
import vowelStorm from '@engine/relics/R01_vowelStorm';

/**
 * round 集成遗物/silver/gold 测试(docs/shop.md 第二节)。
 * 沿用 tests/round.test.ts 的小型内联词典 + 可控牌库套路,保证可复现。
 */
const FIXTURE_WORDS = normalizeWords(
  filterWords([
    'cat', 'cats', 'dog', 'dogs', 'ace', 'ate', 'eat', 'tea',
  ]),
);

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  return bytes.slice().buffer as ArrayBuffer;
}

function buildDict(): Dict {
  return loadDict(toArrayBuffer(encodeWords(FIXTURE_WORDS)));
}

let tileSeq = 0;
function t(letter: string, baseScore = 1): Tile {
  tileSeq += 1;
  return { id: `${letter}#rr${tileSeq}`, letter, baseScore, bonusScore: 0, mult: 1, enchants: [] };
}

/** 造一副只含 A/C/T/E 的小牌库(每字母 6 张,共 24 张),baseScore=1。 */
function makeTiles(): Tile[] {
  const letters = ['A', 'C', 'T', 'E'];
  const tiles: Tile[] = [];
  for (const letter of letters) {
    for (let i = 0; i < 6; i++) tiles.push(t(letter));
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

function idFor(round: Round, letter: string, occurrence = 0): string {
  const matches = round.hand.filter((tile) => tile.letter === letter);
  const tile = matches[occurrence];
  if (!tile) throw new Error(`hand 中找不到字母 ${letter} 的第 ${occurrence} 张`);
  return tile.id;
}

describe('Round 集成遗物(owned)', () => {
  it('owned 含 R01(元音风暴)时,含元音的词得分比无遗物高出 flatBonus 带来的差值', () => {
    const bus = makeEventBus();
    const dict = buildDict();
    const deck = new Deck(makeTiles(), makeRng(1));
    const round = new Round(baseConfig(), deck, dict, bus, [vowelStorm]);

    round.select(idFor(round, 'C'));
    round.select(idFor(round, 'A'));
    round.select(idFor(round, 'T'));
    expect(round.currentWord).toBe('CAT');
    const preview = round.preview();
    expect(preview.legal).toBe(true);

    // 无遗物的等价计算:CAT 长度3、无遗物,chips=3(每张1分),mult=lengthMult(1)*relicMult(1)*streakMult(1.25)
    const noRelicScore = Math.round(3 * 1 * 1 * 1.25);
    // 有遗物:vowelCount('CAT')=1 → flatBonus +3,chips=3+3=6,同样 mult
    const withRelicScore = Math.round(6 * 1 * 1 * 1.25);
    expect(preview.previewScore).toBe(withRelicScore);
    expect(preview.previewScore).toBeGreaterThan(noRelicScore);
  });

  it('preview 与 play 口径一致(含遗物)', () => {
    const bus = makeEventBus();
    const dict = buildDict();
    const deck = new Deck(makeTiles(), makeRng(1));
    const round = new Round(baseConfig(), deck, dict, bus, [vowelStorm]);
    const scores = collect(bus, 'onScore');

    round.select(idFor(round, 'C'));
    round.select(idFor(round, 'A'));
    round.select(idFor(round, 'T'));
    const preview = round.preview();
    round.play();

    expect(scores[0].score).toBe(preview.previewScore);
  });
});

describe('Round 集成 silver 附魔', () => {
  it('silver 牌使 relicMult +0.5(单张)', () => {
    const bus = makeEventBus();
    const dict = buildDict();
    const deck = new Deck(makeTiles(), makeRng(1));
    const round = new Round(baseConfig(), deck, dict, bus);

    const cId = idFor(round, 'C');
    const aId = idFor(round, 'A');
    const tId = idFor(round, 'T');
    round.select(cId);
    round.select(aId);
    round.select(tId);

    // 对 slot 中的 C 牌施加 silver(直接改 tile 对象,round 持有同一引用)
    const cTile = round.slot.find((tile) => tile.id === cId)!;
    applyEnchant(cTile, 'silver');

    const preview = round.preview();
    // chips=3(无遗物),lengthMult=1,streakMult=1.25,relicMult = 1(无遗物) + 0.5*1(silver)=1.5
    const expected = Math.round(3 * 1 * 1.5 * 1.25);
    expect(preview.previewScore).toBe(expected);
  });

  it('两张 silver 牌 relicMult +1.0(0.5×2)', () => {
    const bus = makeEventBus();
    const dict = buildDict();
    const deck = new Deck(makeTiles(), makeRng(1));
    const round = new Round(baseConfig(), deck, dict, bus);

    const cId = idFor(round, 'C');
    const aId = idFor(round, 'A');
    const tId = idFor(round, 'T');
    round.select(cId);
    round.select(aId);
    round.select(tId);

    const cTile = round.slot.find((tile) => tile.id === cId)!;
    const aTile = round.slot.find((tile) => tile.id === aId)!;
    applyEnchant(cTile, 'silver');
    applyEnchant(aTile, 'silver');

    const preview = round.preview();
    const expected = Math.round(3 * 1 * 2.0 * 1.25);
    expect(preview.previewScore).toBe(expected);
  });
});

describe('Round 集成 gold 附魔', () => {
  it('gold 牌使 onScore.goldEarned = 2×张数,不改分', () => {
    const bus = makeEventBus();
    const dict = buildDict();
    const deck = new Deck(makeTiles(), makeRng(1));
    const round = new Round(baseConfig(), deck, dict, bus);
    const scores = collect(bus, 'onScore');

    const cId = idFor(round, 'C');
    const aId = idFor(round, 'A');
    const tId = idFor(round, 'T');
    round.select(cId);
    round.select(aId);
    round.select(tId);

    const cTile = round.slot.find((tile) => tile.id === cId)!;
    const aTile = round.slot.find((tile) => tile.id === aId)!;
    applyEnchant(cTile, 'gold');
    applyEnchant(aTile, 'gold');

    const noGoldExpectedScore = Math.round(3 * 1 * 1 * 1.25);
    round.play();

    expect(scores).toHaveLength(1);
    expect(scores[0].goldEarned).toBe(4); // 2 张 gold × $2
    expect(scores[0].score).toBe(noGoldExpectedScore); // gold 不改分
  });

  it('无 gold 牌时 goldEarned=0', () => {
    const bus = makeEventBus();
    const dict = buildDict();
    const deck = new Deck(makeTiles(), makeRng(1));
    const round = new Round(baseConfig(), deck, dict, bus);
    const scores = collect(bus, 'onScore');

    round.select(idFor(round, 'C'));
    round.select(idFor(round, 'A'));
    round.select(idFor(round, 'T'));
    round.play();

    expect(scores[0].goldEarned).toBe(0);
  });
});

describe('wild 牌 currentWord 使用 asLetter', () => {
  it('hand 内的 wild 牌(asLetter=C)真实参与拼词,currentWord 用 asLetter 且合法判词', () => {
    const bus = makeEventBus();
    const dict = buildDict();
    // 只 3 张牌的小牌库 → handSize=10 时整副进 hand,wild 一定在手,能真正走 asLetter 路径。
    // 底层字母用 Z(与 A/T 不冲突),asLetter=C,拼出 "CAT"(在 FIXTURE_WORDS 中)。
    const wildTile: Tile = {
      id: 'WILD#1', letter: 'Z', baseScore: 0, bonusScore: 0, mult: 1,
      enchants: ['wild'], asLetter: 'C',
    };
    const deck = new Deck([wildTile, t('A'), t('T')], makeRng(1));
    const round = new Round(baseConfig(), deck, dict, bus);

    // wild 底层字母 Z,靠 idFor 按底层字母定位
    round.select(idFor(round, 'Z')); // 贡献 'C'
    round.select(idFor(round, 'A'));
    round.select(idFor(round, 'T'));

    expect(round.currentWord).toBe('CAT'); // 用了 asLetter,而非底层 'ZAT'
    expect(round.preview().legal).toBe(true); // CAT 在词典中 → wild 判词生效
    // wild 以 asLetter 参与合法词 → 正分(不硬编码具体分值,避免耦合计分公式)
    expect(round.preview().previewScore).toBeGreaterThan(0);
  });

  it('wild 牌未标 asLetter 时回退到底层 letter', () => {
    const bus = makeEventBus();
    const dict = buildDict();
    const wildNoAs: Tile = {
      id: 'WILD#2', letter: 'C', baseScore: 0, bonusScore: 0, mult: 1, enchants: ['wild'],
    };
    const deck = new Deck([wildNoAs, t('A'), t('T')], makeRng(1));
    const round = new Round(baseConfig(), deck, dict, bus);

    round.select(idFor(round, 'C'));
    round.select(idFor(round, 'A'));
    round.select(idFor(round, 'T'));
    expect(round.currentWord).toBe('CAT'); // 无 asLetter → 用底层 letter 'C'
  });
});
