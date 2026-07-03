/**
 * Demo 模式配置(T26,docs/design.md 之外的轻量新增——本文件是唯一真源)。
 * 纯逻辑层:禁止 import 'phaser',禁止直接用 Math.random()。
 *
 * Demo 只给试玩者体验前 3 关(第 3 关,即 idx=2 的 Boss 关,通过即视为"Demo 通关"),
 * 商店遗物池收窄到一个体感好、规则易懂的精选子集(DEMO_RELIC_IDS),避免第一次接触
 * 就在 40 个遗物里挑花眼。**不影响完整版(demo=false)行为**——所有既有调用点不传
 * 新参数时,行为与改动前完全一致。
 */

/**
 * 全局默认开关(默认 false = 完整版)。要临时打开可以:
 * 1) 改这里的默认值为 true;或
 * 2) 更推荐:不改代码,浏览器地址栏加 `?demo=1`(见 isDemoRequested()),
 *    RunScene 用 `DEMO_MODE || isDemoRequested()` 决定是否以 demo 方式构造 Run/Shop。
 */
export const DEMO_MODE = false;

/** Demo 只玩到第几关(0-based 关卡数组长度,即 LEVELS.slice(0, DEMO_LEVEL_COUNT))。 */
export const DEMO_LEVEL_COUNT = 3;

/**
 * Demo 精选遗物子集(从 40 个正式遗物里选的 10 个):规则一句话能讲清、上手立刻有反馈、
 * 覆盖元音/辅音/回文/长度/连击等几类常见机制,不含需要长局养成或复杂条件叠加的遗物。
 */
export const DEMO_RELIC_IDS: readonly string[] = [
  'vowel-storm',
  'consonant-wall',
  'palindrome-mirror',
  's-cult',
  'inkpot',
  'short-spell',
  'twin-letter',
  'rainbow',
  'seven-seal',
  'witch-favor',
];

/**
 * 从 URL 查询参数判定是否请求 demo 模式(?demo=1)。非浏览器环境(如 Node 测试、SSR)
 * 或 window/location 不可用时安全返回 false,不抛异常。
 */
export function isDemoRequested(): boolean {
  try {
    if (typeof window === 'undefined' || typeof window.location === 'undefined') return false;
    const params = new URLSearchParams(window.location.search);
    return params.get('demo') === '1';
  } catch {
    return false;
  }
}
