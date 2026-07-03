/**
 * 用户设置(T24)。纯逻辑层:禁止 import 'phaser',禁止 Math.random()
 * (此文件本身不产生随机数)。与单局存档(src/engine/save.ts)/元进度
 * (src/engine/meta.ts)分开持久化——见 src/save/storage.ts 的
 * writeSettings/readSettings(KEY='wordwitch.settings.v1')。
 */

export const SETTINGS_VERSION = 1;

export interface GameSettings {
  version: number;
  sfxOn: boolean;
  volume: number; // 0..1,钳制见 clampVolume()
  vibrationOn: boolean;
  leftHanded: boolean;
}

export function defaultSettings(): GameSettings {
  return {
    version: SETTINGS_VERSION,
    sfxOn: true,
    volume: 0.8,
    vibrationOn: true,
    leftHanded: false,
  };
}

/** 音量钳制在 [0, 1](UI 侧 +/- 按钮、任何 setter 均应过一遍此函数,防止越界)。 */
export function clampVolume(v: number): number {
  if (Number.isNaN(v)) return 0;
  return Math.min(1, Math.max(0, v));
}
