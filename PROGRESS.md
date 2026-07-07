# PROGRESS — 字灵 Wordwitch 开发日志

> 每完成一个任务追加一行:时间(相对里程碑) · 任务号 · 结果 · 遗留问题。
> 标记:`[决策]` 规格歧义时的选择供事后审;`[卡住]` 连续失败跳过的任务。

## Phase 1 — 引擎核心

- T01 脚手架 · DONE · Vite+TS+Phaser+Vitest+ESLint 就绪;RNG 模块(mulberry32,可复现)+ 8 项单测绿;
  ESLint 强制引擎层禁 phaser / 禁 Math.random。`npm run build`/`npm test`/`npm run lint` 三绿。
  [决策] scoring.md 的 `lengthFlatBonus` v1 默认 0,长词奖励全走倍率阶梯(见 docs/scoring.md §3)。
  [决策] 连击 streakMult=1+0.25×streakLevel,第1个新词即 1.25、重复词重置为 0(见 docs/scoring.md §4)。
- T02+T03 词典 · DONE(commit 44d883a)· ENABLE 172,823 词 → dict.bin 733KB(~257KB gzip 估);
  isWord/hasPrefix 二分查找,基准 ~0.00009ms/次;26 单测绿。
  [决策] v1 用「排序词表+前缀压缩+二分」而非手写 DAWG(满足体积/速度目标,风险更低,接口不变可后换)。
  [决策] SCOWL 分级(tier)后置,v1 tier() 占位:isWord→0 否则 -1(不阻塞后续)。
  [总控修正] builder 初版让 src/engine/dict.ts import scripts/build-dict.ts(会把 process.argv 等 Node 全局
  带进浏览器包)——已抽出纯编解码到 src/engine/dictCodec.ts,引擎不再依赖 scripts/。
- T04+T05 牌库+计分 · DONE · Tile 类型 + 52张起始库(元音22/辅音30,无QZXJ)+ Deck(注入rng洗牌/抽/换/重洗);
  scoring 管线(单牌 (base+bonus)×mult → Chips → 长度×遗物×连击倍率 → round)。
  验证:66 单测全绿(rng8+dict18+tiles18+scoring22),含 scoring.md 全部 21 手算样例逐条断言;lint/build 绿。
  [决策] ScoredTile = Tile 类型别名(scoring 只读 letter/baseScore/bonusScore/mult,id/enchants 不参与计分)。

## Phase 2 — 可玩原型

- T06 事件总线 · DONE(commit e6d0745)· makeEventBus 类型化 6 事件;73 单测绿。
- T09 单关循环 · DONE · Round 状态机组装 deck+dict+scoring+events:选牌/撤回/实时预览/play/redraw/胜负。
  验证:98 单测全绿(+round 25);连击预览与实际 play 得分一致;架构铁律 grep 确认引擎无 Math.random/phaser。
  [决策] redraw 的 tileIds 同时匹配 hand 与 slot 中的牌(UI 混合视图更好用);clearSlot 空槽仍发 onWordCheck(幂等)。
  注:T07/T08(Hand 场景+预览条 UI)在 T09 之后做,UI 只是 Round 的薄视图。
- T07+T08 Hand 场景 · DONE(commit 42c189b)· PreloadScene 运行期 loadDict + HandScene(手牌/拼词槽/预览条/
  打出-清空-换牌/胜负覆盖层),程序化牌面零图片。98 单测仍绿;lint/build 绿。
  总控验证:起 dev server(:5199)手机视口截图确认渲染完整、词典加载、无控制台报错、打出按钮无合法词时正确禁用。
  [卡限] 预览 harness 在隐藏上下文渲染(canvas 布局 0×0、RAF 被节流),合成指针事件进不了 Phaser 输入管线,
  故自动化点击穿测无法在此环境完成;交互逻辑已由 Round 25 单测全覆盖,真机/浏览器手玩留给用户(Autopilot 不可自动化的 10%)。
  [小改] main.ts 加 dev-only window.__game(import.meta.env.DEV,生产 tree-shake)+ src/vite-env.d.ts(commit 2aec49d)。

## Phase 2 阶段小结(可玩原型完成)

- 完成 T06–T09 全部四项,单关"抽牌→拼词→实时判分→打出→过关/失败"闭环可跑。
- 引擎 98 单测绿;架构分层(engine 纯逻辑 / ui 薄视图订阅事件)落实并经 ESLint 强制。
- 待人工:用户在手机浏览器亲手玩一关,反馈手感(牌面大小/点击热区/预览条可读性/目标分难度)。
- 数值:targetScore=60、maxPlays=4、maxRedraws=3 为原型占位,留待 Phase 5 T20 平衡模拟器压测。

## Phase 3 — run 循环 + 商店 + 遗物

- T10+T11+T13 并行 · DONE(commits 578f35f/b9191db/fd55acb)· 三 builder 并行改不同文件,整合门禁一次通过。
  - T11 附魔:copper/doubler(封顶×4)/wild 改 Tile 字段;silver/gold 仅打标签(下游结算);Tile 加 asLetter。11 测试。
  - T13 遗物:predicates + aggregateScoreMods(flat累加/multAdd相加/multTimes相乘)+ 模板 + R01-R03。33 测试。不改 scoring.ts。
  - T10 Run:8关表 + 盲注三选一(Boss关无skip)+ 金钱 + 跨关持续牌库;可复现 seed 验证赢/输。16 测试。
  验证:全仓 158 单测绿(9 文件),lint/build 绿,引擎无 Math.random/phaser。
  [决策] 数值均为原型占位([平衡] 标记):关卡目标 60→800、盲注 risky×1.3/safe×1.0/skip$3、clearReward $4-6。待 T20 模拟器压测。
  [并行] 三 agent 明确"只改自己文件、跨文件报错只报不改",无越界、无冲突;events.ts(T10 加事件)/tiles.ts(T11 加字段)各仅一个 agent 写。

- T12 商店 · DONE(commits 3a6f030 引擎 / c272b1b UI)· 拆两步做:
  - T12-engine:shop.ts(Shop:offering/buyRelic/buyEnchant/buyRareLetter/reroll + 价格常量);Run 加经济
    (owned/playedWordsThisRun/spend/addRelic/addTileToDeck);**关键集成**——Round.computeScore 现聚合 owned 遗物修正
    + silver(+0.5×n 倍率),onScore 带 goldEarned 由 Run 加进 money,currentWord 用 wild 的 asLetter。preview/play 同口径。
    [总控修正] 接手被中断的 agent:补了缺失的 tests/shop.test.ts(18 项 mock-run 单测),并修正一个「假测试」——
    原 wild asLetter 用例 select 了不在 hand 的牌(静默忽略),没真正走 asLetter;改为用小牌库把 wild 牌真正发进 hand 验证。
  - T12-ui:RunScene(流程控制器:bus+Run,按 status 驱动 盲注三选一→Hand→Shop→下一关…→通关/落败)+ ShopScene;
    HandScene 改为跑在 Run 之上。全仓 213 单测绿,lint/build 绿。
  [playtest] 总控亲自在手机浏览器(390×844)走通:盲注→拼 MOUTHS(41分,连击x1.25)→拼 BONES→过关→商店
    (买元音风暴 $6→$1、售罄消失、买不起变暗)→继续→第2关盲注(金钱$6结转)。全链路通。
  [BUG已修] playtest 发现商店点"继续"进下一关盲注时,ShopScene 未停,残留透出到盲注层背后 →
    showBlindOverlay() 开头 stop('Hand')/stop('Shop')(停未运行场景是安全 no-op),已修复并复验。
  [遗留·UI 打磨] 选中的字母牌进拼词槽后,仍显示在手牌网格里(未视觉"抬出"),要到 Phase 6 视听打磨处理(记入下方)。

## Phase 3 总结(Run 循环 + 商店 + 遗物 完成)

