/**
 * 平衡模拟器(docs/sim.md 唯一规格来源,T20)。纯 node 脚本,零模型成本,可反复跑。
 *
 * 用词典前缀查询 DFS 做贪心找词 bot,驱动完整一局(走引擎真实 API:Run/Round/Shop/
 * scoreWord/relics),跑 N 局输出胜率/分数分布/卡关关卡,给 [平衡] 占位数值提供真实数据。
 *
 * 用法: npm run sim -- --runs 200 --seedBase 1
 */
import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

import type { Tile } from '../src/engine/tiles';
import { makeStartingDeck } from '../src/engine/tiles';
import type { Dict } from '../src/engine/dict';
import { loadDict } from '../src/engine/dict';
import { makeRng, hashSeed } from '../src/engine/rng';
import { makeEventBus } from '../src/engine/events';
import { Run, LEVELS } from '../src/engine/run';
import { Shop, RELIC_PRICE } from '../src/engine/shop';
import { scoreWord } from '../src/engine/scoring';
import { aggregateScoreMods } from '../src/engine/relics/index';
import type { ScoreContext, Relic } from '../src/engine/relics/types';
import { hasEnchant } from '../src/engine/enchants';
import type { Round } from '../src/engine/round';

// ---------------------------------------------------------------------------
// bestWordFromRack: 纯函数,DFS 在词典前缀空间里找手牌能拼出的高分词。
// ---------------------------------------------------------------------------

/** 评分函数:给定候选词与实际用到的牌(顺序即拼出顺序),返回真实得分。 */
export type ScoreFn = (word: string, tiles: Tile[]) => number;

export interface BestWordOptions {
  /** 最长搜索词长(含),控制 DFS 深度。默认 8(超过 8 长度倍率封顶,收益递减)。 */
  maxLen?: number;
  /** 同一候选词最多同时使用的 wild 牌数(DFS 分支控制)。默认 2。 */
  maxWildTiles?: number;
  /** 达到该数量的"合法词候选"命中后提前停止 DFS(性能兜底)。默认 4000。 */
  maxCandidates?: number;
}

const DEFAULT_MAX_LEN = 8;
const DEFAULT_MAX_WILD_TILES = 2;
const DEFAULT_MAX_CANDIDATES = 4000;
const MIN_WORD_LEN = 3; // 与 Round.isLegal 一致:少于 3 字母不合法。

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');

/** 单张牌在"同字母(或 wild)桶"内的静态价值,用于同字母/wild 多张时选代表牌(贪心近似)。 */
function tileStaticValue(t: Tile): number {
  return (t.baseScore + t.bonusScore) * t.mult;
}

/**
 * 在 dict 的前缀空间上 DFS,只沿着"手牌(含 wild)还能提供该字母"的分支深入
 * (用 dict.hasPrefix 剪枝),命中合法词就用 scoreFn 评估,记录目前最高分。
 *
 * 手牌多重集处理:非 wild 牌按 letter 分桶(桶内若有多张同字母,贪心选静态值最高的
 * 那张作为"代表牌"用于计分——多张同字母时哪张具体被消耗对最终词的分数几乎总是
 * 只看总和,近似不影响整体正确性,足够好而非全局最优,详见 docs/sim.md)。
 * wild 牌(hasEnchant 'wild')可代表任意字母,数量受 maxWildTiles 限制。
 */
