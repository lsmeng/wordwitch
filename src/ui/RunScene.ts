import Phaser from 'phaser';
import { App } from '@capacitor/app';
import type { PluginListenerHandle } from '@capacitor/core';
import { makeEventBus } from '../engine/events';
import type { EventBus } from '../engine/events';
import { Run } from '../engine/run';
import type { BlindKind } from '../engine/run';
import { Shop } from '../engine/shop';
import { makeRng } from '../engine/rng';
import { makeStartingDeck } from '../engine/tiles';
import { startTutorial } from '../engine/tutorial';
import type { TutorialState } from '../engine/tutorial';
import {
  emptyMeta,
  recordBossResult,
  recordChallengeResult,
  recordCharacterResult,
  recordDailyResult,
  recordRareLetterProgress,
  recordRelicOwned,
  recordRun,
  recordScrollUsed,
  tomeTargetMult,
  unlockedAchievements,
  type MetaProgress,
} from '../engine/meta';
import { summarizeNewWords } from '../engine/lexicon';
import { RARE_PASSIVES } from '../engine/rareLetters';
import { defaultSettings, type GameSettings } from '../engine/settings';
import { clearSave, readMeta, readSave, writeMeta, writeSave, readSettings } from '../save/storage';
import { RELICS } from '../engine/relics/index';
import { DEMO_MODE, DEMO_RELIC_IDS, isDemoRequested } from '../engine/demo';
import { dailyLabel, dailySeed, isDailyRequested, utcDateKey } from '../engine/challenge';
import {
  applyCharacterProfile,
  applyFixedChallenge,
  getCharacterProfile,
  getFixedChallenge,
  requestedChallenge,
  requestedCharacter,
} from '../engine/campaign';
import { getDict } from './dictHolder';
import { bgmPlayer, comboBeeper } from './audio';
import { APP_VERSION, GAME_WIDTH, GAME_HEIGHT, COLORS, FONT_TITLE, FONT_BODY } from './constants';
import { bossIntroLine, preloadPortraits, renderDialogueStrip } from './story';

/** 随机种子不可用时的兜底值;普通新局优先使用 randomRunSeed()。 */
const DEFAULT_RUN_SEED = 12345;
const RARE_LETTER_IDS = new Set(Object.keys(RARE_PASSIVES));

export interface RunStartOptions {
  forceNew?: boolean;
  daily?: boolean;
  demo?: boolean;
  seed?: number;
  challengeId?: string;
  characterId?: string;
  tomeLevel?: number;
}

/**
 * 是否以 Demo 模式运行本局(T26,src/engine/demo.ts 唯一真源)。两种方式二选一即可开启:
 * 1) 改 demo.ts 里的 DEMO_MODE 常量为 true(整站默认开 demo);
 * 2) 不改代码,浏览器地址栏加 `?demo=1`(isDemoRequested() 读取,方便临时演示/分享链接)。
 * 默认(两者都不触发)为 false,行为与改动前完全一致。
 */
function resolveDemoMode(): boolean {
  return DEMO_MODE || isDemoRequested();
}

/** Demo 模式下商店可供池:仅 DEMO_RELIC_IDS 收录的遗物(过滤掉未知 id,保持健壮)。 */
function demoRelicPool(): Array<(typeof RELICS)[string]> {
  return DEMO_RELIC_IDS.map((id) => RELICS[id]).filter((r): r is (typeof RELICS)[string] => r != null);
}

function randomRunSeed(): number {
  try {
    const cryptoObj = globalThis.crypto;
    if (cryptoObj?.getRandomValues) {
      const values = new Uint32Array(1);
      cryptoObj.getRandomValues(values);
      return values[0] || DEFAULT_RUN_SEED;
    }
  } catch {
    // fall through to time-based fallback
  }
  const perfNow = typeof performance !== 'undefined' ? Math.floor(performance.now()) : 0;
  return (Date.now() ^ perfNow) >>> 0 || DEFAULT_RUN_SEED;
}

/**
 * T21 新手引导专用 localStorage key(独立于 src/save/storage.ts,那个文件正被并行任务改动,
 * 本任务不 import/不改它,直接读写这一个 key)。值为 'true' 表示已看过引导,不再显示。
 * 所有读写都包 try/catch——localStorage 在部分环境(SSR/隐私模式/Node 测试)下可能抛异常或不可用。
 */
const TUTORIAL_SEEN_KEY = 'wordwitch.tutorialSeen';

