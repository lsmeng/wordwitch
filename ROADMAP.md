# ROADMAP — 字灵 Wordwitch

> 唯一进度源。总控每轮取第一个未勾选任务,按标注代理派发,reviewer 验收 PASS 后勾选 + commit。
> 验收标准是机器可判定项;做不到 = 任务失败,不是标准太严。禁止改动本文件的验收标准。
> 代理:builder(Sonnet 引擎/UI/算法)· content(Haiku 模板化批量)· 总控(Opus 写规格/仲裁)。

## Phase 1 — 引擎核心(纯逻辑,不写 UI)

- [x] T01 脚手架: Vite+TS+Phaser+Vitest+ESLint,CLAUDE.md + 架构铁律(引擎禁 phaser/禁 Math.random 由 ESLint 强制)
      代理: builder | 验收: `npm run build` && `npm test` && `npm run lint` 通过;目录结构与 docs/design.md §4.2 一致
- [x] T02 scripts/build-dict.ts: ENABLE → 前缀压缩二进制(SCOWL 分级后置);先能产出可加载文件
      代理: builder | 验收: 跑通脚本产出 public/assets/dict.bin;含单测验证若干已知词编入/未知词未编入
- [x] T03 dict.ts: 加载 + isWord() + 前缀查询 hasPrefix() + 常用度查询 tier()
      代理: builder | 验收: isWord('cat')===true、isWord('zzzz')===false;前缀查询单测;查询基准 <0.1ms(注释记录)
- [x] T04 tiles.ts: 初始52张字母牌库(词频配比,无 Q/Z/X/J)、洗牌(注入 rng)、抽牌/换牌、牌库状态
      代理: builder | 验收: 单测覆盖洗牌可复现性(同种子同序)、抽牌边界(牌库空)、换牌回收
- [x] T05 scoring.ts: 计分管线(单牌 (base+bonus)×mult → Chips → 长度/遗物/连击倍率)
      代理: builder | 验收: docs/scoring.md 全部 21 个手算样例单测通过

## Phase 2 — 可玩原型(丑但能玩)

- [x] T06 events.ts: 类型化事件总线(onScore/onDraw/onDiscard/onWordCheck/onShopEnter)
      代理: builder | 验收: 订阅/发布单测;引擎发事件、UI 侧可订阅
- [x] T07 Hand 场景: 10 张手牌、点选进拼词槽、撤回、出词、换牌,竖屏 390×844 基准
      代理: builder | 验收: `npm run build` 通过;场景类存在且注册;无控制台报错(DOM/尺寸断言)
- [x] T08 实时判词与算分预览条: 合法变绿 + 分数跳动;得分动画
      代理: builder | 验收: 预览逻辑走引擎纯函数并有单测(合法/非法/实时分数)
- [x] T09 单关循环: 目标分、出词次数(默认4)、换牌次数(默认3)、胜负判定
      代理: builder | 验收: run 单关状态机单测(达标胜/次数耗尽负/边界)

## Phase 3 — Run 循环 + 商店

- [x] T10 run.ts 状态机: 8 关 + 盲注三选一、金钱、关卡奖励结算
      代理: builder | 验收: 单测覆盖关卡推进、盲注三选一、金钱收支、Boss 关标记
- [x] T11 附魔系统 enchants.ts: 铜/银/金边 + 双倍位 + Wild 牌;作用于 ScoredTile
      代理: builder | 验收: 单测验证铜边+4/银边+0.5倍/双倍位×2/Wild 计分,与 scoring.ts 集成
- [x] T12 商店 UI + 逻辑: 遗物3选、附魔服务、稀有字母、刷新、价格
      代理: builder | 验收: 商店纯逻辑单测(购买扣钱、刷新、库存);UI 场景注册无报错
      拆分实现:T12-engine(shop.ts + Run 经济 + Round 接遗物/silver/gold 计分)+ T12-ui(RunScene 流程 + ShopScene)
- [x] T13 遗物框架 + predicates.ts + _template.ts + R01-R03
      代理: builder | 验收: 框架+谓词单测;R01-R03 各 2+ 单测;计分聚合(flatBonus/multAdd/multTimes)正确
- [x] T14 遗物 R04-R10(每批≤5)
      代理: content | 验收: 每个遗物 2+ 单测(触发/不触发),npm test 绿

## Phase 4 — 内容填充

- [x] T15 补 R11-R40 规格(总控写进 docs/relics.md)→ content 分批实现
      代理: 总控写规格 + content 实现 | 验收: 每遗物 2+ 单测;npm test 绿
- [x] T16 12 个卷轴(消耗品)+ 4 个稀有字母被动(Q/Z/X/J)
      代理: content 实现 + builder 审稀有字母交互边界 | 验收: 各 2+ 单测
      注:稀有字母被动为 MVP onScore 版(Z累积/X邻换/J随机 完整版留 Phase 6);卷轴/稀有被动 UI 未接(引擎完备)
