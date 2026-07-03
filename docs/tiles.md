# 字母牌与牌库规格(tiles.ts 唯一真源)

## Tile 类型(全项目共用,定义在 src/engine/tiles.ts,scoring.ts 复用)

```ts
interface Tile {
  id: string;         // 唯一实例 id(同字母多张要区分),如 'E#3'
  letter: string;     // 'A'..'Z' 大写
  baseScore: number;  // Scrabble 字母基础分(见 docs/scoring.md §1)
  bonusScore: number; // 附魔加到字母分的固定值(铜边 +4 等),初始 0
  mult: number;       // 单牌倍率(双倍位 ×2),初始 1
  enchants: string[]; // 已附魔标签(如 ['copper','doubler']),初始 []
}
```

> scoring.ts 的 `ScoredTile` 就是 `Tile`(字段一致)。scoring.ts 从 './tiles' import `Tile`,不要重复定义。

## 初始牌库(52 张,不含 Q/Z/X/J —— 稀有字母只从商店/奖励获得)

**元音 22 张**:E×7 A×5 I×4 O×4 U×2
**辅音 30 张**:S×4 N×3 R×3 T×3 L×2 D×2 G×2 C×2 M×2 B×1 P×1 H×1 F×1 W×1 Y×1 K×1

合计 52。基础分按 Scrabble:E A I O U L N S T R=1;D G=2;B C M P=3;F H W Y=4;K=5。
(起始库无 8/10 分字母。)牌库构造函数须断言总数==52 且分布与上表一致。

## API

```ts
makeStartingDeck(): Tile[]                 // 按上表生成 52 张,id 唯一
class Deck {
  constructor(tiles: Tile[], rng: Rng);    // 洗牌用注入的 rng
  draw(n: number): Tile[];                 // 从牌库顶抽 n 张;不足则抽尽剩余
  discard(tiles: Tile[]): void;            // 弃牌进弃牌堆
  redraw(tiles: Tile[]): Tile[];           // 换牌:弃入 discard 并抽等量新牌(牌库空时回收弃牌堆重洗)
  remaining(): number;                     // 牌库剩余
  reshuffleFromDiscard(): void;            // 牌库空时把弃牌堆洗回牌库(用注入 rng)
}
```

## 测试要点(tests/tiles.test.ts)

- makeStartingDeck 返回 52 张、分布与上表精确一致、id 全唯一、baseScore 正确。
- 同种子 rng → 洗牌序列可复现(两副同种子牌库 draw 序列相同)。
- draw 边界:抽超过剩余量时抽尽且不报错;抽空后 remaining()==0。
- redraw:弃 k 张必得 k 张新牌;牌库不足时自动 reshuffleFromDiscard 补足。
- reshuffle 用注入 rng(可复现),不得用 Math.random。
