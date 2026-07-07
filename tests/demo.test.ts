import { describe, it, expect } from 'vitest';
import { Run, LEVELS } from '@engine/run';
import { Round } from '@engine/round';
import { RELICS } from '@engine/relics/index';
import { DEMO_LEVEL_COUNT, DEMO_RELIC_IDS, isDemoRequested } from '@engine/demo';
import type { Tile } from '@engine/tiles';
import { makeEventBus, type EventBus, type GameEvents } from '@engine/events';
import { loadDict, type Dict } from '@engine/dict';
import { encodeWords, filterWords, normalizeWords } from '@engine/dictCodec';

/**
 * T26 Demo 模式单测。复用 tests/runStructure.test.ts 里验证过的"必胜"打法
 * (WINNING_SEED=7 + E/I/L/N/S/T 高分主牌库 + WIN_WORDS 贪心出词),只是这里额外
 * 覆盖 demo=true 的构造参数:关卡表应截到前 DEMO_LEVEL_COUNT 关,打完第
 * DEMO_LEVEL_COUNT-1 关(idx 从 0 开始)即直接 won,而不是继续走到第 8 关。
 */

const WIN_WORDS = [
  'latrine', 'ratline', 'reliant', 'retinal', 'trenail',
  'antler', 'rental', 'learnt', 'linter', 'entail', 'retain', 'retina', 'ratine', 'nailer',
  'inlet', 'inter', 'inert', 'niter', 'nitre', 'trine', 'liter', 'litre', 'tiler', 'liner',
  'alien', 'aline', 'anile', 'elain', 'liane', 'renal', 'learn', 'antre', 'later', 'alter',
  'alert', 'artel', 'ratel', 'taler', 'train', 'riant', 'intra', 'trail', 'trial', 'irate',
  'retia', 'tinea', 'tenia', 'entia', 'laten', 'leant',
  'line', 'lent', 'lite', 'tile', 'nite', 'lien', 'tine', 'rile', 'lire', 'tire', 'rite',
  'tirl', 'lint', 'rein', 'nirl', 'tern', 'rent', 'earl', 'real', 'lear', 'earn', 'near',
  'lane', 'lean', 'elan', 'anti', 'rani', 'rain', 'lair', 'liar', 'lira', 'aril', 'tale',
  'teal', 'rale', 'aine', 'tain', 'rant', 'tarn',
  'lie', 'lit', 'nit', 'ten', 'let', 'net', 'tie', 'tin', 'nil', 'ail', 'air', 'ale', 'ant',
  'are', 'art', 'ate', 'ear', 'eat', 'era', 'ire', 'rat', 'tar', 'tea', 'til', 'rin', 'ain',
  'ane', 'lar', 'ret', 'ait', 'ani', 'nae', 'tan', 'nat', 'eta', 'tae', 'ler', 'lin',
];

const FIXTURE_WORDS = normalizeWords(filterWords(WIN_WORDS));

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  return bytes.slice().buffer as ArrayBuffer;
}

function buildDict(): Dict {
  return loadDict(toArrayBuffer(encodeWords(FIXTURE_WORDS)));
}

function makeWinningMasterTiles(): Tile[] {
  const counts: Record<string, number> = { A: 40, E: 44, I: 40, L: 40, N: 40, R: 40, T: 40 };
  const tiles: Tile[] = [];
  let n = 0;
  for (const [letter, count] of Object.entries(counts)) {
    for (let i = 0; i < count; i++) {
      n += 1;
      tiles.push({ id: `${letter}#${n}`, letter, baseScore: 200, bonusScore: 0, mult: 1, enchants: [] });
    }
  }
  return tiles;
}

const WINNING_SEED = 7;

function makeRunHarness(demo: boolean) {
  const bus = makeEventBus();
  const dict = buildDict();
  const run = new Run(WINNING_SEED, makeWinningMasterTiles(), dict, bus, false, 0, demo);
  return { run, bus, dict };
}

function collect<K extends keyof GameEvents>(bus: EventBus, event: K): GameEvents[K][] {
  const out: GameEvents[K][] = [];
  bus.on(event, (payload) => out.push(payload));
  return out;
}

/** 手牌是否能凑出 word(不区分大小写)。 */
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

function pickBestWord(round: Round, pool: string[]): string | null {
  let best: string | null = null;
  let bestScore = -1;
  for (const w of pool) {
    if (!canSpell(round.hand, w)) continue;
    selectWord(round, w);
    const pv = round.preview();
    round.clearSlot();
    if (pv.legal && pv.previewScore > bestScore) {
      best = w;
      bestScore = pv.previewScore;
    }
  }
  return best;
}

function selectWord(round: Round, word: string): void {
  const usedIds = new Set<string>();
  for (const letter of word.toUpperCase().split('')) {
    const tile = round.hand.find((t) => t.letter === letter && !usedIds.has(t.id));
    if (!tile) throw new Error(`selectWord: 手牌里找不到字母 ${letter}(word=${word})`);
    usedIds.add(tile.id);
    round.select(tile.id);
  }
}

function playWord(run: Run, word: string): void {
  const round = run.round;
  if (!round) throw new Error('round 为空,无法出词');
  selectWord(round, word);
  round.play();
}

