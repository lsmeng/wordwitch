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
/** short-fuse Boss 的出词次数上限。 */
const SHORT_FUSE_MAX_PLAYS = 3;

export interface BossRule {
  id: string;
  name: string; // 英文
  nameZh: string; // 中文
  desc: string; // 一行英文规则说明
  example: string; // 面向玩家的中文例子
  /** 关卡开始前改配置(手牌上限、换牌次数等)。默认不改。 */
  modifyConfig?(cfg: RoundConfig): RoundConfig;
  /** 词典判定通过后再加一道额外合法性约束;返回 false 则该词禁止打出。 */
  extraLegal?(word: string): boolean;
  /** 单牌计分覆盖:给定牌返回其有效 baseScore;返回 null 表示不改该牌。 */
  tileScore?(tile: Tile): number | null;
}

/**
 * 数组顺序:B1..B6 的 id/名/效果均按规格表定义,顺序不改变任何单条规则的语义。
 *
 * 但注意 `Run.chooseBlind` 用 `rng.pick(BOSS_RULES)`(等价于 `BOSS_RULES[rng.int(length)]`)抽规则,
 * 抽到哪条**取决于数组下标**——因此重排本数组会改变「给定 seed 抽到哪条 Boss」。这本身没问题
 * (玩家侧只是换了组合),前提是测试不能依赖某个 seed 恰好抽到某条"良性"规则。
 * tests/runStructure.test.ts 曾有此隐性耦合(seed 7 恰好抽到 [B2,B2,B5]);现该测试的必胜词池
 * 已重构为"对 6 条规则都可赢"并加了 "Boss 规则鲁棒性" 守卫,故重排此数组是安全的。
 */
export const BOSS_RULES: BossRule[] = [
  {
    id: 'B2',
    name: 'Vowel Void',
    nameZh: '元音虚无',
    desc: 'All vowel tiles (AEIOU) score 0 base points.',
    example: '例:ACE 可以打出,但 A/E 的基础分变为 0。',
    tileScore(tile: Tile): number | null {
      return VOWELS.has(tile.letter.toUpperCase()) ? 0 : null;
    },
  },
  {
    id: 'B4',
    name: 'Cramped Grip',
    nameZh: '局促之握',
    desc: 'Hand size is reduced by 3 (minimum 5).',
    example: '例:通常 10 张手牌,本关只抽 7 张。',
    modifyConfig(cfg: RoundConfig): RoundConfig {
      return { ...cfg, handSize: Math.max(MIN_HAND_SIZE, cfg.handSize - 3) };
    },
  },
  {
    id: 'B1',
    name: 'Silence Ward',
    nameZh: '缄默结界',
    desc: 'Words containing the letter S cannot be played.',
    example: '例:STONE 会被禁止,TONE 可以。',
    extraLegal(word: string): boolean {
      return countChar(word, 'S') === 0;
    },
  },
  {
    id: 'B3',
    name: 'Long Decree',
    nameZh: '长词敕令',
    desc: 'Words must be at least 5 letters long.',
    example: '例:CAT 太短,TRAIN 可以。',
    extraLegal(word: string): boolean {
      return word.length >= 5;
    },
  },
  {
    id: 'B6',
    name: 'Purity Seal',
    nameZh: '洁净封印',
    desc: 'Words cannot contain repeated letters.',
    example: '例:LETTER 有重复字母,ALERT 可以。',
    extraLegal(word: string): boolean {
      return uniqueLetterCount(word) === word.length;
    },
  },
  {
    id: 'B5',
    name: 'Frozen Hand',
    nameZh: '冻结之手',
    desc: 'Redraws are reduced by 2 (minimum 0).',
    example: '例:通常 3 次换牌,本关只剩 1 次。',
    modifyConfig(cfg: RoundConfig): RoundConfig {
      return { ...cfg, maxRedraws: Math.max(MIN_MAX_REDRAWS, cfg.maxRedraws - 2) };
    },
  },
  {
    id: 'B7',
    name: 'Short Fuse',
    nameZh: '短引线',
    desc: 'Only 3 plays are available this round.',
    example: '例:通常 4 次出词,本关只有 3 次。',
    modifyConfig(cfg: RoundConfig): RoundConfig {
      return { ...cfg, maxPlays: Math.min(cfg.maxPlays, SHORT_FUSE_MAX_PLAYS) };
    },
  },
];
