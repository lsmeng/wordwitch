import Phaser from 'phaser';
import type { Tile } from '../engine/tiles';
import { hasEnchant } from '../engine/enchants';
import { COLORS, FONT_BODY } from './constants';

/**
 * 牌面变体(T22,程序化零图片)。统一手牌网格与拼词槽的牌面绘制,
 * 按附魔/稀有字母区分外观:
 *  - copper：铜色描边
 *  - silver：银色描边
 *  - gold：金色描边
 *  - doubler：右上角 ×2 角标(可与其它附魔描边叠加)
 *  - wild：特殊底色(区别于常规 parchment)
 *  - 稀有字母 Q/Z/X/J：醒目描边色(与附魔描边互斥时,附魔描边优先,
 *    因为附魔是玩家主动构建的稀有度信号，稀有字母再叠加一个小圆点角标)。
 *
 * 描边优先级(同一张牌只可能命中一种附魔——见 docs/enchants.md，故不存在多描边冲突):
 * gold > silver > copper > doubler(doubler 无专属描边色，只贡献角标）> 稀有字母描边 > 默认 tileStroke。
 */

export const RARE_LETTERS = new Set(['Q', 'Z', 'X', 'J']);

export interface TileFaceOptions {
  /** 拼词槽 / 换牌选中等场景下的外框强调色，优先级最高（会覆盖附魔/稀有字母描边）。 */
  overrideStroke?: number;
}

/** 供外部（如换牌高亮）判断某张牌是否为稀有字母。 */
export function isRareLetter(letter: string): boolean {
  return RARE_LETTERS.has(letter);
}

function strokeColorFor(tile: Tile): number {
  if (hasEnchant(tile, 'gold')) return COLORS.enchantGold;
  if (hasEnchant(tile, 'silver')) return COLORS.enchantSilver;
  if (hasEnchant(tile, 'copper')) return COLORS.enchantCopper;
  if (isRareLetter(tile.letter)) return COLORS.rareLetterStroke;
  return COLORS.tileStroke;
}

function fillColorFor(tile: Tile): number {
  if (hasEnchant(tile, 'wild')) return COLORS.wildFill;
  return COLORS.parchment;
}

/**
 * 在给定 Graphics 上绘制一张牌的底 + 描边（不含文字/角标，文字由调用方叠加，
 * 角标由 addTileBadges 叠加）。g 需已 add 到场景；坐标系以牌中心为原点。
 */
export function renderTileFace(
  g: Phaser.GameObjects.Graphics,
  tile: Tile,
  width: number,
  height: number,
  radius: number,
  opts: TileFaceOptions = {},
): void {
  const fill = fillColorFor(tile);
  const stroke = opts.overrideStroke ?? strokeColorFor(tile);
  const strokeWidth = opts.overrideStroke !== undefined ? 2 : hasEnchant(tile, 'gold') || hasEnchant(tile, 'silver') || hasEnchant(tile, 'copper') ? 3 : 2;

  g.fillStyle(fill, 1);
  g.lineStyle(strokeWidth, stroke, 1);
  g.fillRoundedRect(-width / 2, -height / 2, width, height, radius);
  g.strokeRoundedRect(-width / 2, -height / 2, width, height, radius);
}

/**
 * 追加角标（doubler 的 ×2、稀有字母的小圆点）。返回创建的 GameObject 列表，
 * 便于调用方一并塞进 container。角标坐标以牌中心为原点。
 */
export function addTileBadges(
  scene: Phaser.Scene,
  tile: Tile,
  width: number,
  height: number,
): Phaser.GameObjects.GameObject[] {
  const badges: Phaser.GameObjects.GameObject[] = [];

  if (hasEnchant(tile, 'doubler')) {
    const bx = width / 2 - 2;
    const by = -height / 2 + 2;
    const badgeBg = scene.add.circle(bx, by, 9, COLORS.enchantDoubler, 0.95).setStrokeStyle(1, 0x1a1420);
    const badgeText = scene.add
      .text(bx, by, `×${tile.mult}`, {
        fontFamily: FONT_BODY,
        fontSize: '9px',
        color: '#1a1420',
        fontStyle: 'bold',
      })
      .setOrigin(0.5);
    badges.push(badgeBg, badgeText);
  }

  // 稀有字母角标：仅当该牌未被 gold/silver/copper 描边"占用"视觉信号时才画，
  // 避免与附魔描边争夺注意力；若同时又是 doubler，角标挪到左上角，doubler 保留右上角。
  if (isRareLetter(tile.letter) && !hasEnchant(tile, 'gold') && !hasEnchant(tile, 'silver') && !hasEnchant(tile, 'copper')) {
    const rx = -width / 2 + 2;
    const ry = -height / 2 + 2;
    const dot = scene.add.circle(rx, ry, 4, COLORS.rareLetterStroke, 1);
    badges.push(dot);
  }

  return badges;
}
