import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { SETTINGS_VERSION, defaultSettings, clampVolume, normalizeSettings, type GameSettings } from '@engine/settings';
import {
  writeSettings,
  readSettings,
  clearSettings,
  hasSettings,
  setStorageForTesting,
  type StorageLike,
} from '../src/save/storage';

describe('defaultSettings', () => {
  it('字段齐全,给出合理默认值', () => {
    const s = defaultSettings();
    expect(s.version).toBe(SETTINGS_VERSION);
    expect(s.sfxOn).toBe(true);
    expect(s.musicOn).toBe(true);
    expect(s.volume).toBe(0.8);
    expect(s.vibrationOn).toBe(true);
    expect(s.leftHanded).toBe(false);
    expect(s.reducedMotion).toBe(false);
  });
});

describe('clampVolume', () => {
  it('钳制在 [0, 1] 区间内', () => {
    expect(clampVolume(-0.5)).toBe(0);
    expect(clampVolume(0)).toBe(0);
    expect(clampVolume(0.5)).toBe(0.5);
    expect(clampVolume(1)).toBe(1);
    expect(clampVolume(1.5)).toBe(1);
  });

  it('NaN 钳制为 0', () => {
    expect(clampVolume(Number.NaN)).toBe(0);
  });
});

describe('normalizeSettings', () => {
  it('补齐新增字段并钳制音量', () => {
    expect(
      normalizeSettings({
        version: SETTINGS_VERSION,
        sfxOn: false,
        musicOn: false,
        volume: 1.4,
        vibrationOn: false,
        leftHanded: true,
      }),
    ).toEqual({
      version: SETTINGS_VERSION,
      sfxOn: false,
      musicOn: false,
      volume: 1,
      vibrationOn: false,
      leftHanded: true,
      reducedMotion: false,
    });
  });

  it('版本不符返回 null', () => {
    expect(normalizeSettings({ version: SETTINGS_VERSION + 1 })).toBeNull();
  });
});

describe('localStorage 设置往返', () => {
  /**
   * 同 tests/save.test.ts / tests/meta.test.ts 的做法:vitest.config.ts 用
   * `environment: 'node'`,Node 全局 localStorage 默认是空壳,注入内存 Storage
   * 实现验证 storage.ts 的逻辑本身(JSON 序列化/版本校验/异常处理)。
   */
  function makeMemoryStorage(): StorageLike {
    const map = new Map<string, string>();
    return {
      getItem: (k) => map.get(k) ?? null,
      setItem: (k, v) => {
        map.set(k, v);
      },
      removeItem: (k) => {
        map.delete(k);
      },
    };
  }

  beforeEach(() => {
    setStorageForTesting(makeMemoryStorage());
  });

  afterEach(() => {
    setStorageForTesting(null);
  });

  function makeSampleSettings(): GameSettings {
    return {
      version: SETTINGS_VERSION,
      sfxOn: false,
      musicOn: false,
      volume: 0.3,
      vibrationOn: false,
      leftHanded: true,
      reducedMotion: true,
    };
  }

  it('hasSettings 初始为 false;writeSettings 后 readSettings 往返相等,hasSettings 变 true', () => {
    expect(hasSettings()).toBe(false);
    expect(readSettings()).toBeNull();

    const s = makeSampleSettings();
    writeSettings(s);

    expect(hasSettings()).toBe(true);
    expect(readSettings()).toEqual(s);
  });

  it('readSettings 遇到非法 JSON 返回 null(不抛)', () => {
    const storage = makeMemoryStorage();
    setStorageForTesting(storage);
    storage.setItem('wordwitch.settings.v1', '{not valid json');

    expect(() => readSettings()).not.toThrow();
    expect(readSettings()).toBeNull();
  });

  it('readSettings 遇到版本不符返回 null', () => {
    const s = { ...makeSampleSettings(), version: SETTINGS_VERSION + 1 };
    writeSettings(s);
    expect(readSettings()).toBeNull();
  });

  it('readSettings 兼容旧设置缺少 reducedMotion 字段', () => {
    const storage = makeMemoryStorage();
    setStorageForTesting(storage);
    storage.setItem(
      'wordwitch.settings.v1',
      JSON.stringify({
        version: SETTINGS_VERSION,
        sfxOn: false,
        volume: 0.2,
        vibrationOn: false,
        leftHanded: true,
      }),
    );

    expect(readSettings()).toEqual({
      version: SETTINGS_VERSION,
      sfxOn: false,
      musicOn: true,
      volume: 0.2,
      vibrationOn: false,
      leftHanded: true,
      reducedMotion: false,
    });
  });

  it('clearSettings 后 hasSettings=false 且 readSettings=null', () => {
    writeSettings(makeSampleSettings());
    expect(hasSettings()).toBe(true);

    clearSettings();

    expect(hasSettings()).toBe(false);
    expect(readSettings()).toBeNull();
  });
});
