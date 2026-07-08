/**
 * 单关循环状态机(docs/round.md 唯一真源)。
 * 纯逻辑层:禁止 import 'phaser',禁止 Math.random()。所有随机性来自构造时注入的 Deck
 * (Deck 内部持有 rng);round.ts 自身不产生随机。
 */
import type { Tile } from './tiles';
import { Deck } from './tiles';
import type { Dict } from './dict';
import type { EventBus } from './events';
import type { RoundSnapshot } from './save';
import { scoreWordBreakdown, type ScoreBreakdown } from './scoring';
import { applyEnchant, hasEnchant, type EnchantId } from './enchants';
import { aggregateScoreMods } from './relics/index';
import type { Relic, ScoreContext } from './relics/types';
import type { BossRule } from './boss';
import { RARE_PASSIVES } from './rareLetters';
import { findPlayableWordHint } from './wordHint';

/** silver 附魔:每张追加 relicMult +0.5(docs/enchants.md 注)。 */
const SILVER_MULT_PER_TILE = 0.5;
/** gold 附魔:打出时每张 +$2(docs/enchants.md 注)。 */
const GOLD_MONEY_PER_TILE = 2;

export interface RoundConfig {
  targetScore: number;
  maxPlays: number; // 默认 4:本关可出词次数
  maxRedraws: number; // 默认 3:本关可换牌次数
  handSize: number; // 默认 10
}

export type RoundStatus = 'playing' | 'won' | 'lost';

export interface PreviewResult {
  word: string;
  legal: boolean;
  previewScore: number;
  illegalReason?: string;
  breakdown?: ScoreBreakdown;
}

export class Round {
  private config: RoundConfig;
  private deck: Deck;
  private dict: Dict;
  private bus: EventBus;
  private owned: readonly Relic[];
  private playedWordsThisRun: Set<string>;
  private boss: BossRule | undefined;

  private handTiles: Tile[] = [];
  private slotTiles: Tile[] = [];
  private playsLeftCount: number;
  private redrawsLeftCount: number;
  private totalScoreValue = 0;
  private streakLevelValue = 0;
  private statusValue: RoundStatus = 'playing';
  private playedThisRound = new Set<string>();

  /** 卷轴用:下次 play 计分时的额外乘/加(T16,docs/scrolls.md 第一节),play 后重置。 */
  private pendingMultTimesValue = 1;
  private pendingFlatBonusValue = 0;
  /** 卷轴用:为 true 时下一次 play 跳过词典合法性判定(仍需 slot 非空),play 后重置。 */
  private skipDictNextValue = false;
  /** 卷轴用:若下一词与上一词同长度,额外 multAdd;play 后重置。 */
  private pendingSameLengthMultAddValue = 0;
  private lastPlayedWordValue = '';
  private lastPlayedScoreValue = 0;
  /** 用于生成 duplicateHandTile 的新 tile id(同一 letter 前缀内自增,避免与 Deck 已有 id 冲突)。 */
  private dupeCounter = 0;

  constructor(
    config: RoundConfig,
    deck: Deck,
    dict: Dict,
    bus: EventBus,
    owned: readonly Relic[] = [],
    playedWordsThisRun?: Set<string>,
    boss?: BossRule,
  ) {
    this.boss = boss;
    this.config = boss?.modifyConfig ? boss.modifyConfig(config) : config;
    this.deck = deck;
    this.dict = dict;
    this.bus = bus;
    this.owned = owned;
    this.playedWordsThisRun = playedWordsThisRun ?? new Set<string>();

    this.playsLeftCount = this.config.maxPlays;
    this.redrawsLeftCount = this.config.maxRedraws;

    this.handTiles = this.deck.draw(this.config.handSize);
    this.bus.emit('onDraw', { tiles: this.hand as Tile[], remaining: this.deck.remaining() });
  }

