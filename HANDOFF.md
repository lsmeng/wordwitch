# 《字灵》Wordwitch — 交接文档(Claude → Codex)

> 写于 2026-07-06。上一位开发者(Claude Sonnet/Opus,Autopilot 模式)交接给 Codex。
> 本文档追求"把坑都说清楚"而不是简洁——接手前请通读一遍,尤其第 3、6、7 节。

---

## 0. 一句话状态

**核心玩法完整可玩、内容量已达首发目标(40 遗物/12 卷轴/6 Boss/8 关)、512 单测全绿、
已过一轮真人 playtest 并按反馈改了两处(难度、换牌交互)。剩余工作主要是:
(a) 继续吸收真人反馈迭代手感,(b) Capacitor 原生打包,(c) 截图/预告录制,(d) 一处后台任务的收尾。**

立即要做的第一件事(见第 7.4 节):`git status` 会看到 `src/engine/boss.ts` 和
`tests/runStructure.test.ts` 有未提交的改动——这是用户另开的一个后台任务在修一个已知的
测试脆弱性问题,可能还没跑完。**先看这个,再决定怎么继续**,不要假设仓库是干净的。

---

## 1. 项目是什么

Scrabble(拼字)× Balatro(爆分肉鸽)。玩家用字母牌拼英文单词得分,买遗物/附魔堆
build,8 关(含 3 个 Boss)通关。竖屏手机优先,网页 Demo → 未来 Capacitor 打包上架,
买断制 $4.99,英语市场首发。

完整设计文档:`docs/design.md`(即计划书原文,`~/Documents/claude/projects/game-plans/01-单词爆分肉鸽.md`
的副本)。**这是唯一真源**,其余 `docs/*.md` 是各系统的详细规格(见第 4 节列表)。

---

## 2. 技术栈

| 层 | 选择 |
|---|---|
| 语言 | TypeScript(strict,含 noUnusedLocals/noImplicitReturns 等严格项) |
| 构建 | Vite 5 |
| 渲染 | Phaser 3(2D 场景,`src/ui/`) |
| 词典 | ENABLE 17.3 万词,构建期编译成前缀编码二进制(`scripts/build-dict.ts` → `public/assets/dict.bin`,733KB,运行期 fetch,不进 JS bundle) |
| 逻辑 | 纯 TS,`src/engine/`,零 Phaser 依赖(ESLint 强制) |
| 测试 | Vitest(512 个测试,27 个文件) |
| 存档 | localStorage(`src/save/storage.ts`) |
| 随机数 | 自实现 mulberry32(`src/engine/rng.ts`),**禁止 `Math.random()`**(ESLint 强制),保证可复现/可测试/未来"每日挑战" |

**架构铁律**(`CLAUDE.md` 里写了,别删):
- `src/engine/*` 禁止 `import 'phaser'`,禁止 `Math.random()` —— 两条都在 `eslint.config.js` 里强制,违反直接 lint 报错。
- `src/ui/*`(Phaser 场景)只调用 `src/engine` 暴露的方法 + 订阅 `src/engine/events.ts` 的事件总线,不得反向持有引擎内部状态、不自行算分/判词。

---

## 3. 目录结构速览

