# 新手引导规格 — T21

> 仅第一局(meta.runsPlayed==0)出现的渐进教学:拼词 → 换牌 → 商店。核心是可测的**步骤状态机**,
> UI 只把当前步骤的提示文字画成一个可关闭的浮层(coach mark)。不改引擎玩法逻辑。

## 一、状态机(新建 src/engine/tutorial.ts,纯逻辑可测)

```ts
export type TutorialStep =
  | 'spellWord'      // 教:点字母拼一个词并打出
  | 'redraw'         // 教:换牌(弃牌重抽)
  | 'shop'           // 教:在商店买遗物
  | 'done';
export interface TutorialState { step: TutorialStep; active: boolean; }

export function startTutorial(): TutorialState;          // { step:'spellWord', active:true }
/** 根据发生的事件推进步骤(纯函数,返回新 state)。 */
export function advanceTutorial(s: TutorialState, ev: TutorialEvent): TutorialState;
export type TutorialEvent = 'wordPlayed' | 'redrawUsed' | 'shopEntered' | 'dismiss';

export function stepText(step: TutorialStep): string;    // 每步的中文提示文案
```

推进规则(advanceTutorial):
- spellWord + 'wordPlayed' → redraw
- redraw + 'redrawUsed' → shop(若玩家没换牌直接打完关也没关系:进商店时 shopEntered 也把 redraw→shop)
- redraw + 'shopEntered' → shop
- shop + 'shopEntered' → 保持 shop(首次进商店展示提示)
- shop + ('wordPlayed' 之后再回合 | 'dismiss') → done
- 任意 + 'dismiss' → active:false, step 保持(用户手动关掉当前提示后,下个触发点再显示下一步)
- done → 恒 done

> 文案(stepText)示例:spellWord「点下方字母拼出一个英文单词,再按『打出』」;redraw「分不够?按『换牌』弃掉没用的字母重抽」;
> shop「过关啦!在商店花金币买遗物,越滚越强」。文案可自拟,简短口语。

## 二、UI 接入(改 RunScene / HandScene,新增浮层)

- 是否启用:RunScene 启动时 readMeta()(T19 提供;若 T19 未落地则先用 runsPlayed==0 的等价判断,或本任务读 storage.readMeta,拿不到就当新玩家启用),仅 runsPlayed==0 时 active。
- HandScene:在合适位置(如预览条上方)画当前 step 的提示浮层(半透明底 + 文字 + 一个"知道了"关闭按钮);
  监听 Round 的 onScore(→wordPlayed)、换牌操作(→redrawUsed)推进;进入 ShopScene 时(→shopEntered)推进。
- ShopScene:shop 步骤时画同款提示浮层。
- 关闭/完成后不再显示;整个引导跑完置 done(可顺带在 meta 里标记已看过,若 T19 未提供该字段则仅本局内存态即可)。
- **UI 用可判定验收**:场景注册、create 不报错、浮层容器存在;审美/手感人工看。

## 三、测试(tests/tutorial.test.ts)

- startTutorial 初值;advanceTutorial 每条转移(spellWord→redraw→shop→done);dismiss 使 active=false 且 step 不丢;
  done 吸收态;stepText 每步非空。
- 覆盖"玩家没换牌直接过关"路径:redraw + shopEntered → shop。

硬性规则:
- **禁止运行任何 git 命令**(add/commit/checkout/clean/stash/rm)。
- 只改/建:src/engine/tutorial.ts、src/ui/RunScene.ts、src/ui/HandScene.ts、src/ui/ShopScene.ts、tests/tutorial.test.ts。
  不改 run.ts / 其他引擎 / 既有测试(与并行的 T19 隔离)。
- 收尾:`npm test` 全绿(既有 454 不回归)、`npm run lint`、`npm run build` 通过。
- 报告:改动文件、测试数、启用判定怎么做、UI 浮层挂在哪、任何规格歧义。
