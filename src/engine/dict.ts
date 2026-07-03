/**
 * 词典运行期模块(docs/dict.md 唯一真源)。纯逻辑层:禁止 import 'phaser',禁止 Math.random()。
 *
 * loadDict(buf) 解码 build-dict.ts 产出的前缀压缩二进制(dict.bin),在内存中还原出
 * 升序词表 words[],随后用二分查找提供 isWord / hasPrefix / tier。
 *
 * 基准(2026-07-03 本机实测,见 tests/dict.test.ts 中的基准用例):
 * 对 172,823 词的完整词典(public/assets/dict.bin)跑 1e5 次 isWord 调用:
 * 总耗时约 8.67ms,平均每次约 0.00009ms —— 远低于 <0.1ms 的目标(二分查找 O(log N × 词长))。
 */
import { decodeWords } from './dictCodec';

export interface Dict {
  /** 是否为合法词,大小写不敏感(内部 toLowerCase) */
  isWord(w: string): boolean;
  /** 是否存在以 p 开头的词(大小写不敏感) */
  hasPrefix(p: string): boolean;
  /** 常用度分级。v1(SCOWL 分级缺失时占位):isWord→0,否则 -1 */
  tier(w: string): number;
  /** 词表大小 */
  readonly size: number;
}

/** 二分查找 words 中 target 的下标;找不到返回 -1。要求 words 升序。 */
function binarySearchExact(words: string[], target: string): number {
  let lo = 0;
  let hi = words.length - 1;
  while (lo <= hi) {
    const mid = (lo + hi) >>> 1;
    const w = words[mid];
    if (w === target) return mid;
    if (w < target) lo = mid + 1;
    else hi = mid - 1;
  }
  return -1;
}

/** 二分查找第一个 >= target 的下标(下界),用于前缀查询 */
function lowerBound(words: string[], target: string): number {
  let lo = 0;
  let hi = words.length; // [lo, hi)
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    if (words[mid] < target) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

export function loadDict(buf: ArrayBuffer): Dict {
  const words = decodeWords(buf);

  const isWord = (w: string): boolean => {
    const lower = w.toLowerCase();
    return binarySearchExact(words, lower) !== -1;
  };

  const hasPrefix = (p: string): boolean => {
    const lower = p.toLowerCase();
    const idx = lowerBound(words, lower);
    if (idx >= words.length) return false;
    return words[idx].startsWith(lower);
  };

  const tier = (w: string): number => (isWord(w) ? 0 : -1);

  return {
    isWord,
    hasPrefix,
    tier,
    size: words.length,
  };
}
