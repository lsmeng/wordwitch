# Boss 规则(debuff)规格 — T17

> Boss 关(LEVELS idx 2 / 5 / 7)附加一条全局 debuff,逼玩家绕开固定套路(计划书 §3.6)。
> 每条规则 = 一个 BossRule 对象,通过若干可选钩子插进 Round。纯逻辑、可测。

## 类型(新建 src/engine/boss.ts)

```ts
import type { Tile } from './tiles';
import type { RoundConfig } from './round';

export interface BossRule {
  id: string;
  name: string;      // 英文
  nameZh: string;    // 中文
  desc: string;      // 一行英文规则说明
  /** 关卡开始前改配置(手牌上限、换牌次数等)。默认不改。 */
  modifyConfig?(cfg: RoundConfig): RoundConfig;
  /** 词典判定通过后再加一道额外合法性约束;返回 false 则该词禁止打出。 */
  extraLegal?(word: string): boolean;
  /** 单牌计分覆盖:给定牌返回其有效 baseScore;返回 null 表示不改该牌。 */
  tileScore?(tile: Tile): number | null;
}

export const BOSS_RULES: BossRule[] = [ /* B1..B7 */ ];
```

## 7 条规则

| id | 名 | 钩子 | 效果 |
|---|---|---|---|
| B1 no-s | Silence Ward 缄默结界 | extraLegal | 词中不得含字母 S(含 S 的词不可打出) |
| B2 vowels-zero | Vowel Void 元音虚无 | tileScore | 所有元音牌(AEIOU)baseScore 记 0 |
| B3 min-five | Long Decree 长词敕令 | extraLegal | 词长必须 ≥5 |
| B4 small-hand | Cramped Grip 局促之握 | modifyConfig | handSize −3(最低不低于 5) |
| B5 few-redraws | Frozen Hand 冻结之手 | modifyConfig | maxRedraws −2(最低 0) |
| B6 no-repeats | Purity Seal 洁净封印 | extraLegal | 词内字母不得重复(uniqueLetterCount==len) |
| B7 short-fuse | Short Fuse 短引线 | modifyConfig | 本关最多 3 次出词 |

> B5 原计划书是「换牌要花钱」、B6 是「只认 SCOWL 常用词」——前者需 Round↔金钱耦合、后者需 SCOWL 分级
> (tier() 尚未落地),都暂不实现;用等价的「换牌次数−2」「禁重复字母」替代,规则文案同样制造 build 压力。
> SCOWL 版 B6 等 tiering 落地(Phase 5+)再加。extraLegal 用 predicates.ts(countChar/uniqueLetterCount)。

## Round 集成(改 src/engine/round.ts)

1. `Round` 构造新增可选参 `boss?: BossRule`(放在现有参数之后,保持向后兼容;HandScene/既有测试不传即为无 boss)。
2. 构造时:若 `boss?.modifyConfig`,先 `config = boss.modifyConfig(config)` 再用(注意 handSize/maxRedraws 下限钳制在 modifyConfig 内部处理)。
3. `isLegal()`:在原有「≥3 且 dict.isWord」判定之上,若 `boss?.extraLegal` 存在则再 AND 上 `boss.extraLegal(currentWord)`。preview 的 legal 也走同一 isLegal,保证预览与实际一致。
4. `computeScore()`:每张牌的 baseScore 若 `boss?.tileScore` 返回非 null,则用该值替代(在附魔/遗物之前的最底层牌面分)。silver/gold/遗物逻辑不变。

## Run 集成(改 src/engine/run.ts)

- LEVELS 的 Boss 关(idx 2/5/7)在建 Round 时带上一条 BossRule。选择方式:用 run 的 rng 从 BOSS_RULES 里 pick 一条(可复现),存到该关。非 Boss 关 boss=undefined。
- Run 暴露 `get currentBoss(): BossRule | null`(供 UI 提示,T17 UI 部分可后补;本任务只需引擎接通 + Run 传参)。

## 测试(tests/boss.test.ts + 扩 round 测试)

- 每条规则单测:B1 含 S 词 extraLegal=false、不含=true;B2 元音牌 tileScore=0、辅音牌=null;B3 len<5 false;
  B4 modifyConfig 使 handSize 减 3 且不低于 5;B5 maxRedraws 减 2 不低于 0;B6 有重复字母 false;B7 maxPlays 限制到 3。
- Round 集成:带 B1 时含 S 的合法词 preview.legal=false 且不能 play;带 B2 时同词得分低于无 boss(元音不计分);
  preview 与 play 口径一致。
- Run:Boss 关(idx 2)currentBoss 非 null 且可复现(同 seed 同规则);普通关 currentBoss=null。
- 不破坏既有 213 测试。