- 完成:T10 整局状态机、T11 附魔、T12 商店(引擎+UI+流程)、T13 遗物框架、T14 遗物 R01-R10。
- 全仓 213 单测绿(11 文件);lint/build 绿;引擎层无 phaser/Math.random。
- 一局 8 关全链路可玩(Boss 关暂用普通关占位,规则 debuff 待 Phase 4)。
- 并行开发经验:T10/11/13 三 builder 并行改不同文件、明确"只改自己文件、跨文件报错只报不改",整合一次过;
  被中断的 agent 由总控接手补齐(缺测试 + 假测试),说明"测试通过≠测试有效",reviewer/总控要查测试是否真断言。
- **数值全是 [平衡] 占位**(关卡目标 60→…、盲注倍率、商店价格),待 Phase 5 平衡模拟器压测。
- Phase 6 待办(记此,免遗漏):① 选中牌视觉抬出手牌;② 爆分演出/连击音阶;③ 附魔牌面变体。

## Phase 4 — 内容填充

- T15 遗物 R11-R40 · DONE(commit 87da5b9)· 总控写规格 + 5 新谓词,6 个 Haiku 批次并行实现 30 个 onScore 遗物,
  总控统一注册 index.ts(id 全唯一 40 条)。全仓 370 绿。
  [并行事故] 有 Haiku 批次误删总控未提交的 predicatesExtra.test.ts / docs 表(共享工作区疑似跑了 git clean/checkout),已恢复。
  [教训] 批量子代理必须显式禁跑任何 git 命令(后续 T16/17/18 prompt 已加此硬规);共享工作区并行写有风险,index.ts 由总控独写。
- T17 Boss 规则 · DONE(commit beef268)· boss.ts B1-B6(禁S/元音0分/最短5/手牌-3/换牌-2/禁重复);
  round.ts 接 extraLegal + tileScore + modifyConfig(preview/play 同口径);run.ts Boss关 rng.pick + currentBoss。+17 测试。
  [已知·测试脆弱] BOSS_RULES 顺序被 runStructure 固定种子7 耦合(idx0=B2/idx5=B5 不阻断);长期修复建后台任务 task_09143f49。
  [遗留] Boss UI 提示(HandScene 显示当前 debuff)未做,留 Phase 6。
- T18 存档 · DONE(commit b6cc14b)· rng.makeRngFromState(精确恢复,往返抽查一致);Run.serialize/deserialize
  (owned/boss 存 id、rng 存 state);src/save/storage.ts localStorage 封装(损坏/版本不符→null)。+8 测试。
  [决策] playing 恢复 MVP 降级为 blind 重打该关(保留关号/钱/遗物/牌库);round 快照留 stretch;卷轴暂未入存档。
  [决策] Run 加内部 skipInitialBlindEmit 参数避免恢复误发 level0 blind(5 处既有调用不变)。
- T16 卷轴+稀有字母被动 · DONE(commit d15f546)· scroll.ts S01-S12 + Round 9 个支撑方法(pending 倍率/平加、
  skipDictNext、peekTop、reshuffleHand、addPlays/Redraws、replace/enchant/duplicate/removeTile;preview/play 同口径);
  rareLetters.ts Q/Z/X/J 被动接入 computeScore;run.ts 卷轴库存(cap3)+ useScroll。tiles.ts 加 Deck.peekTop。+54 测试。
  [决策] 稀有字母被动 MVP onScore 版(计划书的 Z累积/X邻牌换分/J随机附魔 留 Phase 6);卷轴/稀有被动 UI 未接。

## Phase 4 总结(内容填充完成)

- 完成 T15-T18:首发 40 遗物、12 卷轴、4 稀有字母被动、6 Boss 规则、存档/读档。
- 全仓 449 单测绿(24 文件);lint/build 绿;引擎层无 phaser/Math.random。
- 引擎内容已完备,但若干 UI 未接:卷轴使用界面、Boss debuff 提示、自动存档接入 —— 归入 Phase 6/收尾。
- 数值仍全为 [平衡] 占位,待 Phase 5 T20 平衡模拟器压测。
- [流程改进] 并行子代理硬性禁 git;共享工作区批量写时,注册表/汇总文件由总控独写,子代理只产独立文件 + 独立测试文件。

## Phase 5 — 元进度 + 平衡

- T20 平衡模拟器 · DONE(commit e76729e)· scripts/simulate.ts 贪心找词 bot(词典前缀 DFS 剪枝)驱动引擎真实 API 跑完整局;
  npm run sim [-- --runs N --seedBase S];1000 局 ~11.5s;+5 单测。
  [平衡·数据驱动] 首测 1000 局贪心 bot 胜率 77%、各关达成/目标中位数 1.47-1.83(偏易)。据此上调目标分曲线
  (60..800 → 85..1000),复测胜率降到 64%,落败集中 L6/L8 Boss(~13%/16%),普通关近 0% —— 符合 Balatro 式"普通关轻松、Boss 才是关口"。(commit 8e2ec38)
  [判断] achieved/target 比不是好难度杠杆(到达目标即刻结算,比值只反映末词溢出);真正信号是胜率+逐关到达率。数值仍待真人 playtest 精调。
- T19 元进度 MVP · DONE(commit 985c780)· meta.ts(MetaProgress + recordWord/recordRun 生涯词汇去重 + unlockedTomes + shareStatline);
  Run 加 tomeLevel(Tome II ×1.35 / III ×1.7 且商店 +2);storage 加 writeMeta/readMeta。+25 单测。
  [遗留] 统计页 StatsScene + Run onScore→recordWord / onRunEnd→writeMeta 接线留 UI 收尾。
- T21 新手引导 · DONE(commit 1e86285)· tutorial.ts 状态机(拼词→换牌→商店→done,含没换牌直接过关路径);
  RunScene 仅首局启用(自有 localStorage key,不碰 storage.ts)+ Hand/Shop coach mark 浮层。+14 单测。

## Phase 5 总结(元进度 + 平衡完成)

- 完成 T19/T20/T21:平衡模拟器 + 数据驱动目标分调整、元进度(生涯统计/词汇量/Tome 难度)、新手引导状态机。
- 全仓 493 单测绿(25 文件);lint/build 绿;引擎无 phaser/Math.random。
- [平衡里程碑] 有了可反复跑的模拟器 —— 以后任何数值改动都能量化验证(改 → npm run sim → 看胜率/卡关)。
- 待 UI 收尾(归入 Phase 6):统计页、Run→meta 接线、卷轴使用界面、Boss debuff 提示、选中牌抬出、爆分演出/音效。
- 数值调整基于贪心 bot,非真人;真人 playtest 是最终校准(计划书说的不可自动化的 10%)。

## Phase 6 — 视听打磨(进行中)

- T-UIA UI 接线 · DONE(commit 3b4542a)· 选中牌视觉抬出(修 Phase3 遗留)、Run→meta 累积(onScore/onRunEnd 写生涯统计)、
  StatsScene 统计页(生涯词汇/最高分/最长词/Tome)、卷轴使用 UI(选目标+提示)+ 商店买卷轴入口、Boss debuff HUD 提示。
- T22+T23 演出 · DONE(commit fead233)· tileFace.ts 牌面变体(铜/银/金边/双倍角标/wild底色/稀有字母角标);
  audio.ts ComboBeeper(WebAudio 连击升半音,无 AudioContext 静默降级);HandScene onScore 挂 分数弹跳 tween + 长词粒子迸发 + 高分/高连击震屏。
  顺手修两处旧显示 bug(wild 显示 asLetter、角标分=base+bonus)。
  [playtest 限制] 本环境 preview 脚本交互失灵(window.__game 出现 HMR 幽灵实例、canvas 合成事件不达 Phaser);
  各阶段渲染已由截图确认正确,交互由子代理各自 preview 会话验证无报错,门禁 493 全绿。真人手感/审美仍需用户拍板。
- T24 设置页 · DONE(commit 4edcd82)· settings.ts + SettingsScene(音效/音量/震动/左手模式,即时持久化)+ audio 静音/音量接线;500 测试。BGM 未做 [需 CC0 素材]。
- T25 perf 测量 · DONE · 字典运行期 fetch(PreloadScene,不入 JS bundle);dist 4.3M / 主 JS 1.54MB(Phaser 为主,~400KB gzip)/ dict.bin 733KB。真机 60fps 留 [人工]。

