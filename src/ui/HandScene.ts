import Phaser from 'phaser';
import type { Tile } from '../engine/tiles';
import { Deck, makeStartingDeck } from '../engine/tiles';
import { makeRng } from '../engine/rng';
import { makeEventBus } from '../engine/events';
import type { EventBus } from '../engine/events';
import { Round } from '../engine/round';
import type { PreviewResult } from '../engine/round';
import type { Run } from '../engine/run';
import { advanceTutorial, stepText } from '../engine/tutorial';
import type { TutorialState } from '../engine/tutorial';
import { SCROLLS } from '../engine/scroll';
import type { GameSettings } from '../engine/settings';
import { wordInsight } from '../engine/lexicon';
import { getDict } from './dictHolder';
import { GAME_WIDTH, COLORS, FONT_TITLE, FONT_BODY, MIN_TOUCH_SIZE } from './constants';
import { renderTileFace, addTileBadges } from './tileFace';
import { comboBeeper } from './audio';
import { bossIntroLine, preloadPortraits, renderStoryModal, wordwitchLine } from './story';

const TILE_W = 62;
const TILE_H = 82;
const TILE_RADIUS = 10;
const HAND_START_Y = 520;
const REDRAW_HINT_Y = 456;
const TIP_USES_PER_ROUND = 3;

/** 独立开发兜底路径专用(无 RunScene 传入 run 时)。正式流程一律经 RunScene 传 run。 */
const DEV_FALLBACK_ROUND_CONFIG = {
  targetScore: 60,
  maxPlays: 4,
  maxRedraws: 3,
  handSize: 10,
};
const DEV_FALLBACK_SEED = 12345;

/**
 * Hand 场景:Round 的薄视图。只调用 Round 方法 + 订阅 EventBus 事件,不复制引擎状态。
 * 严格按 docs/ui-hand.md 布局。UI 绝不自行算分或判词——一律来自 Round.preview()/事件负载。
 *
 * T12 起:正式流程由 RunScene 传入 `{ run, bus }`(scene data),本场景用 `run.round!` 与
 * `run.currentLevel`,不再自建 Round/bus/deck/config。round 结束后是否切场景交给 RunScene
 * (本场景只在本关内展示过关/失败提示,不再自己 restart 整局)。
 * 若 data.run 缺省(如脱离 RunScene 单独打开本场景做开发调试),兜底自建一局独立 Round。
 */
export class HandScene extends Phaser.Scene {
  private bus!: EventBus;
  private round!: Round;
  private run?: Run;
  private standalone = false;

  // 本关快照(供 HUD 显示;并非引擎状态副本——每次 create() 从 run/data 或兜底常量取一次即不再变动,
  // 因为一关内 targetScore/maxPlays/maxRedraws 本身就是常量,只有 totalScore/playsLeft 等会变,
  // 而那些始终直接读 this.round)。
  private targetScore = 0;
  private maxPlays = 0;
  private maxRedraws = 0;

  // HUD
  private targetText!: Phaser.GameObjects.Text;
  private scoreText!: Phaser.GameObjects.Text;
  private levelText!: Phaser.GameObjects.Text;
  private statusLineText!: Phaser.GameObjects.Text;
  private bossText!: Phaser.GameObjects.Text;
  private recentWordsText!: Phaser.GameObjects.Text;
  private warningText!: Phaser.GameObjects.Text;
  private recentWords: Array<{ word: string; score: number }> = [];

  // 卷轴按钮条(T16 收尾:UI 接线)
  private scrollBarContainer!: Phaser.GameObjects.Container;
  private scrollHintText!: Phaser.GameObjects.Text;
  private scrollHintTimer?: Phaser.Time.TimerEvent;
  /** 非 undefined 时处于"选一张手牌作为卷轴目标"模式,值为待使用的卷轴 id。 */
  private pendingScrollTarget?: string;
  private illuminatedTileIds = new Set<string>();
  private illuminationTimer?: Phaser.Time.TimerEvent;

  // 拼词槽
  private slotContainer!: Phaser.GameObjects.Container;
  private slotPlaceholder!: Phaser.GameObjects.Text;

  // 预览条
  private previewBg!: Phaser.GameObjects.Rectangle;
  private previewText!: Phaser.GameObjects.Text;
  private latestPreview?: PreviewResult;
  private scoringOverlay?: Phaser.GameObjects.Container;

  // 操作按钮
  private playButton!: Phaser.GameObjects.Container;
  private redrawButton!: Phaser.GameObjects.Container;
  private confirmRedrawButton!: Phaser.GameObjects.Container;
  private tipButton!: Phaser.GameObjects.Container;
  private tipsLeft = TIP_USES_PER_ROUND;

  // 手牌区
  private handContainer!: Phaser.GameObjects.Container;

  // 覆盖层
  private overlayContainer?: Phaser.GameObjects.Container;
  private wordbookOverlay?: Phaser.GameObjects.Container;
  private scrollDetailOverlay?: Phaser.GameObjects.Container;
  private scrollTargetConfirmOverlay?: Phaser.GameObjects.Container;
  private foresightOverlay?: Phaser.GameObjects.Container;
  private wordbookPage = 0;

  // 换牌选择模式
  private redrawMode = false;
  private markedForRedraw = new Set<string>();
  private redrawHintText?: Phaser.GameObjects.Text;
  private skipNextAutoRedrawCheck = false;

  // T21 新手引导:仅第一局(RunScene 用 localStorage 判定后传入非 undefined)展示。
  private tutorial?: TutorialState;
  private onTutorialChange?: (s: TutorialState) => void;
  private tutorialOverlay?: Phaser.GameObjects.Container;

  // T24:设置(震动/左手/低刺激模式)。settings 缺省(如独立开发兜底路径)时按 defaultSettings()
  // 的等价语义处理:vibrationOn=true(但无 onOpenSettings 时不绘制设置入口)。
  private vibrationOn = true;
  private leftHanded = false;
  private reducedMotion = false;
  private onOpenSettings?: () => void;

  constructor() {
    super('Hand');
  }

  preload(): void {
    preloadPortraits(this);
  }

