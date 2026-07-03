# 元进度规格 — T19(MVP)

> 跨局持久的元进度:生涯统计 + 词汇量 + 卷册难度(Tome)。与单局存档(save.md)分开存。
> UI 统计页最小可用即可,核心是引擎可测的数据 + 持久化。

## 一、MetaProgress(新建 src/engine/meta.ts)

```ts
export const META_VERSION = 1;
export interface MetaProgress {
  version: number;
  careerWords: string[];      // 生涯打出过的不同单词(去重,大写)——独一无二的炫耀数据
  highestWordScore: number;   // 单词最高得分
  longestWord: string;        // 最长打出词
  runsPlayed: number;
  runsWon: number;
  highestTomeCleared: number; // 已通关的最高卷册(0=还没通关;通关 Tome I 记 1……)
}
export function emptyMeta(): MetaProgress;
/** 用一局结束时的数据更新元进度(纯函数,返回新对象)。 */
export function recordRun(meta: MetaProgress, r: {
  wordsPlayed: string[]; wordScores: number[]; won: boolean; tomeLevel: number;
}): MetaProgress;
/** 单个打出词的即时并入(careerWords/highest/longest),供 Run 在 onScore 累积。 */
export function recordWord(meta: MetaProgress, word: string, score: number): MetaProgress;
```

- careerWords 用数组存(去重),数量即"生涯词汇量"。recordWord/recordRun 保持纯函数、去重。
- recordRun:runsPlayed+1;won 时 runsWon+1 且 highestTomeCleared=max(旧, tomeLevel);合并 wordsPlayed 到 careerWords;
  用 wordScores 更新 highestWordScore;longestWord 取更长者。

## 二、Tome 卷册难度(改 src/engine/run.ts)

- Run 构造新增可选参 `tomeLevel = 0`(0=Tome I 基础难度;1=Tome II;2=Tome III)。
- 每级加一条全局规则,作用于目标分与经济(在 chooseBlind 算 targetScore 时并入):
  - Tome II(1):所有关目标 ×1.35;起始金钱不变。
  - Tome III(2):目标 ×1.7;商店遗物价格 +2(shop 价通过 Run 暴露一个 `get shopPriceBonus(): number`,
    Shop 构造时读取叠加到 RELIC/ENCHANT 价——**Shop 改动最小化**:Shop 读 run 上一个可选加价,默认 0)。
  - 通用:tomeTargetMult(level) 纯函数 [1, 1.35, 1.7][level]。
- `get tomeLevel()`、`get shopPriceBonus()`。targetScore = round(baseTarget × blindMult × tomeTargetMult)。
- 解锁规则:Tome N+1 在 highestTomeCleared≥N 时可选(解锁判定放 meta 层的一个纯函数 `unlockedTomes(meta): number`
  = meta.highestTomeCleared+1,封顶 3)。

## 三、持久化(改/加 src/save/storage.ts)

- 加 `writeMeta(m)/readMeta():MetaProgress|null/…`,KEY='wordwitch.meta.v1',版本校验同 save。
- 复用现有注入式 storage seam(setStorageForTesting)做测试。

## 四、统计页数据 + 分享(最小 UI + 纯数据)

- 引擎侧提供 `careerVocabCount(meta)=careerWords.length` 等便捷读取;分享文案纯函数
  `shareStatline(meta): string`(如 "生涯词汇 320 · 最高单词分 4820 · 最长词 QUIXOTIC")。
- UI 统计页(src/ui/StatsScene.ts)最小:一屏文字展示上述统计 + 一个返回按钮;从主菜单/结算页可进。
  UI 只读 meta,不算数据。**UI 可作为收尾,引擎 + 持久化 + 往返测试是核心验收。**

## 五、接入(改 RunScene / run.ts 事件)

- Run 在 onScore 时 recordWord 累积到一个 run 内 wordsPlayed/wordScores 列表(或 Run 暴露这些供 RunScene 收集);
  onRunEnd 时 RunScene 读 meta=readMeta()??emptyMeta() → recordRun → writeMeta。
- 这步 UI 接入可后补;引擎给出 recordWord/recordRun/持久化 + 测试即算 T19 核心完成。

## 六、测试(tests/meta.test.ts)

- emptyMeta 字段齐;recordWord 去重 careerWords、更新 highest/longest;recordRun 累计 runs、won 更新 highestTomeCleared、
  合并词、更新最高分/最长词;unlockedTomes 随 highestTomeCleared 变化且封顶 3。
- Tome:tomeTargetMult [1,1.35,1.7];Run 带 tomeLevel 时 chooseBlind 的 targetScore 按 Tome 放大(单测比对);
  shopPriceBonus Tome III=2、否则 0。
- 持久化:writeMeta→readMeta 往返;损坏/版本不符→null。
- 不破坏既有 454 测试。
