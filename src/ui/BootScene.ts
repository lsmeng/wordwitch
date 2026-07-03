import Phaser from 'phaser';
import { GAME_WIDTH, GAME_HEIGHT } from './constants';

/** 占位启动场景 —— 证明脚手架跑通;后续被 Hand/Shop/Map/Results 场景取代。 */
export class BootScene extends Phaser.Scene {
  constructor() {
    super('Boot');
  }

  create(): void {
    const cx = GAME_WIDTH / 2;
    this.add
      .text(cx, GAME_HEIGHT * 0.4, 'WORDWITCH', {
        fontFamily: 'Georgia, serif',
        fontSize: '48px',
        color: '#e8d5a3',
      })
      .setOrigin(0.5);
    this.add
      .text(cx, GAME_HEIGHT * 0.4 + 56, '字灵', {
        fontFamily: 'Georgia, serif',
        fontSize: '28px',
        color: '#9b7fb0',
      })
      .setOrigin(0.5);
    this.add
      .text(cx, GAME_HEIGHT * 0.5 + 40, 'scaffold ready — 脚手架就绪', {
        fontFamily: 'monospace',
        fontSize: '14px',
        color: '#6b5b7a',
      })
      .setOrigin(0.5);
  }
}
