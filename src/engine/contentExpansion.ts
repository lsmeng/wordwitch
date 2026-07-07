/**
 * 内容扩展目录:用于战役/事件/后续大版本的可测配置。这里不直接注册进 RELICS/SCROLLS/BOSS_RULES,
 * 避免未经 playtest 的内容影响当前主流程平衡。
 */

export type ExpansionRarity = 'common' | 'uncommon' | 'rare' | 'cursed';

export interface ExpansionRelicSpec {
  id: string;
  name: string;
  nameZh: string;
  rarity: ExpansionRarity;
  desc: string;
  drawback?: string;
  tags: string[];
}

export interface EventChoiceSpec {
  id: string;
  label: string;
  effect: string;
  cost?: string;
}

export interface CampaignEventSpec {
  id: string;
  title: string;
  desc: string;
  choices: EventChoiceSpec[];
}

export interface ShopEventSpec {
  id: string;
  title: string;
  desc: string;
  effect: string;
}

export interface ExpansionBossSpec {
  id: string;
  nameZh: string;
  desc: string;
  tags: string[];
}

export interface ExpansionScrollSpec {
  id: string;
  nameZh: string;
  desc: string;
  tags: string[];
}

export const EXPANSION_RELIC_SPECS: readonly ExpansionRelicSpec[] = [
  { id: 'cursed-dictionary', name: 'Cursed Dictionary', nameZh: '诅咒词典', rarity: 'cursed', desc: '所有 6+ 字母词 ×2。', drawback: '3 字母词 -10 分。', tags: ['cursed', 'long-words'] },
  { id: 'glass-quill', name: 'Glass Quill', nameZh: '玻璃羽笔', rarity: 'cursed', desc: '本关第一次出词 ×3。', drawback: '之后每词 -0.25 倍率。', tags: ['cursed', 'burst'] },
  { id: 'black-ink-debt', name: 'Black Ink Debt', nameZh: '黑墨债契', rarity: 'cursed', desc: '立即获得 $10。', drawback: '每进商店先扣 $2。', tags: ['cursed', 'economy'] },
  { id: 'vowel-crown', name: 'Vowel Crown', nameZh: '元音冠冕', rarity: 'rare', desc: '含 3 个以上元音的词 +1.5 倍率。', tags: ['vowels'] },
  { id: 'consonant-anvil', name: 'Consonant Anvil', nameZh: '辅音铁砧', rarity: 'uncommon', desc: '连续 4 个辅音时 +40 分。', tags: ['consonants'] },
  { id: 'eraser-charm', name: 'Eraser Charm', nameZh: '橡皮护符', rarity: 'common', desc: '每关第一次换牌返还 1 次换牌。', tags: ['redraw'] },
  { id: 'boss-bane', name: 'Boss Bane', nameZh: '破咒钉', rarity: 'rare', desc: 'Boss 关第一词 +60 分。', tags: ['boss'] },
  { id: 'tiny-library', name: 'Tiny Library', nameZh: '袖珍书库', rarity: 'uncommon', desc: '本局每打出 5 个不同词,之后 +0.25 倍率。', tags: ['vocabulary'] },
  { id: 'wild-contract', name: 'Wild Contract', nameZh: '百搭契约', rarity: 'rare', desc: 'Wild 牌额外 +15 分。', tags: ['wild'] },
  { id: 'shop-bell', name: 'Shop Bell', nameZh: '店铃', rarity: 'common', desc: '每次刷新商店后下一件商品 -$1。', tags: ['shop'] },
];

