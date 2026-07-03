import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { encodeWords, decodeWords, filterWords, normalizeWords } from '@engine/dictCodec';
import { loadDict } from '@engine/dict';

const __dirname = dirname(fileURLToPath(import.meta.url));

/** 小型内联词表(几十词),覆盖边界情形:
 * - 单字母不应出现('q'太短,过滤阶段就会丢弃,这里模拟已过滤后的词表)
 * - 'qu' 前缀存在('quiz'),'zx' 前缀不存在
 * - 大小写不敏感('cat' / 'CAT')
 * - 未知词 'zzzz'
 */
const FIXTURE_WORDS = normalizeWords(
  filterWords([
    'cat',
    'cats',
    'dog',
    'dogs',
    'quiz',
    'quiet',
    'quixotic',
    'witch',
    'witches',
    'wizard',
    'ab',
    'ace',
    'act',
    'add',
    'ado',
    'adz',
    'aft',
    'age',
    'ago',
    'aid',
    'ail',
    'aim',
    'air',
    'ale',
    'all',
    'q', // 单字母,filterWords 会丢弃
    '123', // 异常行,filterWords 会丢弃
    'Cat', // 含大写,filterWords 会丢弃(/^[a-z]{2,}$/ 不匹配)
  ]),
);

/** Uint8Array → 独立的 ArrayBuffer(避免共享底层 buffer 造成的类型/别名问题) */
function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  return bytes.slice().buffer as ArrayBuffer;
}

function buildFixtureDict() {
  const bin = encodeWords(FIXTURE_WORDS);
  return loadDict(toArrayBuffer(bin));
}

describe('filterWords / normalizeWords', () => {
  it('过滤掉不满足 /^[a-z]{2,}$/ 的行,并去重排序', () => {
    expect(FIXTURE_WORDS).not.toContain('q');
    expect(FIXTURE_WORDS).not.toContain('123');
    expect(FIXTURE_WORDS).not.toContain('Cat');
    const sorted = [...FIXTURE_WORDS].sort();
    expect(FIXTURE_WORDS).toEqual(sorted);
    expect(new Set(FIXTURE_WORDS).size).toBe(FIXTURE_WORDS.length);
  });
});

describe('前缀压缩编码/解码往返', () => {
  it('decode(encode(words)) === 原升序词表', () => {
    const bin = encodeWords(FIXTURE_WORDS);
    const decoded = decodeWords(toArrayBuffer(bin));
    expect(decoded).toEqual(FIXTURE_WORDS);
  });

  it('对大量随机生成的升序词表也能往返(压力抽样)', () => {
    // 用固定字符串枚举而非 Math.random(测试文件不受引擎层 ESLint 限制,但这里刻意不用随机以保持确定性)
    const words = normalizeWords(
      filterWords(
        Array.from({ length: 500 }, (_, i) => {
          const base = i.toString(36).padStart(4, 'a').replace(/[^a-z]/g, 'a');
          return `word${base}`;
        }),
      ),
    );
    const bin = encodeWords(words);
    expect(decodeWords(toArrayBuffer(bin))).toEqual(words);
  });

  it('空词表编码/解码', () => {
    const bin = encodeWords([]);
    expect(decodeWords(toArrayBuffer(bin))).toEqual([]);
  });
});

describe('loadDict — isWord', () => {
  const dict = buildFixtureDict();

  it('已收录词返回 true', () => {
    expect(dict.isWord('cat')).toBe(true);
    expect(dict.isWord('witch')).toBe(true);
  });

  it('大小写不敏感', () => {
    expect(dict.isWord('CAT')).toBe(true);
    expect(dict.isWord('Cat')).toBe(true);
    expect(dict.isWord('WITCH')).toBe(true);
  });

  it('未收录词返回 false', () => {
    expect(dict.isWord('zzzz')).toBe(false);
  });

  it('单字母不收录', () => {
    expect(dict.isWord('q')).toBe(false);
    expect(dict.isWord('a')).toBe(false);
  });

  it('size 与词表长度一致', () => {
    expect(dict.size).toBe(FIXTURE_WORDS.length);
  });
});

describe('loadDict — hasPrefix', () => {
  const dict = buildFixtureDict();

  it("'qu' 前缀存在(quiz/quiet/quixotic)", () => {
    expect(dict.hasPrefix('qu')).toBe(true);
  });

  it("'zx' 前缀不存在", () => {
    expect(dict.hasPrefix('zx')).toBe(false);
  });

  it('大小写不敏感', () => {
    expect(dict.hasPrefix('QU')).toBe(true);
  });

  it('完整词本身也是自己的前缀', () => {
    expect(dict.hasPrefix('cat')).toBe(true);
  });

  it('空字符串前缀在非空词表下应为 true(所有词都以空串开头)', () => {
    expect(dict.hasPrefix('')).toBe(true);
  });
});

describe('loadDict — tier (v1 占位)', () => {
  const dict = buildFixtureDict();

  it('isWord→0', () => {
    expect(dict.tier('cat')).toBe(0);
    expect(dict.tier('WITCH')).toBe(0);
  });

  it('非词→-1', () => {
    expect(dict.tier('zzzz')).toBe(-1);
  });
});

describe('集成:真实 dict.bin(若不存在则 skip)', () => {
  const binPath = resolve(__dirname, '../public/assets/dict.bin');
  const hasBin = existsSync(binPath);

  it.skipIf(!hasBin)('抽查真实词典中的已知词/未知词', () => {
    const raw = readFileSync(binPath);
    const dict = loadDict(toArrayBuffer(raw));

    expect(dict.isWord('witch')).toBe(true);
    expect(dict.isWord('quixotic')).toBe(true);
    expect(dict.isWord('xyzzyq')).toBe(false);
  });

  it.skipIf(!hasBin)('isWord 基准:1e5 次调用,每次 <0.1ms', () => {
    const raw = readFileSync(binPath);
    const dict = loadDict(toArrayBuffer(raw));

    const probes = ['witch', 'quixotic', 'xyzzyq', 'cat', 'zzzz', 'wordwitch'];
    const N = 1e5;
    const start = performance.now();
    for (let i = 0; i < N; i++) {
      dict.isWord(probes[i % probes.length]);
    }
    const elapsed = performance.now() - start;
    const perCall = elapsed / N;
    console.log(`[dict bench] ${N} 次 isWord 耗时 ${elapsed.toFixed(2)}ms,平均 ${perCall.toFixed(5)}ms/次`);
    expect(perCall).toBeLessThan(0.1);
  });
});
