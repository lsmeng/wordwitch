/**
 * 整局 Run 状态机(docs/run-structure.md 唯一真源)。
 * 纯逻辑层:禁止 import 'phaser',禁止 Math.random()。所有随机性来自注入 seed 派生的 rng。
 *
 * 把 8 关串成一局:盲注三选一 → 打关(复用 Round)→ 结算金钱 → 商店 → 下一关。
 * 牌库(含附魔)跨关持续——每关用 new Deck(masterTiles, rng) 重洗同一副牌;
 * 附魔改动直接写在 Tile 对象上,天然跨关保留。
 */
import type { Tile } from './tiles';
import { Deck } from './tiles';
import type { Dict } from './dict';
import type { EventBus } from './events';
import { Round, type RoundConfig } from './round';
import { makeRng, makeRngFromState } from './rng';
import type { Relic } from './relics/types';
import { RELICS } from './relics/index';
import { BOSS_RULES, type BossRule } from './boss';
import { SAVE_VERSION, type SaveData } from './save';
import { SCROLLS, type ScrollUseResult } from './scroll';
import { tomeTargetMult } from './meta';
import { DEMO_LEVEL_COUNT } from './demo';
import { RARE_PASSIVES } from './rareLetters';

export interface LevelDef {
  idx: number;
  kind: 'normal' | 'boss' | 'final';
  baseTarget: number;
  name: string;
}

/** 关卡表(8 关),数值 [平衡]。 */
// [平衡 v3] 真人 playtest 反馈:贪心 bot(暴搜长词)是坏代理,真人用 3-4 字母词根本够不着门槛。
// 大幅下调、做平缓新手坡:L1 40 分用几个 4 字母词 + 连击就能过;后段随遗物成长再抬。
// (历史:v1 60→800;v2 据 bot 上调 85→1000 结果对真人过难;v3 回落并进一步压低前段。)
export const LEVELS: LevelDef[] = [
  { idx: 0, kind: 'normal', baseTarget: 40, name: '普通 章1' },
  { idx: 1, kind: 'normal', baseTarget: 65, name: '普通 章2' },
  { idx: 2, kind: 'boss', baseTarget: 95, name: 'Boss 书页守卫' },
  { idx: 3, kind: 'normal', baseTarget: 150, name: '普通 章3' },
  { idx: 4, kind: 'normal', baseTarget: 230, name: '普通 章4' },
  { idx: 5, kind: 'boss', baseTarget: 330, name: 'Boss 沉默图书馆员' },
  { idx: 6, kind: 'normal', baseTarget: 480, name: '普通 章5' },
  { idx: 7, kind: 'final', baseTarget: 680, name: '终局 Boss 活字印刷魔' },
];

export type BlindKind = 'risky' | 'safe' | 'skip';

export interface BlindOption {
  kind: BlindKind;
  targetMult: number;
  clearReward: number;
  skipReward: number;
}

/** 盲注选项数值 [平衡]。risky 1.3x/$6,safe 1.0x/$4,skip 立即 $3(Boss/final 关不提供)。 */
const RISKY: BlindOption = { kind: 'risky', targetMult: 1.3, clearReward: 6, skipReward: 3 };
const SAFE: BlindOption = { kind: 'safe', targetMult: 1.0, clearReward: 4, skipReward: 3 };
const SKIP: BlindOption = { kind: 'skip', targetMult: 1, clearReward: 0, skipReward: 3 };

/** Round 固定配置 [平衡]:handSize 10、maxPlays 4、maxRedraws 3。 */
const HAND_SIZE = 10;
const MAX_PLAYS = 4;
const MAX_REDRAWS = 3;

/** 每未用出词次 +$1 [平衡] 的奖励系数 */
const UNUSED_PLAY_BONUS = 1;