export function bestWordFromRack(
  rack: readonly Tile[],
  dict: Dict,
  scoreFn: ScoreFn,
  options: BestWordOptions = {},
): { word: string; tiles: Tile[]; score: number } | null {
  const maxLen = Math.min(options.maxLen ?? DEFAULT_MAX_LEN, rack.length);
  const maxWildTiles = options.maxWildTiles ?? DEFAULT_MAX_WILD_TILES;
  const maxCandidates = options.maxCandidates ?? DEFAULT_MAX_CANDIDATES;

  if (maxLen < MIN_WORD_LEN) return null;

  // 非 wild 牌按字母分桶(桶内按静态价值降序,方便挑"下一张最佳代表牌")。
  const lettersBuckets = new Map<string, Tile[]>();
  const wildTiles: Tile[] = [];
  for (const t of rack) {
    if (hasEnchant(t, 'wild')) {
      wildTiles.push(t);
      continue;
    }
    const letter = t.letter.toUpperCase();
    const bucket = lettersBuckets.get(letter);
    if (bucket) bucket.push(t);
    else lettersBuckets.set(letter, [t]);
  }
  for (const bucket of lettersBuckets.values()) {
    bucket.sort((a, b) => tileStaticValue(b) - tileStaticValue(a));
  }
  wildTiles.sort((a, b) => tileStaticValue(b) - tileStaticValue(a));

  // 剩余可用张数(letter -> count),以及 wild 剩余数量,DFS 时递减/回溯。
  const remaining = new Map<string, number>();
  for (const [letter, bucket] of lettersBuckets) remaining.set(letter, bucket.length);
  let wildRemaining = Math.min(wildTiles.length, maxWildTiles);

  let best: { word: string; tiles: Tile[]; score: number } | null = null;
  let candidateCount = 0;
  // 下一张要消耗的桶内下标(letter -> 下一个可用 index),保证每次取"当前最佳未用"代表牌。
  const nextBucketIdx = new Map<string, number>();

  const usedTiles: Tile[] = [];

  function tryLetter(letter: string, prefix: string): void {
    if (candidateCount >= maxCandidates) return;
    const nextPrefix = prefix + letter;
    if (!dict.hasPrefix(nextPrefix.toLowerCase())) return;

    if (nextPrefix.length >= MIN_WORD_LEN && dict.isWord(nextPrefix.toLowerCase())) {
      candidateCount += 1;
      const word = nextPrefix;
      const tiles = usedTiles.slice();
      const score = scoreFn(word, tiles);
      if (!best || score > best.score) {
        best = { word, tiles, score };
      }
    }

    if (nextPrefix.length >= maxLen) return;
    dfs(nextPrefix);
  }

  function dfs(prefix: string): void {
    if (candidateCount >= maxCandidates) return;

    // 1) 先尝试手牌中实际持有的字母(真实牌,静态值最高的代表牌未用完时可用)。
    for (const [letter, count] of remaining) {
      if (count <= 0) continue;
      const bucket = lettersBuckets.get(letter)!;
      const idx = nextBucketIdx.get(letter) ?? 0;
      const tile = bucket[idx];

      remaining.set(letter, count - 1);
      nextBucketIdx.set(letter, idx + 1);
      usedTiles.push(tile);

      tryLetter(letter, prefix);

      usedTiles.pop();
      nextBucketIdx.set(letter, idx);
      remaining.set(letter, count);

      if (candidateCount >= maxCandidates) return;
    }

    // 2) 再尝试用 wild 牌代表任意字母(分支数受 wildRemaining 与字母表限制)。
    if (wildRemaining > 0) {
      const wildIdx = wildTiles.length - wildRemaining; // 下一张待用 wild(静态值降序)
      const wildTile = wildTiles[wildIdx];
      wildRemaining -= 1;
      for (const letter of ALPHABET) {
        const wildAsLetterTile: Tile = { ...wildTile, asLetter: letter };
        usedTiles.push(wildAsLetterTile);

        tryLetter(letter, prefix);

        usedTiles.pop();

        if (candidateCount >= maxCandidates) break;
      }
      wildRemaining += 1;
    }
  }

  dfs('');

  return best;
}

// ---------------------------------------------------------------------------
// Bot 策略:走引擎真实 API 驱动一局 Run。
// ---------------------------------------------------------------------------