  serialize(): RoundSnapshot {
    return {
      config: this.config,
      deck: this.deck.serialize(),
      handTiles: this.handTiles.map((tile) => ({ ...tile, enchants: [...tile.enchants] })),
      slotTiles: this.slotTiles.map((tile) => ({ ...tile, enchants: [...tile.enchants] })),
      playsLeft: this.playsLeftCount,
      redrawsLeft: this.redrawsLeftCount,
      totalScore: this.totalScoreValue,
      streakLevel: this.streakLevelValue,
      status: this.statusValue,
      playedThisRound: [...this.playedThisRound],
      pendingMultTimes: this.pendingMultTimesValue,
      pendingFlatBonus: this.pendingFlatBonusValue,
      skipDictNext: this.skipDictNextValue,
      pendingSameLengthMultAdd: this.pendingSameLengthMultAddValue,
      lastPlayedWord: this.lastPlayedWordValue,
      lastPlayedScore: this.lastPlayedScoreValue,
      dupeCounter: this.dupeCounter,
    };
  }

  static deserialize(
    snapshot: RoundSnapshot,
    dict: Dict,
    bus: EventBus,
    owned: readonly Relic[] = [],
    playedWordsThisRun?: Set<string>,
    boss?: BossRule,
  ): Round {
    const round = Object.create(Round.prototype) as Round;
    round.boss = boss;
    round.config = snapshot.config;
    round.deck = Deck.deserialize(snapshot.deck);
    round.dict = dict;
    round.bus = bus;
    round.owned = owned;
    round.playedWordsThisRun = playedWordsThisRun ?? new Set<string>();
    round.handTiles = snapshot.handTiles.map((tile) => ({ ...tile, enchants: [...tile.enchants] }));
    round.slotTiles = snapshot.slotTiles.map((tile) => ({ ...tile, enchants: [...tile.enchants] }));
    round.playsLeftCount = snapshot.playsLeft;
    round.redrawsLeftCount = snapshot.redrawsLeft;
    round.totalScoreValue = snapshot.totalScore;
    round.streakLevelValue = snapshot.streakLevel;
    round.statusValue = snapshot.status;
    round.playedThisRound = new Set(snapshot.playedThisRound);
    round.pendingMultTimesValue = snapshot.pendingMultTimes;
    round.pendingFlatBonusValue = snapshot.pendingFlatBonus;
    round.skipDictNextValue = snapshot.skipDictNext;
    round.pendingSameLengthMultAddValue = snapshot.pendingSameLengthMultAdd;
    round.lastPlayedWordValue = snapshot.lastPlayedWord;
    round.lastPlayedScoreValue = snapshot.lastPlayedScore;
    round.dupeCounter = snapshot.dupeCounter;
    return round;
  }

  // ---- 只读快照 ----

  get hand(): readonly Tile[] {
    return this.handTiles;
  }

  get slot(): readonly Tile[] {
    return this.slotTiles;
  }

  get playsLeft(): number {
    return this.playsLeftCount;
  }

  get redrawsLeft(): number {
    return this.redrawsLeftCount;
  }

  get totalScore(): number {
    return this.totalScoreValue;
  }

  get streakLevel(): number {
    return this.streakLevelValue;
  }

  get status(): RoundStatus {
    return this.statusValue;
  }

  get currentWord(): string {
    return this.slotTiles.map((t) => t.asLetter ?? t.letter).join('').toUpperCase();
  }

  get lastPlayedWord(): string {
    return this.lastPlayedWordValue;
  }

  get lastPlayedScore(): number {
    return this.lastPlayedScoreValue;
  }

  /** 下次 play 计分时的额外乘率(默认 1),play 后重置为 1。 */
  get pendingMultTimes(): number {
    return this.pendingMultTimesValue;
  }

  set pendingMultTimes(v: number) {
    this.pendingMultTimesValue = v;
  }

  /** 下次 play 计分时的额外加分(默认 0),play 后重置为 0。 */
  get pendingFlatBonus(): number {
    return this.pendingFlatBonusValue;
  }

  set pendingFlatBonus(v: number) {
    this.pendingFlatBonusValue = v;
  }

  /** 为 true 时下一次 play 跳过词典合法性判定(仍需 slot 非空),play 后重置为 false。 */
  get skipDictNext(): boolean {
    return this.skipDictNextValue;
  }

  set skipDictNext(v: boolean) {
    this.skipDictNextValue = v;
  }

