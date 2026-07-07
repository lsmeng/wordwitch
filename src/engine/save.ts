/**
 * 存档数据结构(docs/save.md 唯一真源,T18)。纯数据,不含行为——
 * 引擎层(Run.serialize/deserialize)与 UI 层(src/save/storage.ts)都依赖这份契约。
 * 纯逻辑层文件:禁止 import 'phaser',禁止 Math.random()(此文件本身不产生随机数)。
 */
import type { RunStatus } from './run';
import type { Tile } from './tiles';

/** 存档格式版本号。结构变更时递增,读档时用于校验/迁移(见 src/save/storage.ts)。 */
export const SAVE_VERSION = 1;

/**
 * mid-round 快照(hand/slot/弃牌堆顺序/剩余次数/连击等)——stretch,不在 T18 范围内。
 * 预留字段类型占位,MVP 阶段不产出任何值,只是让 SaveData.round 有类型可挂。
 */
export interface RoundSnapshot {
  // stretch:结构留待后续任务设计,T18 不使用。
  [key: string]: unknown;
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
  round?: RoundSnapshot; // stretch,MVP 恒为 undefined
}