## Phase 6 阶段小结

- 游戏已是"可玩且有打磨"的完整 MVP:40 遗物 + 12 卷轴 + 6 Boss + 4 稀有被动 + 附魔 + 8 关 Run + 盲注 + 商店 +
  存档 + 元进度 + 新手引导 + 数据驱动平衡 + 牌面变体 + 爆分演出 + 统计页。493 单测绿。
- 剩余偏"资源获取 + 真人审美":BGM 素材、设置页、真机性能、以及最重要的——**真人 playtest 校准数值与手感**(计划书说的不可自动化 10%)。
- 建议下一步:用户亲自在手机浏览器玩几局,反馈手感/数值/演出,再据反馈提针对性任务;或直接推进 Phase 7 网页 Demo(itch.io)。

## Phase 1 总结(引擎核心完成)

- 完成 T01–T05,纯逻辑地基就位:RNG(可复现)、词典(172,823词/二分查找)、牌库、计分管线。
- 全部走单测门禁,66 项绿;架构铁律(引擎禁 phaser/禁 Math.random)由 ESLint 强制,验证有效。
- 砍/后置:SCOWL 常用度分级(tier 占位)留到需要时补;DAWG 用前缀压缩+二分替代。
- 数值疑虑:长度倍率阶梯 + 连击 + 长度加成=0 尚未经平衡模拟检验,留待 Phase 5 的 T20 模拟器压测。
- 人工验收:Phase 1 无 UI,暂无法手玩;进入 Phase 2(T06 事件总线 + T07 Hand 场景)后第一次可在手机浏览器试玩。

## Phase 8 — Capacitor 打包壳(代码侧收尾)

- T28 代码侧 · PARTIAL(commit 35607c9)· 安装 Capacitor 8.4.1(core/ios/android/cli),新增 `capacitor.config.ts`
  (`appId=com.geoclaw.wordwitch`,`appName=Wordwitch`,`webDir=dist`,`zoomEnabled=false`)和 `cap:sync`/`cap:open:*` 脚本。
- 生成 `ios/` 与 `android/` 原生工程,保留生成目录自带 ignore 规则:同步的 Web 产物、DerivedData、Gradle build 不进 git。
- 原生壳小修:锁定 portrait(iOS Info.plist / Android MainActivity),并用 `public/assets/art/icon-1024.png` 替换 iOS/Android app icon。
- 验证:512 单测绿,lint 绿,Web build 绿,`npx cap sync` 绿;`xcodebuild ... iphonesimulator ... CODE_SIGNING_ALLOWED=NO build` 绿;
  Android 使用本机 Android Studio JBR + Homebrew SDK 环境变量跑 `./gradlew assembleDebug` 绿。
- 审计:生产依赖 `npm audit --omit=dev` 0 漏洞;完整 audit 的 5 项来自现有 Vite/Vitest 开发链,修复需 `--force` 升级到破坏性版本,本轮不动。
- 未勾选 T28 的原因:真机触控/刘海/Android 返回键、iOS/Android 签名、商店提审仍需真实设备和开发者账号人工完成。

## 追加体验改进 — 手感/可读性第一批

- 预览条可解释:Round.preview 现在返回非法原因与计分拆解;HandScene 合法时显示「总分 + 筹码 × 倍率」,非法时显示具体原因(太短/词典无词/Boss 限制)。
- 商店可读性:商品显示实际价格(Tome 加价已计入),买不起时按钮显示「差 $X」且禁用点击,避免灰按钮仍可误点。
- Boss 变化性:Run 记住上一条 Boss 规则,下一次 Boss 抽取临时排除同 id,避免连续 Boss 重复;runStructure 增加多 seed 守卫。
- 盲注信息:冒险/稳妥按钮直接显示本关目标分,并修正 HUD 目标分计算为 baseTarget × blind × Tome 倍率。
- 结算诊断:本关结束提示显示「超出目标 +X」或「还差 X 分」,便于真人 playtest 反馈数值难度。
- 反馈信息:SettingsScene 加「复制反馈信息」按钮,包含版本、固定 seed、关卡、状态、demo、URL、UA;便于用户回报真机问题。
- 测试维护:demo.test 的旧 E/I/L/N/S/T 必胜夹具升级为对 Boss 规则更稳健的词池与 preview 合法性策略,不再依赖旧 Boss 抽取序列。
- 验证:512 单测绿,lint 绿,build 绿(仅保留既有 Vite chunk 警告)。

## 追加体验改进 — 每日挑战

- 新增 `src/engine/challenge.ts`:UTC 日期 key、FNV-1a uint32 seed、每日挑战 label、`?daily=1` 检测均为纯函数,方便测试与复现。
- RunScene 支持 `?daily=1`:普通模式仍用固定种子 12345;每日挑战按 UTC 日期派生 seed,商店 seed 也随整局 seed 派生。
- 盲注页显示当前是「固定种子」还是「每日挑战 YYYY-MM-DD」;设置页复制反馈信息也包含 challenge 与 seed。
- 新增 tests/challenge.test.ts 覆盖日期 key、同日 seed 稳定、隔日不同、URL 参数检测。
- 验证:516 单测绿,lint 绿,build 绿(仅保留既有 Vite chunk 警告)。

## 追加体验改进 — 分享复现信息

- StatsScene 打开分享图时追加当前 challenge label 与 seed,每日挑战/固定种子局都能通过分享图复现。
- share.ts 的 buildShareLines 支持附加上下文行;新增 tests/share.test.ts 覆盖上下文拼接与文件名格式。
- 验证:518 单测绿,lint 绿,build 绿(仅保留既有 Vite chunk 警告)。

## 追加系统骨架 — 战役/挑战/词汇体验

- 新增 docs/improvement-tracker.md 与 docs/release-checklist.md,把 100 项改进拆成已落地/项目内准备/外部人工项。
- 新增 campaign.ts:3 个章节路线配置、节点类型(battle/elite/shop/event/rest/boss)、3 个角色 profile、10 个固定挑战和 `?challenge=<id>` 查询解析。
- RunScene 支持固定挑战 URL:优先级 challenge > daily > 默认固定种子;挑战可指定 demo=true。
- 新增 lexicon.ts:常见词释义小词库、罕见词标记、单局新增词汇摘要,为词汇本/结算页接入做准备。
- 新增 tests/campaign.test.ts 与 tests/lexicon.test.ts。
- 验证:525 单测绿,lint 绿,build 绿(仅保留既有 Vite chunk 警告)。

## 追加内容目录 — 扩展遗物/事件/Boss/卷轴

- 新增 contentExpansion.ts:10 个扩展遗物草案(含 3 个 cursed 并明确 drawback)、3 个战役事件、4 个商店事件、6 个额外 Boss 草案、8 个额外卷轴草案。
- 这些内容暂不注册进主随机池,避免未经真人 playtest 的内容影响当前平衡;作为战役/后续版本/事件 UI 的可测内容源。
- 新增 specsByTag/validateUniqueIds 工具与 tests/contentExpansion.test.ts。
- 验证:529 单测绿,lint 绿,build 绿(仅保留既有 Vite chunk 警告)。

## 追加词汇体验 — 统计页洞察

- RunScene 在结算写入 meta 前计算本局新词摘要,StatsScene 展示最长词洞察与本局新增词汇摘要。
- 复用 lexicon.ts 的常见词释义/罕见词标签,先做轻量内置词库;完整释义库仍需外部授权数据源。
- 验证:529 单测绿,lint 绿,build 绿(仅保留既有 Vite chunk 警告)。

## 追加可访问性 — 低刺激模式

- GameSettings 新增 reducedMotion,设置页增加「低刺激模式」开关;老设置存档通过 normalizeSettings 自动补默认值,不丢音量/左手/震动偏好。
- HandScene 在低刺激模式下跳过分数弹跳、长词粒子和高分/连击震屏,保留 HUD 刷新与连击音效;SettingsScene 改动会热同步到正在运行的 HandScene。
- 新增设置归一化/旧设置兼容测试。

