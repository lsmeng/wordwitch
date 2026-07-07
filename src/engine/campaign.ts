/**
 * 战役/固定挑战/角色配置层。当前主流程仍是经典 8 关 Run;这里先把长期玩法
 * 需要的结构落成纯数据 + 纯函数,便于后续 UI 路线图/角色选择接入。
 */

import type { BlindKind, Run } from './run';
import { RELICS } from './relics/index';
import { SCROLLS } from './scroll';
import { makeRareLetterTile } from './shop';

export type CampaignNodeKind = 'battle' | 'elite' | 'shop' | 'event' | 'rest' | 'boss';

export interface CampaignNode {
  id: string;
  kind: CampaignNodeKind;
  title: string;
  desc: string;
}

export interface CampaignChapter {
  id: string;
  title: string;
  theme: string;
  nodes: CampaignNode[];
  finalBossId: string;
}

export interface CharacterProfile {
  id: string;
  name: string;
  nameZh: string;
  desc: string;
  startingMoney: number;
  startingRelicIds: string[];
  startingScrollIds?: string[];
  preferredBlind?: BlindKind;
}

export interface FixedChallenge {
  id: string;
  title: string;
  desc: string;
  seed: number;
  demo: boolean;
  ruleTags: string[];
  modifiers?: ChallengeModifiers;
}

export interface ChallengeModifiers {
  money?: number;
  relicIds?: string[];
  scrollIds?: string[];
  rareLetters?: string[];
}

export const CAMPAIGN_CHAPTERS: readonly CampaignChapter[] = [
  {
    id: 'chapter-apprentice-library',
    title: 'Apprentice Library',
    theme: '新手书房:短词、基础遗物、第一次 Boss 限制',
    finalBossId: 'no-s',
    nodes: [
      { id: 'a1', kind: 'battle', title: 'Dusty Desk', desc: '低目标普通战,教学拼词节奏。' },
      { id: 'a2', kind: 'shop', title: 'Pocket Shop', desc: '小商店,鼓励第一次买遗物。' },
      { id: 'a3', kind: 'battle', title: 'Ink Practice', desc: '引导换牌和连击。' },
      { id: 'a4', kind: 'event', title: 'Loose Page', desc: '二选一事件:金币或卷轴。' },
      { id: 'a5', kind: 'boss', title: 'S-less Seal', desc: '最终 Boss:禁用 S。' },
    ],
  },
  {
    id: 'chapter-silent-archive',
    title: 'Silent Archive',
    theme: '中段:Boss 约束更密,鼓励 build 成型。',
    finalBossId: 'min-5',
    nodes: [
      { id: 'b1', kind: 'battle', title: 'Index Hall', desc: '普通战,目标开始抬高。' },
      { id: 'b2', kind: 'elite', title: 'Strict Librarian', desc: '精英战,奖励更高但限制更硬。' },
      { id: 'b3', kind: 'rest', title: 'Quiet Alcove', desc: '休息节点,修整牌库或回血式补偿。' },
      { id: 'b4', kind: 'shop', title: 'Black Ink Market', desc: '刷新/锁定商品玩法的落点。' },
      { id: 'b5', kind: 'boss', title: 'Five-Letter Gate', desc: '最终 Boss:词长至少 5。' },
    ],
  },
  {
    id: 'chapter-living-press',
    title: 'Living Press',
    theme: '终局:长词、高倍率、牌库压缩与 Boss 反制。',
    finalBossId: 'no-repeat',
    nodes: [
      { id: 'c1', kind: 'battle', title: 'Typecase Floor', desc: '普通战,检验牌库质量。' },
      { id: 'c2', kind: 'event', title: 'Misprinted Spell', desc: '高风险事件,可得诅咒遗物。' },
      { id: 'c3', kind: 'elite', title: 'Hot Metal Trial', desc: '精英战,奖励稀有字母或金边。' },
      { id: 'c4', kind: 'shop', title: 'Final Counter', desc: '终局前商店。' },
      { id: 'c5', kind: 'boss', title: 'Living Press', desc: '最终 Boss:字母不可重复。' },
    ],
  },
];

export const CHARACTER_PROFILES: readonly CharacterProfile[] = [
  {
    id: 'apprentice',
    name: 'Apprentice',
    nameZh: '学徒',
    desc: '标准开局,适合第一次通关。',
    startingMoney: 0,
    startingRelicIds: [],
    preferredBlind: 'safe',
  },
  {
    id: 'gambler',
    name: 'Gambler',
    nameZh: '赌徒',
    desc: '开局多 $3,鼓励冒险盲注。',
    startingMoney: 3,
    startingRelicIds: [],
    preferredBlind: 'risky',
  },
  {
    id: 'curator',
    name: 'Curator',
    nameZh: '馆员',
    desc: '开局带一个易懂遗物,适合稳定 build。',
    startingMoney: 0,
    startingRelicIds: ['word-scholar'],
    preferredBlind: 'safe',
  },
  {
    id: 'oracle',
    name: 'Oracle',
    nameZh: '预言者',
    desc: '开局带照明卷轴,适合学习词路。',
    startingMoney: 0,
    startingRelicIds: [],
    startingScrollIds: ['S15'],
    preferredBlind: 'safe',
  },
];