/** 卷轴库存容量上限(docs/scrolls.md 第四节),满则不能再获得。 */
export const SCROLL_CAP = 3;
/** 遗物槽容量上限。 */
export const RELIC_SLOT_CAP = 8;
/** 卖出遗物返还金额。 */
export const RELIC_SELL_VALUE = 3;
/** 金钱显式上限:防止极端事件/导入数据把 money 推过 JS 安全整数。 */
export const MONEY_CAP = Number.MAX_SAFE_INTEGER;

export type RunStatus = 'blind' | 'playing' | 'shop' | 'won' | 'lost';

function blindOptionsFor(level: LevelDef): BlindOption[] {
  if (level.kind === 'boss' || level.kind === 'final') {
    return [RISKY, SAFE];
  }
  return [RISKY, SAFE, SKIP];
}

/** 从整局 seed 与关卡 idx 派生该关的 rng 种子,保证同 seed 整局可复现。 */
function levelSeed(seed: number, levelIndex: number): number {
  // 简单混合:避免不同关卡种子线性相邻导致的洗牌相关性。
  return (seed ^ ((levelIndex + 1) * 0x9e3779b9)) >>> 0;
}

export class Run {
  private readonly seed: number;
  private readonly masterTiles: Tile[];
  private readonly dict: Dict;
  private readonly bus: EventBus;

  private statusValue: RunStatus = 'blind';
  private levelIndexValue = 0;
  private moneyValue = 0;
  private blindOptionsValue: readonly BlindOption[];
  private roundValue: Round | null = null;
  private pendingClearReward = 0;
  private readonly ownedValue: Relic[] = [];
  private readonly playedWordsThisRunValue = new Set<string>();
  private rng: ReturnType<typeof makeRng>;
  private currentBossValue: BossRule | null = null;
  private lastBossRuleId: string | null = null;
  // 卷轴库存(T16,docs/scrolls.md 第四节)。
  private readonly scrollsValue: string[] = [];
  private readonly tomeLevelValue: number;
  private readonly demoValue: boolean;
  private readonly levels: readonly LevelDef[];

  /**
   * @param skipInitialBlindEmit 内部专用(deserialize 用):跳过构造期的首个 onBlind
   * 派发,避免读档过程中先广播一次"第 0 关 blind"的瞬时假状态、再广播恢复后的真实
   * 状态。不影响既有公开用法——不传时行为与之前完全一致。
   * @param tomeLevel 卷册难度(T19,docs/meta.md 第二节):0=Tome I(默认,基础难度)、
   * 1=Tome II(目标 ×1.35)、2=Tome III(目标 ×1.7 且商店遗物/附魔价 +2)。不传时行为
   * 与之前完全一致(等价于 Tome I)。
   * @param demo Demo 模式(T26,src/engine/demo.ts 唯一真源):true 时关卡表截断为
   * 前 DEMO_LEVEL_COUNT 关(第 DEMO_LEVEL_COUNT-1 关即终局,过关直接 status='won')。
   * 不传时(默认 false)行为与改动前完全一致——8 关不变。商店遗物池的收窄由调用方
   * (RunScene 构造 Shop 时传 DEMO_RELIC_IDS 过滤后的池)负责,Run 自身不关心遗物池。
   */
  constructor(
    seed: number,
    masterTiles: Tile[],
    dict: Dict,
    bus: EventBus,
    skipInitialBlindEmit = false,
    tomeLevel = 0,
    demo = false,
  ) {
    this.seed = seed;
    this.masterTiles = masterTiles;
    this.dict = dict;
    this.bus = bus;
    this.rng = makeRng(seed);
    this.tomeLevelValue = tomeLevel;
    this.demoValue = demo;
    this.levels = demo ? LEVELS.slice(0, DEMO_LEVEL_COUNT) : LEVELS;
    this.bus.on('onRoundEnd', (payload) => {
      this.handleRoundEnd(payload.won);
    });
    this.bus.on('onScore', (payload) => {
      if (this.statusValue === 'playing') this.gainMoney(payload.goldEarned);
    });

    this.blindOptionsValue = blindOptionsFor(this.levels[this.levelIndexValue]);
    if (!skipInitialBlindEmit) {
      this.emitBlind();
    }
  }

