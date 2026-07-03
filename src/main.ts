import Phaser from 'phaser';
import { PreloadScene } from './ui/PreloadScene';
import { HandScene } from './ui/HandScene';
import { GAME_WIDTH, GAME_HEIGHT, COLORS } from './ui/constants';

new Phaser.Game({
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
