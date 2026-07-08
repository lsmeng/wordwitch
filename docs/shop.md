# 商店 + 遗物/附魔计分集成规格(T12 唯一真源)

> 商店让金钱变成 build。要求:买到的遗物/附魔**真的影响计分**(不做空壳)。
> 分两块:T12-engine(shop.ts + Run 经济 + Round 集成遗物/silver/gold,纯逻辑可测)与
> T12-ui(ShopScene)。数值均 [平衡] 占位。

## 一、价格([平衡])

| 商品 | 价格 |
|---|---|
| 遗物(3 选,买其一) | $5 |
| 附魔服务(copper/doubler/wild,选一张手牌/牌库牌施加) | $4 |
| 稀有字母牌(Q/Z/X/J,加入牌库) | $6 |
| 卷轴(随机供应 1 个,加入卷轴库存) | $4 |
| 刷新(reroll 本店遗物) | $1,同一次进店每多刷一次 +$1 |
| 卖出持有遗物 | 获得 $3 |

遗物槽上限 8;卷轴库存上限 3。Tome III 时遗物/附魔价格 +$2,卷轴/稀有字母/刷新/卖出价不变。

## 二、Round 集成遗物 / silver / gold(改 round.ts + events.ts)

> 这是让遗物"生效"的关键。Round 目前计分未接遗物,本任务补上。

1. `Round` 构造新增两个可选参数:`owned: readonly Relic[] = []`、`playedWordsThisRun?: Set<string>`
   (Run 传入共享的 run 级已打词集合;独立使用如 HandScene 传 undefined → 内部新建空集)。
2. `play()` 与 `preview()` 计分时:
   - 组装 `ScoreContext { word, tiles: slot, playedWordsThisRun, playedWordsThisRound }`。
   - `const mods = aggregateScoreMods(owned, ctx)`(来自 relics/index.ts)。
   - **silver**:`silverCount = slot 中 hasEnchant(t,'silver') 的张数`;`relicMult = mods.relicMult + 0.5×silverCount`。
   - 调 `scoreWord({ tiles: slot, streakLevel, relicFlatBonus: mods.relicFlatBonus, relicMult })`。
   - preview 用同样口径(保证预览=实际)。
3. **gold**:`play()` 计 `goldCount = slot 中 hasEnchant(t,'gold') 张数`;在 `onScore` 事件负载**新增字段**
   `goldEarned: number`(= 2×goldCount)。这是对 onScore 的向后兼容新增(HandScene 忽略即可)。
   Run 的 onScore 监听里把 goldEarned 加进 money。
4. **wild 判词**:`currentWord` 组装时,wild 牌用 `asLetter ?? letter`;isWord 用该拼出词。计分 baseScore 仍 0(已由附魔设定)。
   (若 T09 的 currentWord 未处理 asLetter,这里一并补。)

## 三、Run 经济扩展(改 run.ts)

新增:
```ts
get owned(): readonly Relic[];
get playedWordsThisRun(): Set<string>;   // 传给每关 Round 共享
spend(n: number): boolean;               // 钱够则扣返 true
addRelic(r: Relic): void;                // 计入 owned(去重)
addTileToDeck(tile: Tile): void;         // 稀有字母加入 masterTiles
```
- 每关 `new Round(config, deck, dict, bus, this.owned, this.playedWordsThisRun)`。
- Run 构造时初始化空 owned / 空 playedWordsThisRun。

## 四、Shop 纯逻辑(新建 src/engine/shop.ts)

```ts
interface ShopOffering {
  relics: Relic[];          // 3 个(从 RELICS 中排除已 owned,rng 取)
  lockedRelicIds: string[]; // 被锁定的遗物 id,刷新时保留
  enchants: EnchantId[];    // 可买的附魔服务种类(copper/doubler/wild)
  rareLetters: string[];    // 可买稀有字母(Q/Z/X/J 里 rng 取 1-2)
  rerollCost: number;       // 当前刷新价
}
class Shop {
  constructor(run: Run, rng: Rng, relicPool?: Relic[]); // 默认 Object.values(RELICS)
  get offering(): ShopOffering;
  buyRelic(id: string): boolean;                 // 扣$5、加 owned、从本店 relics 移除;钱不够/已售返 false
  buyEnchant(enchantId: EnchantId, tile: Tile): boolean; // 扣$4、applyEnchant(tile,id)
  buyRareLetter(letter: string): boolean;        // 扣$6、造该字母 Tile 加入牌库
  buyScroll(id: string): boolean;                // 扣$4、加入卷轴库存;库存满/未知 id 返 false
  reroll(): boolean;                             // 扣 rerollCost、重出 relics、rerollCost+1
  toggleRelicLock(id: string): boolean;          // 锁定/解锁本店遗物,刷新时保留
}
```
- 价格用常量(顶部 export 便于 [平衡] 调),便于测试断言。
- 稀有字母 Tile 的 baseScore:Q/Z=10、X/J=8(scoring.md 字母分),id 唯一。
- 卷轴购买走 Shop.buyScroll(),UI 不直接扣钱/改库存。

