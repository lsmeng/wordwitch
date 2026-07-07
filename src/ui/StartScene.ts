import Phaser from 'phaser';
import { FIXED_CHALLENGES, CHARACTER_PROFILES, type FixedChallenge } from '../engine/campaign';
import { dailySeed, utcDateKey } from '../engine/challenge';
import { DEMO_MODE, isDemoRequested } from '../engine/demo';
import { defaultSettings } from '../engine/settings';
import { characterResult, challengeResult, dailyResult, dailyWinCount, emptyMeta, unlockedTomes } from '../engine/meta';
import type { MetaProgress } from '../engine/meta';
import { RELICS } from '../engine/relics/index';
import { SCROLLS } from '../engine/scroll';
import { hasSave, readMeta, readSave, readSettings } from '../save/storage';
import { APP_BUILD_LABEL, APP_VERSION, COLORS, FONT_BODY, FONT_TITLE, GAME_HEIGHT, GAME_WIDTH } from './constants';
import type { RunStartOptions } from './RunScene';

const PAGE_SIZE = 3;
const CHALLENGE_FILTERS = [
  { label: '全部', tag: '' },
  { label: 'Boss', tag: 'boss' },
  { label: '商店', tag: 'shop' },
  { label: '经济', tag: 'economy' },
  { label: '稀有', tag: 'rare-letters' },
  { label: '短词', tag: 'short-words' },
  { label: '长词', tag: 'long-words' },
] as const;
type StartMenuMode = 'home' | 'challenges';

export class StartScene extends Phaser.Scene {
  private selectedCharacterIndex = 0;
  private selectedTome = 0;
  private challengePage = 0;
  private challengeFilterIndex = 0;
  private menuMode: StartMenuMode = 'home';
  private root?: Phaser.GameObjects.Container;
  private detailOverlay?: Phaser.GameObjects.Container;

  constructor() {
    super('Start');
  }

  preload(): void {
    this.load.image('bg-study', './assets/art/menu-bg.png');
  }

  create(): void {
    this.render();
  }

  private render(): void {
    this.root?.destroy(true);
    this.detailOverlay?.destroy(true);
    this.detailOverlay = undefined;
    const children: Phaser.GameObjects.GameObject[] = [];
    const cx = GAME_WIDTH / 2;
    const settings = readSettings() ?? defaultSettings();

    const tex = this.textures.get('bg-study');
    if (tex && tex.key !== '__MISSING') {
      const src = tex.getSourceImage() as HTMLImageElement | HTMLCanvasElement;
      const coverScale = Math.max(GAME_WIDTH / src.width, GAME_HEIGHT / src.height);
      children.push(this.add.image(cx, GAME_HEIGHT / 2, 'bg-study').setScale(coverScale).setAlpha(settings.reducedMotion ? 0.2 : 0.42));
    }
    children.push(this.add.rectangle(cx, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, COLORS.bg, settings.reducedMotion ? 0.76 : 0.58));

    children.push(
      this.add
        .text(cx, 70, '字灵', {
          fontFamily: FONT_TITLE,
          fontSize: '44px',
          color: '#e8d5a3',
        })
        .setOrigin(0.5),
      this.add
        .text(cx, 116, 'WORDWITCH', {
          fontFamily: FONT_TITLE,
          fontSize: '17px',
          color: '#9b7fb0',
        })
        .setOrigin(0.5),
    );
    if (DEMO_MODE || isDemoRequested()) {
      children.push(
        this.add
          .text(cx, 140, 'Demo 模式 · 前 3 关 · 精简遗物池', {
            fontFamily: FONT_BODY,
            fontSize: '12px',
            color: '#d4af37',
          })
          .setOrigin(0.5),
      );
    }

    const character = CHARACTER_PROFILES[this.selectedCharacterIndex] ?? CHARACTER_PROFILES[0];
    const meta = readMeta() ?? emptyMeta();
    const tomeCount = unlockedTomes(meta);
    const today = dailyResult(meta, utcDateKey(new Date()));
    const dailyLabel = today ? (today.won ? '每日 已通关' : `每日 已尝试${today.attempts}`) : '每日挑战';
    this.selectedTome = Math.min(this.selectedTome, tomeCount - 1);

    if (this.menuMode === 'challenges') {
      this.renderChallengeMenu(children, cx, meta, character.id, character.nameZh, this.selectedTome);
      this.root = this.add.container(0, 0, children);
      return;
    }

    children.push(
      this.makeButton(cx, 170, this.characterButtonLabel(character, meta), () => {
        this.selectedCharacterIndex = (this.selectedCharacterIndex + 1) % CHARACTER_PROFILES.length;
        this.render();
      }, 320, 66),
      this.makeButton(cx, 238, `难度 ${this.tomeLabel(this.selectedTome)}`, () => {
        this.selectedTome = (this.selectedTome + 1) % tomeCount;
        this.render();
      }, 170, 44, tomeCount <= 1),
      this.makeButton(312, 238, '说明', () => this.showTomeDetail(), 72, 44),
      this.makeButton(112, 292, '新局', () => this.startRun({ forceNew: true, characterId: character.id, tomeLevel: this.selectedTome }), 132, 50),
      this.makeButton(278, 292, dailyLabel, () => this.showDailyDetail(character.id, this.selectedTome), 132, 50),
    );

    if (hasSave()) {
      const saved = readSave();
      children.push(
        this.makeButton(70, 350, '图鉴', () => this.openCollection(), 96, 46),
        this.makeButton(195, 350, '统计', () => this.openStats(), 96, 46),
        this.makeButton(320, 350, '设置', () => this.openSettings(), 96, 46),
        this.makeButton(cx, 410, this.saveButtonLabel(saved), () => this.startRun({}), 220, 52),
      );
    } else {
      children.push(
        this.makeButton(70, 350, '图鉴', () => this.openCollection(), 96, 46),
        this.makeButton(195, 350, '统计', () => this.openStats(), 96, 46),
        this.makeButton(320, 350, '设置', () => this.openSettings(), 96, 46),
      );
    }

    const challengeButtonY = hasSave() ? 492 : 416;
    const completedChallenges = Object.values(meta.challengeResults ?? {}).filter((result) => result.won).length;
    children.push(
      this.makeButton(cx, challengeButtonY, `固定挑战\n已通关 ${completedChallenges}/${FIXED_CHALLENGES.length}`, () => {
        this.menuMode = 'challenges';
        this.render();
      }, 260, 58),
      this.add
        .text(cx, challengeButtonY + 50, '固定挑战使用当前角色/难度,有普通存档时开始前会先确认。', {
          fontFamily: FONT_BODY,
          fontSize: '12px',
          color: '#9b7fb0',
          align: 'center',
          wordWrap: { width: GAME_WIDTH - 72 },
        })
        .setOrigin(0.5),
    );

    this.root = this.add.container(0, 0, children);
  }

