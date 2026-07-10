# 字灵(Wordwitch)

Scrabble × Balatro 单词爆分肉鸽,手机竖屏单手,网页 Demo → Capacitor 打包 iOS/Android。
英语市场优先,买断制 $4.99。

## 架构铁律

- `src/engine/` 是纯逻辑层,**禁止 `import 'phaser'`**(ESLint 强制)。
- 所有随机数必须走注入的 `rng`,**禁止直接用 `Math.random()`**(ESLint 强制)——保证可复现、可测试。
- 引擎与渲染分离:`src/ui/`(Phaser 场景)只订阅 `src/engine/events.ts` 的事件,不得反向持有引擎内部状态。
- 词典是纯数据 + 纯函数:`isWord()` / 前缀查询,零歧义可测。

## 计分公式

得分 = (Σ字母分 × 字母牌增强 + 长度加成 + 遗物加分) × (长度倍率 × 遗物倍率 × 连击倍率)

详见 `docs/scoring.md`(含手算样例,是计分单测的来源)。

## 常用命令

- `npm run dev` — Vite 开发服务器(竖屏 390×844 基准)
- `npm run build` — 类型检查 + 构建
- `npm test` — Vitest 单测(reporter: dot,失败才打详情)
- `npm run lint` — ESLint(含架构铁律强制)
- `npm run build-dict` — ENABLE → 紧凑词典二进制(构建期)

## 约定

- 每个功能必须带单测,`npm test` 不绿不算完成。
- 规格文档:`docs/design.md`(总设计)、`docs/relics.md`(遗物规格表)、`docs/scoring.md`(计分样例)。
  进度清单在根目录 `ROADMAP.md`,进度日志在 `PROGRESS.md`。
- 只改任务范围内的文件,不擅自扩大改动范围;发现规格矛盾先在返回里说明,不自行猜测大改。
- 素材署名逐条记入 `docs/credits.md`。

## Wordwitch 2 里程碑门禁

- 开工先跑 `npm run milestone:status`;只处理当前 active milestone。
- 允许写入范围和必交证据以 `docs/milestones/manifest.json` 为准。
- 完成报告必须通过 `npm run milestone:check -- Mx`,然后停止等待 Codex 审核。
- 代理禁止编辑 `docs/milestones/reviews/`、运行 `milestone:review` 或自行进入下一阶段。
- 完整流程和报告模板见 `docs/milestones/README.md`。
