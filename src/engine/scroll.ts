/**
 * 卷轴(消耗品)框架(docs/scrolls.md 第二/三节,T16)。
 * 一次性消耗品,局中使用,作用于当前 Round。纯逻辑层:禁止 import 'phaser',
 * 禁止 Math.random()——所有随机性已经封装在 Round/Deck 内部(卷轴本身不产生随机)。
 */
import type { Round } from './round';
import type { Tile } from './tiles';

export interface ScrollUseResult {
  ok: boolean; // 目标非法 / 前置不满足 → false(不消耗)
  moneyGain?: number; // Run 据此加钱(windfall)
  peeked?: Tile[]; // UI 展示(foresight)
  hintWord?: string; // UI 展示(illumination)
}

export interface Scroll {
  id: string;
  name: string;
  nameZh: string;
  desc: string;
  needsTarget: boolean; // true=需选一张手牌(targetTileId 必填)
  use(round: Round, targetTileId?: string): ScrollUseResult;
}

/** foresight 卷轴一次预览的牌数(docs/scrolls.md S02)。 */
const FORESIGHT_PEEK_COUNT = 5;
/** ignite 卷轴的倍率乘数(docs/scrolls.md S03)。 */
const IGNITE_MULT_TIMES = 2;
/** extra-ink 卷轴增加的出词次数(docs/scrolls.md S05)。 */
const EXTRA_INK_PLAYS = 1;
/** quick-hands 卷轴增加的换牌次数(docs/scrolls.md S06)。 */
const QUICK_HANDS_REDRAWS = 2;
/** inspiration 卷轴的额外加分(docs/scrolls.md S07)。 */
const INSPIRATION_FLAT_BONUS = 30;
/** windfall 卷轴的加钱数(docs/scrolls.md S12)。 */
const WINDFALL_MONEY = 8;
/** copyist 卷轴复制上一词最终得分的比例。 */
const COPYIST_SCORE_RATIO = 0.25;
/** echo 卷轴同长度时追加的倍率加成。 */
const ECHO_SAME_LENGTH_MULT_ADD = 1;
/** letter-rain 卷轴补牌目标手牌数。 */
const LETTER_RAIN_HAND_SIZE = 12;

const rearrange: Scroll = {
  id: 'S01',
  name: 'Rearrange',
  nameZh: '重排',
  desc: '免费重抽整手牌。',
  needsTarget: false,
  use(round) {
    round.reshuffleHand();
    return { ok: true };
  },
};

const foresight: Scroll = {
  id: 'S02',
  name: 'Foresight',
  nameZh: '预言',
  desc: '查看牌库顶部 5 张牌。',
  needsTarget: false,
  use(round) {
    const peeked = round.peekTop(FORESIGHT_PEEK_COUNT);
    return { ok: true, peeked };
  },
};

const ignite: Scroll = {
  id: 'S03',
  name: 'Ignite',
  nameZh: '灼词',
  desc: '下次出词倍率 ×2。',
  needsTarget: false,
  use(round) {
    round.pendingMultTimes *= IGNITE_MULT_TIMES;
    return { ok: true };
  },
};

const shorthand: Scroll = {
  id: 'S04',
  name: 'Shorthand',
  nameZh: '速记',
  desc: '下个词免词典判定。',
  needsTarget: false,
  use(round) {
    round.skipDictNext = true;
    return { ok: true };
  },
};

const extraInk: Scroll = {
  id: 'S05',
  name: 'Extra Ink',
  nameZh: '加墨',
  desc: '本关出词次数 +1。',
  needsTarget: false,
  use(round) {
    round.addPlays(EXTRA_INK_PLAYS);
    return { ok: true };
  },
};

const quickHands: Scroll = {
  id: 'S06',
  name: 'Quick Hands',
  nameZh: '快手',
  desc: '本关换牌次数 +2。',
  needsTarget: false,
  use(round) {
    round.addRedraws(QUICK_HANDS_REDRAWS);
    return { ok: true };
  },
};

const inspiration: Scroll = {
  id: 'S07',
  name: 'Inspiration',
  nameZh: '灵感',
  desc: '下次出词 +30 加分。',
  needsTarget: false,
  use(round) {
    round.pendingFlatBonus += INSPIRATION_FLAT_BONUS;
    return { ok: true };
  },
};

