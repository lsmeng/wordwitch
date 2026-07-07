import { describe, expect, it } from 'vitest';
import {
  CAMPAIGN_CHAPTERS,
  CHARACTER_PROFILES,
  FIXED_CHALLENGES,
  campaignNodeCounts,
  getCampaignChapter,
  getCharacterProfile,
  getFixedChallenge,
  requestedChallenge,
} from '@engine/campaign';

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
    expect(CHARACTER_PROFILES.length).toBeGreaterThanOrEqual(3);
    expect(new Set(CHARACTER_PROFILES.map((c) => c.id)).size).toBe(CHARACTER_PROFILES.length);
    expect(getCharacterProfile('apprentice')?.startingMoney).toBe(0);
    expect(getCharacterProfile('gambler')?.startingMoney).toBeGreaterThan(0);
  });

  it('has ten fixed challenges with stable seeds', () => {
    expect(FIXED_CHALLENGES).toHaveLength(10);
    expect(new Set(FIXED_CHALLENGES.map((c) => c.id)).size).toBe(FIXED_CHALLENGES.length);
    for (const challenge of FIXED_CHALLENGES) {
      expect(challenge.seed).toBeGreaterThan(0);
      expect(challenge.ruleTags.length).toBeGreaterThan(0);
      expect(getFixedChallenge(challenge.id)).toBe(challenge);
    }
  });

  it('can resolve requested challenge query params', () => {
    expect(requestedChallenge('?challenge=boss-rush')?.id).toBe('boss-rush');
    expect(requestedChallenge('?challenge=nope')).toBeUndefined();
    expect(requestedChallenge('?daily=1')).toBeUndefined();
  });
});
