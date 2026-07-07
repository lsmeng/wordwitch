import type { Tile } from './tiles';

/** scoring.ts 的 ScoredTile 就是 Tile(字段一致),直接复用 T04 的定义。 */
export type ScoredTile = Tile;

export interface ScoreInput {
  tiles: ScoredTile[]; // 组成单词的牌,按拼出顺序
  streakLevel: number; // 本关连击等级(调用前已算好)
  lengthFlatBonus?: number; // 长度加成(加分项),默认 0
  relicFlatBonus?: number; // Σ遗物加分,默认 0
  relicMult?: number; // Π遗物倍率,默认 1
}

export interface ScoreBreakdown {
  chipsFromTiles: number;
  lengthFlatBonus: number;
  relicFlatBonus: number;
  chips: number;
  lengthMult: number;
  relicMult: number;
  streakMult: number;
  mult: number;
  finalScore: number;
}

/** 长度倍率阶梯(docs/scoring.md §3):3→1, 4→1.5, 5→2, 6→3, 7→5, 8+→8 */
export function lengthMultFor(len: number): number {
  if (len <= 3) return 1;
  if (len === 4) return 1.5;
  if (len === 5) return 2;
  if (len === 6) return 3;
  if (len === 7) return 5;
  return 8; // 8+
}

/** 连击倍率:1 + 0.25 × streakLevel */
export function streakMultFor(streakLevel: number): number {
  return 1 + 0.25 * streakLevel;
}

/** 单张牌贡献:(baseScore + bonusScore) × mult */
function tileContribution(tile: ScoredTile): number {
  return (tile.baseScore + tile.bonusScore) * tile.mult;
}

/** 按 docs/scoring.md §2/§3 计分,返回可展示的拆解明细。 */
export function scoreWordBreakdown(input: ScoreInput): ScoreBreakdown {
  const {
    tiles,
    streakLevel,
    lengthFlatBonus = 0,
    relicFlatBonus = 0,
    relicMult = 1,
  } = input;

  const chipsFromTiles = tiles.reduce((sum, tile) => sum + tileContribution(tile), 0);
  const chips = chipsFromTiles + lengthFlatBonus + relicFlatBonus;

  const lengthMult = lengthMultFor(tiles.length);
  const streakMult = streakMultFor(streakLevel);
  const mult = lengthMult * relicMult * streakMult;

  return {
    chipsFromTiles,
    lengthFlatBonus,
    relicFlatBonus,
    chips,
    lengthMult,
    relicMult,
    streakMult,
    mult,
    finalScore: Math.round(chips * mult),
  };
}

/** 按 docs/scoring.md §2/§3 计分,返回最终 Math.round(Chips × Mult) 得分。 */
export function scoreWord(input: ScoreInput): number {
  return scoreWordBreakdown(input).finalScore;
}
