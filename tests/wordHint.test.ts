import { describe, it, expect } from 'vitest';
import { findPlayableWordHint } from '@engine/wordHint';
import { loadDict, type Dict } from '@engine/dict';
import { encodeWords, filterWords, normalizeWords } from '@engine/dictCodec';
import type { Tile } from '@engine/tiles';

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  return bytes.slice().buffer as ArrayBuffer;
}

function buildDict(words: string[]): Dict {
  return loadDict(toArrayBuffer(encodeWords(normalizeWords(filterWords(words)))));
}

function tile(letter: string, asLetter?: string): Tile {
  return {
    id: `${letter}#${asLetter ?? 'base'}`,
    letter,
    baseScore: 1,
    bonusScore: 0,
    mult: 1,
    enchants: asLetter ? ['wild'] : [],
    asLetter,
  };
}

describe('findPlayableWordHint', () => {
  it('优先返回可拼的更长合法词', () => {
    const dict = buildDict(['cat', 'cart', 'art']);
    const hint = findPlayableWordHint([tile('C'), tile('A'), tile('R'), tile('T')], dict);
    expect(hint).toBe('CART');
  });

  it('同长度候选按字母序稳定返回', () => {
    const dict = buildDict(['cat', 'act', 'tac']);
    const hint = findPlayableWordHint([tile('C'), tile('A'), tile('T')], dict);
    expect(hint).toBe('ACT');
  });

  it('尊重 Boss extraLegal 限制', () => {
    const dict = buildDict(['cats', 'cart']);
    const hint = findPlayableWordHint([tile('C'), tile('A'), tile('R'), tile('T'), tile('S')], dict, {
      extraLegal: (word) => !word.includes('S'),
    });
    expect(hint).toBe('CART');
  });

  it('支持 wild 的 asLetter', () => {
    const dict = buildDict(['cat']);
    const hint = findPlayableWordHint([tile('X', 'C'), tile('A'), tile('T')], dict);
    expect(hint).toBe('CAT');
  });

  it('没有可拼合法词时返回 null', () => {
    const dict = buildDict(['cat']);
    const hint = findPlayableWordHint([tile('X'), tile('Y'), tile('Z')], dict);
    expect(hint).toBeNull();
  });
});
