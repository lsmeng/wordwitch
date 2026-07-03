import Phaser from 'phaser';
import type { Tile } from '../engine/tiles';
import { Deck, makeStartingDeck } from '../engine/tiles';
import { makeRng } from '../engine/rng';
import { makeEventBus } from '../engine/events';
import type { EventBus } from '../engine/events';
import { Round } from '../engine/round';
import { getDict } from './dictHolder';
import { GAME_WIDTH, COLORS } from './constants';

const TILE_W = 62;
const TILE_H = 82;
const TILE_RADIUS = 10;

const ROUND_CONFIG = {
  targetScore: 60,
  maxPlays: 4,
  maxRedraws: 3,
  handSize: 10,
};

const RNG_SEED = 12345;

/**
 * Hand 场景:Round 的薄视图。只调用 Round 方法 + 订阅 EventBus 事件,不复制引擎状态。
 * 严格按 docs/ui-hand.md 布局。UI 绝不自行算分或判词——一律来自 Round.preview()/事件负载。
 */
export class HandScene extends Phaser.Scene {
  private bus!: EventBus;
  private round!: Round;

  // HUD
  private targetText!: Phaser.GameObjects.Text;
  private scoreText!: Phaser.GameObjects.Text;
  private statusLineText!: Phaser.GameObjects.Text;

  // 拼词槽
  private slotContainer!: Phaser.GameObjects.Container;
  private slotPlaceholder!: Phaser.GameObjects.Text;

  // 预览条
  private previewBg!: Phaser.GameObjects.Rectangle;
  private previewText!: Phaser.GameObjects.Text;

  // 操作按钮
  private playButton!: Phaser.GameObjects.Container;
  private redrawButton!: Phaser.GameObjects.Container;
  private confirmRedrawButton!: Phaser.GameObjects.Container;

  // 手牌区
  private handContainer!: Phaser.GameObjects.Container;

  // 覆盖层
  private overlayContainer?: Phaser.GameObjects.Container;

  // 换牌选择模式
  private redrawMode = false;
  private markedForRedraw = new Set<string>();

  constructor() {
    super('Hand');
  }