  get pendingSameLengthMultAdd(): number {
    return this.pendingSameLengthMultAddValue;
  }

  set pendingSameLengthMultAdd(v: number) {
    this.pendingSameLengthMultAddValue = v;
  }

  findPlayableWordHint(): string | null {
    return findPlayableWordHint(this.handTiles, this.dict, {
      extraLegal: this.boss?.extraLegal,
    });
  }

  // ---- 选牌 / 撤回 ----

  select(tileId: string): void {
    const idx = this.handTiles.findIndex((t) => t.id === tileId);
    if (idx === -1) return;
    const [tile] = this.handTiles.splice(idx, 1);
    this.slotTiles.push(tile);
    this.emitWordCheck();
  }

  unselect(tileId: string): void {
    const idx = this.slotTiles.findIndex((t) => t.id === tileId);
    if (idx === -1) return;
    const [tile] = this.slotTiles.splice(idx, 1);
    this.handTiles.push(tile);
    this.emitWordCheck();
  }

  clearSlot(): void {
    if (this.slotTiles.length === 0) {
      this.emitWordCheck();
      return;
    }
    this.handTiles.push(...this.slotTiles);
    this.slotTiles = [];
    this.emitWordCheck();
  }

  // ---- 合法性与预览 ----

  isLegal(): boolean {
    return this.illegalReason() === undefined;
  }

  /** 返回 undefined 表示合法;否则返回面向玩家的非法原因。 */
  illegalReason(): string | undefined {
    const word = this.currentWord;
    if (word.length === 0) return '先点字母拼一个词';
    if (this.skipDictNextValue) return undefined;
    if (word.length < 3) return '至少需要 3 个字母';
    if (!this.dict.isWord(word)) return '词典里没有这个词';
    if (this.boss?.extraLegal && !this.boss.extraLegal(word)) {
      return `触发 Boss「${this.boss.nameZh}」:${this.boss.desc}`;
    }
    return undefined;
  }

  preview(): PreviewResult {
    const word = this.currentWord;
    const illegalReason = this.illegalReason();
    if (illegalReason) {
      return { word, legal: false, previewScore: 0, illegalReason };
    }
    const prospectiveStreak = this.playedThisRound.has(word) ? 0 : this.streakLevelValue + 1;
    const breakdown = this.computeScoreBreakdown(word, this.slotTiles, prospectiveStreak);
    return { word, legal: true, previewScore: breakdown.finalScore, breakdown };
  }

  /** boss.tileScore 存在时,返回覆盖了 baseScore 的牌副本(非 null 才覆盖);否则原样返回。 */
  private applyBossTileScore(tiles: Tile[]): Tile[] {
    if (!this.boss?.tileScore) return tiles;
    const tileScore = this.boss.tileScore;
    return tiles.map((t) => {
      const override = tileScore(t);
      return override === null ? t : { ...t, baseScore: override };
    });
  }

  /** 组装 ScoreContext → 聚合遗物修正 + silver 倍率,调 scoreWord。preview/play 共用,保证口径一致。 */
  private computeScore(word: string, tiles: Tile[], streakLevel: number): number {
    return this.computeScoreBreakdown(word, tiles, streakLevel).finalScore;
  }

  private computeScoreBreakdown(word: string, tiles: Tile[], streakLevel: number): ScoreBreakdown {
    const ctx: ScoreContext = {
      word,
      tiles,
      playedWordsThisRun: this.playedWordsThisRun,
      playedWordsThisRound: [...this.playedThisRound],
    };
    const mods = aggregateScoreMods(this.owned as Relic[], ctx);
    const rareMods = this.aggregateRareLetterMods(word, tiles);
    const silverCount = tiles.filter((t) => hasEnchant(t, 'silver')).length;
    const sameLengthBonus =
      this.pendingSameLengthMultAddValue > 0 &&
      this.lastPlayedWordValue.length > 0 &&
      word.length === this.lastPlayedWordValue.length
        ? this.pendingSameLengthMultAddValue
        : 0;
    const relicMult =
      (mods.relicMult + SILVER_MULT_PER_TILE * silverCount + rareMods.multAdd + sameLengthBonus) *
      this.pendingMultTimesValue *
      rareMods.multTimes;
    const relicFlatBonus = mods.relicFlatBonus + rareMods.flatBonus + this.pendingFlatBonusValue;

    const scoredTiles = this.applyBossTileScore(tiles);

    return scoreWordBreakdown({
      tiles: scoredTiles,
      streakLevel,
      relicFlatBonus,
      relicMult,
    });
  }

