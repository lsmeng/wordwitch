import { describe, expect, it } from 'vitest';
import { summarizeNewWords, wordInsight, wordRarity } from '@engine/lexicon';

describe('lexicon helpers', () => {
  it('returns definitions for built-in common words', () => {
    const insight = wordInsight('witch');
    expect(insight.word).toBe('WITCH');
    expect(insight.known).toBe(true);
    expect(insight.definition).toContain('magic');
    expect(insight.label).toContain('WITCH:');
  });

  it('marks long unknown words as rare', () => {
    expect(wordRarity('retinal')).toBe('rare');
    expect(wordInsight('retinal').label).toContain('罕见词');
  });

  it('summarizes newly played words against career words', () => {
    expect(summarizeNewWords(['cat', 'retinal', 'cat'], ['CAT'])).toBe('本局新增 1 个生涯词,其中 1 个罕见词。');
    expect(summarizeNewWords(['cat'], ['CAT'])).toBe('本局没有新增生涯词。');
  });
});
