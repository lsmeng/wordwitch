# 卷轴(消耗品)+ 稀有字母被动 规格 — T16

> 卷轴 = 一次性消耗品(计划书 §3.5),局中使用,作用于当前 Round。稀有字母(Q/Z/X/J)被动(§3.4)
> MVP 简化为 onScore 效果。全部纯逻辑可测。

## 一、Round 支撑方法(改 src/engine/round.ts)

卷轴通过这些新方法作用于 Round(都要 preview/play 口径一致):

- `pendingMultTimes: number`(默认 1)、`pendingFlatBonus: number`(默认 0):下一次 play 计分时
  额外乘/加,play 后重置为 1 / 0。computeScore 里并入(pendingFlat 进 relicFlatBonus、pendingMult 乘进 relicMult)。
- `skipDictNext: boolean`(默认 false):为 true 时下一次 play 跳过词典合法性(仍需 slot 非空、≥1 张),play 后重置。
  注意 isLegal()/preview 要反映:skipDictNext 时任意非空 slot 视为可打出。
- `lastPlayedWord` / `lastPlayedScore`:上一词与上一词最终分数,供抄写/回声扩展卷轴读取。
- `pendingSameLengthMultAdd: number`:若下一词与上一词同长度,额外 multAdd;play 后重置。
- `peekTop(n): Tile[]`:只读返回牌库(抽牌堆)顶部最多 n 张,不改变状态。
- `reshuffleHand(): void`:弃掉全部手牌并重抽满 handSize(免费,不消耗 redraw 次数)。
- `addPlays(n)` / `addRedraws(n)`:增加本关剩余出词/换牌次数。
- `drawToHandSize(targetSize): number`:抽牌直到手牌至少到目标数量,返回实际抽牌数。
- `replaceTileInHand(tileId): boolean`:把手牌中该牌弃掉并抽 1 张补上(点化用);找不到返 false。
- `enchantHandTile(tileId, enchantId): boolean`:对手牌中该牌施加附魔(镀金用),复用 enchants.applyEnchant。
- `duplicateHandTile(tileId): boolean`:复制手牌中该牌(新 id)加入手牌。
- `removeTileFromDeckAndHand(tileId): boolean`:把该牌从手牌移除且不放回牌库(净化/压缩)。

> 若某方法与既有 redraw/discard 逻辑重叠,复用 Deck 已有能力,别重造。Deck 的抽/弃/重洗见 tiles.ts。

## 二、Scroll 框架(新建 src/engine/scroll.ts)

```ts
import type { Round } from './round';
import type { Tile } from './tiles';

export interface ScrollUseResult {
  ok: boolean;            // 目标非法 / 前置不满足 → false(不消耗)
  moneyGain?: number;     // Run 据此加钱(windfall)
  peeked?: Tile[];        // UI 展示(foresight)
  hintWord?: string;      // UI 展示(illumination)
}

export interface Scroll {
  id: string;
  name: string; nameZh: string; desc: string;
  needsTarget: boolean;   // true=需选一张手牌(targetTileId 必填)
  use(round: Round, targetTileId?: string): ScrollUseResult;
}

export const SCROLLS: Record<string, Scroll>;  // 已实现 16 条
```

## 三、已实现 16 个卷轴

| id | 名 | 需目标 | 效果 |
|---|---|---|---|
| S01 rearrange | Rearrange 重排 | 否 | round.reshuffleHand()(免费重抽整手) |
| S02 foresight | Foresight 预言 | 否 | 返回 peeked = round.peekTop(5) |
| S03 ignite | Ignite 灼词 | 否 | round.pendingMultTimes *= 2(下次出词倍率×2) |
| S04 shorthand | Shorthand 速记 | 否 | round.skipDictNext = true(下个词免判定) |
| S05 extra-ink | Extra Ink 加墨 | 否 | round.addPlays(1) |
| S06 quick-hands | Quick Hands 快手 | 否 | round.addRedraws(2) |
| S07 inspiration | Inspiration 灵感 | 否 | round.pendingFlatBonus += 30(下次出词 +30) |
| S08 transmute | Transmute 点化 | 是 | round.replaceTileInHand(target) |
| S09 gilding | Gilding 镀金 | 是 | round.enchantHandTile(target, 'gold') |
| S10 double-vision | Double Vision 复视 | 是 | round.duplicateHandTile(target) |
| S11 purge | Purge 净化 | 是 | round.removeTileFromDeckAndHand(target) |
| S12 windfall | Windfall 横财 | 否 | 返回 moneyGain = 8(Run 加钱) |
| S14 copyist | Copyist 抄写 | 否 | 上一词存在时,pendingFlatBonus += 上一词最终分数的 25% |
| S15 illumination | Illumination 照明 | 否 | 返回 hintWord = 当前手牌可拼的一个合法词 |
| S18 echo | Echo 回声 | 否 | 上一词存在时,pendingSameLengthMultAdd += 1 |
| S19 letter-rain | Letter Rain 字母雨 | 否 | round.drawToHandSize(12) |