/** 出词分数低于此阈值(且还有换牌次数)时,优先换牌而非打出(docs/sim.md Bot 策略)。 */
const PLAY_SCORE_THRESHOLD = 12;
/** 换牌时弃掉手牌中静态值最低的 K 张。 */
const REDRAW_COUNT = 4;
/** 商店:钱少于此不买遗物(留余量应付换牌/下一关)。 */
const SHOP_MIN_MONEY_TO_BUY = RELIC_PRICE;
/** 商店:reroll 最多尝试次数(适度,不无限刷)。 */
const SHOP_MAX_REROLLS = 1;

/** 组装真实计分函数:scoreWord + owned 遗物聚合(+ boss tileScore,若存在),口径与 Round.computeScore 一致。 */
function makeRealScoreFn(run: Run, dict: Dict): ScoreFn {
  return (word: string, tiles: Tile[]): number => {
    if (word.length < MIN_WORD_LEN || !dict.isWord(word.toLowerCase())) return -Infinity;
    const boss = run.currentBoss;
    if (boss?.extraLegal && !boss.extraLegal(word)) return -Infinity;

    const ctx: ScoreContext = {
      word,
      tiles,
      playedWordsThisRun: run.playedWordsThisRun,
      playedWordsThisRound: [], // bot 近似:不追踪本关内已出词的连击清零(足够好,详见报告说明)
    };
    const mods = aggregateScoreMods(run.owned as Relic[], ctx);

    const scoredTiles = boss?.tileScore
      ? tiles.map((t) => {
          const override = boss.tileScore!(t);
          return override === null ? t : { ...t, baseScore: override };
        })
      : tiles;

    return scoreWord({
      tiles: scoredTiles,
      streakLevel: 0, // 近似:bot 找词阶段不预测连击等级(实际 play 时由 Round 内部正确结算)
      relicFlatBonus: mods.relicFlatBonus,
      relicMult: mods.relicMult,
    });
  };
}

/** 选牌槽:按 word 里每个字母,从 hand 里找一张未用的对应牌(wild 牌可代表任意字母)。 */
function selectWordOnRound(round: Round, word: string): boolean {
  const usedIds = new Set<string>();
  for (const letter of word.split('')) {
    const tile = round.hand.find(
      (t) =>
        !usedIds.has(t.id) &&
        (t.letter.toUpperCase() === letter || hasEnchant(t, 'wild')),
    );
    if (!tile) return false;
    usedIds.add(tile.id);
    round.select(tile.id);
    if (hasEnchant(tile, 'wild') && tile.letter.toUpperCase() !== letter) {
      // setWildLetter 由 enchants.ts 提供,但此处只需保证 currentWord 拼出目标 letter;
      // Round.select 不接受额外参数,故通过引擎导出的 setWildLetter 直接改 slot 里的 tile。
      const slotTile = round.slot.find((t) => t.id === tile.id);
      if (slotTile) slotTile.asLetter = letter;
    }
  }
  return true;
}

/** 一回合的出词/换牌决策;返回 true 表示本回合有动作(play 或 redraw 成功执行)。 */
function botTakeTurn(round: Round, dict: Dict, scoreFn: ScoreFn, stats: SimStats): boolean {
  const best = bestWordFromRack(round.hand, dict, scoreFn);

  const shouldRedraw =
    (!best || best.score < PLAY_SCORE_THRESHOLD) && round.redrawsLeft > 0;

  if (shouldRedraw) {
    const sorted = [...round.hand].sort((a, b) => tileStaticValue(a) - tileStaticValue(b));
    const toDiscard = sorted.slice(0, Math.min(REDRAW_COUNT, sorted.length)).map((t) => t.id);
    return round.redraw(toDiscard);
  }

  if (!best) return false; // 找不到词且无法换牌:本回合无动作(会耗尽出词次数直至 lost)

  const ok = selectWordOnRound(round, best.word);
  if (!ok) {
    round.clearSlot();
    return false;
  }
  const played = round.play();
  if (played) {
    stats.wordLengths.push(best.word.length);
    if (best.word.length > stats.longestWordLen) {
      stats.longestWordLen = best.word.length;
      stats.longestWord = best.word;
    }
  } else {
    round.clearSlot();
  }
  return played;
}

