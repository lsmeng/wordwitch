# 整局 Run 结构规格(run.ts 唯一真源)

> 纯逻辑层。把 8 关串成一局:盲注三选一 → 打关(复用 Round)→ 结算金钱 → 商店 → 下一关。
> 牌库(含附魔)**跨关持续**——这是 build 的载体。Boss 关接入 Boss 规则(debuff,见 bosses.md)。
> 数值为 2026-07 真人 playtest 后的 v3 曲线,后续仍以真人手感反馈为准。

## 关卡表(8 关)

| 关 idx | 类型 | 基础目标分 [平衡] |
|---|---|---|
| 0 | 普通 章1 | 40 |
| 1 | 普通 章2 | 65 |
| 2 | Boss 书页守卫 | 95 |
| 3 | 普通 章3 | 150 |
| 4 | 普通 章4 | 230 |
| 5 | Boss 沉默图书馆员 | 330 |
| 6 | 普通 章5 | 480 |
| 7 | 终局 Boss 活字印刷魔 | 680 |

```ts
interface LevelDef { idx: number; kind: 'normal' | 'boss' | 'final'; baseTarget: number; name: string; }
export const LEVELS: LevelDef[]; // 上表
```

## 盲注(每关前三选一)

```ts
type BlindKind = 'risky' | 'safe' | 'skip';
interface BlindOption { kind: BlindKind; targetMult: number; clearReward: number; skipReward: number; }
```

- `risky`:targetMult 1.3,clearReward $6 [平衡]
- `safe` :targetMult 1.0,clearReward $4 [平衡]
- `skip` :跳过本关不打,立即 skipReward $3 [平衡];**Boss/final 关不可 skip**(选项列表里不含 skip)。

实际目标分 = `round(baseTarget × targetMult × tomeTargetMult(tomeLevel))`。

## 状态机

```ts
type RunStatus = 'blind' | 'playing' | 'shop' | 'won' | 'lost';

class Run {
  constructor(seed: number, masterTiles: Tile[], dict: Dict, bus: EventBus, skipInitialBlindEmit?: boolean, tomeLevel?: number, demo?: boolean);
  get status(): RunStatus;
  get levelIndex(): number;
  get money(): number;
  get currentLevel(): LevelDef;
  get blindOptions(): readonly BlindOption[]; // status==='blind' 时可用
  get round(): Round | null;                  // status==='playing' 时非空
  get tomeLevel(): number;
  get shopPriceBonus(): number;

  chooseBlind(kind: BlindKind): void; // skip→加钱并进入下一关的 blind(或全过则 won);否则建 Round,status='playing'
  // Round 打完由 Run 监听 onRoundEnd 处理:
  //   won  → money += clearReward + 未用出词数×$1[平衡];status='shop'
  //   lost → status='lost'
  leaveShop(): void; // status='shop'→推进到下一关 blind;若已是最后一关→ status='won'
}
```

流程:`blind` →(choose 非 skip)→ `playing` →(onRoundEnd won)→ `shop` →(leaveShop)→ 下一关 `blind` … 第 7 关 shop 后 leaveShop → `won`;任一关 Round 失败 → `lost`。

- 每关 Round 用 `new Deck(masterTiles, rng)` 重洗同一副牌(附魔改动写在 Tile 对象上,天然跨关保留)。
- rng 由 seed 派生;同 seed 整局可复现(每日挑战基础)。
- Round 配置:handSize 10、maxPlays 4、maxRedraws 3、target=上面算出的实际目标分。
- Tome II 目标 ×1.35;Tome III 目标 ×1.7 且商店遗物/附魔 +$2。

## 事件

- 复用 events.ts;可新增 `onBlind`(进入盲注)、`onShopEnter`(已存在)、`onRunEnd {won}`。若新增,先在 events.ts 的 GameEvents 登记类型。

## 测试要点(tests/run.test.ts,注意与既有 round.test.ts 区分文件名 → 用 tests/runStructure.test.ts)

- 初始 status='blind',blindOptions 含 risky/safe/skip(Boss 关无 skip)。
- chooseBlind('safe') → status='playing',round 非空,round 目标=baseTarget。
- chooseBlind('risky') → 目标=round(baseTarget×1.3)。
- chooseBlind('skip') → money+=3 且直接进入下一关 blind,不建 Round。
- 打赢一关(驱动 round 打到 won)→ status='shop',money 增加(clearReward+余次奖励)。
- leaveShop → 进入下一关 blind;最后一关 shop 后 → status='won'。
- 输一关 → status='lost'。
- Boss 关(idx 2/5/7)blindOptions 不含 skip。
- 同 seed 两个 Run 的关卡目标与初始手牌一致(可复现)。