> use() 里:needsTarget 的卷轴,target 缺失或方法返回 false → 返回 {ok:false}(不消耗)。其余返回 {ok:true, ...}。

## 四、Run 卷轴库存(改 src/engine/run.ts)

- Run 持有 `scrolls: string[]`(卷轴 id 列表,容量上限 SCROLL_CAP=3;满则不能再获得)。
- `get scrolls()`、`addScroll(id): boolean`(满返 false)、`useScroll(id, targetTileId?): ScrollUseResult`:
  找到当前 Round(playing 时)→ 调 SCROLLS[id].use(round, target);ok 时从库存移除该卷轴,
  moneyGain 加进 money。非 playing 或无该卷轴 → {ok:false}。
- 存档:save.md 的 SaveData 后续要含 scrolls(本任务先加字段到 Run;save.ts 若已存在则同步补 scrolls,
  否则留给 T18——两任务不并行,按落地顺序谁后谁补)。

## 五、稀有字母被动(Q/Z/X/J)—— MVP 简化为 onScore(新建 src/engine/rareLetters.ts)

> 计划书原版(Z 累积、X 邻牌换分、J 随机附魔)涉及跨回合状态/随机,MVP 先做 onScore 版,
> 语义相近、可测;完整版列 Phase 6。这些被动在 computeScore 时对"当前词含该稀有字母"生效。

```ts
export interface RareLetterPassive {
  letter: 'Q' | 'Z' | 'X' | 'J';
  nameZh: string; desc: string;
  onScore(word: string, tiles: Tile[]): ScoreMod;  // 复用 relics 的 ScoreMod
}
export const RARE_PASSIVES: Record<string, RareLetterPassive>;
```

| letter | 效果(onScore) |
|---|---|
| Q | 若词含 "QU",multTimes ×3 |
| Z | 每个 Z,flatBonus += 6 |
| X | 若含 X,multAdd += 1.5 |
| J | 若含 J,flatBonus += 12 |

- 接入 Round.computeScore:遍历当前 slot 牌,若某牌 letter 是 Q/Z/X/J 且该被动尚未对本词计入,
  则叠加其 onScore(去重按 letter,一个词内同字母被动只触发一次;Z 的"每个Z"在其 onScore 内部按 countChar 处理)。
  实现上可:收集 slot 中出现的稀有字母集合,对每个调用一次对应 passive.onScore(word, tiles),聚合进 relicFlatBonus/relicMult。

## 六、测试

- Round 支撑方法各单测(pendingMult/Flat 生效且用后重置;skipDictNext 使非词可打出且用后复原;peekTop 不改状态;
  reshuffleHand 后手牌满且不耗 redraw;addPlays/addRedraws;replace/enchant/duplicate/remove 目标命中与未命中)。
- Scroll:每条 use() 触发对应 Round 变化(tests/scroll.test.ts);needsTarget 缺目标返回 {ok:false} 不消耗;
  windfall 返回 moneyGain=8;foresight 返回 5 张 peeked。
- Run:addScroll 满容量返 false;useScroll 消耗 + moneyGain 加钱 + 非 playing 返回 {ok:false}。
- 稀有字母被动:Q 含 QU ×3、Z 每个+6、X +1.5 multAdd、J +12;Round 集成:含 Q 的词得分高于无(tests/rareLetters.test.ts)。
- 不破坏既有测试;preview 与 play 口径一致(pending/skip 都要在 preview 反映)。
