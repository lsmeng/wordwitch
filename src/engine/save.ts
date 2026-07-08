/**
 * 存档数据结构(docs/save.md 唯一真源,T18)。纯数据,不含行为——
 * 引擎层(Run.serialize/deserialize)与 UI 层(src/save/storage.ts)都依赖这份契约。
 * 纯逻辑层文件:禁止 import 'phaser',禁止 Math.random()(此文件本身不产生随机数)。
 */
import type { RunStatus } from './run';
import type { RoundConfig, RoundStatus } from './round';
import type { Tile } from './tiles';

/** 存档格式版本号。结构变更时递增,读档时用于校验/迁移(见 src/save/storage.ts)。 */
export const SAVE_VERSION = 1;

export interface DeckSnapshot {
  drawPile: Tile[];
  discardPile: Tile[];
  rngState: number;
}

/** mid-round 快照(hand/slot/弃牌堆顺序/剩余次数/连击等),只包含可 JSON 化的纯数据。 */
export interface RoundSnapshot {
  config: RoundConfig;
  deck: DeckSnapshot;
  handTiles: Tile[];
  slotTiles: Tile[];
  playsLeft: number;
  redrawsLeft: number;
  totalScore: number;
  streakLevel: number;
  status: RoundStatus;
  playedThisRound: string[];
  pendingMultTimes: number;
  pendingFlatBonus: number;
  skipDictNext: boolean;
  pendingSameLengthMultAdd: number;
  lastPlayedWord: string;
  lastPlayedScore: number;
  dupeCounter: number;
}

export interface SaveData {
  version: number; // SAVE_VERSION,读档时校验/迁移
  seed: number;
  levelIndex: number;
  status: RunStatus; // 'blind' | 'playing' | 'shop' | 'won' | 'lost'
  money: number;
  tomeLevel?: number; // 可选兼容旧 v1 存档;缺失按 Tome I(0)
  ownedRelicIds: string[]; // 用 id,读档时从 RELICS 还原为 Relic 对象
  scrolls?: string[]; // 卷轴库存 id;可选以兼容旧 v1 存档
  playedWordsThisRun: string[];
  masterTiles: Tile[]; // 直接存(Tile 是纯数据:id/letter/baseScore/bonusScore/mult/enchants/asLetter)
  bossId?: string | null; // 当前关 boss(若有)
  rngState: number; // rng.state()
  pendingClearReward?: number; // playing 中途恢复时用于结算本关奖励;旧存档缺失按 0
  round?: RoundSnapshot; // playing 中途保存时存在;安全点存档为 undefined
}
