import Phaser from 'phaser';
import type { MetaProgress } from '../engine/meta';
import { careerVocabCount } from '../engine/meta';
import { GAME_WIDTH, GAME_HEIGHT, COLORS } from './constants';

/**
 * 统计页(T19 收尾,docs/phase6-ui.md T-UIA §3)。一屏只读展示跨局 meta 进度,
 * 不持有/不改任何存储——meta 由调用方(RunScene)读好后通过 scene data 传入,
 * 本场景只管渲染,不 import src/save/storage(避免重复读取来源,保持单一数据流向)。
 *
 * 从 RunScene 的通关/落败覆盖层用 scene.launch('Stats', { meta, onBack }) 打开,
 * 盖在 RunScene 之上;"返回"按钮调用 onBack()(通常是 stop 本场景,回到底下的
 * RunScene 覆盖层/主流程),不自行决定重启整局或切场景。
 */
export class StatsScene extends Phaser.Scene {
  private meta!: MetaProgress;
  private onBack?: () => void;

  constructor() {
    super('Stats');
  }

  create(data: { meta: MetaProgress; onBack?: () => void }): void {
    this.meta = data.meta;
    this.onBack = data.onBack;

    const cx = GAME_WIDTH / 2;
    const cy = GAME_HEIGHT / 2;

    this.add.rectangle(cx, cy, GAME_WIDTH, GAME_HEIGHT, COLORS.bg, 0.97);
    this.add
      .text(cx, 90, '生涯统计', {
        fontFamily: 'Georgia, serif',
        fontSize: '28px',
        color: '#e8d5a3',
      })
      .setOrigin(0.5);

    const lines = [
      `生涯词汇量:${careerVocabCount(this.meta)}`,
      `最高单词分:${this.meta.highestWordScore}`,
      `最长词:${this.meta.longestWord || '(暂无)'}`,
      `游玩局数:${this.meta.runsPlayed}`,
      `通关局数:${this.meta.runsWon}`,
      `已解锁最高 Tome:${this.tomeLabel(this.meta.highestTomeCleared)}`,
    ];

    let y = 160;
    for (const line of lines) {
      this.add.text(cx - (GAME_WIDTH - 64) / 2, y, line, {
        fontFamily: 'monospace',
        fontSize: '16px',
        color: '#d4af37',
      });
      y += 40;
    }

    this.buildButton(cx, y + 40, '返回', () => {
      this.scene.stop('Stats');
      this.onBack?.();
    });
  }

  private tomeLabel(highestTomeCleared: number): string {
    // highestTomeCleared: 0=还没通关,通关 Tome I 记 1……(docs/meta.md);
    // 只读展示口径:0 显示"尚未通关",否则显示第几册的罗马数字。
    const names = ['尚未通关', 'Tome I', 'Tome II', 'Tome III'];
    return names[highestTomeCleared] ?? `Tome ${highestTomeCleared}`;
  }

  private buildButton(x: number, y: number, label: string, onClick: () => void): Phaser.GameObjects.Container {
    const bg = this.add
      .rectangle(0, 0, 200, 48, COLORS.witch, 0.85)
      .setStrokeStyle(2, COLORS.parchment)
      .setInteractive({ useHandCursor: true });
    const text = this.add
      .text(0, 0, label, {
        fontFamily: 'Georgia, serif',
        fontSize: '16px',
        color: '#e8d5a3',
      })
      .setOrigin(0.5);
    const container = this.add.container(x, y, [bg, text]);
    bg.on('pointerdown', () => onClick());
    return container;
  }
}
