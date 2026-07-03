# 平衡模拟器规格 — T20

> 纯 node 脚本(零模型成本,可反复跑)。用词典前缀查询做贪心找词 bot,驱动完整一局,
> 跑 N 局输出胜率 / 分数分布 / 卡点关卡,给 [平衡] 占位数值提供真实数据。

## 目标产出(`npm run sim`)

- 跑默认 1000 局(可 `npm run sim -- --runs 500 --seedBase 1` 传参),每局用不同 seed。
- 输出到 stdout(表格/汇总):
  - 总体胜率(通关 8 关的比例)。
  - 逐关到达率与卡关分布(玩家最常倒在第几关)。
  - 分数分布(每关平均达成分 / 目标分,平均富余或缺口)。
  - 平均每局金钱、买遗物数、最终 relicMult 量级(可选)。
  - 最长打出词、平均出词长度(顺带体现 bot 词汇利用)。
- 结论区:一行行给出"过关太易/太难的关卡"提示(如"第5关达成/目标中位数 0.7,偏难")。

## Bot 策略(贪心,不追求最优)

- 每个出词回合:从当前手牌用 dict 找一个"能拼出的、尽量高分"的合法词。
  - 简化搜索:枚举手牌字母的排列不可行(10!),改用 **基于词典的可行性剪枝**:
    对手牌做字母多重集,遍历词典?太慢。改用:dict 已支持 hasPrefix / isWord;
    实现一个 `bestWordFromRack(rack, dict, scoreFn)`:DFS 在 dict 的前缀空间上走,只沿着
    "手牌还剩该字母"的分支深入(用 hasPrefix 剪枝),到合法词就用 scoreFn 评估,记录最高分词。
    Wild 牌(asLetter 空)可当任意字母(DFS 时对每个可行字母分支,预算内限制 wild 数)。
  - scoreFn 用引擎真实计分(scoreWord + 当前 owned 遗物聚合 + boss tileScore),保证 bot 的选择反映真实数值。
- 换牌策略:若本回合找不到合法词或最佳词分数过低(阈值),且有换牌次数,弃掉手牌中最低分的 K 张换新;否则打出最佳词。
- 盲注策略:默认选 safe(稳妥);可加参数试 risky。
- 商店策略:钱够就买"当前提供里 rarity 最高/或随机一个"遗物 + 适度 reroll;简单即可(目的是模拟 build 成长,不必最优)。

> 关键:bot 必须走**引擎真实 API**(Run/Round/Shop/dict/scoring),不得另写一套简化计分——否则数据无意义。

## 实现

- 新建 `scripts/simulate.ts`(tsx 运行),package.json 加 `"sim": "tsx scripts/simulate.ts"`。
- 需要真实词典:加载 `public/assets/dict.bin`(用 dict.ts loadDict + node fs 读文件),没有则报错提示先 `npm run build-dict`。
- 复用引擎:makeRng/hashSeed、makeStartingDeck、Run(驱动 blind→playing→shop→…)、Round.select/play/redraw、
  Shop、scoreWord、relics/index、dict。DFS 找词单独一个纯函数,带小单测(tests/sim.test.ts:给定小词典 + 手牌,
  bestWordFromRack 返回预期的最高分合法词;含 wild 分支一个用例)。
- 性能:1000 局要在合理时间内(几十秒级)。DFS 找词是热点——用手牌多重集 + hasPrefix 剪枝控制分支;
  必要时限制搜索深度(最长词长)或每回合候选数。允许"足够好"而非全局最优。

## 验收

- `npm run sim -- --runs 200` 正常输出统计,不崩。
- `npm test` 既有全绿 + tests/sim.test.ts(bestWordFromRack 单测)通过;lint/build 绿。
- 报告里附一次 200~1000 局的真实输出摘要(胜率、卡关分布),供总控据此提 [平衡] 调整任务。
- 脚本不依赖任何模型 API,可反复跑。
