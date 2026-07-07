import type { Dict } from './dict';
import type { Tile } from './tiles';

export interface WordHintOptions {
  minLength?: number;
  extraLegal?: (word: string) => boolean;
}

/**
 * 从当前手牌中找一个可拼合法词。策略偏向教学/解卡手:优先更长,同长度按字母序稳定。
 * 使用 dict.hasPrefix 剪枝,不需要枚举完整词典。
 */
export function findPlayableWordHint(hand: readonly Tile[], dict: Dict, options: WordHintOptions = {}): string | null {
  const minLength = options.minLength ?? 3;
  const counts = new Map<string, number>();
  for (const tile of hand) {
    const letter = (tile.asLetter ?? tile.letter).toUpperCase();
    counts.set(letter, (counts.get(letter) ?? 0) + 1);
  }
  const letters = Array.from(counts.keys()).sort();
  let best: string | null = null;

  function consider(word: string): void {
    if (word.length < minLength || !dict.isWord(word)) return;
    if (options.extraLegal && !options.extraLegal(word)) return;
    if (best === null || word.length > best.length || (word.length === best.length && word < best)) {
      best = word;
    }
  }

  function dfs(prefix: string): void {
    if (prefix.length > 0) {
      if (!dict.hasPrefix(prefix)) return;
      consider(prefix);
    }

    for (const letter of letters) {
      const remaining = counts.get(letter) ?? 0;
      if (remaining <= 0) continue;
      counts.set(letter, remaining - 1);
      dfs(prefix + letter);
      counts.set(letter, remaining);
    }
  }

  dfs('');
  return best;
}
