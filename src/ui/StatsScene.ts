import Phaser from 'phaser';
import type { MetaProgress } from '../engine/meta';
import {
  careerVocabCount,
  ACHIEVEMENTS,
  dailyWinCount,
  fixedChallengeWinCount,
  nextAchievements,
  unlockedAchievements,
} from '../engine/meta';
import { wordInsight } from '../engine/lexicon';
import { GAME_WIDTH, GAME_HEIGHT, COLORS, FONT_TITLE, FONT_BODY } from './constants';
import { buildShareCanvas, buildShareLines, downloadCanvas, shareFilename } from './share';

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
  private contextLines: string[] = [];
  private wordSummary = '';
  private shareStatusText?: Phaser.GameObjects.Text;

  constructor() {
    super('Stats');
  }

  create(data: { meta: MetaProgress; contextLines?: string[]; wordSummary?: string; onBack?: () => void }): void {
    this.meta = data.meta;
    this.contextLines = data.contextLines ?? [];
    this.wordSummary = data.wordSummary ?? '';
    this.onBack = data.onBack;

    const cx = GAME_WIDTH / 2;
    const cy = GAME_HEIGHT / 2;

    this.add.rectangle(cx, cy, GAME_WIDTH, GAME_HEIGHT, COLORS.bg, 0.97);
    this.add
      .text(cx, 90, '生涯统计', {
        fontFamily: FONT_TITLE,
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
      `每日通关:${dailyWinCount(this.meta)} · 固定挑战通关:${fixedChallengeWinCount(this.meta)}`,
      `已解锁最高 Tome:${this.tomeLabel(this.meta.highestTomeCleared)}`,
    ];

    let y = 160;
    for (const line of lines) {
      this.add.text(cx - (GAME_WIDTH - 64) / 2, y, line, {
        fontFamily: FONT_BODY,
        fontSize: '16px',
        color: '#d4af37',
      });
      y += 40;
    }

    const longestInsight = this.meta.longestWord ? wordInsight(this.meta.longestWord).label : '最长词释义:(暂无)';
    this.add.text(cx - (GAME_WIDTH - 64) / 2, y + 8, longestInsight, {
      fontFamily: FONT_BODY,
      fontSize: '12px',
      color: '#9b7fb0',
      wordWrap: { width: GAME_WIDTH - 64 },
    });
    y += 46;

    if (this.wordSummary) {
      this.add.text(cx - (GAME_WIDTH - 64) / 2, y, this.wordSummary, {
        fontFamily: FONT_BODY,
        fontSize: '12px',
        color: '#9b7fb0',
        wordWrap: { width: GAME_WIDTH - 64 },
      });
      y += 34;
    }

    const unlocked = unlockedAchievements(this.meta);
    this.add.text(cx - (GAME_WIDTH - 64) / 2, y, `成就:${unlocked.length}/${ACHIEVEMENTS.length}`, {
      fontFamily: FONT_BODY,
      fontSize: '14px',
      color: '#d4af37',
    });
    y += 24;

    for (const achievement of nextAchievements(this.meta, 2)) {
      this.add.text(cx - (GAME_WIDTH - 64) / 2, y, `${achievement.title} ${achievement.progress(this.meta)} · ${achievement.desc}`, {
        fontFamily: FONT_BODY,
        fontSize: '12px',
        color: '#9b7fb0',
        wordWrap: { width: GAME_WIDTH - 64 },
      });
      y += 32;
    }

    const recentRuns = this.meta.recentRuns ?? [];
    if (recentRuns.length > 0) {
      this.add.text(cx - (GAME_WIDTH - 64) / 2, y, '最近记录', {
        fontFamily: FONT_BODY,
        fontSize: '14px',
        color: '#d4af37',
      });
      y += 22;
      for (const run of recentRuns.slice(0, 3)) {
        const result = run.won ? '通关' : '落败';
        const best = run.bestWord ? `${run.bestWord} ${run.bestWordScore}` : '暂无最高词';
        this.add.text(cx - (GAME_WIDTH - 64) / 2, y, `${result} · ${this.tomeRunLabel(run.tomeLevel)} · ${best}`, {
          fontFamily: FONT_BODY,
          fontSize: '12px',
          color: '#9b7fb0',
          wordWrap: { width: GAME_WIDTH - 64 },
        });
        y += 24;
      }
    }

    this.buildButton(cx, y + 32, '分享战绩', () => {
      this.shareStats();
    });

    this.shareStatusText = this.add
      .text(cx, y + 76, '', {
        fontFamily: FONT_BODY,
        fontSize: '13px',
        color: '#9b7fb0',
        align: 'center',
        wordWrap: { width: GAME_WIDTH - 64 },
      })
      .setOrigin(0.5);

    this.buildButton(cx, y + 128, '返回', () => {
      this.scene.stop('Stats');
      this.onBack?.();
    });
  }

  /**
   * "分享战绩"按钮:用 share.ts 的 buildShareCanvas 画一张竖版战绩图并触发下载。
   * 全程 try/catch——部分环境(无 canvas 2d/无 DOM download 能力)会抛异常,
   * 此时降级为在页面上显示一行提示文案,而不是让按钮静默无反应或抛到外层。
   */
  private shareStats(): void {
    try {
      const lines = buildShareLines(this.meta, this.contextLines);
      const canvas = buildShareCanvas(lines);
      downloadCanvas(canvas, shareFilename());
      this.shareStatusText?.setText('战绩图已生成,请查看下载。');
      this.shareStatusText?.setColor('#4caf50');
    } catch {
      this.shareStatusText?.setText('当前环境不支持生成/下载战绩图。');
      this.shareStatusText?.setColor('#e05a5a');
    }
  }

  private tomeLabel(highestTomeCleared: number): string {
    // highestTomeCleared: 0=还没通关,通关 Tome I 记 1……(docs/meta.md);
    // 只读展示口径:0 显示"尚未通关",否则显示第几册的罗马数字。
    const names = ['尚未通关', 'Tome I', 'Tome II', 'Tome III'];
    return names[highestTomeCleared] ?? `Tome ${highestTomeCleared}`;
  }

  private tomeRunLabel(tomeLevel: number): string {
    return ['Tome I', 'Tome II', 'Tome III'][tomeLevel] ?? `Tome ${tomeLevel + 1}`;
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