  private renderChallengeMenu(
    children: Phaser.GameObjects.GameObject[],
    cx: number,
    meta: MetaProgress,
    characterId: string,
    characterName: string,
    tomeLevel: number,
  ): void {
    const challengeTop = 162;
    children.push(
      this.makeButton(68, challengeTop - 30, '返回', () => {
        this.menuMode = 'home';
        this.render();
      }, 92, 42),
      this.add
        .text(cx, challengeTop - 30, '固定挑战', {
          fontFamily: FONT_TITLE,
          fontSize: '22px',
          color: '#e8d5a3',
        })
        .setOrigin(0.5),
      this.add
        .text(cx, challengeTop + 6, `角色 ${characterName} · ${this.tomeLabel(tomeLevel)}`, {
          fontFamily: FONT_BODY,
          fontSize: '12px',
          color: '#9b7fb0',
        })
        .setOrigin(0.5),
    );

    const filter = CHALLENGE_FILTERS[this.challengeFilterIndex] ?? CHALLENGE_FILTERS[0];
    children.push(
      this.makeButton(cx, challengeTop + 46, `筛选 ${filter.label}`, () => {
        this.challengeFilterIndex = (this.challengeFilterIndex + 1) % CHALLENGE_FILTERS.length;
        this.challengePage = 0;
        this.render();
      }, 150, 38),
    );

    const challenges = this.filteredChallenges();
    const maxPage = Math.max(0, Math.ceil(challenges.length / PAGE_SIZE) - 1);
    this.challengePage = Math.min(this.challengePage, maxPage);
    const start = this.challengePage * PAGE_SIZE;
    const pageItems = challenges.slice(start, start + PAGE_SIZE);
    pageItems.forEach((challenge, i) => {
      const result = challengeResult(meta, challenge.id);
      const status = result ? (result.won ? '已通关' : `已试${result.attempts}`) : '未挑战';
      children.push(
        this.makeButton(
          cx,
          challengeTop + 106 + i * 104,
          `${challenge.title} · ${status}\n${challenge.desc}`,
          () => this.showChallengeDetail(challenge, characterId, tomeLevel),
          320,
          82,
        ),
      );
    });

    if (pageItems.length === 0) {
      children.push(
        this.add
          .text(cx, challengeTop + 102, '这个筛选下还没有挑战。', {
            fontFamily: FONT_BODY,
            fontSize: '13px',
            color: '#9b7fb0',
          })
          .setOrigin(0.5),
      );
    }

    children.push(
      this.makeButton(112, 786, '上一页', () => {
        this.challengePage = Math.max(0, this.challengePage - 1);
        this.render();
      }, 110, 44, this.challengePage === 0),
      this.add
        .text(cx, 772, `${this.challengePage + 1}/${maxPage + 1}`, {
          fontFamily: FONT_BODY,
          fontSize: '13px',
          color: '#9b7fb0',
        })
        .setOrigin(0.5),
      this.makeButton(278, 786, '下一页', () => {
        this.challengePage = Math.min(maxPage, this.challengePage + 1);
        this.render();
      }, 110, 44, this.challengePage === maxPage),
    );
  }