## 五、ShopScene(新建 src/ui/ShopScene.ts,T12-ui)

- Run 状态进入 'shop' 后由 HandScene/流程切到 ShopScene(把 run/shop 实例传过去)。
- 显示金钱;3 遗物卡(名+效果+价,点击购买,买后灰掉);可锁定遗物;附魔服务区(选附魔+选一张牌);
  稀有字母;卷轴;持有遗物卖出;刷新按钮(显示当前价)。
- "继续/下一关"按钮 → `run.leaveShop()` → 切回 HandScene 开下一关(或 onRunEnd 显示通关)。
- UI 只调 Shop/Run 方法,不自行算价/改钱。

## 六、测试(tests/shop.test.ts + 扩充 round/run 测试)

- shop:offering 有 3 个不重复且非 owned 的遗物;buyRelic 扣钱+加 owned+移除本店+钱不够返 false;reroll 扣钱+涨价+换遗物;buyEnchant 施加成功并扣钱;buyRareLetter 加牌+扣钱;buyScroll 扣钱+加库存且库存满返 false。
- round 集成:owned 含 R01(元音风暴)时,含元音的词得分比无遗物高出 flatBonus;silver 牌使 relicMult+0.5;gold 牌使 onScore.goldEarned=2×张数;preview 与 play 一致。
- run:gold 经 onScore 进 money;每关 Round 拿到 owned 与共享 playedWordsThisRun。
- 全部走既有门禁,不破坏既有测试。

## 七、UI 流程编排(T12-ui)

目标:UI 能完整走通一局 8 关(play→win→shop→下一关…→通关/落败)。

**流程控制器**:新建 `src/ui/RunScene.ts`(或在 main.ts 起一个轻量控制器)统一持有:
- 一个 `bus = makeEventBus()`、一个 `run = new Run(seed, makeStartingDeck(), getDict(), bus)`。
- 按 run.status 驱动子场景切换,scene data 传 `{ run, bus, shop? }`。

**每关时序**(Run 状态机:blind → playing → shop → (下一关 blind | won/lost)):
1. `blind`:显示三选一盲注覆盖层(用 `run.blindOptions`,3 个按钮 risky/safe/skip),点击 → `run.chooseBlind(kind)`。
   - skip:Run 直接进下一关的 blind(拿钱),重新显示盲注。
   - risky/safe:Run 建好该关 Round(`run.round`),进入 `playing` → 启动/刷新 HandScene。
2. `playing`:HandScene 改为**从 scene data 取 `run`/`bus`**,渲染 `run.round`(不再自建 Round/bus/deck/config)。
   - onRoundEnd 后读 `run.status`:`shop` → 启动 ShopScene;`lost` → 显示整局失败覆盖层(重开按钮 → 新 Run)。
3. `shop`:ShopScene(第五节)。构造 `shop = new Shop(run, makeRng(派生seed))`。"继续"→ `run.leaveShop()`:
   - 若 `run.status==='won'`(通关最后一关)→ 显示通关覆盖层。
   - 否则进入下一关 → 回到 blind(第 1 步)。

**HandScene 改造要点**(保持既有布局/交互不破坏):
- 构造 Round/bus/deck/config 的逻辑移除,改从 `this.scene.settings.data.run` 拿 `run`,用 `run.round!` 和 `run.currentLevel`(targetScore 用关卡表)。
- HUD 额外显示:第几关 / 金钱 / owned 遗物数(可简略)。
- "再来一局"覆盖层行为改为交给 RunScene(HandScene 只发出结束,不自己 restart 整局)。
- 独立测试/占位路径若依赖旧自建 Round,可保留一个 `data.run` 缺省兜底(仅开发用),但正式流程一律走 RunScene。

**验收(可判定项,不靠截图)**:
- `npm run build` 通过、无类型错误;`npm run lint` 通过;既有 213 引擎测试不回归。
- ShopScene / RunScene 注册到 Phaser 且 create() 不抛错(可加一个轻量冒烟:实例化场景类不报错;或 headless 断言场景 key 存在)。
- 审美与手感留人工 playtest(Phase 3 结束我会亲自在手机浏览器走一遍)。