/** 商店策略:钱够就买 offering 里的第一个遗物(近似"随机一个"),适度 reroll,然后离店。 */
function botShop(run: Run, rng: ReturnType<typeof makeRng>, stats: SimStats): void {
  const shop = new Shop(run, rng);
  let rerolls = 0;

  while (run.money >= SHOP_MIN_MONEY_TO_BUY && shop.offering.relics.length === 0 && rerolls < SHOP_MAX_REROLLS) {
    if (!shop.reroll()) break;
    rerolls += 1;
  }

  if (run.money >= SHOP_MIN_MONEY_TO_BUY && shop.offering.relics.length > 0) {
    const target = shop.offering.relics[0];
    if (shop.buyRelic(target.id)) {
      stats.relicsBought += 1;
    }
  }

  // 适度 reroll:钱有富余(留够一次买遗物的钱之外还有余量)时再刷一次试试运气。
  if (run.money >= SHOP_MIN_MONEY_TO_BUY + shop.offering.rerollCost && rerolls < SHOP_MAX_REROLLS) {
    if (shop.reroll()) {
      rerolls += 1;
      if (run.money >= SHOP_MIN_MONEY_TO_BUY && shop.offering.relics.length > 0) {
        const target = shop.offering.relics[0];
        if (shop.buyRelic(target.id)) stats.relicsBought += 1;
      }
    }
  }

  run.leaveShop();
}

// ---------------------------------------------------------------------------
// 单局驱动 + 统计
// ---------------------------------------------------------------------------

export interface SimStats {
  seed: number;
  won: boolean;
  reachedLevelIdx: number; // 最终所在关卡 idx(卡关时即倒下的那一关)
  levelScores: { idx: number; achieved: number; target: number }[]; // 每关达成分/目标分(仅走过的关)
  finalMoney: number;
  relicsBought: number;
  wordLengths: number[];
  longestWord: string;
  longestWordLen: number;
}

/** 跑完整一局(seed 驱动),返回统计。盲注策略固定 safe(docs/sim.md:默认 safe)。 */
function simulateOneRun(seed: number, blindKind: 'safe' | 'risky' = 'safe'): SimStats {
  const bus = makeEventBus();
  const dict = getDict();
  const masterTiles = makeStartingDeck();
  const run = new Run(seed, masterTiles, dict, bus);
  const shopRng = makeRng(hashSeed(`shop:${seed}`));

  const stats: SimStats = {
    seed,
    won: false,
    reachedLevelIdx: 0,
    levelScores: [],
    finalMoney: 0,
    relicsBought: 0,
    wordLengths: [],
    longestWord: '',
    longestWordLen: 0,
  };

  // onRoundEnd 携带 {won, totalScore, target} —— 用真实事件捕获每关达成分/目标分,
  // 比事后反推 targetMult 更可靠(不需重算 baseTarget × mult)。
  bus.on('onRoundEnd', (payload) => {
    stats.levelScores.push({
      idx: run.levelIndex,
      achieved: payload.totalScore,
      target: payload.target,
    });
  });

  const scoreFn = makeRealScoreFn(run, dict);

  // 安全阀:避免任何未预见的死循环拖垮整批模拟(理论上 maxPlays 有限,回合数有界)。
  const GUARD_MAX_TURNS = 4 * LEVELS.length + 50;
  let turnGuard = 0;
  let stuck = false;

  while (run.status !== 'won' && run.status !== 'lost' && !stuck) {
    if (run.status === 'blind') {
      const options = run.blindOptions;
      const kind = options.some((o) => o.kind === blindKind) ? blindKind : 'safe';
      run.chooseBlind(kind);
      continue;
    }

    if (run.status === 'playing') {
      const round = run.round;
      if (!round) break; // 不可达,防御性退出
      stats.reachedLevelIdx = run.levelIndex;

      turnGuard += 1;
      if (turnGuard > GUARD_MAX_TURNS) {
        stuck = true; // 防御性熔断,理论上不会触发
        break;
      }

      const acted = botTakeTurn(round, dict, scoreFn, stats);
      if (!acted && round.status === 'playing') {
        // 既不能出词也不能换牌(无候选词且换牌次数已耗尽):判定本关卡死,
        // 按落败处理,跳出整局循环(不强行硬凑一个不合法 play)。
        stuck = true;
        break;
      }
      continue;
    }

    if (run.status === 'shop') {
      botShop(run, shopRng, stats);
      continue;
    }
  }

  stats.won = run.status === 'won';
  stats.finalMoney = run.money;
  return stats;
}