export const FIXED_CHALLENGES: readonly FixedChallenge[] = [
  {
    id: 'short-and-sweet',
    title: 'Short and Sweet',
    desc: '短词也要赢。',
    seed: 0x51a7,
    demo: false,
    ruleTags: ['short-words'],
    modifiers: { relicIds: ['tiny-titan'] },
  },
  {
    id: 'boss-rush',
    title: 'Boss Rush',
    desc: '练习绕 Boss 限制。',
    seed: 0xb055,
    demo: false,
    ruleTags: ['boss'],
    modifiers: { scrollIds: ['S15'] },
  },
  { id: 'demo-sprint', title: 'Demo Sprint', desc: '三关速通挑战。', seed: 0xd3ed, demo: true, ruleTags: ['demo'] },
  {
    id: 'vowel-choir',
    title: 'Vowel Choir',
    desc: '围绕元音流派构筑。',
    seed: 0xa0e1,
    demo: false,
    ruleTags: ['vowels'],
    modifiers: { relicIds: ['vowel-crown'] },
  },
  {
    id: 'rare-letter-hunt',
    title: 'Rare Letter Hunt',
    desc: '寻找 Q/Z/X/J 的高分局。',
    seed: 0x90a7,
    demo: false,
    ruleTags: ['rare-letters'],
    modifiers: { rareLetters: ['Q', 'Z'] },
  },
  {
    id: 'no-safety-net',
    title: 'No Safety Net',
    desc: '偏冒险路线的复现局。',
    seed: 0x5afe,
    demo: false,
    ruleTags: ['risky'],
    modifiers: { money: 2 },
  },
  {
    id: 'shopkeeper',
    title: 'Shopkeeper',
    desc: '考验商店刷新与购买节奏。',
    seed: 0x5707,
    demo: false,
    ruleTags: ['shop'],
    modifiers: { money: 6 },
  },
  {
    id: 'long-word-ladder',
    title: 'Long Word Ladder',
    desc: '尽量打出 6+ 字母词。',
    seed: 0x10a6,
    demo: false,
    ruleTags: ['long-words'],
    modifiers: { relicIds: ['long-tail'] },
  },
  {
    id: 'gold-rush',
    title: 'Gold Rush',
    desc: '围绕金币和金边滚雪球。',
    seed: 0x601d,
    demo: false,
    ruleTags: ['economy'],
    modifiers: { relicIds: ['gilded-tongue'], money: 2 },
  },
  {
    id: 'final-exam',
    title: 'Final Exam',
    desc: '完整 8 关综合测试。',
    seed: 0xf1a1,
    demo: false,
    ruleTags: ['full-run'],
    modifiers: { scrollIds: ['S15'], money: 1 },
  },
];

export function getCampaignChapter(id: string): CampaignChapter | undefined {
  return CAMPAIGN_CHAPTERS.find((c) => c.id === id);
}

export function getCharacterProfile(id: string): CharacterProfile | undefined {
  return CHARACTER_PROFILES.find((c) => c.id === id);
}

export function getFixedChallenge(id: string): FixedChallenge | undefined {
  return FIXED_CHALLENGES.find((c) => c.id === id);
}

export function requestedChallenge(search?: string): FixedChallenge | undefined {
  try {
    const query = search ?? (typeof location === 'undefined' ? '' : location.search);
    const id = new URLSearchParams(query).get('challenge');
    return id ? getFixedChallenge(id) : undefined;
  } catch {
    return undefined;
  }
}

export function requestedCharacter(search?: string): CharacterProfile | undefined {
  try {
    const query = search ?? (typeof location === 'undefined' ? '' : location.search);
    const id = new URLSearchParams(query).get('character');
    return id ? getCharacterProfile(id) : undefined;
  } catch {
    return undefined;
  }
}

export function applyCharacterProfile(run: Run, profile: CharacterProfile): void {
  run.addMoney(profile.startingMoney);
  for (const id of profile.startingRelicIds) {
    const relic = RELICS[id];
    if (relic) run.addRelic(relic);
  }
  for (const id of profile.startingScrollIds ?? []) {
    if (SCROLLS[id]) run.addScroll(id);
  }
}

export function applyFixedChallenge(run: Run, challenge: FixedChallenge): void {
  const modifiers = challenge.modifiers;
  if (!modifiers) return;
  run.addMoney(modifiers.money ?? 0);
  for (const id of modifiers.relicIds ?? []) {
    const relic = RELICS[id];
    if (relic) run.addRelic(relic);
  }
  for (const id of modifiers.scrollIds ?? []) {
    if (SCROLLS[id]) run.addScroll(id);
  }
  for (const letter of modifiers.rareLetters ?? []) {
    run.addTileToDeck(makeRareLetterTile(letter));
  }
}

export function campaignNodeCounts(chapter: CampaignChapter): Record<CampaignNodeKind, number> {
  const out: Record<CampaignNodeKind, number> = { battle: 0, elite: 0, shop: 0, event: 0, rest: 0, boss: 0 };
  for (const node of chapter.nodes) out[node.kind] += 1;
  return out;
}
