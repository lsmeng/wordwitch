/**
 * 遗物用的纯谓词工具(docs/relics.md「钩子契约」)。
 * 全部是无副作用的纯函数,输入/输出均为大写单词字符串,供各遗物 onScore 判定条件。
 */

const VOWELS = new Set(['A', 'E', 'I', 'O', 'U']);

/** 单词中元音(AEIOU)个数。非字母字符不计入。 */
export function vowelCount(word: string): number {
  let count = 0;
  for (const ch of word.toUpperCase()) {
    if (VOWELS.has(ch)) count += 1;
  }
  return count;
}

/** 单词中辅音(A-Z 中除 AEIOU)个数。非字母字符不计入。 */
export function consonantCount(word: string): number {
  let count = 0;
  for (const ch of word.toUpperCase()) {
    if (ch >= 'A' && ch <= 'Z' && !VOWELS.has(ch)) count += 1;
  }
  return count;
}

/** 是否回文(忽略大小写)。空串/单字母视为回文。 */
export function isPalindrome(word: string): boolean {
  const upper = word.toUpperCase();
  const reversed = upper.split('').reverse().join('');
  return upper === reversed;
}

/** 单词是否以指定字母开头(忽略大小写)。 */
export function startsWith(word: string, ch: string): boolean {
  if (word.length === 0) return false;
  return word[0].toUpperCase() === ch.toUpperCase();
}

/** 单词是否全为辅音(不含任何 AEIOU)。空串视为 false(没有字母可言)。 */
export function allConsonants(word: string): boolean {
  if (word.length === 0) return false;
  return vowelCount(word) === 0;
}

/** 单词中不重复字母的个数(按字母种类去重,忽略大小写)。 */
export function uniqueLetterCount(word: string): number {
  return new Set(word.toUpperCase().split('')).size;
}

/**
 * 单词中"相同字母成对"的数量。
 * 定义:某字母出现 n 次,贡献 floor(n/2) 对(如 3 次贡献 1 对,4 次贡献 2 对)。
 * 例:'LETTER' → T×2, E×2 → 2 对。'AAA' → 1 对。
 */
export function countPairs(word: string): number {
  const counts = new Map<string, number>();
  for (const ch of word.toUpperCase()) {
    counts.set(ch, (counts.get(ch) ?? 0) + 1);
  }
  let pairs = 0;
  for (const n of counts.values()) {
    pairs += Math.floor(n / 2);
  }
  return pairs;
}

/** 单词中指定字母(忽略大小写)出现的次数。 */
export function countChar(word: string, ch: string): number {
  const target = ch.toUpperCase();
  let count = 0;
  for (const c of word.toUpperCase()) {
    if (c === target) count += 1;
  }
  return count;
}

/**
 * 检查词是否为另一个词的前缀或后缀。
 * 例:'CAT' 是 'CATCH' 的前缀,'AT' 是 'CAT' 的后缀。
 */
export function isPrefixOrSuffixOf(word: string, otherWord: string): boolean {
  const upper = word.toUpperCase();
  const other = otherWord.toUpperCase();
  return other.startsWith(upper) || other.endsWith(upper);
}

/** 单词是否以指定字母结尾(忽略大小写)。空串 false。 */
export function endsWith(word: string, ch: string): boolean {
  if (word.length === 0) return false;
  return word[word.length - 1].toUpperCase() === ch.toUpperCase();
}

/**
 * 字母是否严格字母序升序(每个字母严格大于前一个,即天然无重复)。
 * 例:'ABC'→true,'ACE'→true,'AAB'→false(有相等),'CAT'→false。长度 ≤1 视为 true。
 */
export function isStrictlyAscending(word: string): boolean {
  const u = word.toUpperCase();
  for (let i = 1; i < u.length; i++) {
    if (u[i] <= u[i - 1]) return false;
  }
  return true;
}

/** 首字母是否等于末字母(忽略大小写)。长度 <2 视为 false(需两个不同位置)。 */
export function firstEqualsLast(word: string): boolean {
  if (word.length < 2) return false;
  return word[0].toUpperCase() === word[word.length - 1].toUpperCase();
}

/** 出现次数最多的那个字母的出现次数(忽略大小写)。空串 0。 */
export function maxSameLetterCount(word: string): number {
  const counts = new Map<string, number>();
  let max = 0;
  for (const ch of word.toUpperCase()) {
    const n = (counts.get(ch) ?? 0) + 1;
    counts.set(ch, n);
    if (n > max) max = n;
  }
  return max;
}

/** 是否存在相邻两个元音(如 'QUEUE'、'OA')。 */
export function hasAdjacentVowels(word: string): boolean {
  const u = word.toUpperCase();
  for (let i = 1; i < u.length; i++) {
    if (VOWELS.has(u[i]) && VOWELS.has(u[i - 1])) return true;
  }
  return false;
}

/** 是否存在连续 n 个辅音。非 A-Z 字符会打断连续段。 */
export function hasConsonantRun(word: string, runLength: number): boolean {
  if (runLength <= 0) return true;
  let streak = 0;
  for (const ch of word.toUpperCase()) {
    if (ch >= 'A' && ch <= 'Z' && !VOWELS.has(ch)) {
      streak += 1;
      if (streak >= runLength) return true;
    } else {
      streak = 0;
    }
  }
  return false;
}