  create(data: {
    run?: Run;
    bus?: EventBus;
    targetScore?: number;
    tutorial?: TutorialState;
    onTutorialChange?: (s: TutorialState) => void;
    settings?: GameSettings;
    onOpenSettings?: () => void;
  }): void {
    this.redrawMode = false;
    this.markedForRedraw = new Set<string>();
    this.skipNextAutoRedrawCheck = false;
    this.tipsLeft = TIP_USES_PER_ROUND;
    this.recentWords = [];
    this.overlayContainer = undefined;
    this.wordbookOverlay = undefined;
    this.scrollDetailOverlay = undefined;
    this.scrollTargetConfirmOverlay = undefined;
    this.foresightOverlay = undefined;
    this.scoringOverlay = undefined;
    this.latestPreview = undefined;
    this.wordbookPage = 0;
    this.tutorialOverlay = undefined;
    this.pendingScrollTarget = undefined;
    this.illuminatedTileIds = new Set<string>();
    this.illuminationTimer = undefined;
    this.scrollHintTimer = undefined;

    this.run = data?.run;
    this.standalone = !this.run;
    this.tutorial = data?.tutorial;
    this.onTutorialChange = data?.onTutorialChange;
    this.vibrationOn = data?.settings?.vibrationOn ?? true;
    this.leftHanded = data?.settings?.leftHanded ?? false;
    this.reducedMotion = data?.settings?.reducedMotion ?? false;
    this.onOpenSettings = data?.onOpenSettings;

    if (this.run) {
      // 正式流程:round 已由 RunScene/Run.chooseBlind 建好,直接复用;bus 也复用 RunScene 的。
      this.bus = data.bus ?? makeEventBus();
      const round = this.run.round;
      if (!round) {
        throw new Error('HandScene 需要 run.round 已就绪(应在 RunScene 完成 chooseBlind 后再 launch Hand)。');
      }
      this.round = round;
      // targetScore 是 Run.chooseBlind 内部算出的派生值,Round 未对外暴露 config,
      // 因此由 RunScene 在 launch 时一并传入(与 Run 内部公式一致,仅用于只读展示)。
      this.targetScore = data.targetScore ?? round.totalScore;
      this.maxPlays = round.playsLeft;
      this.maxRedraws = round.redrawsLeft;
    } else {
      // 开发兜底:脱离 RunScene 单独打开本场景时自建一局独立 Round(不用于正式流程)。
      this.bus = makeEventBus();
      const dict = getDict();
      const deck = new Deck(makeStartingDeck(), makeRng(DEV_FALLBACK_SEED));
      this.round = new Round(DEV_FALLBACK_ROUND_CONFIG, deck, dict, this.bus);
      this.targetScore = DEV_FALLBACK_ROUND_CONFIG.targetScore;
      this.maxPlays = DEV_FALLBACK_ROUND_CONFIG.maxPlays;
      this.maxRedraws = DEV_FALLBACK_ROUND_CONFIG.maxRedraws;
    }

    this.buildHud();
    this.buildSlot();
    this.buildPreviewBar();
    this.buildButtons();
    this.buildScrollBar();
    this.buildHandArea();
    this.renderTutorialOverlay();

    const unsubs = [
      this.bus.on('onDraw', () => {
        this.renderHand();
        this.autoRedrawIfNoPlayableWord();
      }),
      this.bus.on('onWordCheck', (payload) => this.renderSlotAndPreview(payload)),
      this.bus.on('onScore', (payload) => {
        this.recentWords = [{ word: payload.word, score: payload.score }, ...this.recentWords].slice(0, 3);
        this.animateScore(payload.score, payload.word, payload.streakLevel);
        this.advanceTutorialBy('wordPlayed');
      }),
      this.bus.on('onRoundEnd', (payload) => this.showRoundEnd(payload.won, payload.totalScore, payload.target)),
    ];

    // 初始渲染(onDraw 已在 Round 构造时发过,这里手动补一次首帧)。
    this.renderHand();
    this.renderSlotAndPreview(this.round.preview());
    this.updateHud();
    this.autoRedrawIfNoPlayableWord();
    this.showOpeningStory();

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.scrollHintTimer?.remove();
      this.scrollHintTimer = undefined;
      this.illuminationTimer?.remove();
      this.illuminationTimer = undefined;
      if (this.standalone) {
        // 独立开发路径:bus 是本场景自建的,场景关闭即可整体清空。
        this.bus.clear();
      } else {
        // 正式流程:bus 由 RunScene 持有并共享给多个场景(Hand/Shop 都订阅同一个 bus),
        // 绝不能在这里 clear() 整条总线——否则会连带清掉 RunScene 自己的 onBlind/onRoundEnd/
        // onRunEnd 订阅,导致下一关切场景失效。只解绑本场景注册的这几个 handler。
        unsubs.forEach((off) => off());
      }
    });
  }

  /**
   * T24 轻震反馈:打出牌/确认换牌时,若 vibrationOn 且 navigator.vibrate 存在则触发。
   * try/catch 静默降级(与 comboBeeper 同一套约定):不支持振动的设备/浏览器/测试环境
   * (jsdom 无 navigator.vibrate)不影响任何交互。
   */
  private vibrateLight(): void {
    if (!this.vibrationOn) return;
    try {
      const nav = (globalThis as { navigator?: { vibrate?: (pattern: number | number[]) => boolean } }).navigator;
      nav?.vibrate?.(15);
    } catch {
      // 静默降级。
    }
  }

  /** RunScene/SettingsScene 改动设置后热同步给正在运行的 HandScene。 */
  public updateSettings(settings: GameSettings): void {
    this.vibrationOn = settings.vibrationOn;
    this.leftHanded = settings.leftHanded;
    this.reducedMotion = settings.reducedMotion;
  }

  // ---------------------------------------------------------------------
  // HUD (y≈40)
  // ---------------------------------------------------------------------

  private buildHud(): void {
    const cx = GAME_WIDTH / 2;

    this.targetText = this.add.text(16, 32, '', {
      fontFamily: FONT_TITLE,
      fontSize: '16px',
      color: '#e8d5a3',
    });

    this.scoreText = this.add
      .text(GAME_WIDTH - 16, 32, '', {
        fontFamily: FONT_TITLE,
        fontSize: '16px',
        color: '#e8d5a3',
      })
      .setOrigin(1, 0);

    this.levelText = this.add
      .text(cx, 60, '', {
        fontFamily: FONT_BODY,
        fontSize: '12px',
        color: '#d4af37',
      })
      .setOrigin(0.5, 0);

    this.statusLineText = this.add
      .text(cx, 78, '', {
        fontFamily: FONT_BODY,
        fontSize: '13px',
        color: '#9b7fb0',
      })
      .setOrigin(0.5, 0);

    // Boss debuff 提示行(T17 收尾):currentBoss 非空时显示 nameZh + desc,一行;
    // null 时 updateHud() 会把文字置空,视觉上不占内容(仍占位,避免其他元素跳动)。
    this.bossText = this.add
      .text(cx, 98, '', {
        fontFamily: FONT_BODY,
        fontSize: '11px',
        color: '#e05a5a',
        wordWrap: { width: GAME_WIDTH - 32 },
        align: 'center',
      })
      .setOrigin(0.5, 0);

    this.recentWordsText = this.add
      .text(cx, 122, '', {
        fontFamily: FONT_BODY,
        fontSize: '11px',
        color: '#d4af37',
        align: 'center',
        wordWrap: { width: GAME_WIDTH - 32 },
      })
      .setOrigin(0.5, 0);

    this.warningText = this.add
      .text(cx, 140, '', {
        fontFamily: FONT_TITLE,
        fontSize: '12px',
        color: '#e05a5a',
        align: 'center',
        wordWrap: { width: GAME_WIDTH - 32 },
      })
      .setOrigin(0.5, 0);

    // T24 设置入口:局内小按钮,仅当 RunScene 传了 onOpenSettings 时才绘制
    // (独立开发兜底路径没有该回调,不显示)。左手模式下放到左上角,避免与镜像后
    // 更靠右手一侧的常用操作区争位置;非左手模式沿用右上角(scoreText 下方一行)。
    if (this.onOpenSettings) {
      const gearX = this.leftHanded ? 16 : GAME_WIDTH - 16;
      const gearOrigin = this.leftHanded ? 0 : 1;
      const gearBtn = this.add
        .text(gearX, 8, '设置', {
          fontFamily: FONT_BODY,
          fontSize: '12px',
          color: '#9b7fb0',
        })
        .setOrigin(gearOrigin, 0)
        .setInteractive({ useHandCursor: true });
      gearBtn.on('pointerdown', () => this.onOpenSettings?.());
    }

    if (this.run) {
      const bookX = this.leftHanded ? GAME_WIDTH - 16 : 16;
      const bookOrigin = this.leftHanded ? 1 : 0;
      const bookBtn = this.add
        .text(bookX, 116, '本局词库', {
          fontFamily: FONT_BODY,
          fontSize: '12px',
          color: '#9b7fb0',
        })
        .setOrigin(bookOrigin, 0)
        .setInteractive({ useHandCursor: true });
      bookBtn.on('pointerdown', () => this.showRunWordbook());
    }
  }

  private updateHud(): void {
    this.targetText.setText(`目标 ${this.round.totalScore}/${this.targetScore}`);
    this.scoreText.setText(`得分 ${this.round.totalScore}`);

    if (this.run) {
      const level = this.run.currentLevel;
      this.levelText.setText(`第 ${level.idx + 1} 关 · ${level.name} · 金钱 $${this.run.money} · 遗物 ${this.run.owned.length}`);

      const boss = this.run.currentBoss;
      this.bossText.setText(boss ? `Boss ${boss.nameZh} - ${boss.desc}` : '');
    } else {
      this.levelText.setText('(开发兜底模式,无 Run)');
      this.bossText.setText('');
    }

    this.statusLineText.setText(
      `出词 ${this.round.playsLeft}/${this.maxPlays} · 换牌 ${this.round.redrawsLeft}/${this.maxRedraws} · 连击 x${(1 + 0.25 * this.round.streakLevel).toFixed(2)}`,
    );
    this.recentWordsText.setText(
      this.recentWords.length > 0
        ? `最近 ${this.recentWords.map((entry) => `${entry.word} ${entry.score}`).join(' / ')}`
        : '',
    );
    const warnings: string[] = [];
    if (this.round.playsLeft === 1) warnings.push('最后一次出词');
    if (this.round.redrawsLeft === 1) warnings.push('最后一次换牌');
    this.warningText.setText(warnings.length > 0 ? `警告:${warnings.join(' · ')}` : '');
  }

  private showOpeningStory(): void {
    if (!this.run) return;
    const level = this.run.currentLevel;
    const boss = this.run.currentBoss;
    if (boss) {
      renderStoryModal(this, bossIntroLine(level.idx, boss), () => undefined);
      return;
    }
    if (level.idx === 0) {
      renderStoryModal(this, wordwitchLine(level.idx), () => undefined);
    }
  }

  // ---------------------------------------------------------------------
  // 拼词槽 (y≈180)
  // ---------------------------------------------------------------------

  private buildSlot(): void {
    this.slotContainer = this.add.container(0, 180);
    this.slotPlaceholder = this.add
      .text(GAME_WIDTH / 2, 180, '点下方字母拼词', {
        fontFamily: FONT_BODY,
        fontSize: '14px',
        color: '#6b5b7a',
      })
      .setOrigin(0.5);
  }

  // ---------------------------------------------------------------------
  // 预览条 (y≈300)
  // ---------------------------------------------------------------------

  private buildPreviewBar(): void {
    const cx = GAME_WIDTH / 2;
    this.previewBg = this.add
      .rectangle(cx, 300, GAME_WIDTH - 32, 54, COLORS.illegalGray, 0.25)
      .setStrokeStyle(2, COLORS.illegalGray)
      .setInteractive({ useHandCursor: true });
    this.previewBg.on('pointerdown', () => this.showScoringOverlay());
    this.previewText = this.add
      .text(cx, 300, '', {
        fontFamily: FONT_TITLE,
        fontSize: '15px',
        color: '#e8d5a3',
        align: 'center',
        wordWrap: { width: GAME_WIDTH - 44 },
      })
      .setOrigin(0.5);
  }

  // ---------------------------------------------------------------------
  // T21 新手引导浮层(预览条上方,y≈300 的预览条上沿约 278,浮层置于 y≈250)。
  // 半透明底 + 文字 + "知道了"关闭按钮;仅第一局(tutorial !== undefined)且
  // active 时展示;done 步骤或 tutorial 未启用时不绘制任何东西。
  // ---------------------------------------------------------------------

  private renderTutorialOverlay(): void {
    this.tutorialOverlay?.destroy(true);
    this.tutorialOverlay = undefined;

    const t = this.tutorial;
    if (!t || !t.active || t.step === 'done') return;

    const cx = GAME_WIDTH / 2;
    const cy = 250;
    const w = GAME_WIDTH - 32;
    const h = 64;

    const bg = this.add.rectangle(cx, cy, w, h, 0x000000, 0.72).setStrokeStyle(2, COLORS.slotHighlight);
    const text = this.add
      .text(cx - w / 2 + 12, cy, stepText(t.step), {
        fontFamily: FONT_TITLE,
        fontSize: '13px',
        color: '#e8d5a3',
        wordWrap: { width: w - 100 },
      })
      .setOrigin(0, 0.5);

    const dismissBtn = this.makeButton(cx + w / 2 - 46, cy, '知道了', () => {
      this.advanceTutorialBy('dismiss');
    });

    this.tutorialOverlay = this.add.container(0, 0, [bg, text, dismissBtn]);
  }

  /** 推进引导状态机、通知 RunScene(跨场景持久化)、重画本场景的浮层。 */
  private advanceTutorialBy(ev: 'wordPlayed' | 'redrawUsed' | 'dismiss'): void {
    if (!this.tutorial) return;
    const next = advanceTutorial(this.tutorial, ev);
    this.tutorial = next;
    this.onTutorialChange?.(next);
    this.renderTutorialOverlay();
  }

  // ---------------------------------------------------------------------
  // 操作按钮 (y≈360)
  // ---------------------------------------------------------------------

  private buildButtons(): void {
    const y = 360;
    // T24 左手模式:水平镜像按钮排列(打出/换牌互换左右位置),让惯用手(左手持机、
    // 拇指多落在屏幕左侧)更容易点到"打出"这个最高频操作。简单实现:按 leftHanded
    // 直接互换 playButton/redrawButton 的 x,不改变按钮尺寸/样式/其它布局。
    const playX = this.leftHanded ? GAME_WIDTH / 2 + 110 : GAME_WIDTH / 2 - 110;
    const redrawX = this.leftHanded ? GAME_WIDTH / 2 - 110 : GAME_WIDTH / 2 + 110;

    this.playButton = this.makeButton(playX, y, '打出', () => {
      this.vibrateLight();
      this.round.play();
    });
    this.makeButton(GAME_WIDTH / 2, y, '清空', () => {
      this.round.clearSlot();
    });
    this.redrawButton = this.makeButton(redrawX, y, '换牌', () => {
      // 同一个键切换:未在换牌模式则进入;已在则取消退出。
      if (this.redrawMode) this.exitRedrawMode();
      else this.enterRedrawMode();
    });

    this.confirmRedrawButton = this.makeButton(GAME_WIDTH / 2, y + 44, '确认换牌', () => {
      this.confirmRedraw();
    });
    this.confirmRedrawButton.setVisible(false);

    this.tipButton = this.makeButton(redrawX, y + 44, `提示 ${this.tipsLeft}`, () => {
      this.showTip();
    });

    // 换牌模式提示条(仅在模式内显示)
    this.redrawHintText = this.add
      .text(GAME_WIDTH / 2, REDRAW_HINT_Y, '', {
        fontFamily: FONT_BODY,
        fontSize: '11px',
        color: '#e8d5a3',
        align: 'center',
        wordWrap: { width: GAME_WIDTH - 40 },
      })
      .setOrigin(0.5)
      .setDepth(20)
      .setVisible(false);

    this.refreshButtonStates();
  }

  private makeButton(x: number, y: number, label: string, onClick: () => void): Phaser.GameObjects.Container {
    const bg = this.add
      .rectangle(0, 0, 90, MIN_TOUCH_SIZE, COLORS.witch, 0.85)
      .setStrokeStyle(2, COLORS.parchment)
      .setInteractive({ useHandCursor: true });
    const text = this.add
      .text(0, 0, label, {
        fontFamily: FONT_TITLE,
        fontSize: '14px',
        color: '#e8d5a3',
      })
      .setOrigin(0.5);
    const container = this.add.container(x, y, [bg, text]);
    bg.on('pointerdown', () => {
      if (!bg.input?.enabled) return;
      onClick();
    });
    return container;
  }

  private setButtonEnabled(container: Phaser.GameObjects.Container, enabled: boolean): void {
    const bg = container.list[0] as Phaser.GameObjects.Rectangle;
    if (enabled) {
      bg.setInteractive({ useHandCursor: true });
      bg.setAlpha(1);
    } else {
      bg.disableInteractive();
      bg.setAlpha(0.4);
    }
  }

  private refreshButtonStates(): void {
    const preview = this.round.preview();
    this.setButtonEnabled(this.playButton, preview.legal && this.round.status === 'playing');
    // 换牌键:不在模式时需还有换牌次数才能进;在模式时它是"取消",始终可点。
    this.setButtonEnabled(this.redrawButton, this.round.status === 'playing' && (this.redrawMode || this.round.redrawsLeft > 0));
    this.setButtonEnabled(this.confirmRedrawButton, this.markedForRedraw.size > 0);
    this.setButtonEnabled(this.tipButton, this.round.status === 'playing' && this.tipsLeft > 0);
  }

  // ---------------------------------------------------------------------
  // 换牌选择模式
  // ---------------------------------------------------------------------

  private enterRedrawMode(): void {
    if (this.round.redrawsLeft <= 0 || this.round.status !== 'playing') return;
    this.redrawMode = true;
    this.markedForRedraw = new Set<string>();
    this.confirmRedrawButton.setVisible(true);
    this.redrawHintText?.setVisible(true);
    this.setButtonLabel(this.redrawButton, '取消'); // 模式内该键变成"取消"
    this.updateRedrawHint();
    this.refreshButtonStates();
    this.renderHand();
  }

  /** 退出换牌模式,不换任何牌(取消)。 */
  private exitRedrawMode(): void {
    this.redrawMode = false;
    this.markedForRedraw = new Set<string>();
    this.confirmRedrawButton.setVisible(false);
    this.redrawHintText?.setVisible(false);
    this.setButtonLabel(this.redrawButton, '换牌');
    this.updateRedrawHint();
    this.refreshButtonStates();
    this.renderHand();
  }

  private confirmRedraw(): void {
    if (this.markedForRedraw.size === 0) return;
    this.vibrateLight();
    this.round.redraw([...this.markedForRedraw]);
    this.redrawMode = false;
    this.markedForRedraw = new Set<string>();
    this.confirmRedrawButton.setVisible(false);
    this.redrawHintText?.setVisible(false);
    this.setButtonLabel(this.redrawButton, '换牌');
    this.updateRedrawHint();
    this.refreshButtonStates();
    this.advanceTutorialBy('redrawUsed');
  }

  private showTip(): void {
    if (this.round.status !== 'playing' || this.tipsLeft <= 0) return;
    const hintWord = this.round.findPlayableWordHint();
    if (!hintWord) {
      this.showAssistHint(this.round.redrawsLeft > 0 ? '当前没有可拼词,可换牌。' : '当前没有可拼词。');
      return;
    }

    this.tipsLeft -= 1;
    this.setButtonLabel(this.tipButton, `提示 ${this.tipsLeft}`);
    this.highlightHintWord(hintWord);
    this.showAssistHint(`提示:${hintWord}`);
    this.refreshButtonStates();
  }

  private autoRedrawIfNoPlayableWord(): void {
    if (this.skipNextAutoRedrawCheck) {
      this.skipNextAutoRedrawCheck = false;
      return;
    }
    if (this.round.status !== 'playing') return;
    if (this.redrawMode || this.pendingScrollTarget || this.round.slot.length > 0) return;
    if (this.round.redrawsLeft <= 0 || this.round.hand.length === 0) return;
    if (this.round.findPlayableWordHint()) return;

    const tileIds = this.round.hand.map((tile) => tile.id);
    this.skipNextAutoRedrawCheck = true;
    if (this.round.redraw(tileIds)) {
      this.showAssistHint('没有可拼词,已自动换牌一次。');
      this.advanceTutorialBy('redrawUsed');
    }
  }

  /** 改一个 makeButton 生成的按钮的文字(container.list[1] 是文字对象)。 */
  private setButtonLabel(container: Phaser.GameObjects.Container, label: string): void {
    const text = container.list[1] as Phaser.GameObjects.Text;
    text.setText(label);
  }

  private showRunWordbook(): void {
    this.wordbookPage = 0;
    this.renderRunWordbook();
  }

  private renderRunWordbook(): void {
    this.wordbookOverlay?.destroy(true);
    const words = Array.from(this.run?.playedWordsThisRun ?? []).reverse();
    const pageSize = 8;
    const maxPage = Math.max(0, Math.ceil(words.length / pageSize) - 1);
    this.wordbookPage = Math.min(this.wordbookPage, maxPage);
    const visible = words.slice(this.wordbookPage * pageSize, this.wordbookPage * pageSize + pageSize);
    const cx = GAME_WIDTH / 2;
    const children: Phaser.GameObjects.GameObject[] = [];

    const shade = this.add.rectangle(cx, 422, GAME_WIDTH, 844, COLORS.bg, 0.76).setInteractive();
    const panel = this.add.rectangle(cx, 420, GAME_WIDTH - 40, 520, COLORS.bg, 0.98).setStrokeStyle(2, COLORS.parchment);
    const title = this.add
      .text(cx, 190, `本局词库 ${words.length}`, {
        fontFamily: FONT_TITLE,
        fontSize: '24px',
        color: '#e8d5a3',
      })
      .setOrigin(0.5);
    children.push(shade, panel, title);

    if (visible.length === 0) {
      children.push(
        this.add
          .text(cx, 402, '还没有成功打出单词。', {
            fontFamily: FONT_BODY,
            fontSize: '14px',
            color: '#9b7fb0',
          })
          .setOrigin(0.5),
      );
    } else {
      visible.forEach((word, i) => {
        const insight = wordInsight(word);
        const y = 238 + i * 44;
        children.push(
          this.add.text(48, y, insight.word, {
            fontFamily: FONT_TITLE,
            fontSize: '14px',
            color: '#e8d5a3',
          }),
          this.add.text(130, y, `${insight.word.length} 字母 · ${this.lexiconRarityLabel(insight.rarity)}`, {
            fontFamily: FONT_BODY,
            fontSize: '12px',
            color: '#e8d5a3',
          }),
          this.add.text(48, y + 18, insight.definition ?? '暂未收录释义', {
            fontFamily: FONT_BODY,
            fontSize: '11px',
            color: '#9b7fb0',
            wordWrap: { width: GAME_WIDTH - 96 },
          }),
        );
      });
    }

    const prev = this.makeButton(104, 612, '上一页', () => {
      this.wordbookPage = Math.max(0, this.wordbookPage - 1);
      this.renderRunWordbook();
    });
    const pageText = this.add
      .text(cx, 612, `${this.wordbookPage + 1}/${maxPage + 1}`, {
        fontFamily: FONT_BODY,
        fontSize: '12px',
        color: '#9b7fb0',
      })
      .setOrigin(0.5);
    const next = this.makeButton(292, 612, '下一页', () => {
      this.wordbookPage = Math.min(maxPage, this.wordbookPage + 1);
      this.renderRunWordbook();
    });
    this.setButtonEnabled(prev, this.wordbookPage > 0);
    this.setButtonEnabled(next, this.wordbookPage < maxPage);
    const close = this.makeButton(cx, 662, '关闭', () => {
      this.wordbookOverlay?.destroy(true);
      this.wordbookOverlay = undefined;
    });
    shade.on('pointerdown', () => {
      this.wordbookOverlay?.destroy(true);
      this.wordbookOverlay = undefined;
    });
    children.push(prev, pageText, next, close);
    this.wordbookOverlay = this.add.container(0, 0, children).setDepth(1000);
  }

  private lexiconRarityLabel(rarity: 'common' | 'uncommon' | 'rare'): string {
    if (rarity === 'rare') return '稀有';
    if (rarity === 'uncommon') return '进阶';
    return '常见';
  }

  private toggleMark(tileId: string): void {
    if (this.markedForRedraw.has(tileId)) {
      this.markedForRedraw.delete(tileId);
    } else {
      this.markedForRedraw.add(tileId);
    }
    this.updateRedrawHint();
    this.refreshButtonStates();
    this.renderHand();
  }

  private updateRedrawHint(): void {
    this.redrawHintText?.setText(
      `已选 ${this.markedForRedraw.size} 张 · 剩余换牌 ${this.round.redrawsLeft}/${this.maxRedraws}\n点手牌选择要丢掉的字母,再确认换牌`,
    );
  }

  // ---------------------------------------------------------------------
  // 卷轴按钮条(T16 收尾,y≈420):run.scrolls 非空时显示;needsTarget 的卷轴先进入
  // "选一张手牌"模式(复用手牌网格点击,见 renderHand),否则直接调用 run.useScroll。
  // ---------------------------------------------------------------------

  private buildScrollBar(): void {
    this.scrollBarContainer = this.add.container(0, 0);
    // 提示行放在按钮条正上方(y≈400,与"选目标"提示共用同一行空档,不挤压下方手牌网格
    // 的起始 y=480)。单行字号偏小,长文案(如 foresight 的牌库预览)靠 wordWrap 限宽换行。
    this.scrollHintText = this.add
      .text(GAME_WIDTH / 2, 400, '', {
        fontFamily: FONT_BODY,
        fontSize: '11px',
        color: '#d4af37',
        wordWrap: { width: GAME_WIDTH - 32 },
        align: 'center',
      })
      .setOrigin(0.5, 1);
    this.renderScrollBar();
  }

  private renderScrollBar(): void {
    this.scrollBarContainer.removeAll(true);
    if (!this.run || this.run.scrolls.length === 0) return;

    const y = 424;
    const btnW = 66;
    const gap = 6;
    const total = this.run.scrolls.length * btnW + (this.run.scrolls.length - 1) * gap;
    let x = GAME_WIDTH / 2 - total / 2 + btnW / 2;

    if (this.pendingScrollTarget) {
      const label = this.add
        .text(GAME_WIDTH / 2, y - 24, '选一张手牌作为卷轴目标…', {
          fontFamily: FONT_BODY,
          fontSize: '11px',
          color: '#e8d5a3',
        })
        .setOrigin(0.5, 1);
      this.scrollBarContainer.add(label);
    }

    this.run.scrolls.forEach((id) => {
      const scroll = SCROLLS[id];
      const label = scroll ? scroll.nameZh : id;
      const active = this.pendingScrollTarget === id;
      const bg = this.add
        .rectangle(0, 0, btnW, MIN_TOUCH_SIZE, active ? COLORS.slotHighlight : COLORS.scrollButton, 0.9)
        .setStrokeStyle(2, COLORS.parchment)
        .setInteractive({ useHandCursor: true });
      const text = this.add
        .text(0, 0, label, {
          fontFamily: FONT_TITLE,
          fontSize: '12px',
          color: '#e8d5a3',
        })
        .setOrigin(0.5);
      const container = this.add.container(x, y, [bg, text]);
      bg.on('pointerdown', () => this.onScrollButtonClicked(id));
      this.scrollBarContainer.add(container);
      x += btnW + gap;
    });
  }

  private onScrollButtonClicked(id: string): void {
    if (this.round.status !== 'playing' || !this.run) return;

    if (this.pendingScrollTarget === id) {
      // 再次点击同一卷轴按钮 = 取消选目标模式。
      this.pendingScrollTarget = undefined;
      this.renderScrollBar();
      this.renderHand();
      return;
    }

    this.showScrollDetail(id);
  }

  private showScrollDetail(id: string): void {
    const scroll = SCROLLS[id];
    if (!scroll) return;
    this.scrollDetailOverlay?.destroy(true);
    const cx = GAME_WIDTH / 2;
    const cy = 420;
    const dim = this.add.rectangle(cx, cy, GAME_WIDTH, 844, COLORS.bg, 0.74).setInteractive();
    const panel = this.add.rectangle(cx, cy, GAME_WIDTH - 44, 276, COLORS.bg, 0.98).setStrokeStyle(2, COLORS.parchment);
    const title = this.add
      .text(cx, cy - 104, `${scroll.nameZh} / ${scroll.name}`, {
        fontFamily: FONT_TITLE,
        fontSize: '22px',
        color: '#e8d5a3',
      })
      .setOrigin(0.5);
    const body = this.add.text(54, cy - 62, `${scroll.desc}\n\n${scroll.needsTarget ? '使用方式:先确认,再点一张手牌作为目标。' : '使用方式:确认后立即生效。'}`, {
      fontFamily: FONT_BODY,
      fontSize: '14px',
      color: '#c9b8d8',
      wordWrap: { width: GAME_WIDTH - 108 },
      lineSpacing: 6,
    });
    const cancel = this.makeButton(cx - 78, cy + 98, '取消', () => {
      this.scrollDetailOverlay?.destroy(true);
      this.scrollDetailOverlay = undefined;
    });
    const use = this.makeButton(cx + 78, cy + 98, '使用', () => {
      this.scrollDetailOverlay?.destroy(true);
      this.scrollDetailOverlay = undefined;
      this.prepareOrUseScroll(id);
    });
    dim.on('pointerdown', () => {
      this.scrollDetailOverlay?.destroy(true);
      this.scrollDetailOverlay = undefined;
    });
    this.scrollDetailOverlay = this.add.container(0, 0, [dim, panel, title, body, cancel, use]).setDepth(1000);
  }

  private prepareOrUseScroll(id: string): void {
    const scroll = SCROLLS[id];
    if (scroll?.needsTarget) {
      this.pendingScrollTarget = id;
      this.renderScrollBar();
      this.renderHand();
      return;
    }

    this.useScrollWithTarget(id);
  }

  private useScrollWithTarget(id: string, targetTileId?: string): void {
    if (!this.run) return;
    const result = this.run.useScroll(id, targetTileId);
    this.pendingScrollTarget = undefined;

    if (result.ok) {
      if (result.peeked) this.showForesightOverlay(result.peeked);
      if (result.hintWord) this.highlightHintWord(result.hintWord);
      this.showScrollHint(id, result);
    }

    this.renderScrollBar();
    this.renderHand();
    this.renderSlotAndPreview(this.round.preview());
    this.updateHud();
  }

  private confirmTargetedScroll(id: string, tile: Tile): void {
    const scroll = SCROLLS[id];
    if (!scroll) return;
    this.scrollTargetConfirmOverlay?.destroy(true);
    const cx = GAME_WIDTH / 2;
    const cy = 420;
    const dim = this.add.rectangle(cx, cy, GAME_WIDTH, 844, COLORS.bg, 0.72).setInteractive();
    const panel = this.add.rectangle(cx, cy, GAME_WIDTH - 44, 248, COLORS.bg, 0.98).setStrokeStyle(2, COLORS.parchment);
    const title = this.add
      .text(cx, cy - 88, `确认使用 ${scroll.nameZh}`, {
        fontFamily: FONT_TITLE,
        fontSize: '20px',
        color: '#e8d5a3',
      })
      .setOrigin(0.5);
    const body = this.add.text(54, cy - 48, `目标: ${tile.asLetter ?? tile.letter} (${tile.id})\n${scroll.desc}\n\n确认后会消耗这个卷轴。`, {
      fontFamily: FONT_BODY,
      fontSize: '14px',
      color: '#c9b8d8',
      wordWrap: { width: GAME_WIDTH - 108 },
      lineSpacing: 6,
    });
    const cancel = this.makeButton(cx - 78, cy + 82, '取消', () => {
      this.scrollTargetConfirmOverlay?.destroy(true);
      this.scrollTargetConfirmOverlay = undefined;
    });
    const confirm = this.makeButton(cx + 78, cy + 82, '确认', () => {
      this.scrollTargetConfirmOverlay?.destroy(true);
      this.scrollTargetConfirmOverlay = undefined;
      this.useScrollWithTarget(id, tile.id);
    });
    dim.on('pointerdown', () => {
      this.scrollTargetConfirmOverlay?.destroy(true);
      this.scrollTargetConfirmOverlay = undefined;
    });
    this.scrollTargetConfirmOverlay = this.add.container(0, 0, [dim, panel, title, body, cancel, confirm]).setDepth(1000);
  }

  private showForesightOverlay(peeked: readonly Tile[]): void {
    this.foresightOverlay?.destroy(true);
    const cx = GAME_WIDTH / 2;
    const cy = 420;
    const dim = this.add.rectangle(cx, cy, GAME_WIDTH, 844, COLORS.bg, 0.7).setInteractive();
    const panel = this.add.rectangle(cx, cy, GAME_WIDTH - 44, 260, COLORS.bg, 0.98).setStrokeStyle(2, COLORS.parchment);
    const title = this.add
      .text(cx, cy - 92, '预言:牌库顶部', {
        fontFamily: FONT_TITLE,
        fontSize: '22px',
        color: '#e8d5a3',
      })
      .setOrigin(0.5);
    const letters = peeked.map((tile) => `${tile.asLetter ?? tile.letter}${tile.bonusScore > 0 ? `+${tile.bonusScore}` : ''}`).join('   ');
    const body = this.add
      .text(cx, cy - 24, letters || '(牌库为空)', {
        fontFamily: FONT_TITLE,
        fontSize: '22px',
        color: '#d4af37',
        align: 'center',
        wordWrap: { width: GAME_WIDTH - 80 },
      })
      .setOrigin(0.5);
    const hint = this.add
      .text(cx, cy + 32, '这些牌会按顺序进入后续抽牌。', {
        fontFamily: FONT_BODY,
        fontSize: '12px',
        color: '#9b7fb0',
      })
      .setOrigin(0.5);
    const close = this.makeButton(cx, cy + 92, '关闭', () => {
      this.foresightOverlay?.destroy(true);
      this.foresightOverlay = undefined;
    });
    dim.on('pointerdown', () => {
      this.foresightOverlay?.destroy(true);
      this.foresightOverlay = undefined;
    });
    this.foresightOverlay = this.add.container(0, 0, [dim, panel, title, body, hint, close]).setDepth(1000);
  }

  private highlightHintWord(word: string): void {
    const ids = this.tileIdsForWord(word);
    this.illuminatedTileIds = new Set(ids);
    this.renderHand();
    this.illuminationTimer?.remove();
    this.illuminationTimer = this.time.delayedCall(5000, () => {
      this.illuminatedTileIds.clear();
      this.renderHand();
    });
  }

  private tileIdsForWord(word: string): string[] {
    const used = new Set<string>();
    const ids: string[] = [];
    for (const letter of word.toUpperCase()) {
      const tile = this.round.hand.find((t) => !used.has(t.id) && (t.asLetter ?? t.letter).toUpperCase() === letter);
      if (!tile) return [];
      used.add(tile.id);
      ids.push(tile.id);
    }
    return ids;
  }

  /** foresight(peeked)/windfall(moneyGain)/illumination(hintWord)给个短提示,其它卷轴显示通用提示。 */
  private showScrollHint(id: string, result: { peeked?: Tile[]; moneyGain?: number; hintWord?: string }): void {
    const scroll = SCROLLS[id];
    let msg = scroll ? `已使用「${scroll.nameZh}」` : '已使用卷轴';
    if (result.peeked) {
      msg = `牌库顶部:${result.peeked.map((t) => t.letter).join(' ')}`;
    } else if (result.moneyGain) {
      msg = `横财:获得 $${result.moneyGain}`;
    } else if (result.hintWord) {
      msg = `可拼词:${result.hintWord}`;
    }

    this.showAssistHint(msg);
  }

  private showAssistHint(msg: string): void {
    this.scrollHintText.setText(msg);
    this.scrollHintTimer?.remove();
    this.scrollHintTimer = this.time.delayedCall(2500, () => {
      this.scrollHintText.setText('');
    });
  }

  // ---------------------------------------------------------------------
  // 手牌区,2 行 x 5 列
  // ---------------------------------------------------------------------

  private buildHandArea(): void {
    this.handContainer = this.add.container(0, 0);
  }

  private renderHand(): void {
    this.handContainer.removeAll(true);
    // round.hand 已在引擎侧把 select() 过的牌移出该数组(见 Round.select),这里按 id 再
    // 显式过滤一次 slot 中的 id 作为保险(防御性;确保网格绝不会重复出现已在拼词槽的牌)。
    const slotIds = new Set(this.round.slot.map((t) => t.id));
    const tiles = this.round.hand.filter((t) => !slotIds.has(t.id));
    const cols = 5;
    const startX = (GAME_WIDTH - (cols * TILE_W + (cols - 1) * 10)) / 2 + TILE_W / 2;
    const startY = HAND_START_Y;
    const gapX = TILE_W + 10;
    const gapY = TILE_H + 12;

    tiles.forEach((tile, i) => {
      const col = i % cols;
      const row = Math.floor(i / cols);
      const x = startX + col * gapX;
      const y = startY + row * gapY;
      const marked = this.markedForRedraw.has(tile.id);
      const illuminated = this.illuminatedTileIds.has(tile.id);
      const strokeColor = this.pendingScrollTarget || illuminated ? COLORS.slotHighlight : marked ? COLORS.redrawMark : COLORS.tileStroke;
      const tileObj = this.makeTile(x, y, tile, strokeColor, () => {
        if (this.pendingScrollTarget) {
          this.confirmTargetedScroll(this.pendingScrollTarget, tile);
        } else if (this.redrawMode) {
          this.toggleMark(tile.id);
        } else {
          this.round.select(tile.id);
        }
      });
      this.handContainer.add(tileObj);
    });

    this.refreshButtonStates();
  }

  private makeTile(
    x: number,
    y: number,
    tile: Tile,
    strokeColor: number,
    onClick: () => void,
  ): Phaser.GameObjects.Container {
    // 牌面变体(T22):附魔描边/底色 + 稀有字母描边由 renderTileFace 统一处理;
    // strokeColor 来自调用方(拼词槽高亮/换牌标记/卷轴选目标高亮等场景态)时视为覆盖色,
    // 优先于附魔/稀有字母的默认描边——避免"选中态"被牌面变体盖掉。
    const g = this.add.graphics();
    const isOverrideStroke = strokeColor !== COLORS.tileStroke;
    renderTileFace(g, tile, TILE_W, TILE_H, TILE_RADIUS, isOverrideStroke ? { overrideStroke: strokeColor } : {});

    const displayLetter = tile.asLetter ?? tile.letter;
    const letterText = this.add
      .text(0, -6, displayLetter, {
        fontFamily: FONT_TITLE,
        fontSize: '28px',
        color: '#1a1420',
        fontStyle: 'bold',
      })
      .setOrigin(0.5);

    const scoreText = this.add
      .text(TILE_W / 2 - 8, TILE_H / 2 - 10, `${tile.baseScore + tile.bonusScore}`, {
        fontFamily: FONT_BODY,
        fontSize: '11px',
        color: '#1a1420',
      })
      .setOrigin(1, 1);

    const badges = addTileBadges(this, tile, TILE_W, TILE_H);

    const hitZone = this.add
      .rectangle(0, 0, TILE_W, TILE_H, 0x000000, 0)
      .setInteractive({ useHandCursor: true });
    hitZone.on('pointerdown', onClick);

    return this.add.container(x, y, [g, letterText, scoreText, ...badges, hitZone]);
  }

  // ---------------------------------------------------------------------
  // 拼词槽渲染 + 预览条(事件驱动,数据只来自 Round)
  // ---------------------------------------------------------------------

  private renderSlotAndPreview(payload: PreviewResult): void {
    this.latestPreview = payload;
    this.slotContainer.removeAll(true);
    const slotTiles = this.round.slot;

    if (slotTiles.length === 0) {
      this.slotPlaceholder.setVisible(true);
    } else {
      this.slotPlaceholder.setVisible(false);
      const minGap = 4;
      const availableWidth = GAME_WIDTH - 32;
      const scale = Math.min(1, (availableWidth - (slotTiles.length - 1) * minGap) / (slotTiles.length * TILE_W));
      const gapX = TILE_W * scale + minGap;
      const totalWidth = slotTiles.length * TILE_W * scale + (slotTiles.length - 1) * minGap;
      const startX = GAME_WIDTH / 2 - totalWidth / 2 + (TILE_W * scale) / 2;

      slotTiles.forEach((tile, i) => {
        const x = startX + i * gapX;
        const tileObj = this.makeTile(x, 0, tile, COLORS.slotHighlight, () => {
          this.round.unselect(tile.id);
        });
        tileObj.setScale(scale);
        this.slotContainer.add(tileObj);
      });
    }

    const legalColor = payload.legal ? COLORS.legalGreen : COLORS.illegalGray;
    this.previewBg.setFillStyle(legalColor, 0.25);
    this.previewBg.setStrokeStyle(2, legalColor);

    if (payload.word.length === 0) {
      this.previewText.setText('');
    } else if (!payload.legal) {
      this.previewText.setText(`${payload.word}\n${payload.illegalReason ?? '暂时不能打出'}`);
      this.previewText.setColor('#9a8fa0');
    } else {
      const b = payload.breakdown;
      const detail = b
        ? `筹码 ${b.chips} × 倍率 ${b.mult.toFixed(2)}`
        : `${payload.previewScore} 分`;
      this.previewText.setText(`${payload.word} = ${payload.previewScore} 分\n${detail}`);
      this.previewText.setColor('#4caf50');
    }

    this.refreshButtonStates();
  }

  private showScoringOverlay(): void {
    const preview = this.latestPreview;
    if (!preview || !preview.breakdown) return;
    this.scoringOverlay?.destroy(true);
    const cx = GAME_WIDTH / 2;
    const cy = 420;
    const b = preview.breakdown;
    const dim = this.add.rectangle(cx, cy, GAME_WIDTH, 844, COLORS.bg, 0.72).setInteractive();
    const panel = this.add.rectangle(cx, cy, GAME_WIDTH - 44, 300, COLORS.bg, 0.98).setStrokeStyle(2, COLORS.parchment);
    const title = this.add
      .text(cx, cy - 116, `${preview.word} 计分`, {
        fontFamily: FONT_TITLE,
        fontSize: '22px',
        color: '#e8d5a3',
      })
      .setOrigin(0.5);
    const lines = [
      `牌面筹码 ${b.chipsFromTiles}`,
      `长度加分 ${b.lengthFlatBonus} · 遗物/卷轴加分 ${b.relicFlatBonus}`,
      `总筹码 ${b.chips}`,
      `长度倍率 x${b.lengthMult.toFixed(2)}`,
      `遗物/附魔/稀有倍率 x${b.relicMult.toFixed(2)}`,
      `连击倍率 x${b.streakMult.toFixed(2)}`,
      `最终 ${b.chips} × ${b.mult.toFixed(2)} = ${b.finalScore}`,
    ];
    const body = this.add.text(54, cy - 76, lines.join('\n'), {
      fontFamily: FONT_BODY,
      fontSize: '14px',
      color: '#c9b8d8',
      wordWrap: { width: GAME_WIDTH - 108 },
      lineSpacing: 6,
    });
    const close = this.makeButton(cx, cy + 112, '关闭', () => {
      this.scoringOverlay?.destroy(true);
      this.scoringOverlay = undefined;
    });
    dim.on('pointerdown', () => {
      this.scoringOverlay?.destroy(true);
      this.scoringOverlay = undefined;
    });
    this.scoringOverlay = this.add.container(0, 0, [dim, panel, title, body, close]).setDepth(1000);
  }

  // ---------------------------------------------------------------------
  // 计分动画(T23 爆分演出:按得分/词长/连击触发不同强度的反馈,均不阻塞交互——
  // 全部走 tweens/particles/camera 的异步动画,不 await、不禁用按钮)。
  // ---------------------------------------------------------------------

  /** 长词粒子迸发的最小词长阈值(docs/phase6-ui.md T-UIB)。 */
  private static readonly LONG_WORD_LEN = 6;
  /** 触发震屏的最低连击档位(streakLevel,每级 +0.25 连击倍率)。 */
  private static readonly SHAKE_STREAK_THRESHOLD = 3;
  /** 触发震屏的最低单次得分(高分判定,数值为经验取值,便于后续调参)。 */
  private static readonly SHAKE_SCORE_THRESHOLD = 80;

  private animateScore(score: number, word: string, streakLevel: number): void {
    this.updateHud();

    if (this.reducedMotion) {
      comboBeeper.playCombo(streakLevel);
      this.renderSlotAndPreview(this.round.preview());
      return;
    }

    // 1) 分数文字弹跳/放大:分越高弹得越夸张(基础 1.4x,封顶 2.0x)。
    const bounceScale = Math.min(2.0, 1.4 + score / 200);
    this.tweens.add({
      targets: this.scoreText,
      scale: { from: bounceScale, to: 1 },
      duration: 280,
      ease: 'Back.Out',
    });

    // 2) 长词(≥6)粒子迸发:从预览条位置向外迸出若干小圆点,纯 tween 实现
    //    (不依赖 Phaser ParticleEmitter 素材纹理,零图片零素材)。
    if (word.length >= HandScene.LONG_WORD_LEN) {
      this.spawnWordBurst();
      this.showLongWordText(word.length);
    }

    // 3) 高分或高连击:轻微震屏。
    if (score >= HandScene.SHAKE_SCORE_THRESHOLD || streakLevel >= HandScene.SHAKE_STREAK_THRESHOLD) {
      this.cameras.main.shake(160, 0.006);
    }

    // 4) 连击音阶:每 +1 连击档升半音;无 AudioContext 时 ComboBeeper 内部静默降级。
    comboBeeper.playCombo(streakLevel);

    // 分数跳动后 hand 也已经通过 onDraw 重画;这里再刷新一次按钮态与预览(slot 已清空)。
    this.renderSlotAndPreview(this.round.preview());
  }

  /** 长词迸发:预览条中心炸开 10 个小圆点,径向飞散 + 淡出,结束后自毁,不阻塞任何交互。 */
  private spawnWordBurst(): void {
    const cx = GAME_WIDTH / 2;
    const cy = 300;
    const dotCount = 10;

    for (let i = 0; i < dotCount; i++) {
      const angle = (Math.PI * 2 * i) / dotCount + Math.random() * 0.3;
      const distance = 40 + Math.random() * 30;
      const dot = this.add.circle(cx, cy, 4, COLORS.slotHighlight, 0.9);
      this.tweens.add({
        targets: dot,
        x: cx + Math.cos(angle) * distance,
        y: cy + Math.sin(angle) * distance,
        alpha: 0,
        scale: 0.3,
        duration: 420,
        ease: 'Cubic.Out',
        onComplete: () => dot.destroy(),
      });
    }
  }

  private showLongWordText(length: number): void {
    const text = this.add
      .text(GAME_WIDTH / 2, 262, `长词奖励 · ${length} 字母`, {
        fontFamily: FONT_TITLE,
        fontSize: '18px',
        color: '#d4af37',
      })
      .setOrigin(0.5);
    this.tweens.add({
      targets: text,
      y: 230,
      alpha: 0,
      duration: 900,
      ease: 'Cubic.Out',
      onComplete: () => text.destroy(),
    });
  }

  // ---------------------------------------------------------------------
  // 回合结束覆盖层
  // ---------------------------------------------------------------------

  private showRoundEnd(won: boolean, totalScore: number, target: number): void {
    if (this.overlayContainer) return;

    const cx = GAME_WIDTH / 2;
    const cy = 420;

    const dim = this.add.rectangle(cx, cy, GAME_WIDTH, 844, 0x000000, 0.75);
    const title = this.add
      .text(cx, cy - 60, won ? '过关!' : '失败', {
        fontFamily: FONT_TITLE,
        fontSize: '40px',
        color: won ? '#4caf50' : '#e05a5a',
      })
      .setOrigin(0.5);
    const detail = this.add
      .text(cx, cy - 10, `得分 ${totalScore} / 目标 ${target}`, {
        fontFamily: FONT_BODY,
        fontSize: '16px',
        color: '#e8d5a3',
      })
      .setOrigin(0.5);
    const delta = won
      ? `超出目标 +${Math.max(0, totalScore - target)}`
      : `还差 ${Math.max(0, target - totalScore)} 分`;
    const deltaText = this.add
      .text(cx, cy + 18, delta, {
        fontFamily: FONT_BODY,
        fontSize: '14px',
        color: won ? '#4caf50' : '#e05a5a',
      })
      .setOrigin(0.5);

    const children: Phaser.GameObjects.GameObject[] = [dim, title, detail, deltaText];

    if (this.standalone) {
      // 独立开发兜底路径:自己重开一局(仅用于脱离 RunScene 单独调试)。
      const retryBtn = this.makeButton(cx, cy + 60, '再来一局', () => {
        this.scene.restart();
      });
      children.push(retryBtn);
    } else {
      // 正式流程:不自己 restart 整局。RunScene 订阅了同一个 bus 上的 onRoundEnd/onRunEnd,
      // 会据此切到 ShopScene 或整局失败覆盖层;这里只做本关内的短暂提示。
      const hint = this.add
        .text(cx, cy + 50, won ? '进入商店…' : '整局结束…', {
          fontFamily: FONT_BODY,
          fontSize: '13px',
          color: '#9b7fb0',
        })
        .setOrigin(0.5);
      children.push(hint);
    }

    this.overlayContainer = this.add.container(0, 0, children);
  }
}
