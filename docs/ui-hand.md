# Hand 场景 UI 规格(T07+T08)

> 竖屏 390×844(见 src/ui/constants.ts）。Phaser 场景,程序化牌面(零图片素材)。
> 场景是 Round 的**薄视图**:只调用 Round 方法 + 订阅 EventBus 事件,不复制引擎状态。

## 运行期加载词典

- 新增 `PreloadScene`:`fetch('./assets/dict.bin')` → ArrayBuffer → `loadDict(buf)`,把 Dict 存到一个
  轻量 registry/单例,然后 `scene.start('Hand')`。加载期显示 "Loading…"。失败则显示错误文字。
- main.ts 场景数组改为 `[PreloadScene, HandScene]`(移除或保留 BootScene 皆可,但入口是 Preload)。

## 布局(从上到下)

1. **顶部 HUD**(y≈40):左「目标 `target`」右「得分 `totalScore`」;下一行「出词 `playsLeft`/max · 换牌 `redrawsLeft`/max · 连击 x1.25」。得分实时随 onScore 更新。
2. **拼词槽**(y≈180):横向排列已选牌(slot),点击某牌→ `unselect(id)`。空槽显示占位提示「点下方字母拼词」。
3. **预览条**(y≈300):显示 `currentWord` 与「= previewScore 分」。合法时整条变绿(COLORS 里加 legalGreen),非法/太短变灰。订阅 `onWordCheck` 更新。
4. **操作按钮**(y≈360):`打出`(仅合法可点,调用 `round.play()`)、`清空`(clearSlot)、`换牌`(进入换牌选择模式:点 hand 牌打标记,再点`确认换牌`→ `round.redraw(markedIds)`;`redrawsLeft==0` 时禁用)。
5. **手牌区**(y≈480–780):最多 10 张,2 行 × 5 列,程序化圆角矩形(Graphics 生成纹理或直接画),牌面大字母 + 右下角小字号 baseScore。点击→ `select(id)`。

## 牌面(程序化)

- 圆角矩形 ~62×82,底色羊皮纸((0xe8d5a3),描边深色;字母用衬线字体大号深色;右下角小号分值。
- 选中/换牌标记态:描边高亮(金/红)。附魔态留到 T22,先不做。

## 事件绑定

- `onDraw` → 重画手牌区。
- `onWordCheck` → 更新拼词槽 + 预览条(合法变绿)。
- `onScore` → 得分数字跳动动画(tween scale/上浮);连击音阶留到 T23,先做数字跳动即可。
- `onRoundEnd` → 覆盖层显示「过关!/ 失败」+「再来一局」按钮(重建 Round 重开)。

## 单关配置(原型)

- `targetScore` 先给一个能在 4 次出词内、词汇量一般也够得到的值(如 60);handSize=10、maxPlays=4、maxRedraws=3。
- rng 种子:原型可用固定种子(如 12345)保证可复现调试;日后每日挑战用日期种子。

## 验收(机器可判定部分)

- `npm run build` 通过;新场景类 PreloadScene/HandScene 存在并在 main.ts 注册。
- 预览/合法性/计分全部走引擎纯函数(Round.preview / scoreWord),UI 不自行算分(避免与引擎不一致)。
- dev server 打开无控制台报错;能选牌→拼出合法词→打出→得分更新→过关覆盖层出现(由总控用 preview 工具验证 + 截图)。
