import { describe, it, expect } from 'vitest';
import { Run, LEVELS, MONEY_CAP } from '@engine/run';
import { Round, type RoundConfig } from '@engine/round';
import { Deck, type Tile } from '@engine/tiles';
import { makeRng } from '@engine/rng';
import { BOSS_RULES, type BossRule } from '@engine/boss';
import { makeEventBus, type EventBus, type GameEvents } from '@engine/events';
import { loadDict, type Dict } from '@engine/dict';
import { encodeWords, filterWords, normalizeWords } from '@engine/dictCodec';

/**
 * "必胜"词池 —— 刻意设计为「对任意 Boss 规则都可赢」,从而与「seed 7 恰好抽到哪条 Boss」
 * 彻底解耦(见文件末尾 "Boss 规则鲁棒性" 守卫测试)。历史上本词池只用 E/I/L/N/S/T,能否
 * 通关依赖 rng.pick(BOSS_RULES) 恰好落在「良性」规则上,是脆弱耦合;现改为:
 *
 *  1. 字母表 = A/E/I/L/N/R/T(**不含 S**)——B1「词中不得含 S」因此自动满足(手牌拼不出含 S 的词)。
 *  2. 词池覆盖大量「≥5 且无重复字母」的真实英文词(latrine/retinal/inter/alien/train…),
 *     使 B3「词长 ≥5」、B6「字母不重复」在几乎任意手牌下都有可打的合法词(配合下方智能换牌)。
 *  3. 主牌库字母分很高(见 makeWinningMasterTiles),即使 B2「元音记 0」把 A/E/I 记 0,
 *     剩余辅音也足以在 3 次出词内越过终局 1000 目标(B7 短引线也覆盖)。
 *  4. B4「手牌 −3」「B5 换牌 −2」只削资源不限合法性,词池足够密,取胜无虞。
 *
 * 出词策略见 pickBestWord/winRound:每回合选「当前 Boss 下合法且预览分最高」的词;拼不出时
 * 智能换牌(保留每种字母各一张、只换重复张)以在有限换牌次数内快速凑齐字母。
 */
const WIN_WORDS = [
  // 7 字母、无重复(用尽 A/E/I/L/N/R/T)——凑齐全字母表时分数极高
  'latrine', 'ratline', 'reliant', 'retinal', 'trenail',
  // 6 字母、无重复
  'antler', 'rental', 'learnt', 'linter', 'entail', 'retain', 'retina', 'ratine', 'nailer',
  // 5 字母、无重复,覆盖 {A,E,I,L,N,R,T} 的多种 5-子集(B3 词长≥5 / B6 无重复 的关键)
  'inlet', 'inter', 'inert', 'niter', 'nitre', 'trine', 'liter', 'litre', 'tiler', 'liner',
  'alien', 'aline', 'anile', 'elain', 'liane', 'renal', 'learn', 'antre', 'later', 'alter',
  'alert', 'artel', 'ratel', 'taler', 'train', 'riant', 'intra', 'trail', 'trial', 'irate',
  'retia', 'tinea', 'tenia', 'entia', 'laten', 'leant',
  // 4 字母兜底(均不含 S,多数无重复)
  'line', 'lent', 'lite', 'tile', 'nite', 'lien', 'tine', 'rile', 'lire', 'tire', 'rite',
  'tirl', 'lint', 'rein', 'nirl', 'tern', 'rent', 'earl', 'real', 'lear', 'earn', 'near',
  'lane', 'lean', 'elan', 'anti', 'rani', 'rain', 'lair', 'liar', 'lira', 'aril', 'tale',
  'teal', 'rale', 'aine', 'tain', 'rant', 'tarn',
  // 3 字母兜底(均不含 S)
  'lie', 'lit', 'nit', 'ten', 'let', 'net', 'tie', 'tin', 'nil', 'ail', 'air', 'ale', 'ant',
  'are', 'art', 'ate', 'ear', 'eat', 'era', 'ire', 'rat', 'tar', 'tea', 'til', 'rin', 'ain',
  'ane', 'lar', 'ret', 'ait', 'ani', 'nae', 'tan', 'nat', 'eta', 'tae', 'ler', 'lin',
];

/**
 * 供"输一关"场景使用的低分 3 字母词(baseScore=1 时长度倍率恒 ×1,总分远低于任何关卡目标)。
 * 全部只用 A/C/R/T 四个字母拼成,配合下面高字母数的必输主牌库,保证手牌里几乎总能凑出其中之一。
 */
