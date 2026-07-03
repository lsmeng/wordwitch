/**
 * Boss 规则(debuff)— docs/bosses.md 唯一规格来源。
 * Boss 关(LEVELS idx 2/5/7)附加一条全局 debuff,通过若干可选钩子插进 Round。
 * 纯逻辑层:禁止 import 'phaser',禁止 Math.random()。
 */
import type { Tile } from './tiles';
import type { RoundConfig } from './round';
import { countChar, uniqueLetterCount } from './relics/predicates';

const VOWELS = new Set(['A', 'E', 'I', 'O', 'U']);

/** handSize 下限(docs/bosses.md B4)。 */
const MIN_HAND_SIZE = 5;
/** maxRedraws 下限(docs/bosses.md B5)。 */
const MIN_MAX_REDRAWS = 0;

export interface BossRule {
  id: string;
  name: string; // 英文
  nameZh: string; // 中文
  desc: string; // 一行英文规则说明
  /** 关卡开始前改配置(手牌上限、换牌次数等)。默认不改。 */
  modifyConfig?(cfg: RoundConfig): RoundConfig;
  /** 词典判定通过后再加一道额外合法性约束;返回 false 则该词禁止打出。 */
  extraLegal?(word: string): boolean;
  /** 单牌计分覆盖:给定牌返回其有效 baseScore;返回 null 表示不改该牌。 */
  tileScore?(tile: Tile): number | null;
}

/**
 * 数组顺序:B1..B6 的 id/名/效果均按规格表定义,数组内先后位置本身无规则含义
 * (BOSS_RULES 仅作为 Run 里 `rng.pick(BOSS_RULES)` 的候选池,规格未规定顺序)。
 */
export const BOSS_RULES: BossRule[] = [
  {
    id: 'B2',
    name: 'Vowel Void',
    nameZh: '元音虚无',
    desc: 'All vowel tiles (AEIOU) score 0 base points.',
    tileScore(tile: Tile): number | null {
      return VOWELS.has(tile.letter.toUpperCase()) ? 0 : null;
    },
  },
  {
    id: 'B4',
    name: 'Cramped Grip',
    nameZh: '局促之握',
    desc: 'Hand size is reduced by 3 (minimum 5).',
    modifyConfig(cfg: RoundConfig): RoundConfig {
      return { ...cfg, handSize: Math.max(MIN_HAND_SIZE, cfg.handSize - 3) };
    },
  },
  {
    id: 'B1',
    name: 'Silence Ward',
    nameZh: '缄默结界',
    desc: 'Words containing the letter S cannot be played.',
    extraLegal(word: string): boolean {
      return countChar(word, 'S') === 0;
    },
  },
  {
    id: 'B3',
    name: 'Long Decree',
    nameZh: '长词敕令',
    desc: 'Words must be at least 5 letters long.',
    extraLegal(word: string): boolean {
      return word.length >= 5;
    },
  },
  {
    id: 'B6',
    name: 'Purity Seal',
    nameZh: '洁净封印',
    desc: 'Words cannot contain repeated letters.',
    extraLegal(word: string): boolean {
      return uniqueLetterCount(word) === word.length;
    },
  },
  {
    id: 'B5',
    name: 'Frozen Hand',
    nameZh: '冻结之手',
    desc: 'Redraws are reduced by 2 (minimum 0).',
    modifyConfig(cfg: RoundConfig): RoundConfig {
      return { ...cfg, maxRedraws: Math.max(MIN_MAX_REDRAWS, cfg.maxRedraws - 2) };
    },
  },
];
