# Phase 6 UI 收尾接线 + 打磨 规格

前几个 Phase 引擎完备但若干 UI 未接。本文汇总要补的 UI 接线与打磨,分两个任务:
**T-UIA(接线,builder)** 与 **T-UIB(演出打磨,builder)**,顺序做(都改 HandScene)。

## T-UIA — UI 接线(让已有引擎能力在界面可用)

改 src/ui/*(HandScene/ShopScene/RunScene)+ 新建 StatsScene。不改引擎逻辑。

1. **选中牌视觉抬出**(Phase 3 遗留):HandScene 里被选入拼词槽的手牌,应从手牌网格视觉移除(或明显置灰/下沉),
   而不是仍以原样留在网格里。做法:渲染手牌网格时,跳过(或半透明+下移)当前已在 slot 的牌(按 id 判断)。
   每次 select/unselect 后重渲染手牌。验收:选中后该牌在网格中不再以普通态重复出现。

2. **Run→meta 接线**(T19 收尾):RunScene 订阅 bus.onScore 累积本局 wordsPlayed/wordScores;
   onRunEnd 时 `const m = readMeta() ?? emptyMeta(); writeMeta(recordRun(m, {wordsPlayed, wordScores, won, tomeLevel: run.tomeLevel}))`。
   逐词也可顺手 recordWord 更新最高分/最长词(择一实现,保证生涯词汇/最高分能持久累积)。用 src/save/storage 的 readMeta/writeMeta 与 src/engine/meta。

3. **StatsScene**(T19 收尾):新建 src/ui/StatsScene.ts,一屏只读展示 meta:生涯词汇量(careerVocabCount)、
   最高单词分、最长词、通关/游玩局数、已解锁最高 Tome;一个"返回"按钮回到起始流程(重启 Run 或回主菜单)。
   从 RunScene 的通关/落败覆盖层加一个"统计"按钮进入。数据用 shareStatline / meta 字段,UI 只读。

4. **卷轴使用 UI**(T16 收尾):HandScene 里若 run.scrolls 非空,显示卷轴按钮条(每个卷轴一个小按钮,显示 nameZh);
   点击:needsTarget 的卷轴先进入"选一张手牌"模式再 run.useScroll(id, tileId),否则直接 run.useScroll(id);
   foresight 的 peeked / windfall 的 moneyGain 给个短提示。用后刷新 HUD/手牌。SCROLLS 来自 src/engine/scroll。
   (注:目前没有给玩家发卷轴的途径——本任务可在商店 ShopScene 加一个"买卷轴 $4"入口:随机一个 scroll id → run.addScroll;
   或先只做使用 UI + 一个 dev 用的初始赠予,报告里说明取舍。)

5. **Boss debuff 提示**(T17 收尾):进入 Boss 关时,HandScene HUD 显示 run.currentBoss?.nameZh + desc(一行),
   让玩家知道本关限制。currentBoss 为 null 时不显示。

验收:`npm run build`/`npm run lint` 通过;既有 493 测试不回归;各场景 create 不报错;
上述元素在场景里存在(可判定)。审美人工看。**禁止 git 命令**;只改 ui/ + 新建 StatsScene;不碰引擎与既有测试。

## T-UIB — 爆分演出打磨(T22/T23)

改 HandScene(+ 可加 src/ui/ 小工具),不改引擎:

1. **牌面变体**(T22):附魔牌(copper/silver/gold/doubler/wild)与稀有字母(Q/Z/X/J)在牌面用不同描边色/角标区分
   (程序化,零图片):copper 铜色边、silver 银边、gold 金边、doubler 角标 ×2、wild 特殊底色。管线做成一个
   `renderTileFace(g, tile)` 函数,便于调参。
2. **爆分演出**(T23):打出词时,按得分大小触发:分数文字弹跳/放大 tween、长词(≥6)粒子迸发、
   高分/高连击轻微震屏;连击音阶(每 +0.25 连击升半音)——音频可用 WebAudio 程序化 beep(零素材),
   挂在 onScore 事件;无音频资源时静默降级。
验收同上(build/lint/测试不回归;演出挂在 onScore;函数存在)。审美与手感人工看。

> 数值/审美是人工校准项(计划书:UI 审美无法自动验收)。本两任务把"能力接上、演出挂上",留总控 playtest 截图 + 用户拍板。