  private startRun(options: RunStartOptions): void {
    if (options.forceNew && hasSave()) {
      this.showSaveOverwriteConfirm(options);
      return;
    }
    this.scene.start('Run', options);
  }

  private showSaveOverwriteConfirm(options: RunStartOptions): void {
    this.detailOverlay?.destroy(true);
    const cx = GAME_WIDTH / 2;
    const cy = GAME_HEIGHT / 2;
    const dim = this.add.rectangle(cx, cy, GAME_WIDTH, GAME_HEIGHT, 0x000000, 0.72).setInteractive();
    const panel = this.add.rectangle(cx, cy, GAME_WIDTH - 36, 260, COLORS.bg, 0.98).setStrokeStyle(2, COLORS.parchment);
    const title = this.add
      .text(cx, cy - 96, '覆盖当前存档?', {
        fontFamily: FONT_TITLE,
        fontSize: '22px',
        color: '#e8d5a3',
      })
      .setOrigin(0.5);
    const body = this.add
      .text(cx, cy - 54, '开始新局会覆盖当前普通存档。\n确认前仍可取消。', {
      fontFamily: FONT_BODY,
      fontSize: '14px',
      color: '#c9b8d8',
      align: 'center',
      wordWrap: { width: 284 },
      lineSpacing: 5,
    })
      .setOrigin(0.5, 0);
    const confirm = this.makeButton(cx - 82, cy + 82, '开始', () => {
      this.scene.start('Run', options);
    }, 130, 46);
    const cancel = this.makeButton(cx + 82, cy + 82, '取消', () => {
      this.detailOverlay?.destroy(true);
      this.detailOverlay = undefined;
    }, 130, 46);
    this.detailOverlay = this.add.container(0, 0, [dim, panel, title, body, confirm, cancel]).setDepth(1000);
  }

  private openCollection(): void {
    this.scene.launch('Collection', {
      onBack: () => this.scene.bringToTop('Start'),
    });
    this.scene.bringToTop('Collection');
  }

  private openStats(): void {
    this.scene.launch('Stats', {
      meta: readMeta() ?? emptyMeta(),
      contextLines: ['首页查看'],
      onBack: () => this.scene.bringToTop('Start'),
    });
    this.scene.bringToTop('Stats');
  }

  private openSettings(): void {
    this.scene.launch('Settings', {
      settings: readSettings() ?? defaultSettings(),
      feedbackText: this.buildFeedbackText(),
      onBack: () => this.scene.bringToTop('Start'),
    });
    this.scene.bringToTop('Settings');
  }

  private showChallengeDetail(challenge: FixedChallenge, characterId: string, tomeLevel: number): void {
    this.detailOverlay?.destroy(true);
    const cx = GAME_WIDTH / 2;
    const cy = GAME_HEIGHT / 2;
    const meta = readMeta() ?? emptyMeta();
    const result = challengeResult(meta, challenge.id);
    const history = result
      ? `${result.won ? '已通关' : '未通关'} · 尝试 ${result.attempts} · 最高词分 ${result.bestWordScore}`
      : '未挑战';
    const lines = [
      challenge.desc,
      `Seed ${challenge.seed} · 标签 ${challenge.ruleTags.join(', ')}`,
      `历史 ${history}`,
      this.modifierText(challenge),
    ];

    const dim = this.add.rectangle(cx, cy, GAME_WIDTH, GAME_HEIGHT, 0x000000, 0.72).setInteractive();
    const panel = this.add.rectangle(cx, cy, GAME_WIDTH - 36, 360, COLORS.bg, 0.98).setStrokeStyle(2, COLORS.parchment);
    const title = this.add
      .text(cx, cy - 154, challenge.title, {
        fontFamily: FONT_TITLE,
        fontSize: '22px',
        color: '#e8d5a3',
      })
      .setOrigin(0.5);
    const body = this.add.text(cx - 150, cy - 112, lines.join('\n\n'), {
      fontFamily: FONT_BODY,
      fontSize: '13px',
      color: '#c9b8d8',
      wordWrap: { width: 300 },
      lineSpacing: 3,
    });
    const start = this.makeButton(cx - 82, cy + 132, '开始', () => {
      this.startRun({ forceNew: true, challengeId: challenge.id, characterId, tomeLevel });
    }, 130, 46);
    const close = this.makeButton(cx + 82, cy + 132, '关闭', () => {
      this.detailOverlay?.destroy(true);
      this.detailOverlay = undefined;
    }, 130, 46);
    this.detailOverlay = this.add.container(0, 0, [dim, panel, title, body, start, close]).setDepth(1000);
  }

