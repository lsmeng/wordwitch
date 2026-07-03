/**
 * 构建期词典编译脚本(docs/dict.md 唯一真源)。
 *
 * `npm run build-dict`:读 public/assets/enable1.txt → 过滤/去重/排序 →
 * 前缀压缩(front-coding)写出 public/assets/dict.bin。
 *
 * 纯编解码逻辑在 src/engine/dictCodec.ts(运行期 dict.ts 与本脚本共用),
 * 本文件只负责 Node 文件 I/O 与命令行入口。
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { filterWords, normalizeWords, encodeWords } from '../src/engine/dictCodec';

function main(): void {
  const here = dirname(fileURLToPath(import.meta.url));
  const srcPath = resolve(here, '../public/assets/enable1.txt');
  const outPath = resolve(here, '../public/assets/dict.bin');

  const raw = readFileSync(srcPath, 'utf-8');
  const lines = raw.split('\n').map((l) => l.trim()).filter((l) => l.length > 0);

  const words = normalizeWords(filterWords(lines));

  const bin = encodeWords(words);
  writeFileSync(outPath, bin);

  const gzipEstimate = Math.round(bin.byteLength * 0.35); // 粗略估算,英文文本典型压缩比
  console.log(`词数: ${words.length}`);
  console.log(`dict.bin 字节数: ${bin.byteLength}`);
  console.log(`预估 gzip 体积: ~${gzipEstimate} 字节(粗略估算,未实际压缩)`);
}

main();