const LOSE_WORDS = ['cat', 'act', 'tar', 'car', 'art', 'arc'];

const FIXTURE_WORDS = normalizeWords(
  filterWords([
    ...WIN_WORDS, ...LOSE_WORDS, 'bat', 'rat',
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
 * "必胜"主牌库:字母表 A/E/I/L/N/R/T(**不含 S**,配合 WIN_WORDS 使 B1「禁 S」自动满足),
 * 分布大致均衡(避免出现「全元音」或「辅音过少」的极端手牌——前者拼不出任何词,后者在 B3
 * 词长≥5 下凑不齐辅音),baseScore=200(测试无需真实 Scrabble 分,只需在 B2「元音记 0」把
 * A/E/I 记 0 后,剩余辅音仍足以在 4 次出词内越过终局 1000 目标——大量余量以吸收未来数值调整)。
 */
const WIN_MASTER_BASE_SCORE = 200;
const WIN_MASTER_LETTER_COUNTS: Record<string, number> = {
  A: 40, E: 44, I: 40, L: 40, N: 40, R: 40, T: 40,
};
function makeWinningMasterTiles(): Tile[] {
  const tiles: Tile[] = [];
  let n = 0;
  for (const [letter, count] of Object.entries(WIN_MASTER_LETTER_COUNTS)) {
    for (let i = 0; i < count; i++) {
      n += 1;
      tiles.push({
        id: `${letter}#${n}`,
        letter,
        baseScore: WIN_MASTER_BASE_SCORE,
        bonusScore: 0,
        mult: 1,
        enchants: [],
      });
    }
  }
  return tiles;
}

/**
 * "必输"主牌库:只用 A/C/R/T 四个字母(各 30 张),baseScore=1,只够拼 LOSE_WORDS 里的
 * 3 字母词(长度倍率恒 ×1),4 次出词累计远低于最低关卡目标 60 分,用于覆盖"输一关"场景。
 * 字母种类少+数量足,保证任意 10 张手牌几乎总能凑出 LOSE_WORDS 中的某个词
 * (已用独立探针脚本对多组随机手牌验证过命中率为 100%)。
 */
function makeLosingMasterTiles(): Tile[] {
  const letters = ['A', 'C', 'R', 'T'];
  const tiles: Tile[] = [];
  let n = 0;
  for (const letter of letters) {
    for (let i = 0; i < 30; i++) {
      n += 1;
      tiles.push({ id: `${letter}#${n}`, letter, baseScore: 1, bonusScore: 0, mult: 1, enchants: [] });
    }
  }
  return tiles;
}

function collect<K extends keyof GameEvents>(bus: EventBus, event: K): GameEvents[K][] {
  const out: GameEvents[K][] = [];
  bus.on(event, (payload) => out.push(payload));
  return out;
}

/**
 * 可复现 seed:用它 + makeWinningMasterTiles() 打 safe 盲注即可稳定通关全部 8 关。
 *
 * 注意(去脆弱化,2026-07):本 seed 的"必胜"**不再依赖 Run 恰好抽到哪条 Boss 规则**。
 * 历史实现里,Boss 关(idx 2/5/7)通过 `Run.chooseBlind` 内的 `rng.pick(BOSS_RULES)` 抽规则,
 * seed=7 恰好抽到 [B2, B2, B5](三条对旧词池"良性"的规则);一旦 BOSS_RULES 顺序 / seed /
 * LEVELS / rng 派生方式变化,可能改抽到会限制合法性或手牌大小的规则(B1/B3/B4/B6),旧词池就
 * 会"当前手牌找不到可拼词"而崩。现已把 WIN_WORDS + 主牌库重构为**对全部 Boss 规则都可赢**
 * (见文件末尾 "Boss 规则鲁棒性" 守卫测试),因此该耦合被消除,seed 仅用于可复现性。
 */
const WINNING_SEED = 7;

function makeRunHarness(seed: number, masterTiles: Tile[] = makeWinningMasterTiles()) {
  const bus = makeEventBus();
  const dict = buildDict();
  const run = new Run(seed, masterTiles, dict, bus);
  return { run, bus, dict, masterTiles };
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

/**
 * 智能换牌:保留每种字母各一张,只换掉重复张——这样能在多次换牌间**累积字母覆盖**,
 * 远比整手全换更快凑齐 B3(词长≥5)所需的不同辅音。若手牌已无重复,则整手换(留着也无益)。
 */
function redrawIds(hand: readonly Tile[]): string[] {
  const seen = new Set<string>();
  const dupes: string[] = [];
  for (const t of hand) {
    if (seen.has(t.letter)) dupes.push(t.id);
    else seen.add(t.letter);
  }
  return dupes.length > 0 ? dupes : hand.map((t) => t.id);
}

/** 按 word 从 round.hand 里贪心 select 对应字母牌。调用前必须已确认 canSpell。 */
function selectWord(round: Round, word: string): void {
  const usedIds = new Set<string>();
  for (const letter of word.toUpperCase().split('')) {
    const tile = round.hand.find((t) => t.letter === letter && !usedIds.has(t.id));
    if (!tile) throw new Error(`selectWord: 手牌里找不到字母 ${letter}(word=${word})`);
    usedIds.add(tile.id);
    round.select(tile.id);
  }
}

/**
 * 从候选词池里挑「当前 Boss 下合法、且预览分最高」的词;找不到任何可打的合法词返回 null。
 * 用 round.preview() 判定合法性与得分,因此 boss.extraLegal / boss.tileScore 都被如实计入,
 * 无需在测试里复制 Boss 规则逻辑(既避免逻辑漂移,也让"最高分"在 B2 元音记 0 下仍最优)。
 */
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

/** select 出 word 并 play()。调用前必须已确认可拼且合法。 */
function playRoundWord(round: Round, word: string): void {
  selectWord(round, word);
  round.play();
}

/**
 * 用给定词池打到 round 结束:每回合选最高分合法词出;实在无合法词就智能换牌重试。
 * `iters` 只是防死循环的上限(出词 ≤maxPlays、换牌 ≤maxRedraws,正常远小于 30)。
 */
function playPoolUntilRoundEnds(run: Run, pool: string[], label: string): void {
  let iters = 0;
  while (run.status === 'playing') {
    iters += 1;
    if (iters > 30) throw new Error(`${label}: 迭代保护上限,seed/词池可能不足以覆盖当前关卡`);
    const round = run.round!;
    const word = pickBestWord(round, pool);
    if (!word) {
      if (round.redrawsLeft > 0) {
        round.redraw(redrawIds(round.hand));
        continue;
      }
      throw new Error(`${label}: 当前手牌在词池里找不到可打的合法词,且已无换牌次数`);
    }
    playRoundWord(round, word);
  }
}

/** 用 WIN_WORDS 出词直到打赢(预期 status='shop');任意 Boss 规则下都应稳定取胜。 */
function winRound(run: Run): void {
  playPoolUntilRoundEnds(run, WIN_WORDS, 'winRound');
  if (run.status !== 'shop') {
    throw new Error(`winRound: round 结束但 status=${run.status}(预期 'shop',即打赢)`);
  }
}

/** 用 LOSE_WORDS 低分词耗尽出词,预期分数不足以达标从而 lost。 */
function loseRound(run: Run): void {
  playPoolUntilRoundEnds(run, LOSE_WORDS, 'loseRound');
}

describe('初始状态', () => {
  it('status=blind,levelIndex=0,blindOptions 含 risky/safe/skip', () => {
    const { run } = makeRunHarness(WINNING_SEED);
    expect(run.status).toBe('blind');
    expect(run.levelIndex).toBe(0);
    expect(run.currentLevel).toEqual(LEVELS[0]);
    const kinds = run.blindOptions.map((o) => o.kind);
    expect(kinds).toEqual(['risky', 'safe', 'skip']);
    expect(run.money).toBe(0);
    expect(run.round).toBeNull();
  });

  it('发 onBlind 事件({levelIndex, options})', () => {
    const bus = makeEventBus();
    const blinds = collect(bus, 'onBlind');
    const dict = buildDict();
    new Run(999, makeWinningMasterTiles(), dict, bus);
    expect(blinds).toHaveLength(1);
    expect(blinds[0].levelIndex).toBe(0);
    expect(blinds[0].options.map((o) => o.kind)).toEqual(['risky', 'safe', 'skip']);
  });

  it('LEVELS 中 idx 2/5/7 为 Boss/终局关', () => {
    expect(LEVELS[2].kind).toBe('boss');
    expect(LEVELS[5].kind).toBe('boss');
    expect(LEVELS[7].kind).toBe('final');
  });
});

describe('经济护栏', () => {
  it('addMoney 在极端输入下钳制到 MONEY_CAP', () => {
    const { run } = makeRunHarness(WINNING_SEED);

    run.addMoney(MONEY_CAP);
    run.addMoney(MONEY_CAP);

    expect(run.money).toBe(MONEY_CAP);
  });
});

describe('chooseBlind', () => {
  it("safe → status='playing',round 非空,round 目标=baseTarget", () => {
    const { run, bus } = makeRunHarness(WINNING_SEED);
    const ends = collect(bus, 'onRoundEnd');
    run.chooseBlind('safe');
    expect(run.status).toBe('playing');
    expect(run.round).not.toBeNull();

    winRound(run);
    expect(ends).toHaveLength(1);
    expect(ends[0].target).toBe(LEVELS[0].baseTarget);
  });

  it('risky → 目标 = round(baseTarget × 1.3)', () => {
    const { run, bus } = makeRunHarness(WINNING_SEED);
    const ends = collect(bus, 'onRoundEnd');
    run.chooseBlind('risky');
    expect(run.status).toBe('playing');

    winRound(run);

    expect(ends).toHaveLength(1);
    const expectedTarget = Math.round(LEVELS[0].baseTarget * 1.3);
    expect(ends[0].target).toBe(expectedTarget);
  });

  it("skip → money+=3 且直接进入下一关 blind,不建 Round", () => {
    const { run } = makeRunHarness(WINNING_SEED);
    run.chooseBlind('skip');
    expect(run.money).toBe(3);
    expect(run.status).toBe('blind');
    expect(run.levelIndex).toBe(1);
    expect(run.round).toBeNull();
  });

  it('非 blind 状态下调用 chooseBlind 无效', () => {
    const { run } = makeRunHarness(WINNING_SEED);
    run.chooseBlind('safe');
    expect(run.status).toBe('playing');
    const roundBefore = run.round;
    run.chooseBlind('safe'); // 应被忽略
    expect(run.round).toBe(roundBefore);
  });
});

describe('打赢一关 → shop', () => {
  it("打赢 → status='shop',money 增加(clearReward + 余次奖励)", () => {
    const { run, bus } = makeRunHarness(WINNING_SEED);
    const shopEnters = collect(bus, 'onShopEnter');
    run.chooseBlind('safe');
    const round = run.round!;
    const maxPlays = round.playsLeft;

    winRound(run);

    expect(run.status).toBe('shop');
    const unusedPlays = round.playsLeft; // round 对象在 won 后仍可读,playsLeft 已定格
    const playsUsed = maxPlays - unusedPlays;
    expect(playsUsed).toBeGreaterThan(0);
    const expectedMoney = 4 /* safe clearReward [平衡] */ + unusedPlays * 1;
    expect(run.money).toBe(expectedMoney);
    expect(shopEnters).toHaveLength(1);
    expect(shopEnters[0].money).toBe(run.money);
    expect(shopEnters[0].level).toBe(0);
  });

  it('外部流程控制器在 onRoundEnd 中看到的 Run 已完成结算并进入 shop', () => {
    const { run, bus } = makeRunHarness(WINNING_SEED);
    let observed: { status: string; money: number; won: boolean } | null = null;

    // 模拟 RunScene:Run 构造之后才订阅 onRoundEnd,但回调里会立刻启动商店并读取 run.money。
    bus.on('onRoundEnd', (payload) => {
      observed = { status: run.status, money: run.money, won: payload.won };
    });

    run.chooseBlind('safe');
    winRound(run);

    expect(observed).toEqual({ status: 'shop', money: run.money, won: true });
    expect(observed!.money).toBeGreaterThan(0);
  });
});

describe('leaveShop', () => {
  it('推进到下一关 blind', () => {
    const { run } = makeRunHarness(WINNING_SEED);
    run.chooseBlind('safe');
    winRound(run);
    expect(run.status).toBe('shop');

    run.leaveShop();
    expect(run.status).toBe('blind');
    expect(run.levelIndex).toBe(1);
    expect(run.round).toBeNull();
  });

  it('非 shop 状态下调用无效', () => {
    const { run } = makeRunHarness(WINNING_SEED);
    expect(run.status).toBe('blind');
    run.leaveShop();
    expect(run.status).toBe('blind');
    expect(run.levelIndex).toBe(0);
  });

  it('最后一关(idx 7)shop 后 leaveShop → status=won,发 onRunEnd(won=true)', () => {
    const { run, bus } = makeRunHarness(WINNING_SEED);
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
});

describe('输一关', () => {
  it("Round 打到 lost(低分词耗尽出词次数,未达标)→ status='lost',发 onRunEnd(won=false)", () => {
    const { run, bus } = makeRunHarness(1, makeLosingMasterTiles());
    const runEnds = collect(bus, 'onRunEnd');

    run.chooseBlind('safe');
    loseRound(run);

    expect(run.status).toBe('lost');
    expect(runEnds).toHaveLength(1);
    expect(runEnds[0].won).toBe(false);
  });
});

describe('Boss 关 blindOptions 不含 skip', () => {
  it('idx 2(Boss)进入 blind 时 options 只有 risky/safe', () => {
    const { run } = makeRunHarness(WINNING_SEED);
    run.chooseBlind('skip'); // idx0 -> idx1
    expect(run.levelIndex).toBe(1);
    run.chooseBlind('skip'); // idx1 -> idx2
    expect(run.levelIndex).toBe(2);
    expect(run.currentLevel.kind).toBe('boss');
    const kinds = run.blindOptions.map((o) => o.kind);
    expect(kinds).toEqual(['risky', 'safe']);
    expect(kinds).not.toContain('skip');
  });

  it('idx 5、idx 7 同样不含 skip', () => {
    const { run } = makeRunHarness(WINNING_SEED);

    run.chooseBlind('skip'); // idx0 -> idx1
    run.chooseBlind('skip'); // idx1 -> idx2 (boss,不可 skip)
    expect(run.levelIndex).toBe(2);
    expect(run.blindOptions.map((o) => o.kind)).toEqual(['risky', 'safe']);

    run.chooseBlind('safe');
    winRound(run);
    expect(run.status).toBe('shop');
    run.leaveShop(); // idx3
    run.chooseBlind('skip'); // idx3 -> idx4
    run.chooseBlind('skip'); // idx4 -> idx5 (boss)
    expect(run.levelIndex).toBe(5);
    expect(run.blindOptions.map((o) => o.kind)).toEqual(['risky', 'safe']);

    run.chooseBlind('safe');
    winRound(run);
    run.leaveShop(); // idx6
    run.chooseBlind('skip'); // idx6 -> idx7 (final)
    expect(run.levelIndex).toBe(7);
    expect(run.currentLevel.kind).toBe('final');
    expect(run.blindOptions.map((o) => o.kind)).toEqual(['risky', 'safe']);
  });
});

describe('可复现性(同 seed)', () => {
  it('同 seed 两个 Run 的关卡目标与初始手牌一致', () => {
    const dict = buildDict();
    const busA = makeEventBus();
    const busB = makeEventBus();
    const masterA = makeWinningMasterTiles();
    const masterB = makeWinningMasterTiles();

    const runA = new Run(WINNING_SEED, masterA, dict, busA);
    const runB = new Run(WINNING_SEED, masterB, dict, busB);

    expect(runA.blindOptions).toEqual(runB.blindOptions);

    runA.chooseBlind('safe');
    runB.chooseBlind('safe');

    const handA = runA.round!.hand.map((t) => t.id);
    const handB = runB.round!.hand.map((t) => t.id);
    expect(handA).toEqual(handB);

    const endsA = collect(busA, 'onRoundEnd');
    const endsB = collect(busB, 'onRoundEnd');
    winRound(runA);
    winRound(runB);
    expect(endsA[0].target).toBe(endsB[0].target);
    expect(runA.money).toBe(runB.money);
  });

  it('不同 seed 初始手牌大概率不同(非强断言,仅回归探测)', () => {
    const dict = buildDict();
    const busA = makeEventBus();
    const busC = makeEventBus();
    const runA = new Run(WINNING_SEED, makeWinningMasterTiles(), dict, busA);
    const runC = new Run(555, makeWinningMasterTiles(), dict, busC);
    runA.chooseBlind('safe');
    runC.chooseBlind('safe');
    const handA = runA.round!.hand.map((t) => t.id);
    const handC = runC.round!.hand.map((t) => t.id);
    expect(handA).not.toEqual(handC);
  });
});

/**
 * ── Boss 规则鲁棒性守卫(去脆弱化回归) ────────────────────────────────────────────
 * Boss 关(LEVELS idx 2/5/7)的规则由 `Run.chooseBlind` 内 `rng.pick(BOSS_RULES)` 抽取。
 * 历史上本文件的"必胜"能否成立,依赖 seed 恰好抽到"良性"规则([B2,B2,B5]);BOSS_RULES 顺序 /
 * seed / LEVELS / rng 任一变化都可能改抽到 B1/B3/B4/B6 而让旧词池崩(见 WINNING_SEED 注释)。
 * 以下两条守卫把该耦合钉死:只要 WIN_WORDS + 主牌库对 6 条规则**都**可赢,则上面所有基于
 * winRound 的用例便与"抽到哪条 Boss"无关——可安全重排 BOSS_RULES / 换 seed。若哪天有人削词池
 * 或改主牌库导致某条规则不可赢,这里会带着具体 Boss id / 目标 / seed 大声失败,而不是让某个
 * seed-特定用例冒出难以定位的"手牌找不到可拼词"。
 */
describe('Boss 规则鲁棒性(必胜词池对任意 BossRule 可赢)', () => {
  /** 直接在 Round 层用指定 BossRule 建局并贪心必胜(绕开 Run 抽取,逐条精确覆盖 6 规则)。 */
  function standaloneRoundOutcome(
    dict: Dict,
    seed: number,
    boss: BossRule,
    target: number,
  ): 'won' | 'lost' | 'stuck' {
    const bus = makeEventBus();
    const config: RoundConfig = { targetScore: target, maxPlays: 4, maxRedraws: 3, handSize: 10 };
    const deck = new Deck(makeWinningMasterTiles(), makeRng(seed));
    const round = new Round(config, deck, dict, bus, [], new Set(), boss);
    let iters = 0;
    while (round.status === 'playing') {
      iters += 1;
      if (iters > 30) return 'stuck';
      const word = pickBestWord(round, WIN_WORDS);
      if (!word) {
        if (round.redrawsLeft > 0) {
          round.redraw(redrawIds(round.hand));
          continue;
        }
        return 'stuck';
      }
      playRoundWord(round, word);
    }
    return round.status === 'won' ? 'won' : 'lost';
  }

  it('全部 Boss 规则 × 各 Boss 关目标 × 多 seed 全部可赢', () => {
    const dict = buildDict();
    // 覆盖三档真实 Boss 关目标(含最苛刻的终局 1000,B2 元音记 0 下最吃紧)。
    const bossTargets = [LEVELS[2].baseTarget, LEVELS[5].baseTarget, LEVELS[7].baseTarget];
    const failures: string[] = [];
    for (const boss of BOSS_RULES) {
      for (const target of bossTargets) {
        for (let seed = 1; seed <= 40; seed++) {
          const outcome = standaloneRoundOutcome(dict, seed, boss, target);
          if (outcome !== 'won') {
            failures.push(`${boss.id}(${boss.name}) target=${target} seed=${seed} → ${outcome}`);
          }
        }
      }
    }
    expect(failures).toEqual([]);
  });

  it('多 seed 全程通关,且确实抽到过多条不同 Boss 规则', () => {
    const bossesSeen = new Set<string>();
    for (let seed = 1; seed <= 40; seed++) {
      const { run } = makeRunHarness(seed);
      const bossesInRun: string[] = [];
      for (let i = 0; i < LEVELS.length; i++) {
        run.chooseBlind('safe');
        if (run.currentBoss) {
          bossesSeen.add(run.currentBoss.id);
          bossesInRun.push(run.currentBoss.id);
        }
        winRound(run); // 任意抽到的 Boss 下都应打赢,否则 winRound 抛错
        expect(run.status).toBe('shop');
        run.leaveShop();
      }
      expect(run.status).toBe('won');
      for (let i = 1; i < bossesInRun.length; i++) {
        expect(bossesInRun[i]).not.toBe(bossesInRun[i - 1]);
      }
    }
    // 40 个 seed × 三个 Boss 关,应覆盖到多条不同规则——证明"全程通关"不是只在良性规则上侥幸成立。
    expect(bossesSeen.size).toBeGreaterThanOrEqual(3);
  });
});
