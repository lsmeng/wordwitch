/**
 * 新手引导状态机(T21,docs/tutorial.md 唯一规格来源)。纯逻辑、可测,零 Phaser 依赖。
 * UI(RunScene/HandScene/ShopScene)只订阅这里的状态渲染 coach mark 浮层,推进逻辑全在这里。
 */

export type TutorialStep =
  | 'spellWord' // 教:点字母拼一个词并打出
  | 'redraw' // 教:换牌(弃牌重抽)
  | 'shop' // 教:在商店买遗物
  | 'done';

export interface TutorialState {
  step: TutorialStep;
  active: boolean;
}

export type TutorialEvent = 'wordPlayed' | 'redrawUsed' | 'shopEntered' | 'dismiss';

/** 初始态:第一步 spellWord,浮层展示中。 */
export function startTutorial(): TutorialState {
  return { step: 'spellWord', active: true };
}

/**
 * 根据发生的事件推进步骤(纯函数,返回新 state,不修改入参)。
 * 转移表见 docs/tutorial.md 第一节:
 * - spellWord + wordPlayed → redraw
 * - redraw + redrawUsed → shop
 * - redraw + shopEntered → shop(玩家没换牌直接进商店也算过关)
 * - shop + shopEntered → 保持 shop(首次进商店展示提示;重复进入不推进到 done)
 * - shop + wordPlayed → done(商店后回合再打出一词,视为教程完成)
 * - 任意 + dismiss → active:false,step 保持(下个触发点再显示下一步)
 * - done → 恒 done
 */
export function advanceTutorial(s: TutorialState, ev: TutorialEvent): TutorialState {
  if (s.step === 'done') return s;

  if (ev === 'dismiss') {
    return { step: s.step, active: false };
  }

  switch (s.step) {
    case 'spellWord':
      if (ev === 'wordPlayed') return { step: 'redraw', active: true };
      return s;
    case 'redraw':
      if (ev === 'redrawUsed' || ev === 'shopEntered') return { step: 'shop', active: true };
      return s;
    case 'shop':
      if (ev === 'shopEntered') return { step: 'shop', active: true };
      if (ev === 'wordPlayed') return { step: 'done', active: false };
      return s;
    default:
      return s;
  }
}

/** 每步提示文案(中文,简短口语)。 */
export function stepText(step: TutorialStep): string {
  switch (step) {
    case 'spellWord':
      return '点下方字母拼出一个英文单词,再按「打出」';
    case 'redraw':
      return '分不够?按「换牌」弃掉没用的字母重抽';
    case 'shop':
      return '过关啦!在商店花金币买遗物,越滚越强';
    case 'done':
      return '';
    default:
      return '';
  }
}