## 追加内容实现 — 遗物 R41-R45

- 从扩展目录中落地 5 个真实遗物并注册进主池:诅咒词典、元音冠冕、辅音铁砧、袖珍书库、百搭契约。
- 新增 hasConsonantRun 谓词;R41 用负 flatBonus 表达短词副作用,R45 按 wild 牌数量给 chips。
- 新增 tests/relics_R41_R45.test.ts,并把 docs/relics.md / design / store-listing 的遗物数量更新为 45。

## 追加词库体验 — 生涯词详情

- CollectionScene 词库条目可点击,打开详情弹层。
- 详情展示单词长度、稀有度、已收录释义或轻量词汇提示,复用 lexicon.ts 的 wordInsight/wordRarity。
- 验证:574 单测绿;完整 lint/build 随本批提交门禁执行。

## 追加局内回看 — 本局词库

- HandScene 战斗 HUD 增加「本局词库」入口,可随时打开本局已成功打出的词。
- 弹层按最近优先分页展示词、长度、稀有度与释义/提示,直接复用 Run.playedWordsThisRun。
- 验证:574 单测绿,lint 绿,build 绿(仅保留既有 Vite chunk 警告)。

## 追加 Boss 预告 — 规则例子

- BossRule 增加 example 字段,每条 Boss 规则都有面向玩家的中文例子。
- Run 增加 upcomingBossRule 只读预览,用 RNG 状态副本计算,不会消耗实际 Boss 抽取。
- RunScene 在 Boss 盲注页显示即将遭遇的 Boss 名称、规则说明和例子。
- 新增测试覆盖 Boss 例子非空、预览不消耗 RNG、预览与实际 Boss 一致。
- 验证:575 单测绿,lint 绿,build 绿(仅保留既有 Vite chunk 警告)。

## 追加图鉴进度 — Boss 遭遇/击败

- MetaProgress 增加兼容式 bossResults,记录每条 Boss 的 encounters/defeats/lastSeenAt。
- RunScene 在进入 Boss 战时记遭遇,过关时记击败,整局结算时写入 meta。
- CollectionScene 的 Boss 图鉴页展示「遇到 / 击败」进度。
- 新增 meta 测试覆盖旧存档缺 bossResults 的兼容路径。
- 验证:576 单测绿,lint 绿,build 绿(仅保留既有 Vite chunk 警告)。

## 追加图鉴进度 — 遗物拥有记录

- MetaProgress 增加兼容式 relicResults,记录每个遗物 ownedCount/firstOwnedAt/lastOwnedAt。
- Run.addRelic 统一派发 onRelicOwned,覆盖商店、事件、角色和固定挑战起始遗物。
- RunScene 监听遗物获得并在结算写入 meta;CollectionScene 遗物图鉴展示「拥有过 N」。
- 新增 meta 测试覆盖旧存档缺 relicResults 的兼容路径。
- 验证:577 单测绿,lint 绿,build 绿(仅保留既有 Vite chunk 警告)。

## 追加图鉴进度 — 卷轴使用记录

- MetaProgress 增加兼容式 scrollResults,记录每个卷轴 usedCount/firstUsedAt/lastUsedAt。
- Run.useScroll 成功消耗卷轴后派发 onScrollUsed,失败或取消目标不计数。
- RunScene 监听卷轴使用并在结算写入 meta;CollectionScene 卷轴图鉴展示「使用过 N」。
- 新增 meta 测试覆盖旧存档缺 scrollResults 的兼容路径。
- 验证:578 单测绿,lint 绿,build 绿(仅保留既有 Vite chunk 警告)。

## 追加图鉴进度 — 稀有字母

- MetaProgress 增加兼容式 rareLetterResults,分别记录 Q/Z/X/J 的 gainedCount 与 playedCount。
- Run.addTileToDeck 对 Q/Z/X/J 派发 onRareLetterGained;RunScene 从成功计分词中统计打出次数。
- CollectionScene 顶栏新增「稀有」页签,展示四个稀有字母的获得/打出进度与被动说明。
- 新增 meta 测试覆盖旧存档缺 rareLetterResults 的兼容路径。
- 验证:579 单测绿,lint 绿,build 绿(仅保留既有 Vite chunk 警告)。

## 追加商店反馈 — 最近操作日志

- ShopScene 顶部增加「最近操作」行,保留本店最近 3 条操作。
- 买入遗物、买入卷轴、买入稀有字母、附魔、卖出遗物、刷新商品都会记录金额与对象。
- 日志随 refresh 保留在当前商店实例内,不改存档。
- 验证:579 单测绿,lint 绿,build 绿(仅保留既有 Vite chunk 警告)。

## 追加商店安全 — 卖遗物确认

- ShopScene 的「卖遗物」改为先打开确认弹层。
- 弹层展示遗物名称、稀有度、英文名、效果说明和卖出收益。
- 确认卖出后写入最近操作日志,取消或点背景关闭不会改变金钱/遗物。
- 验证:579 单测绿,lint 绿,build 绿(仅保留既有 Vite chunk 警告)。

## 追加商店反馈 — 锁定状态提示

- 遗物区在存在锁定遗物时显示「已锁定:... · 刷新会保留」。
- 锁定/解锁遗物会写入最近操作日志,让重绘后的状态变化可追踪。
- 验证:579 单测绿,lint 绿,build 绿(仅保留既有 Vite chunk 警告)。

## 追加商店反馈 — 事件结果摘要

- EventScene 关闭时把本次选择结果回传给 ShopScene。
- ShopScene 的路线事件行显示本店事件结果,并把结果写入最近操作日志。
- 未做选择直接离开时也会回传「没有选择」摘要。
- 验证:579 单测绿,lint 绿,build 绿(仅保留既有 Vite chunk 警告)。

## 追加牌库查看器 — 移除候选

- ShopScene 牌库面板新增「移除候选」行,按牌面总分显示最低分前 5 张。
- 这个信息服务路线事件里的移除最低分牌、未来净化/删牌决策。
- 验证:579 单测绿,lint 绿,build 绿(仅保留既有 Vite chunk 警告)。

## 追加牌库查看器 — 构成比例

- ShopScene 牌库面板新增元音、辅音、稀有字母数量与百分比。
- 信息与均分/高分/移除候选同屏,用于判断买稀有字母、删牌和换牌策略。
- 验证:579 单测绿,lint 绿,build 绿(仅保留既有 Vite chunk 警告)。

## 追加牌库查看器 — 构筑建议

- ShopScene 牌库面板新增一条「建议」文本。
- 建议会根据 long-tail/tiny-titan/vowel-crown 等遗物、稀有字母数量和元音比例给出轻量方向。
- 验证:579 单测绿,lint 绿,build 绿(仅保留既有 Vite chunk 警告)。

## 追加局内卷轴 — 详情弹层

- HandScene 中点击卷轴不再直接使用,而是先打开详情弹层。
- 详情展示卷轴中英文名、效果说明和是否需要目标;确认后才立即生效或进入选目标模式。
- 这同时降低了移动端误触消耗卷轴的风险。
- 验证:579 单测绿,lint 绿,build 绿(仅保留既有 Vite chunk 警告)。

## 追加局内卷轴 — 目标确认

- 目标型卷轴进入选目标模式后,点中手牌会先打开确认弹层。
- 弹层展示目标牌、卷轴效果和消耗提示;确认后才真正调用 useScroll。
- 取消或点背景关闭不会消耗卷轴,仍保留选目标状态。
- 验证:579 单测绿,lint 绿,build 绿(仅保留既有 Vite chunk 警告)。

## 追加局内卷轴 — 预言结果面板

- S02 预言卷轴成功使用时打开可关闭面板,展示牌库顶部牌序。
- 面板保留字母与附加分标记,并说明这些牌会按顺序进入后续抽牌。
- 原有短提示仍保留,但信息不再只是一闪而过。
- 验证:579 单测绿,lint 绿,build 绿(仅保留既有 Vite chunk 警告)。

