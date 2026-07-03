/** 竖屏基准分辨率(iPhone 逻辑像素级)——所有 UI 布局以此为基准,再等比缩放适配。 */
export const GAME_WIDTH = 390;
export const GAME_HEIGHT = 844;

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
} as const;