// ---------------------------------------------------------------------------
// dict 加载(node fs,缺失则报错提示 build-dict)
// ---------------------------------------------------------------------------

let cachedDict: Dict | null = null;

function getDict(): Dict {
  if (cachedDict) return cachedDict;
  const here = dirname(fileURLToPath(import.meta.url));
  const dictPath = resolve(here, '../public/assets/dict.bin');
  let buf: Buffer;
  try {
    buf = readFileSync(dictPath);
  } catch {
    throw new Error(
      `找不到词典文件: ${dictPath}\n请先运行 "npm run build-dict" 生成 public/assets/dict.bin`,
    );
  }
  const arrayBuffer = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) as ArrayBuffer;
  cachedDict = loadDict(arrayBuffer);
  return cachedDict;
}

// ---------------------------------------------------------------------------
// CLI 入口 + 汇总统计
// ---------------------------------------------------------------------------

function parseArgs(argv: string[]): { runs: number; seedBase: number } {
  let runs = 1000;
  let seedBase = 1;
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--runs' && argv[i + 1]) {
      runs = parseInt(argv[i + 1], 10);
      i += 1;
    } else if (argv[i] === '--seedBase' && argv[i + 1]) {
      seedBase = parseInt(argv[i + 1], 10);
      i += 1;
    }
  }
  return { runs, seedBase };
}

function median(nums: number[]): number {
  if (nums.length === 0) return NaN;
  const sorted = [...nums].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
}

function mean(nums: number[]): number {
  if (nums.length === 0) return NaN;
  return nums.reduce((a, b) => a + b, 0) / nums.length;
}

function main(): void {
  const { runs, seedBase } = parseArgs(process.argv.slice(2));
  getDict(); // 提前触发,若缺失立刻报错退出(带清晰提示)

  const allStats: SimStats[] = [];
  const start = Date.now();
  for (let i = 0; i < runs; i++) {
    const seed = hashSeed(`sim:${seedBase}:${i}`);
    allStats.push(simulateOneRun(seed));
  }
  const elapsedMs = Date.now() - start;

  printReport(allStats, runs, elapsedMs);
}