## 追加局内卷轴 — 照明高亮

- S15 照明卷轴返回可拼词后,HandScene 会从当前手牌中匹配该词字母。
- 匹配到的一组牌使用 slotHighlight 描边高亮 5 秒,帮助玩家直接看见路线。
- 高亮不改变选牌/计分逻辑,只是视觉提示。
- 验证:579 单测绿,lint 绿,build 绿(仅保留既有 Vite chunk 警告)。

## 追加局内换牌 — 动态预览

- 换牌模式提示改为动态显示「已选 N 张 · 剩余换牌 X/Y」。
- 进入、取消、选择/取消选择和确认换牌时都会同步刷新提示。
- 验证:579 单测绿,lint 绿,build 绿(仅保留既有 Vite chunk 警告)。

## 追加局内 HUD — 最近出词

- HandScene HUD 增加最近出词条。
- 每次成功计分后记录词和分数,最多展示最近 3 个。
- 验证:579 单测绿,lint 绿,build 绿(仅保留既有 Vite chunk 警告)。

## 追加计分解释 — 预览条公式

- HandScene 预览条变为可点击区域。
- 合法预览存在 breakdown 时,点击可打开计分公式面板。
- 面板展示牌面筹码、加分、长度倍率、遗物/附魔/稀有倍率、连击倍率和最终分。
- 验证:579 单测绿,lint 绿,build 绿(仅保留既有 Vite chunk 警告)。

## 追加局内警告 — 最后资源提示

- HandScene HUD 增加红色警告行。
- 当只剩 1 次出词或 1 次换牌时显示「最后一次出词 / 最后一次换牌」。
- 验证:579 单测绿,lint 绿,build 绿(仅保留既有 Vite chunk 警告)。

## 追加局内反馈 — 长词奖励文字

- 6+ 字母词结算时,除已有粒子外新增「长词奖励 · N 字母」浮动文字。
- 文字随 tween 上浮淡出,不阻塞交互,低刺激模式下随 animateScore 一起跳过。
- 验证:579 单测绿,lint 绿,build 绿(仅保留既有 Vite chunk 警告)。

## 追加 Boss 可读性 — 违规原因

- Round.illegalReason 的 Boss extraLegal 失败文案改为包含 Boss 中文名。
- HandScene 预览条会直接显示「触发 Boss「某某」:规则说明」。
- 验证:579 单测绿,lint 绿,build 绿(仅保留既有 Vite chunk 警告)。

## 追加首页角色 — 起始资源详情

- StartScene 角色按钮从描述文案改为资源摘要。
- 展示起始金币、偏好盲注、起始遗物和起始卷轴。
- 验证:579 单测绿,lint 绿,build 绿(仅保留既有 Vite chunk 警告)。

## 追加角色进度 — 通关记录

- MetaProgress 增加兼容式 characterResults,记录角色 attempts/wins。
- RunScene 在结算时按本局角色写入角色尝试与通关结果。
- StartScene 角色按钮展示「通关 wins/attempts」状态。
- 新增 meta 测试覆盖旧存档缺 characterResults 的兼容路径。
- 验证:580 单测绿,lint 绿,build 绿(仅保留既有 Vite chunk 警告)。

## 追加角色进度 — 最佳成绩

- CharacterResult 增加 bestWordScore 与 highestTomeCleared。
- RunScene 结算时把本局最高词分和当前 Tome 写入角色进度。
- StartScene 角色按钮展示角色最高词分与最高通关 Tome。
- 验证:580 单测绿,lint 绿,build 绿(仅保留既有 Vite chunk 警告)。

## 追加首页说明 — Tome 面板

- StartScene 在难度按钮旁新增「说明」入口。
- Tome 面板解释 Tome I/II/III 的目标倍率、Tome III 商店加价和解锁逻辑。
- 验证:580 单测绿,lint 绿,build 绿(仅保留既有 Vite chunk 警告)。

## 追加 Demo 可读性 — 模式标记

- StartScene 在 DEMO_MODE 或 URL `?demo=1` 时显示 Demo 模式限制。
- RunScene 结算页在 Demo 局显示前 3 关、精简遗物池等限制说明。
- 验证:580 单测绿,lint 绿,build 绿(仅保留既有 Vite chunk 警告)。

## 追加首页安全 — 存档覆盖确认

- StartScene 的 forceNew 入口在存在普通存档时先弹出确认。
- 新局、每日挑战、固定挑战都会经过该确认;继续存档不受影响。
- 验证:580 单测绿,lint 绿,build 绿(仅保留既有 Vite chunk 警告)。

## 追加存档反馈 — 自动保存 Toast

- RunScene.persistRunSave 成功写入后显示「已自动保存」toast。
- toast 1.4 秒后淡出,不阻塞盲注/商店流程。
- 验证:580 单测绿,lint 绿,build 绿(仅保留既有 Vite chunk 警告)。

## 追加设置数据管理 — 导出数据

- SettingsScene 增加「导出数据」按钮。
- 按钮复制包含 save/meta/settings、版本、build 和导出时间的 JSON。
- 验证:580 单测绿,lint 绿,build 绿(仅保留既有 Vite chunk 警告)。

## 追加设置数据管理 — 导入数据

- SettingsScene 增加「导入数据」按钮,从剪贴板读取导出的 JSON。
- 导入前校验 save/meta/settings 版本;无效 JSON 或版本不匹配不会覆盖现有数据。
- 导入 settings 后立即同步当前设置状态和音量文本。
- 验证:580 单测绿,lint 绿,build 绿(仅保留既有 Vite chunk 警告)。

## 追加触控约束 — 最小热区

- constants.ts 增加 MIN_TOUCH_SIZE=44。
- HandScene 操作按钮/卷轴按钮与 SettingsScene 小按钮统一使用最小 44px 高度。
- 验证:580 单测绿,lint 绿,build 绿(仅保留既有 Vite chunk 警告)。

## 追加视口保护 — 横屏/窄屏遮罩

- index.html 增加 orientation guard 遮罩。
- CSS 在横屏或视口宽度小于 340px 时显示竖屏/窄屏提示。
- 验证:580 单测绿,lint 绿,build 绿(仅保留既有 Vite chunk 警告)。

## 追加低性能模式 — 背景降载

- 复用现有低刺激模式作为低性能开关。
- StartScene/RunScene/ShopScene/EventScene 在 reducedMotion 下显著降低背景图 alpha 并加深遮罩。
- HandScene 既有低刺激逻辑继续跳过分数弹跳、粒子和震屏。
- 验证:580 单测绿,lint 绿,build 绿(仅保留既有 Vite chunk 警告)。

## 追加署名入口 — BGM 来源

- SettingsScene 显示 BGM 曲目署名:Satie Gymnopedie No.1,Musopen/Public Domain。
- docs/credits.md 已保留完整来源和授权记录。
- 验证:580 单测绿,lint 绿,build 绿(仅保留既有 Vite chunk 警告)。

## 追加上架素材 — 截图清单

- docs/store-listing.md 的截图占位扩展为 5 张可执行截图清单。
- docs/release-checklist.md 同步列出手牌爆分、商店构筑、Boss 限制、图鉴进度、首页挑战五张画面。
- 验证:580 单测绿,lint 绿,build 绿(仅保留既有 Vite chunk 警告)。

## 追加移动护栏 — 静态验收测试

- tests/mobileReadiness.test.ts 固定 viewport-fit=cover、safe-area padding、移动端手势禁用、横屏/窄屏遮罩和 44px 最小触控尺寸。
- docs/release-checklist.md 标明自动化护栏与真机 smoke test 的边界。
- 这只覆盖分辨率/壳层配置,不能替代 iOS/Android 真机肉眼验收。
- 验证:584 单测绿,lint 绿,build 绿(仅保留既有 Vite chunk 警告)。

## 追加包壳验证 — Capacitor 同步与 iOS simulator