  private showDailyDetail(characterId: string, tomeLevel: number): void {
    this.detailOverlay?.destroy(true);
    const cx = GAME_WIDTH / 2;
    const cy = GAME_HEIGHT / 2;
    const meta = readMeta() ?? emptyMeta();
    const dateKey = utcDateKey(new Date());
    const result = dailyResult(meta, dateKey);
    const history = result
      ? `${result.won ? '今日已通关' : '今日未通关'} · 尝试 ${result.attempts}`
      : '今日未尝试';
    const lines = [
      `日期 ${dateKey}`,
      `Seed ${dailySeed(new Date())}`,
      history,
      `历史每日通关 ${dailyWinCount(meta)}`,
      `角色 ${characterId} · ${this.tomeLabel(tomeLevel)}`,
    ];

    const dim = this.add.rectangle(cx, cy, GAME_WIDTH, GAME_HEIGHT, 0x000000, 0.72).setInteractive();
    const panel = this.add.rectangle(cx, cy, GAME_WIDTH - 36, 320, COLORS.bg, 0.98).setStrokeStyle(2, COLORS.parchment);
    const title = this.add
      .text(cx, cy - 134, '每日挑战', {
        fontFamily: FONT_TITLE,
        fontSize: '22px',
        color: '#e8d5a3',
      })
      .setOrigin(0.5);
    const body = this.add.text(cx - 150, cy - 92, lines.join('\n\n'), {
      fontFamily: FONT_BODY,
      fontSize: '13px',
      color: '#c9b8d8',
      wordWrap: { width: 300 },
      lineSpacing: 3,
    });
    const start = this.makeButton(cx - 82, cy + 112, '开始', () => {
      this.startRun({ forceNew: true, daily: true, characterId, tomeLevel });
    }, 130, 46);
    const close = this.makeButton(cx + 82, cy + 112, '关闭', () => {
      this.detailOverlay?.destroy(true);
      this.detailOverlay = undefined;
    }, 130, 46);
    this.detailOverlay = this.add.container(0, 0, [dim, panel, title, body, start, close]).setDepth(1000);
  }

  private showTomeDetail(): void {
    this.detailOverlay?.destroy(true);
    const cx = GAME_WIDTH / 2;
    const cy = GAME_HEIGHT / 2;
    const lines = [
      'Tome I:基础目标分,商店原价。',
      'Tome II:目标分 ×1.35,商店原价。',
      'Tome III:目标分 ×1.70,商店遗物/附魔 +$2。',
      '通关当前最高 Tome 会解锁下一卷。',
    ];
    const dim = this.add.rectangle(cx, cy, GAME_WIDTH, GAME_HEIGHT, 0x000000, 0.72).setInteractive();
    const panel = this.add.rectangle(cx, cy, GAME_WIDTH - 36, 300, COLORS.bg, 0.98).setStrokeStyle(2, COLORS.parchment);
    const title = this.add
      .text(cx, cy - 124, 'Tome 难度', {
        fontFamily: FONT_TITLE,
        fontSize: '22px',
        color: '#e8d5a3',
      })
      .setOrigin(0.5);
    const body = this.add.text(cx - 150, cy - 82, lines.join('\n\n'), {
      fontFamily: FONT_BODY,
      fontSize: '14px',
      color: '#c9b8d8',
      wordWrap: { width: 300 },
      lineSpacing: 4,
    });
    const close = this.makeButton(cx, cy + 104, '关闭', () => {
      this.detailOverlay?.destroy(true);
      this.detailOverlay = undefined;
    }, 140, 46);
    this.detailOverlay = this.add.container(0, 0, [dim, panel, title, body, close]).setDepth(1000);
  }