```
wordwitch/
├── HANDOFF.md          # 本文档
├── CLAUDE.md            # 架构铁律(60行内,常读)
├── ROADMAP.md            # 任务清单(T01-T29),[x]=完成,唯一进度源
├── PROGRESS.md            # 时间线日志(每个任务的决策/教训,按 Phase 分节)
├── docs/
│   ├── design.md          # 计划书全文(唯一真源)
│   ├── scoring.md         # 计分公式 + 21个手算样例(scoring.test.ts 的来源)
│   ├── tiles.md / dict.md / round.md / run-structure.md / shop.md
│   ├── enchants.md / relics.md / scrolls.md / bosses.md / meta.md / tutorial.md
│   ├── sim.md             # 平衡模拟器规格
│   ├── phase6-ui.md       # UI 打磨(牌面变体/演出/设置页/Demo/分享图)任务规格合集
│   ├── credits.md         # 素材授权清单(含本次生成的 AI 美术记录)
│   ├── privacy-policy.md / store-listing.md  # 上架文案(T29)
├── scripts/
│   ├── build-dict.ts      # ENABLE 词表 → dict.bin(改词典逻辑时的入口)
│   └── simulate.ts        # 平衡模拟器,`npm run sim` 跑,贪心 bot 模拟整局
├── src/
│   ├── engine/            # 纯逻辑,18 个文件 + relics/(44个:40遗物+框架)
│   │   ├── rng.ts / dict.ts / dictCodec.ts / tiles.ts / scoring.ts
│   │   ├── enchants.ts / rareLetters.ts / scroll.ts / boss.ts
│   │   ├── round.ts       # 单关状态机(手牌/拼词槽/出词/换牌)
│   │   ├── run.ts         # 整局状态机(8关/盲注/金钱/商店过渡/存档)—— 全项目最核心的文件
│   │   ├── shop.ts        # 商店纯逻辑
│   │   ├── save.ts / settings.ts / meta.ts / tutorial.ts / demo.ts
│   │   └── events.ts      # 类型化事件总线(onScore/onDraw/onRoundEnd/onBlind/onRunEnd...)
│   ├── ui/                # Phaser 场景,12 个文件
│   │   ├── PreloadScene.ts  # fetch dict.bin → RunScene
│   │   ├── RunScene.ts      # 流程控制器(常驻),持有 Run 实例,驱动 blind/Hand/Shop 切换
│   │   ├── HandScene.ts     # 拼词主界面(最大最复杂的文件,~850行)
│   │   ├── ShopScene.ts / StatsScene.ts / SettingsScene.ts
│   │   ├── tileFace.ts      # 牌面程序化绘制(附魔描边/稀有字母角标)
│   │   ├── audio.ts         # WebAudio 连击音阶(零素材)
│   │   ├── share.ts         # 战绩图 canvas 生成
│   │   └── constants.ts     # 颜色/字体/画布尺寸常量
│   └── save/storage.ts     # localStorage 读写封装
├── tests/                 # 27 个文件,与 src 结构对应
├── public/assets/
│   ├── dict.bin           # 构建产物(gitignore,`npm run build-dict` 生成)
│   ├── enable1.txt        # 原始词表(已提交)
│   └── art/               # 本次会话生成的 AI 美术(已提交)
│       ├── icon-1024.png  # App 图标(金色符文 W)
│       └── menu-bg.png    # 魔女书房背景(已接入 RunScene 常驻层)
├── art-drafts/            # AI 生成过程的全部草稿(gitignore,不进仓库,含被否决的版本)
└── .claude/
    ├── agents/            # builder.md(Sonnet)/content.md(Haiku)/reviewer.md(Sonnet)
    └── settings.json      # 权限白名单 + Stop hook(每轮结束自动跑一次 npm test)
```

---

## 4. 当前完成度(对照 ROADMAP.md)

**Phase 1-6 全部完成(T01-T27 + T29 的可自动化部分),只剩 T28。**

- Phase 1 引擎核心(词典/牌库/计分/单关循环):✅
- Phase 2 可玩原型(Hand 场景):✅
- Phase 3 Run 循环 + 商店 + 遗物框架:✅
- Phase 4 内容填充(40遗物/12卷轴/4稀有字母被动/6Boss/存档):✅
- Phase 5 元进度 + 平衡模拟器 + 新手引导:✅
- Phase 6 视听打磨(牌面变体/演出/设置页/性能测量):✅
- Phase 7 Demo模式 + 分享图:✅(代码完成;itch.io 实际上传是人工操作)
- Phase 8 打包上架:**T28 未做**(Capacitor,需要 Xcode/Android Studio,当前沙箱环境没有);
  T29 文案/隐私政策已写,图标/背景已生成,截图/预告录屏建议等数值定版后再录

**测试**:512 个,27 个文件,`npm test` 跑约 1-2 秒。**lint/build 全绿**。

---

## 5. 真人 Playtest 反馈历史(重要,决定了当前数值)

用户(唯一开发者/测试者)亲自在浏览器玩过,给了两轮反馈,均已处理:

### 5.1 难度问题(已改,但可能还需要再调)

**反馈原文**:"感觉很难啊,就是我给的那些可能能拼个三个字母、四个字母的,但是分都不够,一关也过不了。"

**根因**:数值是拿"贪心搜索最优词的 bot"(`scripts/simulate.ts`)调出来的,bot 会暴力拼 6-8 字母词,
所以 `run.ts` 里 `LEVELS` 的目标分被我调得对真人来说太高。

