# 存档/读档规格 — T18

> 无后端,localStorage(后续换 Capacitor Preferences 接口不变)。目标:关掉网页再回来,
> 能恢复当前这一局的进度(第几关、金钱、遗物、牌库、rng)。纯逻辑序列化可测。

## 范围与取舍

- **保存整局(Run)级状态**:seed、levelIndex、status、money、owned 遗物 id 列表、
  playedWordsThisRun(数组)、masterTiles(完整牌库,含商店买的稀有字母 + 已施附魔)、
  当前关的 boss id(若有)、rng 内部状态(rng.state())。
- **局中(playing)恢复**:MVP 采用「回合边界保存」——存档发生在 blind / shop 状态(无活跃 Round 或可重建)。
  若在 playing 中途关闭,恢复时**该关从头重打**(保留到"进入该关前"的进度:关号/钱/遗物/牌库)。
  完整 mid-round 快照(hand/slot/弃牌堆顺序/剩余次数/连击)列为 stretch,本任务不强制,但要在
  SaveData 结构里预留 `round?: RoundSnapshot`(可为 undefined),便于后续扩展。

## 数据结构(新建 src/engine/save.ts)

```ts
export const SAVE_VERSION = 1;

export interface SaveData {
  version: number;          // SAVE_VERSION,读档时校验/迁移
  seed: number;
  levelIndex: number;
  status: RunStatus;        // 'blind' | 'playing' | 'shop' | 'won' | 'lost'
  money: number;
  ownedRelicIds: string[];  // 用 id,读档时从 RELICS 还原为 Relic 对象
  scrolls?: string[];       // 卷轴库存 id;可选以兼容旧 v1 存档
  playedWordsThisRun: string[];
  masterTiles: Tile[];      // 直接存(Tile 是纯数据:id/letter/baseScore/bonusScore/mult/enchants/asLetter)
  bossId?: string | null;   // 当前关 boss(若有)
  rngState: number;         // rng.state()
  round?: RoundSnapshot;    // stretch,MVP 恒为 undefined
}
```

## Run 序列化(改 src/engine/run.ts)

- `serialize(): SaveData` —— 读出上述字段。playing 时 status 按需降级为可恢复点(见下)。
- `static deserialize(data: SaveData, dict: Dict, bus: EventBus): Run` —— 重建 Run:
  - 用 data.seed / data.masterTiles 构造,再直接写回 levelIndex/money/owned(由 id 查 RELICS)/scrolls/
    playedWordsThisRun/status/rng 状态。
  - **playing 恢复策略(MVP)**:若 data.status==='playing' 且无 round 快照,则重建为该关的 blind 或直接
    重开该关的 Round(用当前 rng 状态派生),status 置回 'playing' 或 'blind'(择一,在实现里注释说明)。
    优先简单:降级为 'blind' 让玩家重选盲注重打该关。
- 需要 Run 暴露/接受这些内部字段的读写(可加内部方法,不破坏现有公开 API)。
- rng 恢复:makeRng 需支持从 state 重建(rng.ts 已有 state();若无 fromState 则加一个 `makeRngFromState(n)`
  或给 makeRng 加可选起始状态——改 rng.ts 时保持既有 makeRng(seed) 行为不变,加法不减法)。

## localStorage 封装(新建 src/save/storage.ts,UI 层可 import)

```ts
const KEY = 'wordwitch.save.v1';
export function writeSave(data: SaveData): void;   // JSON.stringify → localStorage
export function readSave(): SaveData | null;       // 解析 + version 校验;损坏/版本不符返回 null
export function clearSave(): void;
export function hasSave(): boolean;
```
- 放 `src/save/` 目录(允许 import 浏览器 localStorage;这不是 engine 层)。
- 读档时 try/catch,JSON 损坏或 version≠SAVE_VERSION → 返回 null(当作无存档,不抛)。

## 自动存档接入(改 RunScene,可后补;本任务先给引擎 + storage)

- RunScene 在普通入口启动时 readSave():有档则 Run.deserialize 续上;显式 `?daily` / `?challenge` / `?demo` / `?character` 时开新局以保证复现。
- RunScene 在 onBlind / onShopEnter 时 writeSave(run.serialize());onRunEnd(won/lost)后 clearSave()。

## 测试(tests/save.test.ts)

- **往返**:构造一个 Run,推进若干关(chooseBlind、模拟过关拿钱、买遗物加 owned、加稀有字母进牌库),
  serialize → deserialize → 断言 levelIndex/money/owned ids/playedWordsThisRun/masterTiles(长度+内容)/
  status/rng 状态全部一致;deserialize 后 rng.next() 与原 Run 同状态下 next() 相等(rng 状态确实恢复)。
- **storage**:writeSave→readSave 往返相等;readSave 遇非法 JSON / 版本不符返回 null;clearSave 后 hasSave=false。
- 不破坏既有测试。localStorage 测试用 vitest 的 jsdom 环境或注入一个内存 storage(择一,注释说明)。