- [x] T17 6 条 Boss 规则(debuff)+ Boss UI 提示
      代理: builder | 验收: Boss 规则作为可测谓词/修饰器,单测覆盖每条规则生效
      注:引擎 + Run.currentBoss 完成;Boss UI 提示(HandScene 显示 debuff)留 Phase 6
- [x] T18 存档/读档、局中退出恢复(localStorage)
      代理: builder | 验收: 序列化/反序列化 run 状态往返单测;含 rng.state 恢复
      注:2026-07-07 语义审计轮已补 mid-round 快照恢复;卷轴/临时 buff/slot/牌堆可随 playing 存档恢复。

## Phase 5 — 元进度 + 平衡

- [x] T19 解锁系统、卷册难度 1-3、统计页 + 生涯词汇量
      代理: builder | 验收: 解锁/卷册规则单测;词汇量统计单测
      注:MVP 引擎+持久化完成(meta.ts/Tome 目标放大/生涯词汇);统计页 StatsScene + Run→meta 接线留 UI 收尾
- [x] T20 平衡模拟器(纯 node 脚本): 前缀查询贪心找词 bot,跑 1000 局输出胜率/分数分布
      代理: builder | 验收: `npm run sim` 输出统计;脚本无模型依赖,可反复跑
      据数据上调目标分曲线:贪心 bot 胜率 77%→64%(boss-gated)
- [x] T21 新手引导: 前 3 关渐进教学(拼词→换牌→商店)
      代理: builder | 验收: 引导步骤状态机单测

## Phase 6 — 视听打磨

- [x] T-UIA UI 收尾接线: 选中牌抬出、Run→meta 累积、统计页 StatsScene、卷轴使用 UI、Boss debuff 提示
      代理: builder | 验收: build/lint 绿;493 不回归;元素存在(commit 3b4542a)
- [x] T22 牌面程序化美术: 描边、金/银/铜/双倍/wild/稀有字母 变体(零图片素材)
      代理: builder | 验收: build 通过;tileFace.renderTileFace 生成函数存在(commit fead233)
- [x] T23 爆分演出: 长词粒子、震屏、连击音阶(WebAudio 程序化 beep)
      代理: builder | 验收: build 通过;演出挂在 onScore(commit fead233)
- [x] T24 设置页(音量/震动/左手模式)+ 音效开关 + 持久化(commit 4edcd82,500 测试)
      代理: builder | 验收: 设置项持久化单测;build 通过
      注:SFX=程序化 beep(T23);BGM 资源(CC0)未做 [需素材]
- [x] T25 性能测量: 字典运行期懒加载(PreloadScene fetch,不入 JS bundle);bundle 体积已记录
      代理: builder | 验收: 字典懒加载✓;dist 4.3M / 主 JS 1.54MB(Phaser 为主,~400KB gzip)/ dict.bin 733KB 运行期取
      注:真机 60fps 需实机测(留 [人工]);进一步瘦身需换引擎,不划算

## Phase 7 — 网页 Demo

- [x] T26 Demo 模式(前 3 关 + 10 精选遗物,?demo=1 / DEMO_MODE)+ '解锁完整版'占位 CTA(commit 120ecde)
      [人工] itch.io 账号 + 上传 dist/ 静态托管、发帖引流(Reddit/HN/Word Play 社区)
- [x] T27 分享战绩图(share.ts buildShareCanvas 720×1280 PNG,StatsScene '分享战绩')(commit 120ecde)
      [人工] 反馈渠道(itch 评论/表单)开设

## Phase 8 — 打包上架

- [ ] T28 Capacitor 打包 iOS/Android 壳;真机触控/刘海/返回键
      [人工/环境] 需 Capacitor CLI + Xcode/Android Studio + 真机;代码侧已就绪(纯 Web,localStorage 存档,可直接包壳)
      2026-07-07:Capacitor 壳工程已生成并可构建(iOS simulator Debug / Android assembleDebug 通过);仍待真机触控/刘海/返回键 + 签名提审,故不勾选。
- [x] T29 商店页文案 + 隐私政策(docs/store-listing.md、docs/privacy-policy.md,commit 3161c7f)
      [人工] 图标(可 bailian-cli 生成)、5 截图、15s 录屏、商标/重名核查

---

## 剩余全部为 [人工]/[环境]/[真人校准] —— 自动化开发到此完成

1. **真人 playtest**(最关键,计划书说的不可自动化 10%):手机浏览器玩几局,校准数值/手感/演出/审美,再据反馈提针对性任务。
2. **素材获取**:BGM(CC0)、App 图标、截图、预告录屏。
3. **发行**:itch.io 上传 + 发帖;Apple($99/年)/Google($25)开发者账号;Capacitor 打包 + 真机测试 + 提审。
4. **上架前核查**:商标 / App Store 重名(计划书文首候选名)。

---

## 进行中的追加任务(总控/用户按需插入,带验收标准)

_(空)_
