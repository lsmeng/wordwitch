# 附魔系统规格(enchants.ts 唯一真源)

> 纯逻辑层。对**单张 Tile** 施加改造,改动写在 Tile 对象上(bonusScore/mult/enchants 标签),跟随整局。
> 与 scoring 集成:scoring 已按 `(baseScore+bonusScore)×mult` 计牌;附魔只需正确改这三个字段。

## 附魔类型(Phase 3 首批)

| id | 名 | 效果(改 Tile 字段) | 叠加规则 |
|---|---|---|---|
| copper | 铜边 | bonusScore += 4 | 可叠(再加 4) |
| silver | 银边 | 记 silver 标签;计分时该牌所在词 relicMult 视角 +0.5 —— **但 silver 属"倍率类",不改单牌 mult**。见下注 | 详见注 |
| gold | 金边 | 记 gold 标签;打出时 +$2(经济,不改分)——由 run/round 在 onScore 时结算 | 可叠 |
| doubler | 双倍位 | mult × 2(可叠到 ×4) | mult 封顶 4 |
| wild | 万能牌(Wild) | letter 视为可当任意字母,baseScore 0;拼词时可指定它代表的字母 | — |

> **注(银边/金边的边界)**:scoring 的单牌只有 `bonusScore`(加)与 `mult`(乘)。
> - 铜边、双倍位直接映射到这两个字段,**纯 tile 级**,enchants.ts 独立可测。
> - 银边(+0.5 倍率)与金边(+$2)不是单牌字段能表达的(倍率是全词级、钱是经济级)。
>   **[决策]** Phase 3 的 enchants.ts 只落地 **copper / doubler / wild** 三种纯 tile 级附魔;
>   silver(全词倍率)与 gold(经济)作为 **Tile.enchants 标签**打上,但其"效果结算"归 scoring/run 侧:
>   - silver:计分时统计 slot 中 silver 牌数 n → relicMult 追加 `+0.5×n`(在 Round.play 组装 scoreWord 输入时加)。
>   - gold:Round.play 的 onScore 后,按 slot 中 gold 牌数 × $2 加钱(Phase 3 若 money 未接可暂记 TODO,不阻塞)。
>   enchants.ts 负责"打标签 + 改 copper/doubler/wild 字段";silver/gold 的下游结算留给已有 Round(小改)或 T12。

## API

```ts
export type EnchantId = 'copper' | 'silver' | 'gold' | 'doubler' | 'wild';

/** 就地给 tile 施加附魔并返回它(便于链式);非法叠加(如 doubler 超 ×4)则忽略该次并保持不变。 */
export function applyEnchant(tile: Tile, id: EnchantId): Tile;

/** Wild 指定代表字母(拼词时用):返回一个"视图分值"——letter 用指定字母、baseScore 仍 0。
 *  实现上给 wild tile 设一个 `asLetter` 字段;currentWord/判词时用 asLetter,计分 baseScore 0。 */
export function setWildLetter(tile: Tile, letter: string): Tile;

/** 便捷查询 */
export function hasEnchant(tile: Tile, id: EnchantId): boolean;
```

- `applyEnchant(t,'copper')`:bonusScore+4,enchants 追加 'copper'。
- `applyEnchant(t,'doubler')`:mult 从 1→2→4 封顶;超过则忽略。enchants 追加 'doubler'。
- `applyEnchant(t,'wild')`:baseScore=0,enchants 追加 'wild'。
- silver/gold:只 push 标签(下游结算,见上注)。
- Tile 需要的新字段(`asLetter?: string`)加到 tiles.ts 的 Tile 接口——**这是允许的 tiles.ts 小改**(加可选字段,不破坏既有测试/牌库生成)。

## 测试要点(tests/enchants.test.ts)

- copper:bonusScore+4;叠两次 +8。
- doubler:mult 1→2→4;第三次 doubler 保持 4(忽略)。
- wild:baseScore→0,hasEnchant wild。
- setWildLetter:asLetter 设置正确。
- 与 scoring 集成:铜边 Q(base10+4)×doubler(×2)=28 单牌贡献(对齐 scoring.md 样例 19 的算法)。
- silver/gold:打标签成功,不改 bonusScore/mult。