  private modifierText(challenge: FixedChallenge): string {
    const modifiers = challenge.modifiers;
    if (!modifiers) return '起始变化:无';
    const parts: string[] = [];
    if (modifiers.money) parts.push(`金币 +$${modifiers.money}`);
    if (modifiers.relicIds?.length) {
      parts.push(`遗物 ${modifiers.relicIds.map((id) => RELICS[id]?.nameZh ?? id).join('/')}`);
    }
    if (modifiers.scrollIds?.length) {
      parts.push(`卷轴 ${modifiers.scrollIds.map((id) => SCROLLS[id]?.nameZh ?? id).join('/')}`);
    }
    if (modifiers.rareLetters?.length) parts.push(`稀有字母 ${modifiers.rareLetters.join('/')}`);
    return `起始变化:${parts.length > 0 ? parts.join(' · ') : '无'}`;
  }

  private buildFeedbackText(): string {
    const ua = typeof navigator !== 'undefined' ? navigator.userAgent : 'unknown';
    return [
      `Wordwitch ${APP_VERSION}`,
      `build=${APP_BUILD_LABEL}`,
      'context=start-menu',
      `url=${typeof location !== 'undefined' ? location.href : 'unknown'}`,
      `ua=${ua}`,
    ].join('\n');
  }

  private tomeLabel(tomeLevel: number): string {
    return ['Tome I', 'Tome II', 'Tome III'][tomeLevel] ?? `Tome ${tomeLevel + 1}`;
  }

  private characterButtonLabel(character: (typeof CHARACTER_PROFILES)[number], meta: MetaProgress): string {
    const relics = character.startingRelicIds.length > 0
      ? character.startingRelicIds.map((id) => RELICS[id]?.nameZh ?? id).join('/')
      : '无遗物';
    const scrolls = (character.startingScrollIds ?? []).length > 0
      ? (character.startingScrollIds ?? []).map((id) => SCROLLS[id]?.nameZh ?? id).join('/')
      : '无卷轴';
    const blind = character.preferredBlind === 'risky' ? '偏冒险' : '偏稳妥';
    const result = characterResult(meta, character.id);
    const status = result
      ? `通关 ${result.wins}/${result.attempts} · 最高词 ${result.bestWordScore} · ${this.tomeLabel(result.highestTomeCleared)}`
      : '未尝试';
    return `角色 ${character.nameZh} · $${character.startingMoney} · ${blind} · ${status}\n${relics} · ${scrolls}`;
  }

  private filteredChallenges(): readonly (typeof FIXED_CHALLENGES)[number][] {
    const filter = CHALLENGE_FILTERS[this.challengeFilterIndex] ?? CHALLENGE_FILTERS[0];
    if (!filter.tag) return FIXED_CHALLENGES;
    return FIXED_CHALLENGES.filter((challenge) => challenge.ruleTags.includes(filter.tag));
  }

  private saveButtonLabel(save: ReturnType<typeof readSave>): string {
    if (!save) return '继续存档';
    return `继续 第${save.levelIndex + 1}关 · $${save.money}\n${this.statusLabel(save.status)} · ${this.tomeLabel(save.tomeLevel ?? 0)}`;
  }

  private statusLabel(status: string): string {
    switch (status) {
      case 'blind':
        return '盲注';
      case 'playing':
        return '战斗';
      case 'shop':
        return '商店';
      case 'won':
        return '通关';
      case 'lost':
        return '落败';
      default:
        return status;
    }
  }

  private makeButton(
    x: number,
    y: number,
    label: string,
    onClick: () => void,
    w: number,
    h: number,
    disabled = false,
  ): Phaser.GameObjects.Container {
    const bg = this.add
      .rectangle(0, 0, w, h, disabled ? COLORS.illegalGray : COLORS.witch, disabled ? 0.45 : 0.86)
      .setStrokeStyle(2, disabled ? COLORS.illegalGray : COLORS.parchment);
    const text = this.add
      .text(0, 0, label, {
        fontFamily: FONT_BODY,
        fontSize: '14px',
        color: disabled ? '#9b7fb0' : '#e8d5a3',
        align: 'center',
        wordWrap: { width: w - 20 },
      })
      .setOrigin(0.5);
    const container = this.add.container(x, y, [bg, text]);
    if (!disabled) {
      bg.setInteractive({ useHandCursor: true });
      bg.on('pointerdown', () => onClick());
    }
    return container;
  }
}