function hasSeenTutorial(): boolean {
  try {
    if (typeof localStorage === 'undefined') return false;
    return localStorage.getItem(TUTORIAL_SEEN_KEY) === 'true';
  } catch {
    return false;
  }
}

function markTutorialSeen(): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(TUTORIAL_SEEN_KEY, 'true');
  } catch {
    // 忽略——引导只是体验优化,存储失败不影响正常玩法。
  }
}

/**
 * 流程控制器(docs/shop.md 第七节唯一真源)。持有 bus + Run,按 run.status 驱动
 * 子场景/覆盖层切换:blind 三选一 → HandScene(playing) → ShopScene(shop) → 下一关…
 * → won/lost 覆盖层。自身不渲染玩法内容,只编排。
 */
export class RunScene extends Phaser.Scene {
  private bus!: EventBus;
  private run!: Run;

  private blindOverlay?: Phaser.GameObjects.Container;
  private endOverlay?: Phaser.GameObjects.Container;
  private saveToast?: Phaser.GameObjects.Text;
  private saveToastTimer?: Phaser.Time.TimerEvent;
  private backButtonHandle?: PluginListenerHandle;
  private unsubBlind?: () => void;
  private unsubRunEnd?: () => void;
  private unsubScore?: () => void;

  /**
   * 本局累积的打出词/单词得分(T19 收尾,docs/phase6-ui.md T-UIA §2):onScore 事件里
   * 逐词 push,onRunEnd 时一并交给 recordRun 写入跨局 meta(生涯词汇/最高分/最长词/
   * 局数/通关 Tome)。只在本场景累积,不反向持有 Run 内部状态。
  */
  private wordsPlayed: string[] = [];
  private wordScores: number[] = [];
  private bossIdsEncountered: string[] = [];
  private bossIdsDefeated: string[] = [];
  private relicIdsOwned: string[] = [];
  private scrollIdsUsed: string[] = [];
  private rareLettersGained: string[] = [];
  private rareLettersPlayed: string[] = [];
  private lastRunWordSummary = '本局还没有词汇记录。';
  private newlyUnlockedAchievementTitles: string[] = [];

  /**
   * T21 新手引导:仅当本机从未看过引导(localStorage 'wordwitch.tutorialSeen' 未置 'true')时启用。
   * 未启用时 tutorial 为 undefined,一路透传 undefined 给子场景,子场景据此完全不绘制浮层。
   */
  private tutorial?: TutorialState;

  /**
   * T24 用户设置(音效/音量/震动/左手模式)。RunScene 是唯一常驻场景,负责在 create()
   * 时读一次已持久化的设置(readSettings() 为 null 时用 defaultSettings() 起步)、
   * 同步到 comboBeeper,并把当前 settings 透传给 Hand/Settings 子场景;
   * SettingsScene 改动后通过 onSettingsChange 回调把最新值报回这里。
   */
  private settings: GameSettings = defaultSettings();

  /**
   * 当前关卡的目标分——Round 未对外暴露 config,只在这里用与 Run.chooseBlind 相同的公式
   * (baseTarget × targetMult)重算一份,仅用于 HandScene HUD 只读展示,不影响任何判定逻辑
   * (判定仍完全在 Round 内部用其私有 config 完成)。
   */
  private pendingTargetScore = 0;

  /**
   * T26 Demo 模式:本局是否以 demo 方式构造(见 resolveDemoMode())。只读一次(create()
   * 时定),整局期间不变——Run 内部据此把 LEVELS 截到前 DEMO_LEVEL_COUNT 关,
   * launchShop() 据此把 Shop 的 relicPool 收窄到 DEMO_RELIC_IDS。
   */
  private isDemo = false;
  private runSeed = DEFAULT_RUN_SEED;
  private challengeLabel = '固定种子';
  private dailyDateKey?: string;
  private fixedChallengeId?: string;
  private characterId?: string;

  constructor() {
    super('Run');
  }

  /**
   * 美术资源(bailian-cli 生成的魔女书房背景,docs/credits.md 已记录)。RunScene 是
   * 唯一常驻场景,在自己的 preload() 里加载一次,Phaser 会在 create() 前自动等它完成。
   */
  preload(): void {
    this.load.image('bg-study', './assets/art/menu-bg.png');
    preloadPortraits(this);
  }

