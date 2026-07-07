/**
 * 每日挑战种子(T追加):纯函数层,不依赖浏览器。UI 可用 isDailyRequested()
 * 判断 `?daily=1`,再用 dailySeed() 构造 Run,保证同一天同一套关卡/Boss/商店随机。
 */

const DAILY_PREFIX = 'Wordwitch Daily';

export function utcDateKey(date: Date): string {
  const y = date.getUTCFullYear();
  const m = `${date.getUTCMonth() + 1}`.padStart(2, '0');
  const d = `${date.getUTCDate()}`.padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function seedFromKey(key: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < key.length; i++) {
    hash ^= key.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash;
}

export function dailySeed(date: Date = new Date()): number {
  return seedFromKey(`${DAILY_PREFIX}:${utcDateKey(date)}`);
}

export function dailyLabel(date: Date = new Date()): string {
  return `每日挑战 ${utcDateKey(date)}`;
}

export function isDailyRequested(search?: string): boolean {
  try {
    const query = search ?? (typeof location === 'undefined' ? '' : location.search);
    return new URLSearchParams(query).get('daily') === '1';
  } catch {
    return false;
  }
}