**已做的修复**(见 `src/engine/run.ts` 顶部注释,标了 v1/v2/v3 三版数值历史):
```
v1(最初设计稿): 60→800
v2(据 bot 数据上调): 85→1000  ← 对真人太难,这是被投诉的那版
v3(当前,已下调): 40→65→95→150→230→330→480→680
```
v3 是我"手感判断"下调的,**没有再让真人测过这版是否刚好**——很可能还需要继续微调
(偏易/偏难都有可能,建议先让用户再玩几局收集反馈,而不是自己再拍一版数值)。

`npm run sim -- --runs 1000` 可以跑平衡模拟器看 bot 视角的胜率曲线,但**记住 bot 不代表真人**,
调数值时以真人反馈为准,模拟器只用来发现"某一关明显卡关率异常高"这种结构性问题。

### 5.2 换牌交互看不懂(已修)

**反馈原文**:"换牌之后啥意思啊没懂,还有那个确认换牌,所以换牌要自己先选中再换吗,
如果啥都没选,自己点换牌啥意思啊。"

**根因**:两步式交互(先点"换牌"进入选择模式,再点想丢的牌,再点"确认换牌")没有任何
文字提示,而且**进入模式后没有退出方式**——这是真正的设计缺陷,不只是"没看懂"。

**已做的修复**(commit `301bf7f`,`src/ui/HandScene.ts`):
- 进入换牌模式时显示提示条:"点手牌里想丢掉的字母,再按确认换牌"。
- "换牌"键在模式内文字变成"取消",随时可退出模式(之前进去出不来)。

**用户提出的其他问题,当时口头回答但代码层面未变**(如果还有相关反馈,检查这几点是否
需要进一步 UI 说明,而不是当作"已解决"):
- 同一字母能否在一个词里用两次?—— 不能,除非手里有两张同字母的牌(这是设计如此,`round.ts`
  的 `select`/`unselect` 按 tile id 一对一,不是按字母)。
- 有没有"回退键"?—— 有,拼词槽里已经点上去的牌,再点它一下会退回手牌;"清空"是全部退回。
  这个交互目前**没有额外提示文字**,如果用户还反馈"不知道怎么退单张牌",这里可能要补提示。

### 5.3 美术/字体/手机适配(用户看到后还没给反馈)

本次会话额外做的(用户尚未评价):
- 用 `bailian-cli`(通义万相)生成了 App 图标(`public/assets/art/icon-1024.png`)和主菜单
  背景(`public/assets/art/menu-bg.png`,魔女书房:书架+月窗+飘浮字母+烛台),已接入
  `RunScene`(depth -100/-99 常驻背景层,cover 填充 + 0.4 透明度 + 暗化叠层保证前景文字可读)。
- 接入了计划书里定的字体:标题 Cinzel、正文/牌面 Inter(Google Fonts,`index.html`),
  之前一直用系统默认字体(Georgia/monospace),现在通过 `src/ui/constants.ts` 的
  `FONT_TITLE`/`FONT_BODY` 统一管理。
- 移动端硬化:`overscroll-behavior: none` + `touch-action: none` 防误触(下拉刷新/双指缩放),
  `100vh` 兜底 + `100dvh` 覆盖(旧浏览器不白屏),favicon/apple-touch-icon 指向新图标。
  用 iPhone SE 尺寸(375×667)和基准尺寸(390×844)都截图验证过,`Phaser.Scale.FIT` 等比缩放
  正常,没有裁切。

**下次接手时如果用户提到"背景/字体/手机上看着怎么样"之类的反馈,大概率是针对这批改动的,
可以直接问具体哪里不对劲,不用重新介绍这批改动是什么。**

---

## 6. 已知问题 / 技术债(如实列出,别隐瞒)

1. **`BOSS_RULES` 顺序曾经耦合一个测试种子**(`tests/runStructure.test.ts` 的 `WINNING_SEED = 7`
   隐性依赖 `rng.pick(BOSS_RULES)` 抽到某几条"温和"规则才能过关)。用户已经另开一个后台任务
   (`task_09143f49`,"Harden boss-pick vs WIN_WORDS fixture coupling")在修,**当前 `git status`
   显示 `src/engine/boss.ts` 和 `tests/runStructure.test.ts` 有未提交改动**——从 diff 看是把
   测试的必胜词池重构成"对全部 6 条 Boss 规则都能赢"并加了守卫测试,方向是对的。
   **接手第一件事:确认这个改动是否完整(跑一下 `npm test` 看过不过),完整就直接提交,
   不完整就继续按它的思路做完,不要推倒重来。**
