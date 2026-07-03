import Phaser from 'phaser';
import { PreloadScene } from './ui/PreloadScene';
import { HandScene } from './ui/HandScene';
import { GAME_WIDTH, GAME_HEIGHT, COLORS } from './ui/constants';

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'app',
  width: GAME_WIDTH,
  height: GAME_HEIGHT,
  backgroundColor: COLORS.bg,
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
  },
  scene: [PreloadScene, HandScene],
});

// 仅开发环境:把 game 暴露到 window,便于自动化验证/调试(生产构建会被 tree-shake 掉)。
if (import.meta.env.DEV) {
  (window as unknown as { __game: Phaser.Game }).__game = game;
}