- npm run cap:sync 成功,Android/iOS 均已复制 dist 产物并更新 Capacitor 插件。
- iOS simulator Debug xcodebuild 成功,使用 CODE_SIGNING_ALLOWED=NO 避开账号签名。
- Android debug APK 构建成功,使用 Android Studio JBR + Homebrew Android SDK 路径。
- Android debug APK 产物:20MB,SHA256 11383a62bb6d38ae3f46eb898d66273974acf9c3e43289d1678fd83b44f67399。
- Android/iOS 原生包版本统一为 0.1.0,build/versionCode 保持 1。

## 追加名称初筛 — 商标/重名风险记录

- docs/name-clearance-notes.md 记录 Wordwitch/Word Witch 公开检索结果、近似应用和建议决策。
- docs/release-checklist.md / docs/store-listing.md 指向名称初筛,并保留正式后台/USPTO 人工复核要求。
- docs/improvement-tracker.md 将 100 调整为项目内初筛已完成、正式后台/USPTO/提交仍外部。

## 追加 iOS 字体验收 — 修复移动 WebView 方框字

- iOS simulator 安装启动后发现首页按钮正文出现问号方框,原因是 Phaser canvas 正文优先使用 Latin-only Web 字体。
- FONT_BODY 改为优先使用 PingFang/Hiragino/Noto CJK 等系统中文字体,再回退 Inter。
- 局内设置/Boss 提示去掉 emoji 符号,避免 AppleColorEmoji 在 simulator/WebView 中缺失导致方框。
- iOS simulator 复测截图 artifacts/ios-simulator-wordwitch-fontfix.png:首页中文/英文正常显示,刘海和 Home indicator 未遮挡主按钮。
- 验证:585 单测绿,lint 绿,build 绿,cap sync 绿,Android debug APK 绿,iOS simulator Debug build 绿。

## 追加 Android 运行验收 — emulator 安装启动

- test_pixel AVD 安装 app-debug.apk 成功,显式启动 com.geoclaw.wordwitch/.MainActivity 成功。
- Android emulator 截图 artifacts/android-emulator-wordwitch-systembars.png:首页中文/英文正常显示,状态栏和 Home indicator 未遮挡主按钮。
- Capacitor SystemBars insetsHandling 设为 disable,避免 Android WebView 启动早期注入 safe-area CSS 报错;前端改用 var(--safe-area-inset-*, env(...)) fallback。
- logcat 未再出现 Error injecting safe area CSS;APK SHA256 aacfeffb7e56fc17a9dbead405e30990f44f7bbe3cf02ca4513bd37d110940ac。

## 追加上架签名资产 — 隐私与签名模板

- Android release 签名支持 android/release-signing.properties 或 WORDWITCH_ANDROID_* 环境变量,真实密钥被 .gitignore 排除。
- android/release-signing.properties.template 给出本地签名字段模板。
- iOS 新增 PrivacyInfo.xcprivacy 并加入 Xcode Resources,声明当前构建不追踪、不收集数据。
- docs/store-submission-answers.md 汇总 App Store Connect / Play Console 隐私和签名填写口径。
- 验证:PrivacyInfo plutil OK,585 单测绿,lint 绿,build 绿,cap sync 绿,Android debug/release 构建绿,iOS simulator Debug build 绿。

## 追加内容实现 — 卷轴 S14/S18/S19

- Round 新增上一词/上一分记录、pendingSameLengthMultAdd、drawToHandSize,保证扩展卷轴 preview/play 同口径。
- 新增 S14 抄写(上一词得分 25% 作为下次加分)、S18 回声(下词同长度 +1 倍率)、S19 字母雨(补手牌到 12)并注册进 SCROLLS。
- tests/scroll.test.ts 扩到 48 项,卷轴总数更新为 15;docs/scrolls.md / store-listing 同步更新。

## 追加内容实现 — Boss B7

- 新增 B7 Short Fuse/短引线:Boss 关最多 3 次出词,通过 modifyConfig 钳制 maxPlays。
- Boss 单测扩到 19 项;runStructure 的 Boss 鲁棒性测试改为“全部 Boss 规则”动态覆盖,当前 7 条规则 × 各 Boss 目标 × 40 seed 全部可赢。
- docs/bosses.md / store-listing 同步更新 Boss debuff 数量为 7。

## 追加词汇辅助 — S15 照明

- 新增 wordHint.ts:基于当前手牌做前缀剪枝 DFS,优先更长词,同长度按字母序稳定返回;支持 wild asLetter 与 Boss extraLegal。
- Round 暴露 findPlayableWordHint(),S15 Illumination/照明返回 hintWord;HandScene 卷轴提示行显示「可拼词:WORD」。
- 新增 tests/wordHint.test.ts,scroll 测试扩到 49 项;卷轴总数更新为 16。

## 追加存档完整性 — 卷轴库存

- SaveData 新增可选 `scrolls?: string[]`,Run.serialize 写入卷轴库存,Run.deserialize 恢复已知卷轴 id 并跳过未知/超容量项。
- tests/save.test.ts 增加卷轴往返、playing 降级保留卷轴、旧 v1 存档缺 scrolls 字段兼容。
- docs/save.md 与 docs/scrolls.md 移除旧的“卷轴暂不持久化”遗留说明。

## 追加开局变化 — URL 角色选择

- CharacterProfile 增加可选 startingScrollIds,新增 Oracle/预言者角色(开局带 S15 照明)。
- 新增 requestedCharacter() 与 applyCharacterProfile(),支持起始金钱/遗物/卷轴资源;Run 增加 addMoney()。
- RunScene 支持 `?character=<id>` 并把角色名追加进挑战/分享/反馈上下文;默认无参数不改变现有固定种子局。

## 追加 UI 存档接线 — 自动恢复

- RunScene 普通入口会 readSave()/Run.deserialize() 续档;显式 `?daily`、`?challenge`、`?demo`、`?character` 时开新局,避免破坏复现。
- onBlind/onShopEnter 写入 run.serialize(),onRunEnd 清除存档;storage 异常静默降级,不阻塞游戏。
- docs/save.md 同步记录实际 UI 接线策略。

## 追加商店决策 — 牌库查看器

- Run 增加 deckTiles 只读快照,供 UI 查看跨关主牌库。
- ShopScene 标题区新增「牌库」按钮,打开模态展示总牌数、遗物/卷轴数量、附魔计数、A-Z 字母分布。
- 验证:560 单测绿,lint 绿,build 绿(仅保留既有 Vite chunk 警告)。

## 追加 BGM / 安全区 / 商店构筑 / 路线 UI

- 下载并接入 Satie `Gymnopédie No. 1` 公有领域 OGG 录音(`public/assets/audio/gymnopedie-no1.ogg`),来源 Wikimedia Commons/Musopen/Robin Alciatore;docs/credits.md 已记录。
- GameSettings 新增 musicOn,SettingsScene 增加音乐开关;BgmPlayer 用 HTMLAudioElement 循环播放,在首次 pointer/key 手势后解锁。
- index.html 的 `#app` 加 safe-area inset padding,配合已有 `viewport-fit=cover` 避开刘海/Home indicator。
- Run 新增 RELIC_SLOT_CAP=8、RELIC_SELL_VALUE=3、sellRelic();Shop 支持锁定遗物,reroll 保留锁定项;ShopScene 接入锁定/卖出/槽位显示。
- 新增 RouteScene,盲注页可打开章节路线与事件预览。
- 验证:562 单测绿,lint 绿,build 绿(仅保留既有 Vite chunk 警告)。

## 追加事件节点 — 商店事件选择

- 新增 EventScene,商店阶段可每店调查一次事件;事件选择实际作用于当前 Run。
- 已接效果:获得 $4、随机卷轴、随机稀有字母、花 $2 移除最低分牌、花 $3 获得诅咒词典、离开。
- Run 新增 removeLowestValueTile(),ShopScene 事件按钮用确定性 seed 派生事件随机。
- 验证:562 单测绿,lint 绿,build 绿(仅保留既有 Vite chunk 警告)。

## 追加原生手感 — Android 返回键