  create(data?: RunStartOptions): void {
    this.blindOverlay = undefined;
    this.endOverlay = undefined;
    this.settings = readSettings() ?? defaultSettings();
    this.renderBackdrop();
    this.tutorial = hasSeenTutorial() ? undefined : startTutorial();
    this.wordsPlayed = [];
    this.wordScores = [];
    this.bossIdsEncountered = [];
    this.bossIdsDefeated = [];
    this.relicIdsOwned = [];
    this.scrollIdsUsed = [];
    this.rareLettersGained = [];
    this.rareLettersPlayed = [];
    this.lastRunWordSummary = '本局还没有词汇记录。';
    this.newlyUnlockedAchievementTitles = [];
    const fixedChallenge = data?.challengeId ? getFixedChallenge(data.challengeId) : requestedChallenge();
    const character = data?.characterId ? getCharacterProfile(data.characterId) : requestedCharacter();
    this.characterId = character?.id;
    const explicitDemo = data?.demo ?? resolveDemoMode();
    this.isDemo = fixedChallenge?.demo ?? explicitDemo;
    const tomeLevel = data?.tomeLevel ?? 0;
    const daily = !fixedChallenge && (data?.daily ?? isDailyRequested());
    this.dailyDateKey = daily ? utcDateKey(new Date()) : undefined;
    this.fixedChallengeId = fixedChallenge?.id;
    const canResumeSave = !data?.forceNew && !fixedChallenge && !daily && !character && !explicitDemo;
    const savedRun = canResumeSave ? readSave() : null;
    const freshSeed = data?.seed ?? randomRunSeed();
    this.runSeed = savedRun?.seed ?? fixedChallenge?.seed ?? (daily ? dailySeed() : freshSeed);
    const seedLabel = fixedChallenge ? `固定挑战 ${fixedChallenge.title}` : daily ? dailyLabel() : `随机种子 ${this.runSeed}`;
    this.challengeLabel = savedRun ? '恢复存档' : character ? `${seedLabel} · 角色 ${character.nameZh}` : seedLabel;

    comboBeeper.setEnabled(this.settings.sfxOn);
    comboBeeper.setVolume(this.settings.volume);
    bgmPlayer.setEnabled(this.settings.musicOn);
    bgmPlayer.setVolume(this.settings.volume);
    bgmPlayer.armAutoplay();

    this.bus = makeEventBus();
    this.run = savedRun
      ? Run.deserialize(savedRun, getDict(), this.bus)
      : new Run(this.runSeed, makeStartingDeck(), getDict(), this.bus, false, tomeLevel, this.isDemo);
    this.bus.on('onRelicOwned', (payload) => {
      this.relicIdsOwned.push(payload.relicId);
    });
    this.bus.on('onScrollUsed', (payload) => {
      this.scrollIdsUsed.push(payload.scrollId);
    });
    this.bus.on('onRareLetterGained', (payload) => {
      this.rareLettersGained.push(payload.letter);
    });
    if (!savedRun && character) applyCharacterProfile(this.run, character);
    if (!savedRun && fixedChallenge) applyFixedChallenge(this.run, fixedChallenge);

    this.unsubBlind = this.bus.on('onBlind', () => {
      this.persistRunSave();
      this.showBlindOverlay();
    });
    this.unsubRunEnd = this.bus.on('onRunEnd', (payload) => {
      this.persistMeta(payload.won);
      this.clearRunSave();
      this.showRunEndOverlay(payload.won);
    });
    this.unsubScore = this.bus.on('onScore', (payload) => {
      this.wordsPlayed.push(payload.word);
      this.wordScores.push(payload.score);
      for (const letter of payload.word.toUpperCase()) {
        if (RARE_LETTER_IDS.has(letter)) this.rareLettersPlayed.push(letter);
      }
      this.persistRunSave(false);
    });

    this.bus.on('onRoundEnd', (payload) => {
      // 注意:不能在这里读 this.run.status 来判断——Run 自己的 onRoundEnd 订阅
      // (在 chooseBlind() 里注册,晚于本场景 create() 里的这个订阅)才是真正把
      // status 切到 'shop'/'lost' 的地方,而 EventBus 按注册顺序同步派发,
      // 此刻 Run 内部的 handleRoundEnd 还没跑,status 仍是旧值 'playing'。
      // 因此直接用 payload.won 判断:won → 进商店(下一帧 Run 已经是 'shop');
      // 落败则什么都不做——'lost' 情形由 onRunEnd 事件(Run 内部随后同步 emit)负责显示覆盖层。
      if (payload.won) {
        if (this.run.currentBoss) this.bossIdsDefeated.push(this.run.currentBoss.id);
        this.launchShop();
      }
    });

    this.bus.on('onShopEnter', () => this.persistRunSave());
    this.bus.on('onDraw', () => this.persistRunSave(false));
    this.bus.on('onDiscard', () => this.persistRunSave(false));
    this.bus.on('onWordCheck', () => this.persistRunSave(false));
    void this.setupNativeBackButton();

    // 首帧:Run 构造时已经 emit 过一次 onBlind(构造器里发的),这里补渲染。
    if (this.run.status === 'blind') {
      this.persistRunSave();
      this.showBlindOverlay();
    } else if (this.run.status === 'shop') {
      this.launchShop();
    }

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.unsubBlind?.();
      this.unsubRunEnd?.();
      this.unsubScore?.();
      void this.backButtonHandle?.remove();
      this.bus.clear();
    });
  }

  /**
   * 整局结束时把本局数据并入跨局 meta 并写回 storage(T19 收尾)。
   * readMeta() 为 null(从未有过 meta,或版本不符)时用 emptyMeta() 起步。
   */
  private persistMeta(won: boolean): void {
    const meta = readMeta() ?? emptyMeta();
    const beforeAchievementIds = new Set(unlockedAchievements(meta).map((achievement) => achievement.id));
    this.lastRunWordSummary = summarizeNewWords(this.wordsPlayed, meta.careerWords);
    let next = recordRun(meta, {
      wordsPlayed: this.wordsPlayed,
      wordScores: this.wordScores,
      won,
      tomeLevel: this.run.tomeLevel,
      label: this.challengeLabel,
      seed: this.runSeed,
    });
    if (this.dailyDateKey) {
      next = recordDailyResult(next, this.dailyDateKey, won, this.runSeed);
    }
    if (this.fixedChallengeId) {
      const bestScore = this.wordScores.reduce((best, score) => Math.max(best, score), 0);
      next = recordChallengeResult(next, this.fixedChallengeId, won, bestScore);
    }
    if (this.characterId) {
      const bestScore = this.wordScores.reduce((best, score) => Math.max(best, score), 0);
      next = recordCharacterResult(next, this.characterId, won, bestScore, this.run.tomeLevel);
    }
    next = this.recordBossProgress(next);
    next = this.recordRelicProgress(next);
    next = this.recordScrollProgress(next);
    next = this.recordRareLetterMetaProgress(next);
    this.newlyUnlockedAchievementTitles = unlockedAchievements(next)
      .filter((achievement) => !beforeAchievementIds.has(achievement.id))
      .map((achievement) => achievement.title);
    writeMeta(next);
  }

  private recordBossProgress(meta: MetaProgress): MetaProgress {
    let next = meta;
    const defeatsLeft = new Map<string, number>();
    for (const id of this.bossIdsDefeated) {
      defeatsLeft.set(id, (defeatsLeft.get(id) ?? 0) + 1);
    }
    for (const id of this.bossIdsEncountered) {
      const defeated = (defeatsLeft.get(id) ?? 0) > 0;
      if (defeated) defeatsLeft.set(id, (defeatsLeft.get(id) ?? 0) - 1);
      next = recordBossResult(next, id, defeated);
    }
    return next;
  }

  private recordRelicProgress(meta: MetaProgress): MetaProgress {
    let next = meta;
    for (const id of this.relicIdsOwned) {
      next = recordRelicOwned(next, id);
    }
    return next;
  }

  private recordScrollProgress(meta: MetaProgress): MetaProgress {
    let next = meta;
    for (const id of this.scrollIdsUsed) {
      next = recordScrollUsed(next, id);
    }
    return next;
  }

  private recordRareLetterMetaProgress(meta: MetaProgress): MetaProgress {
    let next = meta;
    for (const letter of this.rareLettersGained) {
      next = recordRareLetterProgress(next, letter, { gained: 1 });
    }
    for (const letter of this.rareLettersPlayed) {
      next = recordRareLetterProgress(next, letter, { played: 1 });
    }
    return next;
  }

  private persistRunSave(showToast = true): void {
    try {
      writeSave(this.run.serialize());
      if (showToast) this.showSaveToast();
    } catch {
      // localStorage 不可用时不阻塞游戏流程。
    }
  }

  private showSaveToast(): void {
    this.saveToastTimer?.remove();
    if (!this.saveToast) {
      this.saveToast = this.add
        .text(GAME_WIDTH / 2, 18, '已自动保存', {
          fontFamily: FONT_BODY,
          fontSize: '12px',
          color: '#d4af37',
          backgroundColor: 'rgba(26,20,32,0.82)',
          padding: { x: 10, y: 5 },
        })
        .setOrigin(0.5, 0)
        .setDepth(2000);
    }
    this.saveToast.setAlpha(1).setVisible(true);
    this.saveToastTimer = this.time.delayedCall(1400, () => {
      this.tweens.add({
        targets: this.saveToast,
        alpha: 0,
        duration: 300,
        onComplete: () => this.saveToast?.setVisible(false),
      });
    });
  }

  private clearRunSave(): void {
    try {
      clearSave();
    } catch {
      // localStorage 不可用时不阻塞结算。
    }
  }

  // ---------------------------------------------------------------------
  // 背景美术(bailian-cli 生成,docs/credits.md)
  // ---------------------------------------------------------------------

  /**
   * 画一张铺满画布的魔女书房背景,压暗 + 半透明,不抢前景文字/牌面的注意力。
   * RunScene 常驻不销毁,只在 create() 里画一次;深度 -100/-99 保证它永远在其它内容之下——
   * HandScene/ShopScene 是独立场景叠加渲染,自身没有不透明的整屏背景矩形,
   * 所以这层背景能透过它们的空白处显现出来。
   */
  private renderBackdrop(): void {
    const tex = this.textures.get('bg-study');
    if (!tex || tex.key === '__MISSING') return; // 图片没加载成功就静默跳过,不影响正常玩法

    const src = tex.getSourceImage() as HTMLImageElement | HTMLCanvasElement;
    const srcW = 'width' in src ? src.width : GAME_WIDTH;
    const srcH = 'height' in src ? src.height : GAME_HEIGHT;
    const coverScale = Math.max(GAME_WIDTH / srcW, GAME_HEIGHT / srcH);

    this.add
      .image(GAME_WIDTH / 2, GAME_HEIGHT / 2, 'bg-study')
      .setScale(coverScale)
      .setAlpha(this.settings.reducedMotion ? 0.18 : 0.4)
      .setDepth(-100);
    // 暗化叠层:保证 HUD 数字/按钮文字在任何背景亮度区域都读得清楚。
    this.add.rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, COLORS.bg, this.settings.reducedMotion ? 0.75 : 0.55).setDepth(-99);
  }

  // ---------------------------------------------------------------------
  // 盲注三选一覆盖层
  // ---------------------------------------------------------------------

  private showBlindOverlay(): void {
    // 盲注是全屏独占步骤:先停掉任何仍在运行的子场景(上一关的 Hand / 商店),
    // 否则它们会残留在盲注覆盖层背后透出来。停一个未运行的场景是安全 no-op。
    this.scene.stop('Hand');
    this.scene.stop('Shop');
    this.clearBlindOverlay();
    this.clearEndOverlay();

    const cx = GAME_WIDTH / 2;
    const cy = GAME_HEIGHT / 2;
    const level = this.run.currentLevel;

    const dim = this.add.rectangle(cx, cy, GAME_WIDTH, GAME_HEIGHT, COLORS.bg, 0.92);
    const title = this.add
      .text(cx, cy - 180, `第 ${level.idx + 1} 关 · ${level.name}`, {
        fontFamily: FONT_TITLE,
        fontSize: '22px',
        color: '#e8d5a3',
      })
      .setOrigin(0.5);
    const moneyText = this.add
      .text(cx, cy - 148, `金钱 $${this.run.money} · ${this.challengeLabel}`, {
        fontFamily: FONT_BODY,
        fontSize: '14px',
        color: '#9b7fb0',
      })
      .setOrigin(0.5);

    const children: Phaser.GameObjects.GameObject[] = [dim, title, moneyText];
    const upcomingBoss = this.run.upcomingBossRule;
    if (upcomingBoss) {
      const strip = renderDialogueStrip(this, 18, cy - 136, GAME_WIDTH - 36, bossIntroLine(level.idx, upcomingBoss));
      const rule = this.add
        .text(cx, cy - 48, `${upcomingBoss.nameZh} / ${upcomingBoss.name}\n${upcomingBoss.example}`, {
          fontFamily: FONT_BODY,
          fontSize: '11px',
          color: '#e05a5a',
          align: 'center',
          wordWrap: { width: GAME_WIDTH - 48 },
          lineSpacing: 2,
        })
        .setOrigin(0.5);
      children.push(strip, rule);
    }

    this.run.blindOptions.forEach((option, i) => {
      const y = (upcomingBoss ? cy + 18 : cy - 60) + i * 90;
      const target = this.targetForBlind(option);
      const label = this.labelForBlind(option, target);
      const btn = this.makeBigButton(cx, y, label, () => {
        this.pendingTargetScore = target;
        this.run.chooseBlind(option.kind as BlindKind);
        this.afterBlindChoice();
      });
      children.push(btn);
    });

    const routeY = (upcomingBoss ? cy + 100 : cy + 44) + this.run.blindOptions.length * 90;
    const routeBtn = this.makeBigButton(cx, routeY, '路线', () => {
      this.openRoute();
    });
    children.push(routeBtn);

    const settingsBtn = this.makeBigButton(cx, routeY + 70, '设置', () => {
      this.openSettings();
    });
    children.push(settingsBtn);

    this.blindOverlay = this.add.container(0, 0, children);
  }

  /** chooseBlind 是同步状态转移;点击后立即检查 run.status 决定切场景还是重新显示(skip)。 */
  private afterBlindChoice(): void {
    if (this.run.status === 'playing') {
      if (this.run.currentBoss) this.bossIdsEncountered.push(this.run.currentBoss.id);
      this.clearBlindOverlay();
      this.launchHand();
    } else if (this.run.status === 'blind') {
      // skip:Run 已内部前进到下一关的 blind,重新显示三选一。
      this.showBlindOverlay();
    }
    // status 可能已是 'won'(skip 到最后一关之后?实际上 skip 也走 advanceToNextLevelOrWin,
    // 若这是最后一关会直接进 won)——onRunEnd 订阅会处理覆盖层,这里无需额外分支。
  }

  private targetForBlind(option: { targetMult: number }): number {
    return Math.round(this.run.currentLevel.baseTarget * option.targetMult * tomeTargetMult(this.run.tomeLevel));
  }

  private labelForBlind(option: { kind: BlindKind; targetMult: number; clearReward: number; skipReward: number }, target: number): string {
    switch (option.kind) {
      case 'risky':
        return `冒险 x${option.targetMult} · 目标 ${target}\n过关 +$${option.clearReward}`;
      case 'safe':
        return `稳妥 x${option.targetMult} · 目标 ${target}\n过关 +$${option.clearReward}`;
      case 'skip':
        return `跳过 立得+$${option.skipReward}`;
      default:
        return option.kind;
    }
  }

  private clearBlindOverlay(): void {
    this.blindOverlay?.destroy(true);
    this.blindOverlay = undefined;
  }

  // ---------------------------------------------------------------------
  // 子场景启动
  // ---------------------------------------------------------------------

  private launchHand(): void {
    this.scene.launch('Hand', {
      run: this.run,
      bus: this.bus,
      targetScore: this.pendingTargetScore,
      tutorial: this.tutorial,
      onTutorialChange: (s: TutorialState) => this.onTutorialChange(s),
      settings: this.settings,
      onOpenSettings: () => this.openSettings(),
    });
    this.scene.bringToTop('Hand');
  }

  private launchShop(): void {
    this.scene.stop('Hand');
    const shop = this.isDemo
      ? new Shop(this.run, makeRng(this.deriveShopSeed()), demoRelicPool())
      : new Shop(this.run, makeRng(this.deriveShopSeed()));
    this.scene.launch('Shop', {
      run: this.run,
      bus: this.bus,
      shop,
      tutorial: this.tutorial,
      onTutorialChange: (s: TutorialState) => this.onTutorialChange(s),
    });
    this.scene.bringToTop('Shop');
  }

  /**
   * 子场景(Hand/Shop)推进/关闭引导后回调此处,RunScene 统一持有最新 state,
   * 保证跨场景切换(Hand→Shop)时引导进度不丢;跑到 done 时写入 localStorage,今后不再启用。
   */
  private onTutorialChange(next: TutorialState): void {
    this.tutorial = next;
    if (next.step === 'done') {
      markTutorialSeen();
    }
  }

  private deriveShopSeed(): number {
    // 派生 seed:整局 seed 与当前关卡混合,保证同局可复现但不同关不同商店。
    return (this.runSeed ^ ((this.run.levelIndex + 1) * 0x2545f491)) >>> 0;
  }

  // ---------------------------------------------------------------------
  // 通关/落败覆盖层
  // ---------------------------------------------------------------------

  private showRunEndOverlay(won: boolean): void {
    this.scene.stop('Hand');
    this.scene.stop('Shop');
    this.clearBlindOverlay();
    this.clearEndOverlay();

    const cx = GAME_WIDTH / 2;
    const cy = GAME_HEIGHT / 2;
    const isDemoWin = won && this.isDemo;

    const dim = this.add.rectangle(cx, cy, GAME_WIDTH, GAME_HEIGHT, 0x000000, 0.85);
    const title = this.add
      .text(cx, cy - 40, isDemoWin ? 'Demo 通关!' : won ? '通关!' : '落败', {
        fontFamily: FONT_TITLE,
        fontSize: '40px',
        color: won ? '#4caf50' : '#e05a5a',
      })
      .setOrigin(0.5);
    const detail = this.add
      .text(
        cx,
        cy + 4,
        isDemoWin
          ? '试玩到此为止——完整版还有 5 关、30 个遗物等你解锁。'
          : won
            ? '你征服了整座图书馆。'
            : `倒在第 ${this.run.currentLevel.idx + 1} 关`,
        {
          fontFamily: FONT_BODY,
          fontSize: '15px',
          color: '#e8d5a3',
          align: 'center',
          wordWrap: { width: GAME_WIDTH - 80 },
        },
      )
      .setOrigin(0.5);
    const summary = this.add
      .text(cx, cy + 54, this.runSummaryText(), {
        fontFamily: FONT_BODY,
        fontSize: '13px',
        color: '#9b7fb0',
        align: 'center',
        wordWrap: { width: GAME_WIDTH - 80 },
      })
      .setOrigin(0.5);
    const achievementText = this.add
      .text(cx, cy + 90, this.newAchievementText(), {
        fontFamily: FONT_BODY,
        fontSize: '12px',
        color: '#d4af37',
        align: 'center',
        wordWrap: { width: GAME_WIDTH - 80 },
      })
      .setOrigin(0.5);

    const demoLimitText = this.add
      .text(cx, cy + 116, this.isDemo ? 'Demo 限制:前 3 关 · 精简遗物池 · 完整版进度另行开放' : '', {
        fontFamily: FONT_BODY,
        fontSize: '11px',
        color: '#d4af37',
        align: 'center',
        wordWrap: { width: GAME_WIDTH - 80 },
      })
      .setOrigin(0.5);

    const children: Phaser.GameObjects.GameObject[] = [dim, title, detail, summary, achievementText, demoLimitText];

    if (isDemoWin) {
      // 占位 CTA:不接真实商店/支付,只展示解锁完整版的引导按钮。
      const unlockBtn = this.makeBigButton(cx, cy + 90, '解锁完整版(即将上线)', () => {
        // 占位:无真实跳转目标,demo 阶段仅作视觉/文案验证。
      });
      children.push(unlockBtn);
    }

    const retryY = isDemoWin ? cy + 204 : cy + 138;
    const statsY = isDemoWin ? cy + 278 : cy + 212;
    const settingsY = isDemoWin ? cy + 352 : cy + 286;

    const retryBtn = this.makeBigButton(cx, retryY, '再来一局', () => {
      this.scene.restart();
    });
    const statsBtn = this.makeBigButton(cx, statsY, '统计', () => {
      this.openStats();
    });
    const settingsBtn = this.makeBigButton(cx, settingsY, '设置', () => {
      this.openSettings();
    });
    children.push(retryBtn, statsBtn, settingsBtn);

    this.endOverlay = this.add.container(0, 0, children);
  }

  private runSummaryText(): string {
    if (this.wordsPlayed.length === 0) return '本局没有成功打出单词。';
    let bestIdx = 0;
    for (let i = 1; i < this.wordScores.length; i++) {
      if ((this.wordScores[i] ?? 0) > (this.wordScores[bestIdx] ?? 0)) bestIdx = i;
    }
    const bestWord = this.wordsPlayed[bestIdx]?.toUpperCase() ?? '(暂无)';
    const bestScore = this.wordScores[bestIdx] ?? 0;
    const longest = [...this.wordsPlayed].sort((a, b) => b.length - a.length)[0]?.toUpperCase() ?? '(暂无)';
    return `出词 ${this.wordsPlayed.length} · 最高 ${bestWord} ${bestScore} · 最长 ${longest}`;
  }

  private newAchievementText(): string {
    if (this.newlyUnlockedAchievementTitles.length === 0) return '本局没有新成就。';
    return `新成就: ${this.newlyUnlockedAchievementTitles.slice(0, 3).join(' / ')}`;
  }

  /** 从通关/落败覆盖层打开 StatsScene(T19 收尾);meta 已在 onRunEnd 时写入,这里重读展示。 */
  private openStats(): void {
    const meta = readMeta() ?? emptyMeta();
    this.scene.launch('Stats', {
      meta,
      contextLines: [this.challengeLabel, `Seed ${this.runSeed}`],
      wordSummary: this.lastRunWordSummary,
      onBack: () => this.scene.bringToTop('Run'),
    });
    this.scene.bringToTop('Stats');
  }

  /**
   * 打开设置页(T24)。可从通关/落败覆盖层,也可从 HandScene 局内(见 launchHand 传入的
   * onOpenSettings)打开——两处共用同一份 this.settings,SettingsScene 改动后通过
   * onChange 回调把最新值写回这里,并热同步给 HandScene 的震动/低刺激状态。
   */
  private openSettings(): void {
    this.scene.launch('Settings', {
      settings: this.settings,
      feedbackText: this.buildFeedbackText(),
      onChange: (s: GameSettings) => {
        this.settings = s;
        this.syncSettingsToHand(s);
      },
      onBack: () => this.scene.bringToTop('Run'),
    });
    this.scene.bringToTop('Settings');
  }

  private openRoute(): void {
    this.scene.launch('Route', {
      run: this.run,
      onBack: () => this.scene.bringToTop('Run'),
    });
    this.scene.bringToTop('Route');
  }

  private async setupNativeBackButton(): Promise<void> {
    try {
      this.backButtonHandle?.remove();
      this.backButtonHandle = await App.addListener('backButton', () => {
        if (this.scene.isActive('Event')) {
          this.scene.stop('Event');
          this.scene.bringToTop('Shop');
          return;
        }
        if (this.scene.isActive('Route')) {
          this.scene.stop('Route');
          this.scene.bringToTop('Run');
          return;
        }
        if (this.scene.isActive('Settings')) {
          this.scene.stop('Settings');
          this.scene.bringToTop('Run');
          return;
        }
        if (this.scene.isActive('Stats')) {
          this.scene.stop('Stats');
          this.scene.bringToTop('Run');
          return;
        }
        if (this.scene.isActive('Shop')) {
          this.scene.bringToTop('Shop');
          return;
        }
        if (this.scene.isActive('Hand')) {
          this.scene.bringToTop('Hand');
        }
      });
    } catch {
      // Web/测试环境没有原生 backButton 时静默降级。
    }
  }

  private syncSettingsToHand(settings: GameSettings): void {
    const hand = this.scene.get('Hand') as Phaser.Scene & { updateSettings?: (s: GameSettings) => void };
    hand.updateSettings?.(settings);
  }

  private buildFeedbackText(): string {
    const ua = typeof navigator !== 'undefined' ? navigator.userAgent : 'unknown';
    const level = this.run ? this.run.levelIndex + 1 : '?';
    return [
      `Wordwitch ${APP_VERSION}`,
      `challenge=${this.challengeLabel}`,
      `seed=${this.runSeed}`,
      `level=${level}`,
      `status=${this.run?.status ?? 'unknown'}`,
      `demo=${this.isDemo ? '1' : '0'}`,
      `url=${typeof location !== 'undefined' ? location.href : 'unknown'}`,
      `ua=${ua}`,
    ].join('\n');
  }

  private clearEndOverlay(): void {
    this.endOverlay?.destroy(true);
    this.endOverlay = undefined;
  }

  // ---------------------------------------------------------------------
  // 通用大按钮
  // ---------------------------------------------------------------------

  private makeBigButton(x: number, y: number, label: string, onClick: () => void): Phaser.GameObjects.Container {
    const bg = this.add
      .rectangle(0, 0, 280, 64, COLORS.witch, 0.85)
      .setStrokeStyle(2, COLORS.parchment)
      .setInteractive({ useHandCursor: true });
    const text = this.add
      .text(0, 0, label, {
        fontFamily: FONT_TITLE,
        fontSize: '16px',
        color: '#e8d5a3',
        align: 'center',
        wordWrap: { width: 260 },
      })
      .setOrigin(0.5);
    const container = this.add.container(x, y, [bg, text]);
    bg.on('pointerdown', () => onClick());
    return container;
  }
}
