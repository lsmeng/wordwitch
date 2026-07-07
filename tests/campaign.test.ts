import { describe, expect, it } from 'vitest';
import {
  CAMPAIGN_CHAPTERS,
  CHARACTER_PROFILES,
  FIXED_CHALLENGES,
  applyCharacterProfile,
  applyFixedChallenge,
  campaignNodeCounts,
  getCampaignChapter,
  getCharacterProfile,
  getFixedChallenge,
  requestedChallenge,
  requestedCharacter,
} from '@engine/campaign';
import { Run } from '@engine/run';
import { makeEventBus } from '@engine/events';
import { loadDict } from '@engine/dict';
import { encodeWords, filterWords, normalizeWords } from '@engine/dictCodec';
import { makeStartingDeck } from '@engine/tiles';

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  return bytes.slice().buffer as ArrayBuffer;
}

function buildDict() {
  return loadDict(toArrayBuffer(encodeWords(normalizeWords(filterWords(['cat', 'dog'])))));
}

describe('campaign configuration', () => {
  it('has three chapters with boss endpoints and route variety', () => {
    expect(CAMPAIGN_CHAPTERS).toHaveLength(3);
    for (const chapter of CAMPAIGN_CHAPTERS) {
      const counts = campaignNodeCounts(chapter);
      expect(counts.boss).toBe(1);
      expect(counts.shop).toBeGreaterThanOrEqual(1);
      expect(chapter.nodes[chapter.nodes.length - 1]?.kind).toBe('boss');
      expect(getCampaignChapter(chapter.id)).toBe(chapter);
    }
  });

  it('has distinct starter profiles', () => {
    expect(CHARACTER_PROFILES.length).toBeGreaterThanOrEqual(4);
    expect(new Set(CHARACTER_PROFILES.map((c) => c.id)).size).toBe(CHARACTER_PROFILES.length);
    expect(getCharacterProfile('apprentice')?.startingMoney).toBe(0);
    expect(getCharacterProfile('gambler')?.startingMoney).toBeGreaterThan(0);
    expect(getCharacterProfile('oracle')?.startingScrollIds).toContain('S15');
  });

  it('has ten fixed challenges with stable seeds', () => {
    expect(FIXED_CHALLENGES).toHaveLength(10);
    expect(new Set(FIXED_CHALLENGES.map((c) => c.id)).size).toBe(FIXED_CHALLENGES.length);
    for (const challenge of FIXED_CHALLENGES) {
      expect(challenge.seed).toBeGreaterThan(0);
      expect(challenge.ruleTags.length).toBeGreaterThan(0);
      expect(getFixedChallenge(challenge.id)).toBe(challenge);
    }
    expect(FIXED_CHALLENGES.filter((c) => c.modifiers).length).toBeGreaterThanOrEqual(8);
  });

  it('can resolve requested challenge query params', () => {
    expect(requestedChallenge('?challenge=boss-rush')?.id).toBe('boss-rush');
    expect(requestedChallenge('?challenge=nope')).toBeUndefined();
    expect(requestedChallenge('?daily=1')).toBeUndefined();
  });

  it('can resolve requested character query params', () => {
    expect(requestedCharacter('?character=curator')?.id).toBe('curator');
    expect(requestedCharacter('?character=nope')).toBeUndefined();
    expect(requestedCharacter('?daily=1')).toBeUndefined();
  });

  it('applies starter profile resources to a run', () => {
    const run = new Run(1, makeStartingDeck(), buildDict(), makeEventBus(), true);
    const curator = getCharacterProfile('curator')!;
    applyCharacterProfile(run, curator);
    expect(run.owned.map((r) => r.id)).toContain('word-scholar');

    const oracle = getCharacterProfile('oracle')!;
    applyCharacterProfile(run, oracle);
    expect(run.scrolls).toContain('S15');

    const gambler = getCharacterProfile('gambler')!;
    applyCharacterProfile(run, gambler);
    expect(run.money).toBe(gambler.startingMoney);
  });

  it('applies fixed challenge modifiers to a run', () => {
    const run = new Run(1, makeStartingDeck(), buildDict(), makeEventBus(), true);

    applyFixedChallenge(run, getFixedChallenge('short-and-sweet')!);
    expect(run.owned.map((r) => r.id)).toContain('tiny-titan');

    applyFixedChallenge(run, getFixedChallenge('rare-letter-hunt')!);
    expect(run.deckTiles.some((t) => t.letter === 'Q')).toBe(true);
    expect(run.deckTiles.some((t) => t.letter === 'Z')).toBe(true);

    applyFixedChallenge(run, getFixedChallenge('shopkeeper')!);
    expect(run.money).toBeGreaterThanOrEqual(6);
  });
});
