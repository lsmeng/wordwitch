/**
 * 稀有字母(Q/Z/X/J)被动(docs/scrolls.md 第五节,T16)。
 * 计划书原版(Z 累积、X 邻牌换分、J 随机附魔)涉及跨回合状态/随机,MVP 简化为
 * onScore 版本:在 computeScore 时,若当前词含该稀有字母,叠加对应 ScoreMod。
 * 纯逻辑层:禁止 import 'phaser',禁止 Math.random()。
 */
import type { Tile } from './tiles';
import type { ScoreMod } from './relics/types';
import { countChar } from './relics/predicates';

export interface RareLetterPassive {
  letter: 'Q' | 'Z' | 'X' | 'J';
  nameZh: string;
  desc: string;
  onScore(word: string, tiles: Tile[]): ScoreMod;
}

/** Q:若词含 "QU",multTimes ×3。 */
const qPassive: RareLetterPassive = {
  letter: 'Q',
  nameZh: '女巫之问',
  desc: '若词含 "QU",本词倍率 ×3。',
  onScore(word) {
    if (word.toUpperCase().includes('QU')) {
      return { multTimes: 3 };
    }
    return {};
  },
};

/** Z:每个 Z,flatBonus += 6。 */
const zPassive: RareLetterPassive = {
  letter: 'Z',
  nameZh: '嗡鸣之刃',
  desc: '每个 Z,本词加分 +6。',
  onScore(word) {
    const count = countChar(word, 'Z');
    return count > 0 ? { flatBonus: 6 * count } : {};
  },
};

/** X:若含 X,multAdd += 1.5。 */
const xPassive: RareLetterPassive = {
  letter: 'X',
  nameZh: '未知之标',
  desc: '若词含 X,本词倍率 +1.5。',
  onScore(word) {
    return word.toUpperCase().includes('X') ? { multAdd: 1.5 } : {};
  },
};

/** J:若含 J,flatBonus += 12。 */
const jPassive: RareLetterPassive = {
  letter: 'J',
  nameZh: '跳跃符文',
  desc: '若词含 J,本词加分 +12。',
  onScore(word) {
    return word.toUpperCase().includes('J') ? { flatBonus: 12 } : {};
  },
};

/** 稀有字母被动注册表:letter → RareLetterPassive。 */
export const RARE_PASSIVES: Record<string, RareLetterPassive> = {
  Q: qPassive,
  Z: zPassive,
  X: xPassive,
  J: jPassive,
};