function printReport(allStats: SimStats[], runs: number, elapsedMs: number): void {
  const wins = allStats.filter((s) => s.won).length;
  const winRate = wins / runs;

  console.log('='.repeat(60));
  console.log(`Wordwitch 平衡模拟器 — ${runs} 局 (耗时 ${elapsedMs}ms)`);
  console.log('='.repeat(60));
  console.log(`总胜率: ${(winRate * 100).toFixed(1)}% (${wins}/${runs})`);
  console.log('');

  // 逐关到达率 + 卡关分布(卡关 = 在该关 lost 的局数)
  console.log('-- 逐关到达率 / 卡关分布 --');
  const reachedCount = new Array(LEVELS.length).fill(0);
  const stuckCount = new Array(LEVELS.length).fill(0);
  for (const s of allStats) {
    for (let idx = 0; idx <= s.reachedLevelIdx; idx++) reachedCount[idx] += 1;
    if (!s.won) stuckCount[s.reachedLevelIdx] += 1;
  }
  for (let idx = 0; idx < LEVELS.length; idx++) {
    const level = LEVELS[idx];
    const reachRate = (reachedCount[idx] / runs) * 100;
    const stuckRate = (stuckCount[idx] / runs) * 100;
    console.log(
      `  第${idx + 1}关 [${level.name}] 到达率 ${reachRate.toFixed(1)}%  卡关率 ${stuckRate.toFixed(1)}%`,
    );
  }
  console.log('');

  // 分数分布:每关达成分/目标分中位数
  console.log('-- 每关达成分/目标分 比值(中位数) --');
  const ratiosPerLevel: number[][] = LEVELS.map(() => []);
  for (const s of allStats) {
    for (const ls of s.levelScores) {
      if (ls.target > 0) ratiosPerLevel[ls.idx].push(ls.achieved / ls.target);
    }
  }
  const levelRatioMedians: number[] = [];
  for (let idx = 0; idx < LEVELS.length; idx++) {
    const m = median(ratiosPerLevel[idx]);
    levelRatioMedians.push(m);
    console.log(
      `  第${idx + 1}关 [${LEVELS[idx].name}] 达成/目标 中位数 ${Number.isNaN(m) ? 'N/A' : m.toFixed(2)}  (样本 ${ratiosPerLevel[idx].length})`,
    );
  }
  console.log('');

  // 经济/成长
  const avgMoney = mean(allStats.map((s) => s.finalMoney));
  const avgRelics = mean(allStats.map((s) => s.relicsBought));
  console.log('-- 经济 / 成长 --');
  console.log(`  平均最终金钱: ${avgMoney.toFixed(1)}`);
  console.log(`  平均买入遗物数: ${avgRelics.toFixed(2)}`);
  console.log('');

  // 词长
  const allWordLens = allStats.flatMap((s) => s.wordLengths);
  const longest = allStats.reduce(
    (acc, s) => (s.longestWordLen > acc.len ? { len: s.longestWordLen, word: s.longestWord } : acc),
    { len: 0, word: '' },
  );
  console.log('-- 出词词汇 --');
  console.log(`  平均出词长度: ${mean(allWordLens).toFixed(2)}`);
  console.log(`  最长打出词: "${longest.word}" (${longest.len} 字母)`);
  console.log('');

  // 结论区:偏难/偏易关卡
  console.log('-- 结论:平衡提示 --');
  const HARD_THRESHOLD = 0.85; // 达成/目标中位数明显低于 1 → 偏难
  const EASY_THRESHOLD = 1.4; // 明显高于 1 → 偏易
  let anyFlag = false;
  for (let idx = 0; idx < LEVELS.length; idx++) {
    const m = levelRatioMedians[idx];
    if (Number.isNaN(m)) continue;
    if (m < HARD_THRESHOLD) {
      console.log(`  第${idx + 1}关 [${LEVELS[idx].name}] 达成/目标中位数 ${m.toFixed(2)},偏难。`);
      anyFlag = true;
    } else if (m > EASY_THRESHOLD) {
      console.log(`  第${idx + 1}关 [${LEVELS[idx].name}] 达成/目标中位数 ${m.toFixed(2)},偏易。`);
      anyFlag = true;
    }
  }
  const highStuckIdx = stuckCount.indexOf(Math.max(...stuckCount));
  if (stuckCount[highStuckIdx] > 0) {
    console.log(
      `  最常见卡关点: 第${highStuckIdx + 1}关 [${LEVELS[highStuckIdx].name}](${stuckCount[highStuckIdx]} 局,占落败局的 ${((stuckCount[highStuckIdx] / Math.max(1, runs - wins)) * 100).toFixed(1)}%)。`,
    );
    anyFlag = true;
  }
  if (!anyFlag) {
    console.log('  未发现明显偏难/偏易关卡(均在合理范围内)。');
  }
  console.log('='.repeat(60));
}

// 仅在直接执行本文件时跑主流程(而非被 tests/sim.test.ts 当作模块 import 复用
// bestWordFromRack 时也触发一次完整模拟——用 argv[1] 与本文件路径比对判定"是否为入口")。
const isMainModule = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMainModule) {
  main();
}
