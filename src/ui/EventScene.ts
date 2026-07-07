import Phaser from 'phaser';
import type { Run } from '../engine/run';
import { CAMPAIGN_EVENT_SPECS } from '../engine/contentExpansion';
import type { EventChoiceSpec } from '../engine/contentExpansion';
import { RELICS } from '../engine/relics/index';
import { SCROLLS } from '../engine/scroll';
import { makeRng } from '../engine/rng';
import type { Tile } from '../engine/tiles';
import { readSettings } from '../save/storage';
import { GAME_WIDTH, GAME_HEIGHT, COLORS, FONT_TITLE, FONT_BODY } from './constants';

const RARE_LETTERS = ['Q', 'Z', 'X', 'J'];
const RARE_SCORES: Record<string, number> = { Q: 10, Z: 10, X: 8, J: 8 };
let eventTileSeq = 0;

export class EventScene extends Phaser.Scene {
  private run!: Run;
  private onDone?: (result: string) => void;
  private rng!: ReturnType<typeof makeRng>;
  private statusText?: Phaser.GameObjects.Text;
  private choiceTaken = false;
  private resultText = '离开事件,没有选择。';

  constructor() {
    super('Event');
  }

  preload(): void {
    this.load.image('bg-event', './assets/art/event-bg.png');
  }

  create(data: { run: Run; seed: number; onDone?: (result: string) => void }): void {
    this.run = data.run;
    this.onDone = data.onDone;
    this.rng = makeRng(data.seed);
    this.choiceTaken = false;
    this.resultText = '离开事件,没有选择。';

    const event = this.rng.pick(CAMPAIGN_EVENT_SPECS);
    const cx = GAME_WIDTH / 2;

    this.renderBackdrop();
    this.add
      .text(cx, 70, event.title, {
        fontFamily: FONT_TITLE,
        fontSize: '24px',
        color: '#e8d5a3',
      })
      .setOrigin(0.5);

    this.add
      .text(28, 112, event.desc, {
        fontFamily: FONT_BODY,
        fontSize: '14px',
        color: '#c9b8d8',
        wordWrap: { width: GAME_WIDTH - 56 },
      });

    let y = 210;
    for (const choice of event.choices) {
      this.buildChoiceButton(cx, y, choice);
      y += 92;
    }

    this.statusText = this.add
      .text(cx, GAME_HEIGHT - 142, '', {
        fontFamily: FONT_BODY,
        fontSize: '12px',
        color: '#d4af37',
        align: 'center',
        wordWrap: { width: GAME_WIDTH - 56 },
      })
      .setOrigin(0.5);

    this.buildButton(cx, GAME_HEIGHT - 72, '离开', () => this.close());
  }

  private buildChoiceButton(x: number, y: number, choice: EventChoiceSpec): void {
    const canTake = this.canTakeChoice(choice.id);
    const cost = choice.cost ? ` / ${choice.cost}` : '';
    const afford = canTake ? '' : ' / 金钱不足';
    const label = `${choice.label}\n${choice.effect}${cost}${afford}`;
    this.buildButton(x, y, label, () => {
      if (this.choiceTaken) return;
      this.choiceTaken = true;
      const result = this.applyChoice(choice.id);
      this.resultText = result;
      this.statusText?.setText(result);
    }, !canTake);
  }

  private canTakeChoice(id: string): boolean {
    if (id === 'sort-carefully') return this.run.money >= 2;
    if (id === 'buy-curse') return this.run.money >= 3;
    return true;
  }

  private applyChoice(id: string): string {
    switch (id) {
      case 'coin-margin':
        this.run.addMoney(4);
        return '获得 $4。';
      case 'ink-stain': {
        const scrollId = this.rng.pick(Object.keys(SCROLLS));
        return this.run.addScroll(scrollId) ? `获得卷轴「${SCROLLS[scrollId].nameZh}」。` : '卷轴库存已满。';
      }
      case 'take-rare': {
        const letter = this.rng.pick(RARE_LETTERS);
        this.run.addTileToDeck(this.makeRareTile(letter));
        return `牌库加入 ${letter}。`;
      }
      case 'sort-carefully': {
        if (!this.run.spend(2)) return '金钱不足。';
        const removed = this.run.removeLowestValueTile();
        return removed ? `移除 ${removed.letter}。` : '牌库已空。';
      }
      case 'buy-curse': {
        if (!this.run.spend(3)) return '金钱不足。';
        const relic = RELICS['cursed-dictionary'];
        return relic && this.run.addRelic(relic) ? '获得「诅咒词典」。' : '遗物槽已满或已拥有。';
      }
      case 'walk-away':
        return '没有效果。';
      default:
        return '这个事件还没有效果。';
    }
  }

  private makeRareTile(letter: string): Tile {
    eventTileSeq += 1;
    return {
      id: `${letter}#event${eventTileSeq}`,
      letter,
      baseScore: RARE_SCORES[letter],
      bonusScore: 0,
      mult: 1,
      enchants: [],
    };
  }

  private close(): void {
    this.scene.stop('Event');
    this.onDone?.(this.resultText);
  }

  private renderBackdrop(): void {
    const tex = this.textures.get('bg-event');
    if (tex && tex.key !== '__MISSING') {
      const reduced = readSettings()?.reducedMotion ?? false;
      const src = tex.getSourceImage() as HTMLImageElement | HTMLCanvasElement;
      const coverScale = Math.max(GAME_WIDTH / src.width, GAME_HEIGHT / src.height);
      this.add.image(GAME_WIDTH / 2, GAME_HEIGHT / 2, 'bg-event').setScale(coverScale).setAlpha(reduced ? 0.25 : 0.7);
      this.add.rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, COLORS.bg, reduced ? 0.72 : 0.42);
      return;
    }
    this.add.rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, COLORS.bg, 0.97);
  }

  private buildButton(x: number, y: number, label: string, onClick: () => void, disabled = false): Phaser.GameObjects.Container {
    const bg = this.add
      .rectangle(0, 0, 292, 58, disabled ? COLORS.illegalGray : COLORS.witch, disabled ? 0.45 : 0.85)
      .setStrokeStyle(2, disabled ? COLORS.illegalGray : COLORS.parchment);
    const text = this.add
      .text(0, 0, label, {
        fontFamily: FONT_TITLE,
        fontSize: '13px',
        color: disabled ? '#9b7fb0' : '#e8d5a3',
        align: 'center',
        wordWrap: { width: 270 },
      })
      .setOrigin(0.5);
    const container = this.add.container(x, y, [bg, text]);
    if (!disabled) {
      bg.setInteractive({ useHandCursor: true });
      bg.on('pointerdown', () => onClick());
    }
    return container;
  }
}
