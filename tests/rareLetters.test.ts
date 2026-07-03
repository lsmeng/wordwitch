import { describe, it, expect } from 'vitest';
import { RARE_PASSIVES } from '@engine/rareLetters';
import { Round, type RoundConfig } from '@engine/round';
import { Deck, type Tile } from '@engine/tiles';
import { makeRng } from '@engine/rng';
import { makeEventBus } from '@engine/events';
import { loadDict, type Dict } from '@engine/dict';
import { encodeWords, filterWords, normalizeWords } from '@engine/dictCodec';

/**
 * 稀有字母被动(Q/Z/X/J,T16)单测:4 个被动的 onScore + Round 集成
 * (含 Q 的词得分高于无)。
 */
let tileSeq = 0;
function t(letter: string, baseScore = 1): Tile {
  tileSeq += 1;
  return { id: `${letter}#rl${tileSeq}`, letter, baseScore, bonusScore: 0, mult: 1, enchants: [] };
}

describe('RARE_PASSIVES.Q', () => {
  it('词含 "QU" → multTimes: 3', () => {
    const mod = RARE_PASSIVES.Q.onScore('QUIZ', [t('Q'), t('U'), t('I'), t('Z')]);
    expect(mod.multTimes).toBe(3);
  });

  it('词不含 "QU" → {}(无效果)', () => {
    const mod = RARE_PASSIVES.Q.onScore('QAT', [t('Q'), t('A'), t('T')]);
    expect(mod.multTimes).toBeUndefined();
    expect(mod.flatBonus).toBeUndefined();
    expect(mod.multAdd).toBeUndefined();
  });
});

describe('RARE_PASSIVES.Z', () => {
  it('每个 Z,flatBonus += 6(单个 Z)', () => {
    const mod = RARE_PASSIVES.Z.onScore('ZAG', [t('Z'), t('A'), t('G')]);
    expect(mod.flatBonus).toBe(6);
  });

  it('两个 Z → flatBonus += 12', () => {
    const mod = RARE_PASSIVES.Z.onScore('BUZZ', [t('B'), t('U'), t('Z'), t('Z')]);
    expect(mod.flatBonus).toBe(12);
  });

  it('不含 Z → {}', () => {
    const mod = RARE_PASSIVES.Z.onScore('CAT', [t('C'), t('A'), t('T')]);
    expect(mod.flatBonus).toBeUndefined();
  });
});

describe('RARE_PASSIVES.X', () => {
  it('含 X → multAdd: 1.5', () => {
    const mod = RARE_PASSIVES.X.onScore('FOX', [t('F'), t('O'), t('X')]);
    expect(mod.multAdd).toBe(1.5);
  });

  it('不含 X → {}', () => {
    const mod = RARE_PASSIVES.X.onScore('CAT', [t('C'), t('A'), t('T')]);
    expect(mod.multAdd).toBeUndefined();
  });
});

describe('RARE_PASSIVES.J', () => {
  it('含 J → flatBonus += 12', () => {
    const mod = RARE_PASSIVES.J.onScore('JAM', [t('J'), t('A'), t('M')]);
    expect(mod.flatBonus).toBe(12);
  });

  it('不含 J → {}', () => {
    const mod = RARE_PASSIVES.J.onScore('CAT', [t('C'), t('A'), t('T')]);
    expect(mod.flatBonus).toBeUndefined();
  });
});

// ---------------------------------------------------------------------------
// Round 集成:含 Q 的词得分高于无(通过 computeScore/preview 生效)
// ---------------------------------------------------------------------------

const FIXTURE_WORDS = normalizeWords(
  filterWords(['quiz', 'quiet', 'cat', 'dog', 'zag', 'buzz', 'fox', 'jam']),
);

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  return bytes.slice().buffer as ArrayBuffer;
}

function buildDict(): Dict {
  return loadDict(toArrayBuffer(encodeWords(FIXTURE_WORDS)));
}

function baseConfig(overrides: Partial<RoundConfig> = {}): RoundConfig {
  return {
    targetScore: 100000,
    maxPlays: 4,
    maxRedraws: 3,
    handSize: 10,
    ...overrides,
  };
}