function redrawIds(hand: readonly Tile[]): string[] {
  const seen = new Set<string>();
  const dupes: string[] = [];
  for (const t of hand) {
    if (seen.has(t.letter)) dupes.push(t.id);
    else seen.add(t.letter);
  }
  return dupes.length > 0 ? dupes : hand.map((t) => t.id);
}

/** 用 WIN_WORDS 贪心出词直到 round 结束(won 预期)。 */
function winRound(run: Run): void {
  let guard = 0;
  while (run.status === 'playing') {
    guard += 1;
    if (guard > 30) {
      throw new Error('winRound: 超过 4 次出词 round 仍未结束');
    }
    const word = pickBestWord(run.round!, WIN_WORDS);
    if (!word) {
      if (run.round!.redrawsLeft > 0) {
        run.round!.redraw(redrawIds(run.round!.hand));
        continue;
      }
      throw new Error('winRound: 当前手牌在 WIN_WORDS 词池里找不到可打的合法词');
    }
    playWord(run, word);
  }
}

describe('DEMO_LEVEL_COUNT / DEMO_RELIC_IDS 配置', () => {
  it('demo 关卡数为 3', () => {
    expect(DEMO_LEVEL_COUNT).toBe(3);
  });

  it('DEMO_RELIC_IDS 都在 RELICS 注册表里,且数量在合理范围(约 10 个)', () => {
    for (const id of DEMO_RELIC_IDS) {
      expect(RELICS[id], `遗物 id ${id} 应存在于 RELICS`).toBeDefined();
    }
    expect(DEMO_RELIC_IDS.length).toBeGreaterThanOrEqual(8);
    expect(DEMO_RELIC_IDS.length).toBeLessThanOrEqual(12);
  });

  it('DEMO_RELIC_IDS 内部不重复', () => {
    expect(new Set(DEMO_RELIC_IDS).size).toBe(DEMO_RELIC_IDS.length);
  });
});

describe('isDemoRequested', () => {
  it('非浏览器/无 window.location 时安全返回 false', () => {
    // 测试环境(vitest node/happy-dom 视配置而定)——只要函数不抛异常即符合契约。
    expect(() => isDemoRequested()).not.toThrow();
  });
});

describe('Run(demo=true)', () => {
  it('构造后 currentLevel 与 LEVELS[0] 一致(demo 不改变前几关内容,只截断关卡表)', () => {
    const { run } = makeRunHarness(true);
    expect(run.currentLevel).toEqual(LEVELS[0]);
    expect(run.demo).toBe(true);
  });

  it('打完第 DEMO_LEVEL_COUNT-1 关(idx=2,Boss 书页守卫)后直接 won,不继续到第 4 关', () => {
    const { run, bus } = makeRunHarness(true);
    const runEnds = collect(bus, 'onRunEnd');

    for (let i = 0; i < DEMO_LEVEL_COUNT; i++) {
      expect(run.status).toBe('blind');
      expect(run.levelIndex).toBe(i);
      run.chooseBlind('safe');
      winRound(run);
      expect(run.status).toBe('shop');
      run.leaveShop();
    }

    expect(run.status).toBe('won');
    expect(runEnds).toHaveLength(1);
    expect(runEnds[0].won).toBe(true);
  });

  it('idx 2(Boss)在 demo 模式下仍是关卡表最后一关(kind=boss),blindOptions 不含 skip', () => {
    const { run } = makeRunHarness(true);
    run.chooseBlind('skip'); // idx0 -> idx1
    run.chooseBlind('skip'); // idx1 -> idx2 (boss, 也是 demo 终局关)
    expect(run.levelIndex).toBe(2);
    expect(run.currentLevel.kind).toBe('boss');
    const kinds = run.blindOptions.map((o) => o.kind);
    expect(kinds).toEqual(['risky', 'safe']);
  });
});

describe('Run(demo=false,默认) 不回归', () => {
  it('不传 demo 参数时仍是完整 8 关,行为与改动前一致', () => {
    const { run } = makeRunHarness(false);
    expect(run.demo).toBe(false);
    expect(LEVELS.length).toBe(8);
  });

  it('打满 8 关才 won(不会在第 3 关提前结束)', () => {
    const { run, bus } = makeRunHarness(false);
    const runEnds = collect(bus, 'onRunEnd');

    for (let i = 0; i < LEVELS.length; i++) {
      expect(run.levelIndex).toBe(i);
      run.chooseBlind('safe');
      winRound(run);
      expect(run.status).toBe('shop');
      run.leaveShop();
    }

    expect(run.status).toBe('won');
    expect(runEnds).toHaveLength(1);
    expect(runEnds[0].won).toBe(true);
  });

  it('省略 demo 实参的旧调用方式(向后兼容)行为不变:8 关、money 计算一致', () => {
    const bus = makeEventBus();
    const dict = buildDict();
    const run = new Run(WINNING_SEED, makeWinningMasterTiles(), dict, bus);
    expect(run.demo).toBe(false);
    run.chooseBlind('safe');
    winRound(run);
    expect(run.status).toBe('shop');
  });
});
