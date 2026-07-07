import Phaser from 'phaser';
import { CAMPAIGN_CHAPTERS } from '../engine/campaign';
import { CAMPAIGN_EVENT_SPECS } from '../engine/contentExpansion';
import { GAME_WIDTH, GAME_HEIGHT, COLORS, FONT_TITLE, FONT_BODY } from './constants';

export class RouteScene extends Phaser.Scene {
  private onBack?: () => void;

  constructor() {
    super('Route');
  }

  preload(): void {
    this.load.image('bg-route', './assets/art/route-bg.png');
  }

  create(data: { onBack?: () => void }): void {
    this.onBack = data.onBack;
    const cx = GAME_WIDTH / 2;

    this.renderBackdrop();
    this.add
      .text(cx, 36, '路线', {
        fontFamily: FONT_TITLE,
        fontSize: '24px',
        color: '#e8d5a3',
      })
      .setOrigin(0.5, 0);

    let y = 82;
    for (const chapter of CAMPAIGN_CHAPTERS) {
      this.add.text(18, y, chapter.title, {
        fontFamily: FONT_TITLE,
        fontSize: '14px',
        color: '#d4af37',
      });
      y += 22;

      const nodeText = chapter.nodes.map((node) => this.nodeIcon(node.kind)).join('  ');
      this.add.text(18, y, nodeText, {
        fontFamily: FONT_BODY,
        fontSize: '18px',
        color: '#e8d5a3',
      });
      y += 26;

      this.add.text(18, y, chapter.theme, {
        fontFamily: FONT_BODY,
        fontSize: '11px',
        color: '#9b7fb0',
        wordWrap: { width: GAME_WIDTH - 36 },
      });
      y += 46;
    }

    this.add.text(18, y, '事件预览', {
      fontFamily: FONT_TITLE,
      fontSize: '14px',
      color: '#d4af37',
    });
    y += 24;

    for (const event of CAMPAIGN_EVENT_SPECS.slice(0, 3)) {
      this.add.text(18, y, event.title, {
        fontFamily: FONT_TITLE,
        fontSize: '13px',
        color: '#e8d5a3',
      });
      y += 18;
      this.add.text(18, y, event.choices.map((choice) => choice.label).join(' / '), {
        fontFamily: FONT_BODY,
        fontSize: '11px',
        color: '#c9b8d8',
        wordWrap: { width: GAME_WIDTH - 36 },
      });
      y += 36;
    }

    this.buildButton(cx, GAME_HEIGHT - 70, '返回', () => {
      this.scene.stop('Route');
      this.onBack?.();
    });
  }

  private nodeIcon(kind: string): string {
    switch (kind) {
      case 'battle':
        return '战';
      case 'elite':
        return '精';
      case 'shop':
        return '店';
      case 'event':
        return '事';
      case 'rest':
        return '息';
      case 'boss':
        return 'Boss';
      default:
        return kind;
    }
  }

  private renderBackdrop(): void {
    const tex = this.textures.get('bg-route');
    if (tex && tex.key !== '__MISSING') {
      const src = tex.getSourceImage() as HTMLImageElement | HTMLCanvasElement;
      const coverScale = Math.max(GAME_WIDTH / src.width, GAME_HEIGHT / src.height);
      this.add.image(GAME_WIDTH / 2, GAME_HEIGHT / 2, 'bg-route').setScale(coverScale).setAlpha(0.64);
      this.add.rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, COLORS.bg, 0.46);
      return;
    }
    this.add.rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, COLORS.bg, 0.97);
  }

  private buildButton(x: number, y: number, label: string, onClick: () => void): Phaser.GameObjects.Container {
    const bg = this.add
      .rectangle(0, 0, 200, 48, COLORS.witch, 0.85)
      .setStrokeStyle(2, COLORS.parchment)
      .setInteractive({ useHandCursor: true });
    const text = this.add
      .text(0, 0, label, {
        fontFamily: FONT_TITLE,
        fontSize: '16px',
        color: '#e8d5a3',
      })
      .setOrigin(0.5);
    const container = this.add.container(x, y, [bg, text]);
    bg.on('pointerdown', () => onClick());
    return container;
  }
}
