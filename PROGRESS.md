# PROGRESS — 字灵 Wordwitch 开发日志

> 每完成一个任务追加一行:时间(相对里程碑) · 任务号 · 结果 · 遗留问题。
> 标记:`[决策]` 规格歧义时的选择供事后审;`[卡住]` 连续失败跳过的任务。

## Phase 1 — 引擎核心

- T01 脚手架 · DONE · Vite+TS+Phaser+Vitest+ESLint 就绪;RNG 模块(mulberry32,可复现)+ 8 项单测绿;
  ESLint 强制引擎层禁 phaser / 禁 Math.random。`npm run build`/`npm test`/`npm run lint` 三绿。
  [决策] scoring.md 的 `lengthFlatBonus` v1 默认 0,长词奖励全走倍率阶梯(见 docs/scoring.md §3)。
  [决策] 连击 streakMult=1+0.25×streakLevel,第1个新词即 1.25、重复词重置为 0(见 docs/scoring.md §4)。
