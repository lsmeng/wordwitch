# 单关循环规格(round.ts 唯一真源)

> 纯逻辑层(禁 phaser / 禁 Math.random)。把 deck + dict + scoring + events 组装成一关的玩法状态机。
> Phaser Hand 场景只调用本模块的方法并订阅事件,不持有内部状态。

## 配置与状态

```ts
interface RoundConfig {
  targetScore: number;
  maxPlays: number;     // 默认 4:本关可出词次数
  maxRedraws: number;   // 默认 3:本关可换牌次数
  handSize: number;     // 默认 10
}

type RoundStatus = 'playing' | 'won' | 'lost';

class Round {
  constructor(config: RoundConfig, deck: Deck, dict: Dict, bus: EventBus);
  // 只读快照
  get hand(): readonly Tile[];
  get slot(): readonly Tile[];      // 已选入拼词槽的牌(按选择顺序)
  get playsLeft(): number;
  get redrawsLeft(): number;
  get totalScore(): number;
  get streakLevel(): number;
  get status(): RoundStatus;
  get currentWord(): string;        // slot 字母拼接(大写)
}
```

## 初始化

- 构造时从 deck 抽 `handSize` 张进 hand,`emit('onDraw', {tiles: hand, remaining})`。
- `playsLeft=maxPlays`,`redrawsLeft=maxRedraws`,`totalScore=0`,`streakLevel=0`,`status='playing'`,`playedThisRound=∅`。

## 选牌 / 撤回

- `select(tileId)`:该牌若在 hand,移动到 slot 末尾;`emit('onWordCheck', preview())`。
- `unselect(tileId)`:该牌若在 slot,移回 hand(移到 hand 末尾);`emit('onWordCheck', preview())`。
- `clearSlot()`:slot 全部移回 hand;`emit('onWordCheck', preview())`。
- 越界/找不到 id:静默忽略(返回 void),不抛错。

## 合法性与预览

- `isLegal(): boolean` = `currentWord.length >= 3 && dict.isWord(currentWord)`。
- `preview()`:返回 `{ word, legal, previewScore }`。
  - `previewScore` = 若现在打出会得的分(见计分);slot 为空或非法词时 previewScore=0。
  - **预览用的连击**取"打出后的" streakLevel(诚实预览):新词 → `streakLevel+1`;重复词 → `0`。

## 打出(play)

`play(): boolean`
1. `status!=='playing'` 或 `!isLegal()` → 返回 false,不改状态。
2. 计算 prospectiveStreak:`playedThisRound.has(word) ? 0 : streakLevel+1`。
3. `score = scoreWord({ tiles: slot, streakLevel: prospectiveStreak })`(Phase 2 无遗物,relic/length 加成默认 0)。
4. `streakLevel = prospectiveStreak`;`totalScore += score`;`playedThisRound.add(word)`;`playsLeft -= 1`。
5. slot 的牌 discard 进弃牌堆;slot 清空;从 deck 抽牌把 hand 补回 handSize(deck 不足自动 reshuffle,见 tiles.md)。
6. `emit('onScore', {word, tiles, score, streakLevel})`;`emit('onDraw', {tiles: hand, remaining})`。
7. 结算:`totalScore >= targetScore` → status='won';否则 `playsLeft===0` → status='lost'。
8. 若 status 变为终局 → `emit('onRoundEnd', {won, totalScore, target})`。返回 true。

## 换牌(redraw)

`redraw(tileIds: string[]): boolean`
1. `status!=='playing'` 或 `redrawsLeft<=0` 或 tileIds 为空 → false。
2. 命中的 hand 牌 discard,抽等量新牌补回;这些牌若在 slot 中,先移出 slot。
3. `redrawsLeft -= 1`;`emit('onDiscard', {tiles})`;`emit('onDraw', {tiles: hand, remaining})`。返回 true。
4. 一次换牌算一次(不论换几张)。

## 测试要点(tests/round.test.ts)

用注入的固定种子 rng + 小词典(可用真实 dict.bin 集成,或内联 loadDict 夹具)。
- 初始化:hand 有 handSize 张、发 onDraw。
- select/unselect/clearSlot 改变 slot 与 currentWord;发 onWordCheck。
- isLegal:<3 字母 false;非词 false;真词 true。
- preview:非法→0;合法→与实际 play 得分一致;新词与重复词的连击不同。
- play:非法词返回 false 不消耗次数;合法词加分、消耗一次 play、补满 hand、发 onScore。
- 胜:累计达 target → status='won' + onRoundEnd(won=true)。
- 负:playsLeft 用尽未达标 → status='lost' + onRoundEnd(won=false)。
- 连击:连打不同词 streakLevel 递增;打重复词 streakLevel 归 0。
- redraw:消耗 redraw 次数、换等量牌;redrawsLeft=0 时返回 false。
