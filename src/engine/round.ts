/**
 * 单关循环状态机(docs/round.md 唯一真源)。
 * 纯逻辑层:禁止 import 'phaser',禁止 Math.random()。所有随机性来自构造时注入的 Deck
 * (Deck 内部持有 rng);round.ts 自身不产生随机。
 */
import type { Tile } from './tiles';
import { Deck } from './tiles';
import type { Dict } from './dict';
import type { EventBus } from './events';
import { scoreWord } from './scoring';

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
}

export class Round {
  private readonly config: RoundConfig;
  private readonly deck: Deck;
  private readonly dict: Dict;
  private readonly bus: EventBus;

  private handTiles: Tile[] = [];
  private slotTiles: Tile[] = [];
  private playsLeftCount: number;
  private redrawsLeftCount: number;
  private totalScoreValue = 0;
  private streakLevelValue = 0;
  private statusValue: RoundStatus = 'playing';
  private readonly playedThisRound = new Set<string>();

  constructor(config: RoundConfig, deck: Deck, dict: Dict, bus: EventBus) {
    this.config = config;
    this.deck = deck;
    this.dict = dict;
    this.bus = bus;

    this.playsLeftCount = config.maxPlays;
    this.redrawsLeftCount = config.maxRedraws;

    this.handTiles = this.deck.draw(config.handSize);
    this.bus.emit('onDraw', { tiles: this.hand as Tile[], remaining: this.deck.remaining() });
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
    return this.slotTiles.map((t) => t.letter).join('').toUpperCase();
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
    const word = this.currentWord;
    return word.length >= 3 && this.dict.isWord(word);
  }

  preview(): PreviewResult {
    const word = this.currentWord;
    const legal = this.isLegal();
    if (!legal) {
      return { word, legal, previewScore: 0 };
    }
    const prospectiveStreak = this.playedThisRound.has(word) ? 0 : this.streakLevelValue + 1;
    const previewScore = scoreWord({ tiles: this.slotTiles, streakLevel: prospectiveStreak });
    return { word, legal, previewScore };
  }

  // ---- 打出 ----

  play(): boolean {
    if (this.statusValue !== 'playing' || !this.isLegal()) {
      return false;
    }

    const word = this.currentWord;
    const prospectiveStreak = this.playedThisRound.has(word) ? 0 : this.streakLevelValue + 1;
    const score = scoreWord({ tiles: this.slotTiles, streakLevel: prospectiveStreak });

    this.streakLevelValue = prospectiveStreak;
    this.totalScoreValue += score;
    this.playedThisRound.add(word);
    this.playsLeftCount -= 1;

    const playedTiles = this.slotTiles;
    this.deck.discard(playedTiles);
    this.slotTiles = [];
    const drawn = this.deck.draw(this.config.handSize - this.handTiles.length);
    this.handTiles.push(...drawn);

    this.bus.emit('onScore', { word, tiles: playedTiles, score, streakLevel: this.streakLevelValue });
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

  // ---- 内部工具 ----

  private emitWordCheck(): void {
    const { word, legal, previewScore } = this.preview();
    this.bus.emit('onWordCheck', { word, legal, previewScore });
  }
}