  // ---- 只读快照 ----

  get status(): RunStatus {
    return this.statusValue;
  }

  get levelIndex(): number {
    return this.levelIndexValue;
  }

  get money(): number {
    return this.moneyValue;
  }

  get currentLevel(): LevelDef {
    return this.levels[this.levelIndexValue];
  }

  /** Demo 模式开关(T26),见构造函数注释。 */
  get demo(): boolean {
    return this.demoValue;
  }

  get blindOptions(): readonly BlindOption[] {
    return this.blindOptionsValue;
  }

  get round(): Round | null {
    return this.roundValue;
  }

  get owned(): readonly Relic[] {
    return this.ownedValue;
  }

  get deckTiles(): readonly Tile[] {
    return this.masterTiles;
  }

  get playedWordsThisRun(): Set<string> {
    return this.playedWordsThisRunValue;
  }

  get currentBoss(): BossRule | null {
    return this.currentBossValue;
  }

  get upcomingBossRule(): BossRule | null {
    const level = this.levels[this.levelIndexValue];
    if (level.kind !== 'boss' && level.kind !== 'final') return null;
    const candidates = BOSS_RULES.length > 1 && this.lastBossRuleId
      ? BOSS_RULES.filter((b) => b.id !== this.lastBossRuleId)
      : BOSS_RULES;
    return makeRngFromState(this.rng.state()).pick(candidates);
  }

  /** 当前持有的卷轴 id 列表(容量上限 SCROLL_CAP)。 */
  get scrolls(): readonly string[] {
    return this.scrollsValue;
  }

  /** 卷册难度(0=Tome I、1=Tome II、2=Tome III),见构造函数注释。 */
  get tomeLevel(): number {
    return this.tomeLevelValue;
  }

  /** 商店遗物/附魔加价(docs/meta.md 第二节):Tome III 时 +2,否则 0。 */
  get shopPriceBonus(): number {
    return this.tomeLevelValue >= 2 ? 2 : 0;
  }

  // ---- 经济操作 ----

  /** 钱够则扣返 true;不够返 false 不改变 money。 */
  spend(n: number): boolean {
    if (this.moneyValue < n) return false;
    this.moneyValue -= n;
    return true;
  }

  /** 增加金钱(非正数忽略),供角色/事件奖励使用。 */
  addMoney(n: number): void {
    if (n <= 0) return;
    this.gainMoney(n);
  }

  /** 加入 owned(按 id 去重,已持有则忽略)。 */
  addRelic(r: Relic): boolean {
    if (this.ownedValue.some((o) => o.id === r.id)) return false;
    if (this.ownedValue.length >= RELIC_SLOT_CAP) return false;
    this.ownedValue.push(r);
    this.bus.emit('onRelicOwned', { relicId: r.id });
    return true;
  }

  sellRelic(id: string): boolean {
    const idx = this.ownedValue.findIndex((r) => r.id === id);
    if (idx === -1) return false;
    this.ownedValue.splice(idx, 1);
    this.gainMoney(RELIC_SELL_VALUE);
    return true;
  }

  /** 把新字母牌加入跨关牌库(masterTiles),下一关起生效。 */
  addTileToDeck(tile: Tile): void {
    this.masterTiles.push(tile);
    const letter = tile.letter.toUpperCase();
    if (RARE_PASSIVES[letter]) this.bus.emit('onRareLetterGained', { letter });
  }

  removeLowestValueTile(): Tile | null {
    if (this.masterTiles.length === 0) return null;
    let bestIdx = 0;
    let bestValue = this.masterTiles[0].baseScore + this.masterTiles[0].bonusScore;
    for (let i = 1; i < this.masterTiles.length; i++) {
      const value = this.masterTiles[i].baseScore + this.masterTiles[i].bonusScore;
      if (value < bestValue) {
        bestIdx = i;
        bestValue = value;
      }
    }
    const [removed] = this.masterTiles.splice(bestIdx, 1);
    return removed ?? null;
  }