  /**
   * 稀有字母被动聚合(docs/scrolls.md 第五节):遍历 slot 中出现的稀有字母(去重按 letter),
   * 对每个调用一次其 onScore(word, tiles),聚合 flatBonus(累加)/multAdd(累加)/multTimes(累乘)。
   */
  private aggregateRareLetterMods(
    word: string,
    tiles: Tile[],
  ): { flatBonus: number; multAdd: number; multTimes: number } {
    const lettersPresent = new Set<string>();
    for (const tile of tiles) {
      const letter = (tile.asLetter ?? tile.letter).toUpperCase();
      if (RARE_PASSIVES[letter]) lettersPresent.add(letter);
    }

    let flatBonus = 0;
    let multAdd = 0;
    let multTimes = 1;
    for (const letter of lettersPresent) {
      const mod = RARE_PASSIVES[letter].onScore(word, tiles);
      flatBonus += mod.flatBonus ?? 0;
      multAdd += mod.multAdd ?? 0;
      multTimes *= mod.multTimes ?? 1;
    }
    return { flatBonus, multAdd, multTimes };
  }

  // ---- 打出 ----

  play(): boolean {
    if (this.statusValue !== 'playing' || !this.isLegal()) {
      return false;
    }

    const word = this.currentWord;
    const prospectiveStreak = this.playedThisRound.has(word) ? 0 : this.streakLevelValue + 1;
    const score = this.computeScore(word, this.slotTiles, prospectiveStreak);
    const goldCount = this.slotTiles.filter((t) => hasEnchant(t, 'gold')).length;
    const goldEarned = GOLD_MONEY_PER_TILE * goldCount;

    // 卷轴用的一次性 pending 效果:用后重置(T16,docs/scrolls.md 第一节)。
    this.pendingMultTimesValue = 1;
    this.pendingFlatBonusValue = 0;
    this.skipDictNextValue = false;
    this.pendingSameLengthMultAddValue = 0;

    this.streakLevelValue = prospectiveStreak;
    this.totalScoreValue += score;
    this.lastPlayedWordValue = word;
    this.lastPlayedScoreValue = score;
    this.playedThisRound.add(word);
    this.playedWordsThisRun.add(word);
    this.playsLeftCount -= 1;

    const playedTiles = this.slotTiles;
    this.deck.discard(playedTiles);
    this.slotTiles = [];
    const drawn = this.deck.draw(this.config.handSize - this.handTiles.length);
    this.handTiles.push(...drawn);

    this.bus.emit('onScore', { word, tiles: playedTiles, score, streakLevel: this.streakLevelValue, goldEarned });
    this.bus.emit('onDraw', { tiles: this.hand as Tile[], remaining: this.deck.remaining() });

    if (this.totalScoreValue >= this.config.targetScore) {
      this.statusValue = 'won';
    } else if (this.playsLeftCount === 0) {
      this.statusValue = 'lost';
    }

    if (this.statusValue !== 'playing') {
      this.bus.emit('onRoundEnd', {
        won: this.statusValue === 'won',
        totalScore: this.totalScoreValue,
        target: this.config.targetScore,
      });
    }

    return true;
  }

  // ---- 换牌 ----