/** 造一副含 Q/U/I/Z 足够张数的可控牌库,baseScore=1,便于手算。 */
function makeQuizTiles(): Tile[] {
  const letters = ['Q', 'U', 'I', 'Z'];
  const tiles: Tile[] = [];
  let n = 0;
  for (const letter of letters) {
    for (let i = 0; i < 3; i++) {
      n += 1;
      tiles.push({ id: `${letter}#${n}`, letter, baseScore: 1, bonusScore: 0, mult: 1, enchants: [] });
    }
  }
  return tiles;
}

function makeRoundWith(tiles: Tile[], seed = 1) {
  const bus = makeEventBus();
  const deck = new Deck(tiles, makeRng(seed));
  const dict = buildDict();
  const round = new Round(baseConfig(), deck, dict, bus);
  return { round, bus, deck };
}

function idFor(round: Round, letter: string, occurrence = 0): string {
  const matches = round.hand.filter((tile) => tile.letter === letter);
  const tile = matches[occurrence];
  if (!tile) throw new Error(`hand 中找不到字母 ${letter} 的第 ${occurrence} 张`);
  return tile.id;
}

describe('Round 集成:稀有字母被动接入 computeScore', () => {
  it('含 Q 的词(QUIZ,含 QU)得分高于不触发被动的等长词', () => {
    const { round } = makeRoundWith(makeQuizTiles());
    // 用手牌拼 QUIZ(必须能在手牌里找到 Q/U/I/Z 各一张)
    round.select(idFor(round, 'Q'));
    round.select(idFor(round, 'U'));
    round.select(idFor(round, 'I'));
    round.select(idFor(round, 'Z'));
    expect(round.currentWord).toBe('QUIZ');
    expect(round.isLegal()).toBe(true);

    const withQuizScore = round.preview().previewScore;

    // 手算:不触发任何稀有被动效果的等价基线(4 张 baseScore=1,长度倍率 1.5,streak=1.25)
    // chips=4, lengthMult(4)=1.5, streakMult(streak=1)=1.25 → round(4*1.5*1.25)=8(无 Q/Z 加成基线)
    const baselineNoPassives = Math.round(4 * 1.5 * 1.25);
    expect(withQuizScore).toBeGreaterThan(baselineNoPassives);

    // QUIZ 同时含 Q(QU→×3)和 Z(+6):
    // relicFlatBonus=6, relicMult=(0+1.5*0/* no X */ +0)*1*3(Q multTimes)... 用被动函数直接手算聚合值
    const qMod = round.play();
    expect(qMod).toBe(true);
    // chips = 4(tiles) + 6(Z flatBonus) = 10; relicMult = 1(base owned/silver=0) * 3(Q multTimes) = 3
    // lengthMult(4)=1.5, streakMult(1)=1.25 → round(10 * 3 * 1.5 * 1.25) = round(56.25) = 56
    expect(round.totalScore).toBe(Math.round((4 + 6) * 3 * 1.5 * 1.25));
  });

  it('不含任何稀有字母的词,得分等于无被动基线', () => {
    const letters = ['C', 'A', 'T', 'D', 'O', 'G'];
    const tiles: Tile[] = [];
    let n = 0;
    for (const letter of letters) {
      for (let i = 0; i < 3; i++) {
        n += 1;
        tiles.push({ id: `${letter}#${n}`, letter, baseScore: 1, bonusScore: 0, mult: 1, enchants: [] });
      }
    }
    const { round } = makeRoundWith(tiles, 3);
    round.select(idFor(round, 'C'));
    round.select(idFor(round, 'A'));
    round.select(idFor(round, 'T'));
    expect(round.currentWord).toBe('CAT');
    expect(round.isLegal()).toBe(true);

    const preview = round.preview();
    // chips=3, lengthMult(3)=1, streakMult(1)=1.25 → round(3*1*1.25) = 4(无任何稀有加成)
    expect(preview.previewScore).toBe(Math.round(3 * 1 * 1.25));
  });
});
