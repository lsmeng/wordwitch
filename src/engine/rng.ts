/**
 * 可复现随机数源。引擎层禁止直接用 Math.random();所有随机性走注入的 Rng。
 * 用 mulberry32:32 位种子,快速、分布够好,支持每日挑战(同种子同牌序)。
 */
export interface Rng {
  /** [0,1) 均匀分布 */
  next(): number;
  /** [0,max) 整数 */
  int(max: number): number;
  /** [min,max] 闭区间整数 */
  range(min: number, max: number): number;
  /** 从数组中等概率取一个元素(数组非空) */
  pick<T>(arr: readonly T[]): T;
  /** 返回洗牌后的新数组(不改原数组),Fisher–Yates */
  shuffle<T>(arr: readonly T[]): T[];
  /** 当前内部状态,用于存档/恢复 */
  state(): number;
}

export function makeRng(seed: number): Rng {
  let a = seed >>> 0;
  const next = (): number => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const int = (max: number): number => Math.floor(next() * max);
  return {
    next,
    int,
    range: (min, max) => min + int(max - min + 1),
    pick: (arr) => arr[int(arr.length)],
    shuffle: (arr) => {
      const out = arr.slice();
      for (let i = out.length - 1; i > 0; i--) {
        const j = int(i + 1);
        [out[i], out[j]] = [out[j], out[i]];
      }
      return out;
    },
    state: () => a >>> 0,
  };
}

/**
 * 从已保存的内部状态精确恢复一个 Rng(存档/读档用,T18)。
 * 与 makeRng(seed) 共享同一套 mulberry32 推进逻辑,唯一区别是初始内部状态
 * 直接取自之前 rng.state() 的返回值,而不是种子本身——因此从这里恢复后
 * 调用 next()/int()/pick()/shuffle() 产生的序列与"原 rng 在保存那一刻之后"
 * 的序列完全一致。不改变 makeRng 的既有行为(纯加法)。
 */
export function makeRngFromState(state: number): Rng {
  return makeRng(state);
}

/** 把任意字符串种子(如每日挑战日期)转成 32 位数字种子 */
export function hashSeed(str: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}