  // ---- 卷轴库存(T16,docs/scrolls.md 第四节) ----

  /** 加入卷轴库存(id);满容量(SCROLL_CAP)返回 false,不改变库存。 */
  addScroll(id: string): boolean {
    if (this.scrollsValue.length >= SCROLL_CAP) return false;
    this.scrollsValue.push(id);
    return true;
  }

  /**
   * 使用库存中的卷轴:仅在当前 Round 存在且 status==='playing' 时生效,调用
   * SCROLLS[id].use(round, targetTileId);ok 时从库存移除该卷轴、moneyGain 加进 money。
   * 非 playing 或库存中无该卷轴 → {ok:false}(不消耗)。
   */
  useScroll(id: string, targetTileId?: string): ScrollUseResult {
    const idx = this.scrollsValue.indexOf(id);
    if (idx === -1 || this.statusValue !== 'playing' || !this.roundValue) {
      return { ok: false };
    }
    const scroll = SCROLLS[id];
    if (!scroll) return { ok: false };

    const result = scroll.use(this.roundValue, targetTileId);
    if (result.ok) {
      this.scrollsValue.splice(idx, 1);
      if (result.moneyGain) this.gainMoney(result.moneyGain);
      this.bus.emit('onScrollUsed', { scrollId: id });
    }
    return result;
  }

  // ---- 状态转移 ----

  chooseBlind(kind: BlindKind): void {
    if (this.statusValue !== 'blind') return;
    const option = this.blindOptionsValue.find((o) => o.kind === kind);
    if (!option) return;

    if (kind === 'skip') {
      this.gainMoney(option.skipReward);
      this.advanceToNextLevelOrWin();
      return;
    }

    const level = this.levels[this.levelIndexValue];
    const targetScore = Math.round(
      level.baseTarget * option.targetMult * tomeTargetMult(this.tomeLevelValue),
    );
    const config: RoundConfig = {
      targetScore,
      maxPlays: MAX_PLAYS,
      maxRedraws: MAX_REDRAWS,
      handSize: HAND_SIZE,
    };

    this.currentBossValue = level.kind === 'boss' || level.kind === 'final'
      ? this.pickBossRule()
      : null;

    const rng = makeRng(levelSeed(this.seed, this.levelIndexValue));
    const deck = new Deck(this.masterTiles, rng);
    this.roundValue = new Round(
      config,
      deck,
      this.dict,
      this.bus,
      this.ownedValue,
      this.playedWordsThisRunValue,
      this.currentBossValue ?? undefined,
    );
    this.statusValue = 'playing';
    this.pendingClearReward = option.clearReward;
    if (this.currentBossValue) this.lastBossRuleId = this.currentBossValue.id;
  }

  leaveShop(): void {
    if (this.statusValue !== 'shop') return;
    this.advanceToNextLevelOrWin();
  }

  // ---- 内部 ----

  private handleRoundEnd(won: boolean): void {
    if (this.statusValue !== 'playing') return;

    if (won) {
      const round = this.roundValue;
      const unusedPlays = round ? round.playsLeft : 0;
      this.gainMoney(this.pendingClearReward + unusedPlays * UNUSED_PLAY_BONUS);
      this.statusValue = 'shop';
      this.bus.emit('onShopEnter', { money: this.moneyValue, level: this.levelIndexValue });
    } else {
      this.statusValue = 'lost';
      this.bus.emit('onRunEnd', { won: false });
    }
  }

  private advanceToNextLevelOrWin(): void {
    this.roundValue = null;
    if (this.levelIndexValue >= this.levels.length - 1) {
      this.statusValue = 'won';
      this.bus.emit('onRunEnd', { won: true });
      return;
    }
    this.levelIndexValue += 1;
    this.blindOptionsValue = blindOptionsFor(this.levels[this.levelIndexValue]);
    this.statusValue = 'blind';
    this.emitBlind();
  }

