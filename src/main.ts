import Phaser from 'phaser';
import { PreloadScene } from './ui/PreloadScene';
import { StartScene } from './ui/StartScene';
import { RunScene } from './ui/RunScene';
import { HandScene } from './ui/HandScene';
import { ShopScene } from './ui/ShopScene';
import { StatsScene } from './ui/StatsScene';
import { SettingsScene } from './ui/SettingsScene';
import { RouteScene } from './ui/RouteScene';
import { EventScene } from './ui/EventScene';
import { CollectionScene } from './ui/CollectionScene';
import { GAME_WIDTH, GAME_HEIGHT, COLORS } from './ui/constants';

// 场景注册:PreloadScene(加载词典)→ RunScene(流程控制器,常驻)。
// HandScene / ShopScene / StatsScene / SettingsScene 由 RunScene 按 run.status/用户点击用
// scene.launch() 按需启动,不在启动时自启动。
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
  scene: [
    PreloadScene,
    StartScene,
    RunScene,
    HandScene,
    ShopScene,
    StatsScene,
    SettingsScene,
    RouteScene,
    EventScene,
    CollectionScene,
  ],
});

// 仅开发环境:把 game 暴露到 window,便于自动化验证/调试(生产构建会被 tree-shake 掉)。
if (import.meta.env.DEV) {
  (window as unknown as { __game: Phaser.Game }).__game = game;
}
