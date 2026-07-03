/**
 * localStorage 存档封装(docs/save.md T18)。UI 层专用——不属于 src/engine 纯逻辑层,
 * 允许直接依赖浏览器 API。未来若换 Capacitor Preferences,只需替换本文件内部实现,
 * 对外的 writeSave/readSave/clearSave/hasSave 四个函数签名保持不变。
 *
 * 测试说明:vitest.config.ts 用的是 `environment: 'node'`(非 jsdom),而 Node 的全局
 * `localStorage`(Node 22+)默认是无实际存储的空壳,除非带 --localstorage-file 启动
 * (见 `node --help`)。为了不改动 vitest.config.ts / 不新增 jsdom 依赖(超出本任务范围),
 * 这里用 `setStorageForTesting()` 注入一个内存实现的 Storage-like 对象供 tests/save.test.ts
 * 使用;不注入时默认惰性访问全局 `localStorage`(浏览器/Capacitor WebView 环境下就是真实实现)。
 */
import { SAVE_VERSION, type SaveData } from '../engine/save';
import { META_VERSION, type MetaProgress } from '../engine/meta';
import { SETTINGS_VERSION, type GameSettings } from '../engine/settings';

const KEY = 'wordwitch.save.v1';
const META_KEY = 'wordwitch.meta.v1';
const SETTINGS_KEY = 'wordwitch.settings.v1';

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

let injectedStorage: StorageLike | null = null;

/** 仅供测试使用:注入一个内存 Storage 实现,绕开 Node 环境下不可用的全局 localStorage。 */
export function setStorageForTesting(storage: StorageLike | null): void {
  injectedStorage = storage;
}

function getStorage(): StorageLike {
  return injectedStorage ?? localStorage;
}

export function writeSave(data: SaveData): void {
  getStorage().setItem(KEY, JSON.stringify(data));
}

/** 解析 + version 校验;JSON 损坏或 version 不符时视为无存档,返回 null(不抛)。 */
export function readSave(): SaveData | null {
  try {
    const raw = getStorage().getItem(KEY);
    if (raw === null) return null;
    const parsed = JSON.parse(raw) as SaveData;
    if (!parsed || parsed.version !== SAVE_VERSION) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function clearSave(): void {
  getStorage().removeItem(KEY);
}

export function hasSave(): boolean {
  return getStorage().getItem(KEY) !== null;
}

// ---- 元进度(跨局持久,docs/meta.md T19)。与上方单局存档分开存,KEY 不同。 ----

export function writeMeta(m: MetaProgress): void {
  getStorage().setItem(META_KEY, JSON.stringify(m));
}

/** 解析 + version 校验;JSON 损坏或 version 不符时视为无元进度,返回 null(不抛)。 */
export function readMeta(): MetaProgress | null {
  try {
    const raw = getStorage().getItem(META_KEY);
    if (raw === null) return null;
    const parsed = JSON.parse(raw) as MetaProgress;
    if (!parsed || parsed.version !== META_VERSION) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function clearMeta(): void {
  getStorage().removeItem(META_KEY);
}

export function hasMeta(): boolean {
  return getStorage().getItem(META_KEY) !== null;
}

// ---- 用户设置(音效/音量/震动/左手模式,T24)。与存档/元进度分开存,KEY 不同。 ----

export function writeSettings(s: GameSettings): void {
  getStorage().setItem(SETTINGS_KEY, JSON.stringify(s));
}

/** 解析 + version 校验;JSON 损坏或 version 不符时视为无设置,返回 null(不抛)。 */
export function readSettings(): GameSettings | null {
  try {
    const raw = getStorage().getItem(SETTINGS_KEY);
    if (raw === null) return null;
    const parsed = JSON.parse(raw) as GameSettings;
    if (!parsed || parsed.version !== SETTINGS_VERSION) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function clearSettings(): void {
  getStorage().removeItem(SETTINGS_KEY);
}

export function hasSettings(): boolean {
  return getStorage().getItem(SETTINGS_KEY) !== null;
}