export const CAMPAIGN_EVENT_SPECS: readonly CampaignEventSpec[] = [
  {
    id: 'loose-page',
    title: 'Loose Page',
    desc: '一本散页书浮在半空,要你选一行咒语。',
    choices: [
      { id: 'coin-margin', label: '抄下页边注', effect: '获得 $4。' },
      { id: 'ink-stain', label: '沾一点黑墨', effect: '获得随机卷轴。', cost: '下一关目标 +10%。' },
    ],
  },
  {
    id: 'broken-typecase',
    title: 'Broken Typecase',
    desc: '活字盒碎了一地,里面混着稀有字母。',
    choices: [
      { id: 'take-rare', label: '拿走一枚稀有字母', effect: '牌库加入随机 Q/Z/X/J。' },
      { id: 'sort-carefully', label: '慢慢整理', effect: '移除一张低分牌。', cost: '失去 $2。' },
    ],
  },
  {
    id: 'midnight-merchant',
    title: 'Midnight Merchant',
    desc: '午夜商人愿意提前卖你一点危险的东西。',
    choices: [
      { id: 'buy-curse', label: '买诅咒遗物', effect: '获得随机 cursed 遗物。', cost: '失去 $3。' },
      { id: 'walk-away', label: '离开', effect: '没有效果。' },
    ],
  },
];

export const SHOP_EVENT_SPECS: readonly ShopEventSpec[] = [
  { id: 'half-price', title: 'Half-Price Shelf', desc: '本店第一件遗物半价。', effect: 'relic-first-half' },
  { id: 'free-reroll', title: 'Free Reroll', desc: '本店第一次刷新免费。', effect: 'reroll-first-free' },
  { id: 'black-market', title: 'Black Market', desc: '出现 1 件诅咒遗物。', effect: 'add-cursed-slot' },
  { id: 'locked-display', title: 'Locked Display', desc: '可以锁定一个商品到下次商店。', effect: 'enable-lock' },
];

export const EXPANSION_BOSS_SPECS: readonly ExpansionBossSpec[] = [
  { id: 'no-vowels', nameZh: '缄默元音', desc: '本关词中元音不计入长度倍率。', tags: ['vowels', 'boss'] },
  { id: 'alphabet-tax', nameZh: '字母税吏', desc: '每个重复字母 -10 分。', tags: ['repeat', 'boss'] },
  { id: 'short-fuse', nameZh: '短引线', desc: '本关只有 3 次出词。', tags: ['plays', 'boss'] },
  { id: 'mirror-warden', nameZh: '镜厅守卫', desc: '相邻两词不能同长度。', tags: ['length', 'boss'] },
  { id: 'redraw-thief', nameZh: '换牌窃贼', desc: '每次换牌后随机弃 1 张未选手牌。', tags: ['redraw', 'boss'] },
  { id: 'silent-shop', nameZh: '沉默柜台', desc: '打赢后商店刷新价格 +2。', tags: ['shop', 'boss'] },
];

export const EXPANSION_SCROLL_SPECS: readonly ExpansionScrollSpec[] = [
  { id: 'S13', nameZh: '锁价', desc: '本店刷新价格不再上升。', tags: ['shop'] },
  { id: 'S14', nameZh: '抄写', desc: '复制本局打出的上一个词得分 25%。', tags: ['score'] },
  { id: 'S15', nameZh: '照明', desc: '显示当前手牌可拼的一个合法词。', tags: ['hint'] },
  { id: 'S16', nameZh: '封蜡', desc: '锁定一件商店商品。', tags: ['shop'] },
  { id: 'S17', nameZh: '净页', desc: '清除一个诅咒遗物的副作用一关。', tags: ['cursed'] },
  { id: 'S18', nameZh: '回声', desc: '下个词若与上一词同长度,+1 倍率。', tags: ['length'] },
  { id: 'S19', nameZh: '字母雨', desc: '立即补满手牌到 12 张。', tags: ['draw'] },
  { id: 'S20', nameZh: '避咒', desc: '本关忽略 Boss 的合法性限制一次。', tags: ['boss'] },
];

export function specsByTag<T extends { tags: readonly string[] }>(items: readonly T[], tag: string): T[] {
  return items.filter((item) => item.tags.includes(tag));
}

export function validateUniqueIds(items: readonly { id: string }[]): boolean {
  return new Set(items.map((i) => i.id)).size === items.length;
}