- 安装 `@capacitor/app` 并在 RunScene 接入 `App.addListener('backButton')`。
- 返回键优先关闭 Event/Route/Settings/Stats 覆盖层;在 Shop/Hand 中保持当前主交互层置顶,避免误退出。
- 已执行 `npx cap sync`,Android/iOS 原生工程识别 `@capacitor/app@8.1.0`。
- 验证:562 单测绿,lint 绿,build 绿,cap sync 绿。

## 追加 AI 美术素材 — 场景背景

- 使用本次 Codex 会话内置 OpenAI 图片生成工具生成三张无文字背景:商店、章节路线、事件书页。
- 素材入库到 `public/assets/art/shop-bg.png`、`route-bg.png`、`event-bg.png`,并在 docs/credits.md 记录来源与授权状态。
- ShopScene / RouteScene / EventScene 接入对应背景图,保留纯色 fallback 与暗色遮罩,避免素材加载失败影响可玩性。
- 验证:562 单测绿,lint 绿,build 绿(仅保留既有 Vite chunk 警告)。

## 追加入口体验 — 首页角色/挑战选择

- 新增 StartScene:无挑战 URL 时先进入首页,可切换 4 个角色、开新局、每日挑战、继续存档。
- 10 个固定挑战从 URL-only 升级为首页分页按钮;每个挑战可带当前选择角色开局。
- PreloadScene 保留复现链接行为:带 `?daily`、`?challenge`、`?character`、`?demo` 时仍直接进入 RunScene。
- RunScene 支持 StartScene 传入的 RunStartOptions,同时保留旧 URL 解析路径。
- 验证:562 单测绿,lint 绿,build 绿(仅保留既有 Vite chunk 警告)。

## 追加挑战深度 — 固定挑战 modifiers

- FixedChallenge 新增 modifiers,支持起始金币、遗物、卷轴、稀有字母四类差异化开局资源。
- short-and-sweet / vowel-choir / rare-letter-hunt / shopkeeper / gold-rush 等挑战不再只是不同 seed,进入后有实际构筑方向。
- RunScene 新局构造时应用 applyFixedChallenge();存档恢复不重复发放挑战资源。
- shop.ts 导出 makeRareLetterTile(),挑战和商店共用同一套 Q/Z/X/J 牌数据。
- 验证:563 单测绿,lint 绿,build 绿(仅保留既有 Vite chunk 警告)。

## 追加元进度 — 本地成就

- meta.ts 新增 8 个派生成就,覆盖首次游玩/首次通关/生涯词汇/单词爆分/长词/Tome 解锁。
- 成就不新增存档字段,完全从既有 MetaProgress 派生,旧存档兼容。
- StatsScene 展示成就完成数量与下一个未完成目标,给跨局游玩一个明确牵引。
- 验证:565 单测绿,lint 绿,build 绿(仅保留既有 Vite chunk 警告)。

## 追加局外可读性 — 图鉴

- 新增 CollectionScene,首页可打开只读图鉴。
- 图鉴包含遗物、卷轴、Boss 三页签,直接读取 RELICS / SCROLLS / BOSS_RULES 注册表,避免文档与实际内容分叉。
- 首页增加「图鉴」入口,不影响 URL 复现局直进 RunScene 的路径。
- 验证:565 单测绿,lint 绿,build 绿(仅保留既有 Vite chunk 警告)。

## 追加难度入口 — Tome 选择

- StartScene 读取 meta 并用 unlockedTomes() 计算可选 Tome 数量。
- 首页可循环选择 Tome I/II/III;未解锁时按钮禁用并固定 Tome I。
- StartScene 把 tomeLevel 传给 RunScene,新局/每日挑战/固定挑战都会使用对应目标分倍率。
- 存档恢复仍走 SaveData 中的 tomeLevel,不会被首页当前选择覆盖。
- 验证:565 单测绿,lint 绿,build 绿(仅保留既有 Vite chunk 警告)。

## 追加统计记忆 — 最近战绩

- MetaProgress 兼容式新增 recentRuns 可选字段,旧 v1 存档缺字段时按空列表处理。
- recordRun 记录最近 10 局摘要:胜负、Tome、出词数、最高词、挑战标签、seed。
- StatsScene 展示最近 3 局,让玩家能回看刚才几局的结果。
- 验证:566 单测绿,lint 绿,build 绿(仅保留既有 Vite chunk 警告)。

## 追加词汇留存 — 生涯词库

- CollectionScene 增加「词库」页签,读取 careerWords 并用 wordInsight() 展示词汇提示。
- 词库为空时展示空状态文案;有词后按字母序分页浏览。
- 已用 390x844 浏览器视口检查首页/图鉴/词库页签,无控制台错误。
- 验证:566 单测绿,lint 绿,build 绿(仅保留既有 Vite chunk 警告)。

## 追加局外入口 — 统计与成就图鉴

- StartScene 增加「统计」入口,首页可直接查看 StatsScene,不用等一局结束。
- CollectionScene 增加「成就」页签,展示全部成就的达成状态与当前进度。
- 已用 390x844 浏览器视口检查首页按钮与成就页签,无控制台错误。
- 验证:566 单测绿,lint 绿,build 绿(仅保留既有 Vite chunk 警告)。

## 追加局外设置 — 首页设置入口

- StartScene 增加「设置」入口,复用 SettingsScene 调整音效、音乐、音量、震动、左手模式、低刺激模式。
- 设置仍通过 writeSettings() 持久化,没有复制另一套设置状态。
- 首页反馈信息上下文改为 start-menu,方便玩家从首屏复制环境信息。
- 已用 390x844 浏览器视口检查首页设置按钮与 SettingsScene,无控制台错误。
- 验证:566 单测绿,lint 绿,build 绿(仅保留既有 Vite chunk 警告)。

## 追加每日回访 — 每日挑战记录

- MetaProgress 兼容式新增 dailyResults 可选字段,按 UTC date key 记录每日尝试次数、seed、是否通关。
- RunScene 在每日挑战结算时写入 recordDailyResult(),普通/固定挑战不影响每日记录。
- StartScene 的每日按钮会显示「每日挑战」「每日 已尝试N」「每日 已通关」三种状态。
- 验证:568 单测绿,lint 绿,build 绿(仅保留既有 Vite chunk 警告)。

## 追加挑战留存 — 固定挑战记录

- MetaProgress 兼容式新增 challengeResults 可选字段,按固定挑战 id 记录尝试次数、是否通关、最高单词分。
- RunScene 在固定挑战结算时写入 recordChallengeResult(),并保留挑战历史最佳词分。
- StartScene 固定挑战列表显示「未挑战 / 已试N / 已通关」状态。
- 验证:570 单测绿,lint 绿,build 绿(仅保留既有 Vite chunk 警告)。

## 追加成就覆盖 — 16 个目标

- ACHIEVEMENTS 从 8 个扩到 16 个,新增 Tome III、每日通关、固定挑战通关、挑战 5 个、10 局、3 胜、千分词、250 生涯词等目标。
- 新增 dailyWinCount() / fixedChallengeWinCount() 派生 helper,不增加额外存档字段。
- 成就图鉴自动读取扩展后的目标列表。
- 验证:571 单测绿,lint 绿,build 绿(仅保留既有 Vite chunk 警告)。

## 追加数据管理 — 设置页清除按钮

- SettingsScene 增加清存档、清统计、清全部数据三类操作。
- 所有清除操作都需要连续点击两次确认,第一次只显示红色确认提示。
- 清全部数据会重置当前设置状态并立即重新持久化默认设置,避免 UI 停在过期状态。
- 已用 390x844 浏览器视口检查设置页新增按钮,无控制台错误。
- 验证:571 单测绿,lint 绿,build 绿(仅保留既有 Vite chunk 警告)。

## 追加商店可读性 — 遗物稀有度与槽满提示

- ShopScene 遗物卡显示常见/进阶/稀有标签,并用颜色区分规则文本。
- 遗物槽满时,遗物区标题提示可先卖出;购买按钮显示「槽满」并置灰。
- 不改变 Shop/Run 经济规则,只提升购买前信息透明度。
- 验证:571 单测绿,lint 绿,build 绿(仅保留既有 Vite chunk 警告)。

