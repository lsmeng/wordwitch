/**
 * 词典前缀压缩编解码(纯逻辑,无 Node/Phaser 依赖)。docs/dict.md 唯一真源。
 *
 * dict.bin 格式:
 * [4 字节 LE uint32] 词数 N
 * 然后 N 条记录,每条:
 *   [1 字节] shared = 与上一词共享前缀长度(首词为 0)
 *   [1 字节] suffixLen = 本词去掉共享前缀后的字节数
 *   [suffixLen 字节] suffix(ASCII a-z)
 *
 * 放在 src/engine/ 是为了让运行期 dict.ts(浏览器打包)与构建期 build-dict.ts(Node)
 * 共用同一份纯函数,且引擎层不依赖 scripts/(避免 Node 全局泄漏进浏览器包)。
 */

/** 过滤:只保留 /^[a-z]{2,}$/,不做去重/排序(调用方负责) */
export function filterWords(lines: string[]): string[] {
  const re = /^[a-z]{2,}$/;
  return lines.filter((w) => re.test(w));
}

/** 去重 + 升序排序 */
export function normalizeWords(words: string[]): string[] {
  const uniq = Array.from(new Set(words));
  uniq.sort();
  return uniq;
}

/** 计算两个字符串共享的前缀长度 */
function sharedPrefixLen(a: string, b: string): number {
  const max = Math.min(a.length, b.length);
  let i = 0;
  while (i < max && a[i] === b[i]) i++;
  return i;
}

/**
 * 前缀压缩编码:升序词表 → dict.bin 字节内容。
 * 词长/共享前缀长度必须 ≤255(ENABLE 恒成立),否则抛错。
 */
export function encodeWords(words: string[]): Uint8Array {
  const records: { shared: number; suffix: string }[] = [];
  let prev = '';
  for (const w of words) {
    const shared = prev === '' ? 0 : sharedPrefixLen(prev, w);
    const suffix = w.slice(shared);
    if (shared > 255) {
      throw new Error(`共享前缀长度越界(>255): "${w}" 与上一词共享 ${shared} 字节`);
    }
    if (suffix.length > 255) {
      throw new Error(`suffix 长度越界(>255): "${w}" 的 suffix 长度为 ${suffix.length}`);
    }
    records.push({ shared, suffix });
    prev = w;
  }

  let totalBytes = 4; // uint32 词数
  for (const r of records) totalBytes += 2 + r.suffix.length;

  const buf = new Uint8Array(totalBytes);
  const view = new DataView(buf.buffer);
  view.setUint32(0, words.length, true);

  let offset = 4;
  for (const r of records) {
    buf[offset++] = r.shared;
    buf[offset++] = r.suffix.length;
    for (let i = 0; i < r.suffix.length; i++) {
      buf[offset++] = r.suffix.charCodeAt(i);
    }
  }
  return buf;
}

/** 前缀压缩解码:dict.bin 内容(ArrayBuffer)→ 升序词表 */
export function decodeWords(buf: ArrayBuffer): string[] {
  const view = new DataView(buf);
  const bytes = new Uint8Array(buf);
  const n = view.getUint32(0, true);
  const words: string[] = new Array(n);

  let offset = 4;
  let prev = '';
  for (let i = 0; i < n; i++) {
    const shared = bytes[offset++];
    const suffixLen = bytes[offset++];
    let suffix = '';
    for (let j = 0; j < suffixLen; j++) {
      suffix += String.fromCharCode(bytes[offset++]);
    }
    const word = prev.slice(0, shared) + suffix;
    words[i] = word;
    prev = word;
  }
  return words;
}
