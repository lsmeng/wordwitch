# 计分规格(scoring.ts 的唯一真源)

> 本文件定义计分管线的**确定性**行为。`src/engine/scoring.ts` 必须让下方全部手算样例
> 的单测通过。改数值先改本文件再改代码。

## 1. 字母基础分(Scrabble 标准值)

| 分 | 字母 |
|---|---|
| 1 | A E I O U L N S T R |
| 2 | D G |
| 3 | B C M P |
| 4 | F H V W Y |
| 5 | K |
| 8 | J X |
| 10 | Q Z |

## 2. 数据模型

```ts
interface ScoredTile {
  letter: string;     // 'A'..'Z'
  baseScore: number;  // 第1节字母基础分
  bonusScore: number; // 附魔加到字母分上的固定值(铜边 +4 等),默认 0
  mult: number;       // 单牌倍率(双倍位 ×2,稀有 ×4),默认 1
}

interface ScoreInput {
  tiles: ScoredTile[];       // 组成单词的牌,按拼出顺序
  streakLevel: number;       // 本关连击等级(见第4节),已在调用前算好
  lengthFlatBonus?: number;  // 长度加成(加分项),默认 0
  relicFlatBonus?: number;   // Σ遗物加分,默认 0
  relicMult?: number;        // Π遗物倍率,默认 1
}
```

## 3. 管线(与 Balatro 同构:加分项 × 倍率项)

```
每张牌贡献 = (baseScore + bonusScore) × mult
Chips(加分部分) = Σ每张牌贡献 + lengthFlatBonus + relicFlatBonus
lengthMult      = 长度倍率阶梯(见下)
streakMult      = 1 + 0.25 × streakLevel
Mult(倍率部分)  = lengthMult × relicMult × streakMult
最终得分         = Math.round(Chips × Mult)
```

**长度倍率阶梯**(按单词字母数):

| 长度 | 3 | 4 | 5 | 6 | 7 | 8+ |
|---|---|---|---|---|---|---|
| lengthMult | 1 | 1.5 | 2 | 3 | 5 | 8 |

- `lengthFlatBonus` 默认 0(v1 长词奖励全部来自倍率阶梯;加分项留作遗物/未来扩展的钩子)。**[决策]**
- 取整只在最后做一次,`Math.round`(四舍五入)。

## 4. 连击(streakLevel 的产生,属 run 状态,不在 scoring.ts 内)

- 每关开始 `streakLevel = 0`。
- 打出一个词后:该词本关**没打过** → `streakLevel += 1`;**打过**(重复词)→ `streakLevel = 0`。
- 更新后的 `streakLevel` 用于本次计分。故第 1 个新词 streakMult=1.25,重复词 streakMult=1.0。
- `scoring.ts` 只接收算好的 `streakLevel`,保持纯函数;连击状态机在 `run.ts`。

## 5. 手算样例(单测必过,tests/scoring.test.ts)

> 记号:牌写作 `字母(基础分[+bonus][×mult])`;未标 bonus/mult 即 0 / 1。

| # | 单词 / 牌 | streakLevel | 其他输入 | Chips | Mult | 得分 |
|---|---|---|---|---|---|---|
| 1 | CAT = C3 A1 T1 | 0 | — | 5 | 1×1×1 = 1 | **5** |
| 2 | CAT | 1 | — | 5 | 1×1×1.25 = 1.25 | **6** |
| 3 | DOG = D2 O1 G2 | 0 | — | 5 | 1 | **5** |
| 4 | QUIZ = Q10 U1 I1 Z10 | 0 | — | 22 | 1.5 | **33** |
| 5 | QUIZ | 2 | — | 22 | 1.5×1.5 = 2.25 | **50** (49.5→50) |
| 6 | QUIZ = Q(10+4) U(1×2) I1 Z10 | 1 | 铜边Q+双倍位U | 27 | 1.5×1.25 = 1.875 | **51** (50.625→51) |
| 7 | HOUSE = H4 O1 U1 S1 E1 | 0 | — | 8 | 2 | **16** |
| 8 | PLANET = P3 L1 A1 N1 E1 T1 | 0 | — | 8 | 3 | **24** |
| 9 | WITCHES = W4 I1 T1 C3 H4 E1 S1 | 0 | — | 15 | 5 | **75** |
| 10 | SPELLING = S1 P3 E1 L1 L1 I1 N1 G2 | 0 | — | 11 | 8 | **88** |
| 11 | QUIXOTIC = Q10 U1 I1 X8 O1 T1 I1 C3 | 0 | — | 26 | 8 | **208** |
| 12 | QUIXOTIC | 4 | — | 26 | 8×2.0 = 16 | **416** |
| 13 | CAT | 0 | lengthFlatBonus=10 | 15 | 1 | **15** |
| 14 | CAT | 0 | relicFlatBonus=20 | 25 | 1 | **25** |
| 15 | CAT | 0 | relicMult=3 | 5 | 3 | **15** |
| 16 | HOUSE | 1 | relicFlatBonus=10, relicMult=2 | 18 | 2×2×1.25 = 5 | **90** |
| 17 | AXE = A1 X(8×2) E1 | 0 | 双倍位X | 18 | 1 | **18** |
| 18 | ZAP = Z(10×4) A1 P3 | 0 | 四倍位Z | 44 | 1 | **44** |
| 19 | ZIT = Z(10+4×2) I1 T1 | 0 | 铜边+双倍位Z | 30 | 1 | **30** |
| 20 | CAT(重复词) | 0 | streak 因重复被重置为 0 | 5 | 1 | **5** |
| 21 | QUARTZ = Q10 U1 A1 R1 T1 Z10 | 3 | relicMult=2 | 24 | 3×2×1.75 = 10.5 | **252** |

> 样例 19 说明单牌内运算顺序:`(base + bonus) × mult` = (10+4)×2 = 28,故 ZIT chips = 28+1+1 = 30。
