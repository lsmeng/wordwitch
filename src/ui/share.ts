/**
 * 分享战绩图(T27,docs/phase6-ui.md 之外的轻量新增——本文件是唯一真源)。
 * UI 层:可以 import 'phaser' 类型之外的 DOM API(canvas/a[download]),但本文件本身
 * 不依赖 Phaser——纯 DOM + engine 的 MetaProgress 数据,方便脱离场景单测。
 */
import type { MetaProgress } from '../engine/meta';
import { careerVocabCount, dailyWinCount, fixedChallengeWinCount, nextAchievements } from '../engine/meta';
import { COLORS } from './constants';

/** 战绩图固定尺寸(竖版,魔女书房风)。 */
export const SHARE_CANVAS_WIDTH = 720;
export const SHARE_CANVAS_HEIGHT = 1280;

/**
 * 把 MetaProgress 拆成战绩图要展示的文字行(纯函数,可单测)。第一行永远是标题,
 * 之后每行一条统计——与 shareStatline() 的口径一致,只是从"一行 · 分隔"拆成多行,
 * 更适合竖版海报的排版(逐行更大更清楚)。
 */
export function buildShareLines(meta: MetaProgress, contextLines: string[] = []): string[] {
  const lines = [
    `生涯词汇量 ${careerVocabCount(meta)}`,
    `最高单词分 ${meta.highestWordScore}`,
    `最长词 ${meta.longestWord || '(暂无)'}`,
    `游玩局数 ${meta.runsPlayed} · 通关 ${meta.runsWon}`,
    `每日通关 ${dailyWinCount(meta)} · 挑战通关 ${fixedChallengeWinCount(meta)}`,
  ];
  const next = nextAchievements(meta, 1)[0];
  lines.push(next ? `下个目标 ${next.title} ${next.progress(meta)}` : '全部成就已达成');
  return [...lines, ...contextLines];
}

/** 分享图默认下载文件名(纯函数,便于单测,不依赖 Date.now 之外的不确定性)。 */
export function shareFilename(now: Date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  const stamp = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}`;
  return `wordwitch-stats-${stamp}.png`;
}

/**
 * 画一张竖版战绩图 canvas(魔女书房风:深色底 + 金色标题 "Wordwitch" + 几行统计文字)。
 * 纯 DOM canvas 2D 绘制,不依赖 Phaser。调用方(StatsScene)负责后续下载或展示。
 *
 * @throws 若当前环境没有 document/canvas 2D 支持(如部分 SSR/Node 环境),外层需自行
 * try/catch 降级——本函数不吞异常,便于调用方决定降级文案。
 */
export function buildShareCanvas(lines: string[]): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = SHARE_CANVAS_WIDTH;
  canvas.height = SHARE_CANVAS_HEIGHT;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('buildShareCanvas: 当前环境不支持 canvas 2d context');
  }

  const cx = SHARE_CANVAS_WIDTH / 2;

  // 背景:深色底(与游戏内 COLORS.bg 一致)+ 顶部到底部的轻微渐变,营造"魔女书房"氛围。
  const bgHex = `#${COLORS.bg.toString(16).padStart(6, '0')}`;
  const gradient = ctx.createLinearGradient(0, 0, 0, SHARE_CANVAS_HEIGHT);
  gradient.addColorStop(0, bgHex);
  gradient.addColorStop(1, '#0d0a10');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, SHARE_CANVAS_WIDTH, SHARE_CANVAS_HEIGHT);

  // 装饰边框(羊皮纸描边),呼应游戏内按钮描边风格。
  ctx.strokeStyle = '#e8d5a3';
  ctx.lineWidth = 4;
  ctx.strokeRect(24, 24, SHARE_CANVAS_WIDTH - 48, SHARE_CANVAS_HEIGHT - 48);

  // 标题 "Wordwitch"(金色,衬线体)。
  ctx.fillStyle = '#e8d5a3';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.font = "700 64px Cinzel, Georgia, serif";
  ctx.fillText('Wordwitch', cx, 180);

  // 副标题(紫色,呼应 COLORS.witch)。
  ctx.fillStyle = '#9b7fb0';
  ctx.font = "400 28px Cinzel, Georgia, serif";
  ctx.fillText('字灵 · 生涯战绩', cx, 230);

  // 分隔线。
  ctx.strokeStyle = '#3a2f1a';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(80, 280);
  ctx.lineTo(SHARE_CANVAS_WIDTH - 80, 280);
  ctx.stroke();

  // 统计行(金色 monospace,逐行居中)。
  ctx.fillStyle = '#d4af37';
  ctx.font = "600 36px Inter, sans-serif";
  let y = 380;
  const lineHeight = 90;
  for (const line of lines) {
    ctx.fillText(line, cx, y);
    y += lineHeight;
  }

  // 底部落款。
  ctx.fillStyle = '#6b5b7a';
  ctx.font = "400 20px Inter, sans-serif";
  ctx.fillText('Wordwitch · Scrabble × Balatro', cx, SHARE_CANVAS_HEIGHT - 60);

  return canvas;
}

/**
 * 触发浏览器下载:canvas 转 PNG data URL,挂到临时 a[download] 元素上点击。
 * 不依赖任何第三方库;若浏览器不支持 toDataURL 或 document.createElement 抛异常,
 * 调用方应自行 try/catch 并降级为提示(见 StatsScene 的分享战绩按钮)。
 */
export function downloadCanvas(canvas: HTMLCanvasElement, filename: string): void {
  const dataUrl = canvas.toDataURL('image/png');
  const link = document.createElement('a');
  link.href = dataUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}