2. **Bundle 体积**:主 JS 1.54MB(gzip ~358KB),Phaser 本身占大头。`vite build` 会报
   "chunk > 500kB" 警告,目前判断为可接受(见 T25 记录),真要瘦身得考虑 code-splitting
   或换更轻的渲染库,性价比不高,除非真机测出性能问题。
3. **BGM 缺失**:SFX(连击音阶)是程序化 WebAudio 生成的,零素材;但 BGM(书房 Lo-fi 循环)
   需要人工去 Pixabay Music / incompetech 挑选下载,`docs/credits.md` 里标了"待获取"。
4. **稀有字母被动是 MVP 简化版**:计划书原描述里 Z 是"每次换牌+1叠加"、X 是"相邻牌互换取高"、
   J 是"打出时随机附魔"——当前 `src/engine/rareLetters.ts` 实现的是简化版(纯 onScore 加成,
   不涉及跨回合状态或随机效果),`ROADMAP.md` T16 备注里写了"完整版留 Phase 6",但 Phase 6
   已经跑完也没人回头做这个——如果要做,原始设计在 `docs/scrolls.md`/计划书 3.4 节。
5. **卷轴/遗物暂无图标**:纯文字+牌面变体表达,没有用 game-icons.net 的图标素材
   (`docs/credits.md` 标了"未做")。对 MVP 影响不大,视觉丰富度的加分项而非必需品。
6. **`src/ui/BootScene.ts` 是死代码**:未在 `src/main.ts` 的场景数组里注册,是 Phase 2 早期
   的遗留文件,不影响运行,但如果做全局搜索替换时注意它是不活跃的,别浪费时间改它。
7. **`tests/__scratch_debug__/` 是个空目录**:某个 agent 探针脚本的残留,内容早就清空了,
   git 也没跟踪(空目录不会被 git track),纯噪音,可以直接删掉,无需谨慎处理。
8. **`share.ts` 里的 canvas 字体渲染没有等 `document.fonts.ready`**:理论上如果用户点"分享战绩"
   按钮时 Google Fonts 还没加载完(极端情况,网络很差),战绩图会退回 Georgia/系统字体而不是
   Cinzel/Inter——不会报错,只是不好看。如果要做得更严谨可以加个 `await document.fonts.ready`,
   目前判断优先级不高(分享按钮通常在游戏玩了一阵子之后才会点,那时字体早加载完了)。

---

## 7. 开发工作流(Autopilot 模式)——接手前务必读

这个项目是用"总控 + 子代理"的自动化模式开发的,不是逐行手写的。理解这套模式能帮你判断
"为什么代码长这样"以及"接下来该怎么继续"。

### 7.1 角色分工

- **总控**(之前是 Claude Opus/Sonnet,现在是你/Codex):读 ROADMAP,拆任务,写规格到 `docs/`,
  派发给子代理,验收(跑 `npm test`/`npm run lint`/`npm run build`),git 提交,更新 ROADMAP/PROGRESS。
- **builder 子代理**(`.claude/agents/builder.md`,原用 Sonnet):写引擎逻辑/Phaser UI/状态机,
  必须带单测,只改任务范围内文件。
- **content 子代理**(`.claude/agents/content.md`,原用 Haiku):批量产出遗物/卷轴/文案这类
  模板化内容,照抄规格 + 模板,不发明新机制。
- **reviewer 子代理**(`.claude/agents/reviewer.md`,原用 Sonnet):只读验收,不改代码——
  **实际操作中我大部分任务没有单独派 reviewer,而是总控自己跑测试+抽查 diff 顶替**,
  省一道子代理调用。模板化任务(遗物/卷轴)本来就不建议派 reviewer(见 Autopilot 文档 §6.4)。

### 7.2 关键教训(踩过的坑,別重踩)

1. **必须明确禁止子代理跑任何 git 命令**。有一次批量遗物任务(Haiku)在共享工作区里跑了
   `git clean`/`checkout` 之类的命令,误删了总控还没提交的文件(`predicatesExtra.test.ts`
   和一份规格表),虽然后来恢复了,但从那以后**所有派发给子代理的 prompt 都明确写
   "禁止运行任何 git 命令(add/commit/checkout/clean/stash/rm)"**。你要是继续用子代理
   模式开发,这条纪律不能松。
2. **共享工作区并行写有风险,注册表类文件由总控独写**。比如 `src/engine/relics/index.ts`
   (40个遗物的注册表)——多个 content 子代理并行产出遗物文件时,不会同时改这个文件
   (各自只管自己的 `R11_xxx.ts`),等它们都交回来,由总控统一把 import + 注册表那几行
   加上去。同理 `run.ts`/`events.ts` 这种"多个任务都想碰"的核心文件,尽量只派一个任务改。