const transmute: Scroll = {
  id: 'S08',
  name: 'Transmute',
  nameZh: '点化',
  desc: '弃掉一张手牌并补抽一张新牌。',
  needsTarget: true,
  use(round, targetTileId) {
    if (!targetTileId) return { ok: false };
    const ok = round.replaceTileInHand(targetTileId);
    return { ok };
  },
};

const gilding: Scroll = {
  id: 'S09',
  name: 'Gilding',
  nameZh: '镀金',
  desc: '给一张手牌施加金边附魔。',
  needsTarget: true,
  use(round, targetTileId) {
    if (!targetTileId) return { ok: false };
    const ok = round.enchantHandTile(targetTileId, 'gold');
    return { ok };
  },
};

const doubleVision: Scroll = {
  id: 'S10',
  name: 'Double Vision',
  nameZh: '复视',
  desc: '复制一张手牌。',
  needsTarget: true,
  use(round, targetTileId) {
    if (!targetTileId) return { ok: false };
    const ok = round.duplicateHandTile(targetTileId);
    return { ok };
  },
};

const purge: Scroll = {
  id: 'S11',
  name: 'Purge',
  nameZh: '净化',
  desc: '把一张手牌永久移出牌库。',
  needsTarget: true,
  use(round, targetTileId) {
    if (!targetTileId) return { ok: false };
    const ok = round.removeTileFromDeckAndHand(targetTileId);
    return { ok };
  },
};

const windfall: Scroll = {
  id: 'S12',
  name: 'Windfall',
  nameZh: '横财',
  desc: '立即获得 $8。',
  needsTarget: false,
  use() {
    return { ok: true, moneyGain: WINDFALL_MONEY };
  },
};

const copyist: Scroll = {
  id: 'S14',
  name: 'Copyist',
  nameZh: '抄写',
  desc: '下次出词获得上一词得分 25% 的加分。',
  needsTarget: false,
  use(round) {
    if (round.lastPlayedScore <= 0) return { ok: false };
    round.pendingFlatBonus += Math.round(round.lastPlayedScore * COPYIST_SCORE_RATIO);
    return { ok: true };
  },
};

const illumination: Scroll = {
  id: 'S15',
  name: 'Illumination',
  nameZh: '照明',
  desc: '显示当前手牌可拼的一个合法词。',
  needsTarget: false,
  use(round) {
    const hintWord = round.findPlayableWordHint();
    return hintWord ? { ok: true, hintWord } : { ok: false };
  },
};

const echo: Scroll = {
  id: 'S18',
  name: 'Echo',
  nameZh: '回声',
  desc: '下个词若与上一词同长度,+1 倍率。',
  needsTarget: false,
  use(round) {
    if (round.lastPlayedWord.length === 0) return { ok: false };
    round.pendingSameLengthMultAdd += ECHO_SAME_LENGTH_MULT_ADD;
    return { ok: true };
  },
};

const letterRain: Scroll = {
  id: 'S19',
  name: 'Letter Rain',
  nameZh: '字母雨',
  desc: '立即补满手牌到 12 张。',
  needsTarget: false,
  use(round) {
    round.drawToHandSize(LETTER_RAIN_HAND_SIZE);
    return { ok: true };
  },
};

/** 卷轴注册表:id → Scroll(docs/scrolls.md 第三节 + 扩展卷轴)。 */
export const SCROLLS: Record<string, Scroll> = {
  [rearrange.id]: rearrange,
  [foresight.id]: foresight,
  [ignite.id]: ignite,
  [shorthand.id]: shorthand,
  [extraInk.id]: extraInk,
  [quickHands.id]: quickHands,
  [inspiration.id]: inspiration,
  [transmute.id]: transmute,
  [gilding.id]: gilding,
  [doubleVision.id]: doubleVision,
  [purge.id]: purge,
  [windfall.id]: windfall,
  [copyist.id]: copyist,
  [illumination.id]: illumination,
  [echo.id]: echo,
  [letterRain.id]: letterRain,
};
