import Phaser from 'phaser';
import { loadDict } from '../engine/dict';
import { setDict } from './dictHolder';
import { GAME_WIDTH, GAME_HEIGHT, FONT_TITLE } from './constants';

/**
 * 运行期加载词典:fetch dict.bin → loadDict → 存入 dictHolder 单例 → 切到 RunScene(流程控制器)。
 * 加载中显示 Loading…,失败显示错误文字(不自动重试,原型阶段够用)。
 */
export class PreloadScene extends Phaser.Scene {
  constructor() {
    super('Preload');
  }

  create(): void {
    const cx = GAME_WIDTH / 2;
    const cy = GAME_HEIGHT / 2;
    const label = this.add
      .text(cx, cy, 'Loading…', {
        fontFamily: FONT_TITLE,
        fontSize: '24px',
        color: '#e8d5a3',
      })
      .setOrigin(0.5);

    this.loadDictionary(label);
  }

  private async loadDictionary(label: Phaser.GameObjects.Text): Promise<void> {
    try {
      const res = await fetch('./assets/dict.bin');
      if (!res.ok) {
        throw new Error(`dict.bin 加载失败:HTTP ${res.status}`);
      }
      const buf = await res.arrayBuffer();
      const dict = loadDict(buf);
      setDict(dict);
      this.scene.start(this.shouldBypassStartMenu() ? 'Run' : 'Start');
    } catch (err) {
      label.setText(`词典加载失败:${err instanceof Error ? err.message : String(err)}`);
      label.setColor('#e05a5a');
    }
  }

  private shouldBypassStartMenu(): boolean {
    try {
      if (typeof location === 'undefined') return false;
      const params = new URLSearchParams(location.search);
      return params.has('daily') || params.has('challenge') || params.has('character') || params.has('demo');
    } catch {
      return false;
    }
  }
}