3. **Boss 规则数组顺序不能被测试的固定 seed 隐性依赖**——见第 6 节第 1 条,这是刚踩的坑,
   教训是:任何"用固定 seed + 贪心 bot 才能过关"的测试夹具,一旦上游有个"从数组里 pick
   一个随机项"的逻辑,数组顺序或长度一变这个测试就可能诡异地失败或"意外变得更脆弱地通过"。
   写这类测试时最好让夹具对"所有可能的随机结果"都成立,而不是精调到刚好卡过某个 seed。
4. **验收标准要写成机器可判定的**,不要写"做好看一点"这种。每个 ROADMAP 任务都配了
   "验收: xxx 通过" 这种可执行标准。
5. **规格先行**:引擎/系统类任务,先由总控在 `docs/` 写清楚接口签名 + 边界情况(比如
   `docs/shop.md`/`docs/scoring.md` 那种详细规格文档),子代理照着写,一次通过率高很多。
   直接让子代理"实现一下商店系统"这种模糊指令,会导致大量返工。

### 7.3 常用命令

```bash
cd wordwitch
npm install          # 首次/依赖变化后
npm run dev          # Vite 开发服务器(默认端口随 vite 分配;项目常用 --port 5199 --strictPort --host)
npm test             # Vitest,~1-2秒,512个测试
npm run lint         # ESLint(含架构铁律检查:禁 phaser import / 禁 Math.random)
npm run build        # tsc --noEmit && vite build
npm run build-dict   # 重新编译词典(改了词典逻辑才需要)
npm run sim -- --runs 1000 --seedBase 1   # 平衡模拟器(纯脚本,不花 token)
```

**当前没有存活的 dev server**(写这份交接文档时检查过,5199 端口没有进程在跑)。
接手后第一次想玩游戏,要自己跑 `npm run dev`(建议加 `-- --host` 这样手机同 WiFi 也能连)。

### 7.4 建议的接手步骤

1. `git status` + `git diff src/engine/boss.ts tests/runStructure.test.ts` —— 看第 6 节第 1 条
   提到的未提交改动是否完整。跑 `npm test`,如果全绿就直接 `git add`+`commit`;如果还有
   失败的测试,判断是继续做完还是先 `git stash` 放一边(**别用 `git checkout --`/`git clean`
   直接丢弃**,那是别人的工作,哪怕不完整也可能有价值)。
2. 跑一遍 `npm test && npm run lint && npm run build` 确认基线是绿的。
3. 读 `ROADMAP.md` 找 `T28`(唯一未完成项)和"剩余全部为[人工]/[环境]/[真人校准]"那段,
   了解还剩什么。
4. 如果用户带着新一轮 playtest 反馈来找你,**优先处理反馈**,参考第 5 节的模式:
   先复现/理解反馈 → 判断是数值问题还是交互问题 → 改动 → 补/跑测试 → 提交 → 说清楚改了什么
   和为什么(用户很在意"我这波反馈有没有用",回复里要体现"我理解了你的意思,原因是 xxx"）。
5. Capacitor 打包(T28)需要真实的 Xcode/Android Studio 环境——如果 Codex 运行环境有这些
   工具,可以真正推进;如果没有,只能先把 `capacitor.config.ts` 之类的配置准备好,`npx cap add`
   留给用户在自己电脑上跑。

---

## 8. 给下一个开发者(不管是不是 Codex)的态度提醒

用户是业余时间的独立开发者,这个项目目前完全靠他一个人边玩边给反馈来把关"好不好玩"这件事
(计划书里管这叫"不可自动化的10%")。**数值/手感类的改动,优先相信真人反馈,不要迷信
模拟器数据或自己的"感觉应该差不多了"**——第 5.1 节那次难度问题就是活生生的例子:模拟器
说"胜率77%,偏简单该调难",调完真人说"三四个字母的词都过不了关",两个判断完全相反,
真人说了算。

如果用户提到"记忆"或者问"我们之前聊过什么",可以查看
`~/.claude/projects/-Users-geoclaw-Documents-claude-projects/memory/wordwitch-project.md`
(如果 Codex 能访问这个路径的话)——里面是给未来 Claude 会话看的精简摘要,内容和这份
HANDOFF.md 是同一件事的两个版本,这份更详细。