  create(): void {
    this.redrawMode = false;
    this.markedForRedraw = new Set<string>();
    this.overlayContainer = undefined;

    this.bus = makeEventBus();
    const dict = getDict();
    const deck = new Deck(makeStartingDeck(), makeRng(RNG_SEED));
    this.round = new Round(ROUND_CONFIG, deck, dict, this.bus);

    this.buildHud();
    this.buildSlot();
    this.buildPreviewBar();
    this.buildButtons();
    this.buildHandArea();

    this.bus.on('onDraw', () => this.renderHand());
    this.bus.on('onWordCheck', (payload) => this.renderSlotAndPreview(payload));
    this.bus.on('onScore', (payload) => this.animateScore(payload.score));
    this.bus.on('onRoundEnd', (payload) => this.showRoundEnd(payload.won, payload.totalScore, payload.target));

    // 初始渲染(onDraw 已在 Round 构造时发过,这里手动补一次首帧)。
    this.renderHand();
    this.renderSlotAndPreview(this.round.preview());
    this.updateHud();

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.bus.clear());
  }

  // ---------------------------------------------------------------------
  // HUD (y≈40)
  // ---------------------------------------------------------------------

  private buildHud(): void {
    const cx = GAME_WIDTH / 2;

    this.targetText = this.add.text(16, 32, '', {
      fontFamily: 'Georgia, serif',
      fontSize: '16px',
      color: '#e8d5a3',
    });

    this.scoreText = this.add
      .text(GAME_WIDTH - 16, 32, '', {
        fontFamily: 'Georgia, serif',
        fontSize: '16px',
        color: '#e8d5a3',
      })
      .setOrigin(1, 0);

    this.statusLineText = this.add
      .text(cx, 60, '', {
        fontFamily: 'monospace',
        fontSize: '13px',
        color: '#9b7fb0',
      })
      .setOrigin(0.5, 0);
  }

  private updateHud(): void {
    this.targetText.setText(`目标 ${this.round.totalScore}/${ROUND_CONFIG.targetScore}`);
    this.scoreText.setText(`得分 ${this.round.totalScore}`);
    this.statusLineText.setText(
      `出词 ${this.round.playsLeft}/${ROUND_CONFIG.maxPlays} · 换牌 ${this.round.redrawsLeft}/${ROUND_CONFIG.maxRedraws} · 连击 x${(1 + 0.25 * this.round.streakLevel).toFixed(2)}`,
    );
  }

  // ---------------------------------------------------------------------
  // 拼词槽 (y≈180)
  // ---------------------------------------------------------------------

  private buildSlot(): void {
    this.slotContainer = this.add.container(0, 180);
    this.slotPlaceholder = this.add
      .text(GAME_WIDTH / 2, 180, '点下方字母拼词', {
        fontFamily: 'monospace',
        fontSize: '14px',
        color: '#6b5b7a',
      })
      .setOrigin(0.5);
  }

  // ---------------------------------------------------------------------
  // 预览条 (y≈300)
  // ---------------------------------------------------------------------

  private buildPreviewBar(): void {
    const cx = GAME_WIDTH / 2;
    this.previewBg = this.add
      .rectangle(cx, 300, GAME_WIDTH - 32, 44, COLORS.illegalGray, 0.25)
      .setStrokeStyle(2, COLORS.illegalGray);
    this.previewText = this.add
      .text(cx, 300, '', {
        fontFamily: 'Georgia, serif',
        fontSize: '18px',
        color: '#e8d5a3',
      })
      .setOrigin(0.5);
  }

  // ---------------------------------------------------------------------
  // 操作按钮 (y≈360)
  // ---------------------------------------------------------------------

  private buildButtons(): void {
    const y = 360;
    this.playButton = this.makeButton(GAME_WIDTH / 2 - 110, y, '打出', () => {
      this.round.play();
    });
    this.makeButton(GAME_WIDTH / 2, y, '清空', () => {
      this.round.clearSlot();
    });
    this.redrawButton = this.makeButton(GAME_WIDTH / 2 + 110, y, '换牌', () => {
      this.enterRedrawMode();
    });

    this.confirmRedrawButton = this.makeButton(GAME_WIDTH / 2, y + 44, '确认换牌', () => {
      this.confirmRedraw();
    });
    this.confirmRedrawButton.setVisible(false);

    this.refreshButtonStates();
  }

  private makeButton(x: number, y: number, label: string, onClick: () => void): Phaser.GameObjects.Container {
    const bg = this.add
      .rectangle(0, 0, 90, 34, COLORS.witch, 0.85)
      .setStrokeStyle(2, COLORS.parchment)
      .setInteractive({ useHandCursor: true });
    const text = this.add
      .text(0, 0, label, {
        fontFamily: 'Georgia, serif',
        fontSize: '14px',
        color: '#e8d5a3',
      })
      .setOrigin(0.5);
    const container = this.add.container(x, y, [bg, text]);
    bg.on('pointerdown', () => {
      if (!bg.input?.enabled) return;
      onClick();
    });
    return container;
  }

  private setButtonEnabled(container: Phaser.GameObjects.Container, enabled: boolean): void {
    const bg = container.list[0] as Phaser.GameObjects.Rectangle;
    if (enabled) {
      bg.setInteractive({ useHandCursor: true });
      bg.setAlpha(1);
    } else {
      bg.disableInteractive();
      bg.setAlpha(0.4);
    }
  }

  private refreshButtonStates(): void {
    const preview = this.round.preview();
    this.setButtonEnabled(this.playButton, preview.legal && this.round.status === 'playing');
    this.setButtonEnabled(this.redrawButton, this.round.redrawsLeft > 0 && this.round.status === 'playing' && !this.redrawMode);
    this.setButtonEnabled(this.confirmRedrawButton, this.markedForRedraw.size > 0);
  }

  // ---------------------------------------------------------------------
  // 换牌选择模式
  // ---------------------------------------------------------------------

  private enterRedrawMode(): void {
    if (this.round.redrawsLeft <= 0 || this.round.status !== 'playing') return;
    this.redrawMode = true;
    this.markedForRedraw = new Set<string>();
    this.confirmRedrawButton.setVisible(true);
    this.refreshButtonStates();
    this.renderHand();
  }

  private confirmRedraw(): void {
    if (this.markedForRedraw.size === 0) return;
    this.round.redraw([...this.markedForRedraw]);
    this.redrawMode = false;
    this.markedForRedraw = new Set<string>();
    this.confirmRedrawButton.setVisible(false);
    this.refreshButtonStates();
  }

  private toggleMark(tileId: string): void {
    if (this.markedForRedraw.has(tileId)) {
      this.markedForRedraw.delete(tileId);
    } else {
      this.markedForRedraw.add(tileId);
    }
    this.refreshButtonStates();
    this.renderHand();
  }

  // ---------------------------------------------------------------------
  // 手牌区 (y≈480–780), 2 行 x 5 列
  // ---------------------------------------------------------------------

  private buildHandArea(): void {
    this.handContainer = this.add.container(0, 0);
  }

  private renderHand(): void {
    this.handContainer.removeAll(true);
    const tiles = this.round.hand;
    const cols = 5;
    const startX = (GAME_WIDTH - (cols * TILE_W + (cols - 1) * 10)) / 2 + TILE_W / 2;
    const startY = 480;
    const gapX = TILE_W + 10;
    const gapY = TILE_H + 12;

    tiles.forEach((tile, i) => {
      const col = i % cols;
      const row = Math.floor(i / cols);
      const x = startX + col * gapX;
      const y = startY + row * gapY;
      const marked = this.markedForRedraw.has(tile.id);
      const tileObj = this.makeTile(x, y, tile, marked ? COLORS.redrawMark : COLORS.tileStroke, () => {
        if (this.redrawMode) {
          this.toggleMark(tile.id);
        } else {
          this.round.select(tile.id);
        }
      });
      this.handContainer.add(tileObj);
    });

    this.refreshButtonStates();
  }

  private makeTile(
    x: number,
    y: number,
    tile: Tile,
    strokeColor: number,
    onClick: () => void,
  ): Phaser.GameObjects.Container {
    const g = this.add.graphics();
    g.fillStyle(COLORS.parchment, 1);
    g.lineStyle(2, strokeColor, 1);
    g.fillRoundedRect(-TILE_W / 2, -TILE_H / 2, TILE_W, TILE_H, TILE_RADIUS);
    g.strokeRoundedRect(-TILE_W / 2, -TILE_H / 2, TILE_W, TILE_H, TILE_RADIUS);

    const letterText = this.add
      .text(0, -6, tile.letter, {
        fontFamily: 'Georgia, serif',
        fontSize: '28px',
        color: '#1a1420',
        fontStyle: 'bold',
      })
      .setOrigin(0.5);

    const scoreText = this.add
      .text(TILE_W / 2 - 8, TILE_H / 2 - 10, `${tile.baseScore}`, {
        fontFamily: 'monospace',
        fontSize: '11px',
        color: '#1a1420',
      })
      .setOrigin(1, 1);

    const hitZone = this.add
      .rectangle(0, 0, TILE_W, TILE_H, 0x000000, 0)
      .setInteractive({ useHandCursor: true });
    hitZone.on('pointerdown', onClick);

    return this.add.container(x, y, [g, letterText, scoreText, hitZone]);
  }

  // ---------------------------------------------------------------------
  // 拼词槽渲染 + 预览条(事件驱动,数据只来自 Round)
  // ---------------------------------------------------------------------

  private renderSlotAndPreview(payload: { word: string; legal: boolean; previewScore: number }): void {
    this.slotContainer.removeAll(true);
    const slotTiles = this.round.slot;

    if (slotTiles.length === 0) {
      this.slotPlaceholder.setVisible(true);
    } else {
      this.slotPlaceholder.setVisible(false);
      const gapX = TILE_W - 8;
      const totalWidth = slotTiles.length * gapX;
      const startX = GAME_WIDTH / 2 - totalWidth / 2 + gapX / 2;

      slotTiles.forEach((tile, i) => {
        const x = startX + i * gapX;
        const tileObj = this.makeTile(x, 0, tile, COLORS.slotHighlight, () => {
          this.round.unselect(tile.id);
        });
        this.slotContainer.add(tileObj);
      });
    }

    const legalColor = payload.legal ? COLORS.legalGreen : COLORS.illegalGray;
    this.previewBg.setFillStyle(legalColor, 0.25);
    this.previewBg.setStrokeStyle(2, legalColor);

    if (payload.word.length === 0) {
      this.previewText.setText('');
    } else {
      this.previewText.setText(`${payload.word} = ${payload.previewScore} 分`);
      this.previewText.setColor(payload.legal ? '#4caf50' : '#9a8fa0');
    }

    this.refreshButtonStates();
  }

  // ---------------------------------------------------------------------
  // 计分动画
  // ---------------------------------------------------------------------

  private animateScore(_score: number): void {
    this.updateHud();
    this.tweens.add({
      targets: this.scoreText,
      scale: { from: 1.4, to: 1 },
      duration: 260,
      ease: 'Cubic.Out',
    });
    // 分数跳动后 hand 也已经通过 onDraw 重画;这里再刷新一次按钮态与预览(slot 已清空)。
    this.renderSlotAndPreview(this.round.preview());
  }

  // ---------------------------------------------------------------------
  // 回合结束覆盖层
  // ---------------------------------------------------------------------

  private showRoundEnd(won: boolean, totalScore: number, target: number): void {
    if (this.overlayContainer) return;

    const cx = GAME_WIDTH / 2;
    const cy = 420;

    const dim = this.add.rectangle(cx, cy, GAME_WIDTH, 844, 0x000000, 0.75);
    const title = this.add
      .text(cx, cy - 60, won ? '过关!' : '失败', {
        fontFamily: 'Georgia, serif',
        fontSize: '40px',
        color: won ? '#4caf50' : '#e05a5a',
      })
      .setOrigin(0.5);
    const detail = this.add
      .text(cx, cy - 10, `得分 ${totalScore} / 目标 ${target}`, {
        fontFamily: 'monospace',
        fontSize: '16px',
        color: '#e8d5a3',
      })
      .setOrigin(0.5);

    const retryBtn = this.makeButton(cx, cy + 60, '再来一局', () => {
      this.scene.restart();
    });

    this.overlayContainer = this.add.container(0, 0, [dim, title, detail, retryBtn]);
  }
}