  redraw(tileIds: string[]): boolean {
    if (this.statusValue !== 'playing' || this.redrawsLeftCount <= 0 || tileIds.length === 0) {
      return false;
    }

    const idSet = new Set(tileIds);

    // 命中的牌若在 slot 中,先移出 slot 回到"待换"集合。
    const slotHits: Tile[] = [];
    this.slotTiles = this.slotTiles.filter((t) => {
      if (idSet.has(t.id)) {
        slotHits.push(t);
        return false;
      }
      return true;
    });

    const handHits: Tile[] = [];
    this.handTiles = this.handTiles.filter((t) => {
      if (idSet.has(t.id)) {
        handHits.push(t);
        return false;
      }
      return true;
    });

    const toDiscard = [...slotHits, ...handHits];
    const newTiles = this.deck.redraw(toDiscard);
    this.handTiles.push(...newTiles);

    this.redrawsLeftCount -= 1;

    this.bus.emit('onDiscard', { tiles: toDiscard });
    this.bus.emit('onDraw', { tiles: this.hand as Tile[], remaining: this.deck.remaining() });

    return true;
  }

  // ---- 卷轴支撑方法(T16,docs/scrolls.md 第一节) ----

  /** 只读返回牌库(抽牌堆)顶部最多 n 张,不改变状态(foresight 用)。 */
  peekTop(n: number): Tile[] {
    return this.deck.peekTop(n);
  }

  /** 弃掉全部手牌并重抽满 handSize(免费,不消耗 redraw 次数)。 */
  reshuffleHand(): void {
    const discarded = this.handTiles;
    this.handTiles = [];
    this.deck.discard(discarded);
    this.handTiles = this.deck.draw(this.config.handSize);

    this.bus.emit('onDiscard', { tiles: discarded });
    this.bus.emit('onDraw', { tiles: this.hand as Tile[], remaining: this.deck.remaining() });
  }

  /** 增加本关剩余出词次数。 */
  addPlays(n: number): void {
    this.playsLeftCount += n;
  }

  /** 增加本关剩余换牌次数。 */
  addRedraws(n: number): void {
    this.redrawsLeftCount += n;
  }

  /** 抽牌直到手牌至少到 targetSize。若当前手牌已达标则不改变状态。 */
  drawToHandSize(targetSize: number): number {
    if (targetSize <= this.handTiles.length) return 0;
    const drawn = this.deck.draw(targetSize - this.handTiles.length);
    if (drawn.length === 0) return 0;
    this.handTiles.push(...drawn);
    this.bus.emit('onDraw', { tiles: this.hand as Tile[], remaining: this.deck.remaining() });
    return drawn.length;
  }

  /** 把手牌中该牌弃掉并抽 1 张补上(点化用);找不到返 false。 */
  replaceTileInHand(tileId: string): boolean {
    const idx = this.handTiles.findIndex((t) => t.id === tileId);
    if (idx === -1) return false;
    const [tile] = this.handTiles.splice(idx, 1);
    this.deck.discard([tile]);
    const [drawn] = this.deck.draw(1);
    if (drawn) this.handTiles.push(drawn);

    this.bus.emit('onDiscard', { tiles: [tile] });
    this.bus.emit('onDraw', { tiles: this.hand as Tile[], remaining: this.deck.remaining() });
    return true;
  }

  /** 对手牌中该牌施加附魔(镀金用),复用 enchants.applyEnchant;找不到返 false。 */
  enchantHandTile(tileId: string, enchantId: EnchantId): boolean {
    const tile = this.handTiles.find((t) => t.id === tileId);
    if (!tile) return false;
    applyEnchant(tile, enchantId);
    return true;
  }

  /** 复制手牌中该牌(新 id)加入手牌;找不到返 false。 */
  duplicateHandTile(tileId: string): boolean {
    const tile = this.handTiles.find((t) => t.id === tileId);
    if (!tile) return false;
    this.dupeCounter += 1;
    const copy: Tile = {
      ...tile,
      id: `${tile.id}~dup${this.dupeCounter}`,
      enchants: [...tile.enchants],
    };
    this.handTiles.push(copy);
    return true;
  }

  /** 把该牌从手牌移除且不放回牌库(净化/压缩用);找不到返 false。 */
  removeTileFromDeckAndHand(tileId: string): boolean {
    const idx = this.handTiles.findIndex((t) => t.id === tileId);
    if (idx === -1) return false;
    this.handTiles.splice(idx, 1);
    return true;
  }

  // ---- 内部工具 ----

  private emitWordCheck(): void {
    this.bus.emit('onWordCheck', this.preview());
  }
}
