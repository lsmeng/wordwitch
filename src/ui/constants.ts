/** 竖屏基准分辨率(iPhone 逻辑像素级)——所有 UI 布局以此为基准,再等比缩放适配。 */
export const GAME_WIDTH = 390;
export const GAME_HEIGHT = 844;
export const MIN_TOUCH_SIZE = 44;

export const APP_VERSION = '0.1.0';
export const APP_BUILD_LABEL = import.meta.env.VITE_BUILD_LABEL ?? 'local';

/**
 * 字体(计划书 §4.1:标题 Cinzel/Pirata One 魔女感,牌面/正文 Inter 高可读)。
 * 通过 index.html 的 Google Fonts 链接加载;找不到时逐级回退到系统字体,不会白屏。
 */
export const FONT_TITLE = "'Cinzel', 'PingFang SC', 'Hiragino Sans GB', 'Noto Sans CJK SC', Georgia, serif";
export const FONT_BODY = "'PingFang SC', 'Hiragino Sans GB', 'Noto Sans CJK SC', 'Microsoft YaHei', 'Inter', -apple-system, sans-serif";

export const COLORS = {
  bg: 0x1a1420,
  parchment: 0xe8d5a3,
  witch: 0x9b7fb0,
  legalGreen: 0x4caf50,
  illegalGray: 0x6b5b7a,
  tileStroke: 0x3a2f1a,
  slotHighlight: 0xd4af37,
  redrawMark: 0xe05a5a,
  scrollButton: 0x4a3f6b,
  bossWarn: 0xe05a5a,

  // T22 牌面变体(程序化零图片):附魔描边色 + 稀有字母描边色。
  enchantCopper: 0xb87333,
  enchantSilver: 0xc0c0c0,
  enchantGold: 0xffd700,
  enchantDoubler: 0xff5a3c, // ×2 角标底色
  wildFill: 0x3d2a52, // wild 特殊底色(区别于常规 parchment)
  rareLetterStroke: 0x8b1fd6, // Q/Z/X/J 稀有字母描边/角标色
} as const;