  private emitBlind(): void {
    this.bus.emit('onBlind', {
      levelIndex: this.levelIndexValue,
      options: this.blindOptionsValue as BlindOption[],
    });
  }

  private gainMoney(n: number): void {
    if (n <= 0) return;
    this.moneyValue = Math.min(MONEY_CAP, this.moneyValue + n);
  }

  private pickBossRule(): BossRule {
    const candidates = BOSS_RULES.length > 1 && this.lastBossRuleId
      ? BOSS_RULES.filter((b) => b.id !== this.lastBossRuleId)
      : BOSS_RULES;
    return this.rng.pick(candidates);
  }

  // ---- 存档/读档(docs/save.md T18) ----

  /** 序列化为纯数据快照(SaveData)。playing 中途保存时会带上 Round 快照用于精确恢复。 */
  serialize(): SaveData {
    return {
      version: SAVE_VERSION,
      seed: this.seed,
      levelIndex: this.levelIndexValue,
      status: this.statusValue,
      money: this.moneyValue,
      tomeLevel: this.tomeLevelValue,
      ownedRelicIds: this.ownedValue.map((r) => r.id),
      scrolls: [...this.scrollsValue],
      playedWordsThisRun: [...this.playedWordsThisRunValue],
      masterTiles: this.masterTiles,
      bossId: this.currentBossValue?.id ?? null,
      rngState: this.rng.state(),
      pendingClearReward: this.pendingClearReward,
      round: this.statusValue === 'playing' ? this.roundValue?.serialize() : undefined,
    };
  }

  /**
   * 从 SaveData 重建 Run。
   *
   * 旧存档若 data.status==='playing' 且没有 round 快照,仍按原 MVP 策略降级为 blind;
   * 新存档带 round 快照时恢复 hand/slot/弃牌堆/剩余次数/连击/卷轴 pending buff 等 mid-round 状态。
   */
  static deserialize(data: SaveData, dict: Dict, bus: EventBus): Run {
    const run = new Run(data.seed, data.masterTiles, dict, bus, true, data.tomeLevel ?? 0);

    run.levelIndexValue = data.levelIndex;
    run.moneyValue = Math.min(MONEY_CAP, Math.max(0, data.money));

    run.ownedValue.length = 0;
    for (const id of data.ownedRelicIds) {
      const relic = RELICS[id];
      if (relic) run.ownedValue.push(relic);
    }

    run.scrollsValue.length = 0;
    for (const id of data.scrolls ?? []) {
      if (SCROLLS[id] && run.scrollsValue.length < SCROLL_CAP) run.scrollsValue.push(id);
    }

    run.playedWordsThisRunValue.clear();
    for (const w of data.playedWordsThisRun) run.playedWordsThisRunValue.add(w);

    run.currentBossValue = data.bossId ? BOSS_RULES.find((b) => b.id === data.bossId) ?? null : null;

    run.rng = makeRngFromState(data.rngState);

    // playing 且无 round 快照 → 降级为 blind,重选盲注重打该关(旧 v1 存档兼容)。
    const restoredStatus: RunStatus = data.status === 'playing' && !data.round ? 'blind' : data.status;
    run.statusValue = restoredStatus;
    run.pendingClearReward = data.pendingClearReward ?? 0;
    run.roundValue = restoredStatus === 'playing' && data.round
      ? Round.deserialize(
        data.round,
        dict,
        bus,
        run.ownedValue,
        run.playedWordsThisRunValue,
        run.currentBossValue ?? undefined,
      )
      : null;
    run.blindOptionsValue = blindOptionsFor(run.levels[run.levelIndexValue]);

    if (restoredStatus === 'blind') {
      run.emitBlind();
    }

    return run;
  }
}