## 追加牌库分析 — 质量摘要

- 商店牌库查看器新增质量摘要:平均牌分、高分字母 Top3、稀有字母数、Wild 数。
- 摘要复用当前 run.deckTiles 和附魔计数,不新增状态。
- 验证:571 单测绿,lint 绿,build 绿(仅保留既有 Vite chunk 警告)。

## 追加商店透明度 — 卷轴预览

- ShopScene 进入商店时确定本店卷轴 offer,展示卷轴中文名与效果说明。
- 购买卷轴后刷新下一张 offer;库存满时仍显示原有满仓提示。
- 不改变卷轴价格、库存容量或 Run.addScroll() 规则。
- 验证:571 单测绿,lint 绿,build 绿(仅保留既有 Vite chunk 警告)。

## 追加路线信息 — 当前进度摘要

- RouteScene 接收当前 Run 的只读快照,显示第几关/总关数、当前关名、当前状态、剩余 Boss/终局数。
- RunScene 打开路线页时传入 run;旧的静态章节/事件预览继续保留。
- 验证:571 单测绿,lint 绿,build 绿(仅保留既有 Vite chunk 警告)。

## 追加事件可读性 — 可负担状态

- EventScene 对需要花钱的事件选择做前置可负担检查。
- 金钱不足时按钮置灰、文案显示「金钱不足」,避免点选后才失败。
- 不改变事件效果本身,只提前暴露不可选原因。
- 验证:571 单测绿,lint 绿,build 绿(仅保留既有 Vite chunk 警告)。

## 追加结算反馈 — 本局表现摘要

- RunScene 结算覆盖层显示本局出词数量、最高分单词与最长词。
- 摘要复用 RunScene 已收集的 wordsPlayed/wordScores,不改 meta 写入路径。
- 验证:571 单测绿,lint 绿,build 绿(仅保留既有 Vite chunk 警告)。

## 追加统计汇总 — 每日与固定挑战

- StatsScene 展示每日通关数与固定挑战通关数。
- 汇总复用 dailyWinCount() / fixedChallengeWinCount(),与成就系统保持同一口径。
- 验证:571 单测绿,lint 绿,build 绿(仅保留既有 Vite chunk 警告)。

## 追加分享进度 — 每日与固定挑战

- buildShareLines() 增加「每日通关 / 挑战通关」统计行。
- 分享图与 StatsScene 使用同一组 dailyWinCount() / fixedChallengeWinCount() helper。
- tests/share.test.ts 覆盖新统计行。
- 验证:572 单测绿,lint 绿,build 绿(仅保留既有 Vite chunk 警告)。

## 追加计划清晰度 — 100 项追踪补齐

- docs/improvement-tracker.md 补齐 50-100 的候选任务,覆盖首页、挑战、图鉴、词库、商店、卷轴、局内反馈、存档、触控、上架外部项。
- 98-100 明确标为外部人工/账号/真机验收项,避免把代码侧不可证明的工作伪装成已完成。

## 追加版本信息 — build label

- constants.ts 新增 APP_BUILD_LABEL,默认 local,可由 VITE_BUILD_LABEL 覆盖。
- SettingsScene 显示 `v版本 · build 标签`。
- StartScene 的反馈信息包含 build label,方便测试反馈定位构建。
- 验证:572 单测绿,lint 绿,build 绿(仅保留既有 Vite chunk 警告)。

## 追加继续存档详情 — 首页存档摘要

- SaveData 兼容式新增 tomeLevel 字段;旧 v1 存档缺字段时恢复为 Tome I。
- Run.serialize()/deserialize() 保留 Tome 难度,避免继续存档时丢难度。
- StartScene 继续按钮显示第几关、金钱、状态、Tome。
- 验证:573 单测绿,lint 绿,build 绿(仅保留既有 Vite chunk 警告)。

## 追加挑战浏览 — 标签筛选

- StartScene 固定挑战列表增加筛选按钮:全部 / Boss / 商店 / 经济 / 稀有 / 短词 / 长词。
- 筛选切换后自动回到第一页;分页基于筛选后的挑战集合。
- 挑战分页调整为每页 3 个,给筛选控件留出稳定触控空间。
- 验证:573 单测绿,lint 绿,build 绿(仅保留既有 Vite chunk 警告)。

## 追加挑战详情 — 开局前确认

- StartScene 点击固定挑战时先打开详情弹层,展示描述、seed、标签、历史状态、起始 modifiers。
- 详情弹层提供「开始/关闭」,避免误点挑战直接覆盖普通存档。
- modifiers 文案会把遗物/卷轴 id 映射为中文名。
- 验证:573 单测绿,lint 绿,build 绿(仅保留既有 Vite chunk 警告)。

## 追加每日详情 — 开局前确认

- StartScene 点击每日挑战时先打开详情弹层,展示 UTC 日期、今日 seed、今日尝试/通关状态、历史每日通关数。
- 每日详情弹层提供「开始/关闭」,并沿用当前角色与 Tome 选择。
- 验证:573 单测绿,lint 绿,build 绿(仅保留既有 Vite chunk 警告)。

## 追加成就反馈 — 本局新解锁

- RunScene 写入 meta 前后比较 unlockedAchievements(),记录本局新解锁成就标题。
- 通关/落败结算覆盖层展示最多 3 个新成就;没有新成就时显示无新增。
- 不新增存档字段,完全从结算前后 meta 差异派生。
- 验证:573 单测绿,lint 绿,build 绿(仅保留既有 Vite chunk 警告)。

## 追加分享目标 — 下个成就

- buildShareLines() 增加「下个目标」行,展示第一个未完成成就及当前进度。
- 若全部成就完成,分享图显示「全部成就已达成」。
- tests/share.test.ts 覆盖新目标行。
- 验证:574 单测绿,lint 绿,build 绿(仅保留既有 Vite chunk 警告)。

## 追加图鉴筛选 — 遗物/卷轴

- CollectionScene 遗物页签增加稀有度筛选:全部/常见/进阶/稀有。
- 卷轴页签增加目标筛选:全部/需目标/无目标。
- 筛选会重置分页并复用现有图鉴条目渲染。
- 验证:574 单测绿,lint 绿,build 绿(仅保留既有 Vite chunk 警告)。

## 追加图鉴排序 — 遗物排序

- CollectionScene 遗物页签增加排序按钮,可在名称排序和稀有度排序之间切换。
- 稀有度排序按稀有/进阶/常见排列,同稀有度内按中文名排序。
- 验证:574 单测绿,lint 绿,build 绿(仅保留既有 Vite chunk 警告)。

## 追加词库搜索 — 前缀面板

- CollectionScene 词库页签增加 A-Z 前缀输入面板。
- 玩家可以连续点击字母组成多字母前缀,并可退格/清除。
- careerWords 按当前前缀过滤;无匹配时显示空状态提示。
- 验证:574 单测绿,lint 绿,build 绿(仅保留既有 Vite chunk 警告)。

## 追加真人反馈 — 遮挡修复与剧情立绘

- 修复商店遗物卡长描述与锁定/购买按钮互相遮挡:遗物卡加高,文案宽度避开右侧按钮,按钮文字自动缩小。
- 修复战斗换牌模式提示压住字母牌:手牌区下移,提示条独立定位并提高层级。
- 修复长词拼词槽横向溢出:槽内牌按词长自动缩放,10 字母也留在框内。
- 新增 5 张 WebP 立绘:字灵主角、柜台商人、书页守卫、沉默图书馆员、活字印刷魔。
- 新增轻量剧情/对话框架:Boss 预告页显示立绘台词,进入 Boss 战展示立绘弹窗;商店顶部显示商人头像短句。
- 验证:585 单测绿,lint 绿,build 绿(仅保留既有 Vite chunk 警告);390x844 浏览器截图确认 Boss 立绘、换牌提示、长词槽缩放正常。
