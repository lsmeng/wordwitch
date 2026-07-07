import Phaser from 'phaser';
import { META_VERSION, type MetaProgress } from '../engine/meta';
import { SAVE_VERSION, type SaveData } from '../engine/save';
import type { GameSettings } from '../engine/settings';
import { clampVolume, defaultSettings, normalizeSettings } from '../engine/settings';
import {
  clearMeta,
  clearSave,
  clearSettings,
  readMeta,
  readSave,
  readSettings,
  writeMeta,
  writeSave,
  writeSettings,
} from '../save/storage';
import { bgmPlayer, comboBeeper } from './audio';
import { APP_BUILD_LABEL, APP_VERSION, GAME_WIDTH, GAME_HEIGHT, COLORS, FONT_TITLE, FONT_BODY, MIN_TOUCH_SIZE } from './constants';

/**
 * 设置页(T24)。一屏开关列表:音效开/关、音乐开/关、音量 +/-、震动开/关、左手模式、低刺激模式,
 * 每次改动立即 writeSettings() 持久化 + 同步到 comboBeeper(音效相关项)。
 * 不持有跨场景状态——settings 由调用方(RunScene)读好后通过 scene data 传入,
 * onChange 回调把最新 settings 报告给调用方,便于 RunScene/HandScene 同步
 * leftHanded/vibrationOn(本场景不知道 HandScene 内部布局)。
 *
 * 从通关/落败覆盖层或盲注覆盖层用 scene.launch('Settings', { settings, onChange, onBack })
 * 打开,盖在 RunScene 之上;"返回"按钮调用 onBack()。
 */
export class SettingsScene extends Phaser.Scene {
  private settings!: GameSettings;
  private onChange?: (s: GameSettings) => void;
  private onBack?: () => void;
  private feedbackText = '';

  private volumeText!: Phaser.GameObjects.Text;
  private feedbackStatusText?: Phaser.GameObjects.Text;
  private pendingClear?: 'save' | 'meta' | 'all';

  constructor() {
    super('Settings');
  }

  create(data: { settings: GameSettings; feedbackText?: string; onChange?: (s: GameSettings) => void; onBack?: () => void }): void {
    this.settings = { ...data.settings };
    this.feedbackText = data.feedbackText ?? `Wordwitch ${APP_VERSION}`;
    this.onChange = data.onChange;
    this.onBack = data.onBack;
    this.pendingClear = undefined;

    const cx = GAME_WIDTH / 2;

    this.add.rectangle(cx, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, COLORS.bg, 0.97);
    this.add
      .text(cx, 90, '设置', {
        fontFamily: FONT_TITLE,
        fontSize: '28px',
        color: '#e8d5a3',
      })
      .setOrigin(0.5);

    let y = 148;
    const rowGap = 62;

    this.buildToggleRow(cx, y, '音效', () => this.settings.sfxOn, () => this.toggleSfx());
    y += rowGap;

    this.buildToggleRow(cx, y, '音乐', () => this.settings.musicOn, () => this.toggleMusic());
    y += rowGap;

    y = this.buildVolumeRow(cx, y);
    y += rowGap;

    this.buildToggleRow(cx, y, '震动', () => this.settings.vibrationOn, () => this.toggleVibration());
    y += rowGap;

    this.buildToggleRow(cx, y, '左手模式', () => this.settings.leftHanded, () => this.toggleLeftHanded());
    y += rowGap;

    this.buildToggleRow(cx, y, '低刺激模式', () => this.settings.reducedMotion, () => this.toggleReducedMotion());
    y += rowGap;

    this.buildButton(cx, y - 16, '复制反馈信息', () => {
      void this.copyFeedbackInfo();
    });

    this.feedbackStatusText = this.add
      .text(cx, y + 20, `v${APP_VERSION} · build ${APP_BUILD_LABEL}`, {
        fontFamily: FONT_BODY,
        fontSize: '12px',
        color: '#9b7fb0',
        align: 'center',
        wordWrap: { width: GAME_WIDTH - 64 },
      })
      .setOrigin(0.5);

    this.add
      .text(cx, y + 40, 'BGM: Erik Satie, Gymnopedie No.1 · Musopen/Public Domain', {
        fontFamily: FONT_BODY,
        fontSize: '10px',
        color: '#9b7fb0',
        align: 'center',
        wordWrap: { width: GAME_WIDTH - 64 },
      })
      .setOrigin(0.5);

    this.buildButton(cx - 84, y + 62, '清存档', () => this.confirmClear('save'), 150, 42);
    this.buildButton(cx + 84, y + 62, '清统计', () => this.confirmClear('meta'), 150, 42);
    this.buildButton(cx - 84, y + 112, '导出数据', () => {
      void this.exportLocalData();
    }, 150, 42);
    this.buildButton(cx + 84, y + 112, '导入数据', () => {
      void this.importLocalData();
    }, 150, 42);
    this.buildButton(cx, y + 162, '清全部数据', () => this.confirmClear('all'), 200, 42);

    this.buildButton(cx, y + 214, '返回', () => {
      this.scene.stop('Settings');
      this.onBack?.();
    });
  }

  // ---------------------------------------------------------------------
  // 开关行:标题 + 状态文字按钮(点击切换),复用同一套小按钮样式。
  // ---------------------------------------------------------------------

  private buildToggleRow(
    cx: number,
    y: number,
    label: string,
    getOn: () => boolean,
    onToggle: () => void,
  ): Phaser.GameObjects.Container {
    const labelText = this.add
      .text(cx - (GAME_WIDTH - 64) / 2, y, label, {
        fontFamily: FONT_BODY,
        fontSize: '16px',
        color: '#d4af37',
      })
      .setOrigin(0, 0.5);

    const stateBtn = this.buildSmallButton(cx + (GAME_WIDTH - 64) / 2 - 60, y, getOn() ? '开' : '关', () => {
      onToggle();
      stateText.setText(getOn() ? '开' : '关');
    });
    // buildSmallButton 内部用的文字对象需要在切换后更新;取 container.list[1] 即可。
    const stateText = stateBtn.list[1] as Phaser.GameObjects.Text;

    return this.add.container(0, 0, [labelText, stateBtn]);
  }

  private toggleSfx(): void {
    this.settings = { ...this.settings, sfxOn: !this.settings.sfxOn };
    this.applyAndPersist();
  }

  private toggleMusic(): void {
    this.settings = { ...this.settings, musicOn: !this.settings.musicOn };
    this.applyAndPersist();
  }

  private toggleVibration(): void {
    this.settings = { ...this.settings, vibrationOn: !this.settings.vibrationOn };
    this.applyAndPersist();
  }

  private toggleLeftHanded(): void {
    this.settings = { ...this.settings, leftHanded: !this.settings.leftHanded };
    this.applyAndPersist();
  }

  private toggleReducedMotion(): void {
    this.settings = { ...this.settings, reducedMotion: !this.settings.reducedMotion };
    this.applyAndPersist();
  }

  // ---------------------------------------------------------------------
  // 音量行:-/+ 按钮,钳制 0..1,步进 0.1。
  // ---------------------------------------------------------------------

  private buildVolumeRow(cx: number, y: number): number {
    this.add
      .text(cx - (GAME_WIDTH - 64) / 2, y, '音量', {
        fontFamily: FONT_BODY,
        fontSize: '16px',
        color: '#d4af37',
      })
      .setOrigin(0, 0.5);

    this.volumeText = this.add
      .text(cx + 40, y, this.volumeLabel(), {
        fontFamily: FONT_BODY,
        fontSize: '16px',
        color: '#e8d5a3',
      })
      .setOrigin(0.5);

    this.buildSmallButton(cx + 100, y, '-', () => this.changeVolume(-0.1));
    this.buildSmallButton(cx + 140, y, '+', () => this.changeVolume(0.1));

    return y;
  }

  private volumeLabel(): string {
    return `${Math.round(this.settings.volume * 100)}%`;
  }

  private changeVolume(delta: number): void {
    this.settings = { ...this.settings, volume: clampVolume(this.settings.volume + delta) };
    this.volumeText.setText(this.volumeLabel());
    this.applyAndPersist();
  }

  // ---------------------------------------------------------------------
  // 持久化 + 生效:每次改动都立即 writeSettings + 同步 comboBeeper + 通知调用方。
  // ---------------------------------------------------------------------

  private applyAndPersist(): void {
    writeSettings(this.settings);
    comboBeeper.setEnabled(this.settings.sfxOn);
    comboBeeper.setVolume(this.settings.volume);
    bgmPlayer.setEnabled(this.settings.musicOn);
    bgmPlayer.setVolume(this.settings.volume);
    this.onChange?.(this.settings);
  }

  private async copyFeedbackInfo(): Promise<void> {
    try {
      await navigator.clipboard.writeText(this.feedbackText);
      this.feedbackStatusText?.setText('反馈信息已复制。');
      this.feedbackStatusText?.setColor('#4caf50');
    } catch {
      this.feedbackStatusText?.setText('当前环境不能自动复制,请截图设置页和报错画面。');
      this.feedbackStatusText?.setColor('#e05a5a');
    }
  }

  private async exportLocalData(): Promise<void> {
    const payload = {
      exportedAt: new Date().toISOString(),
      appVersion: APP_VERSION,
      build: APP_BUILD_LABEL,
      save: readSave(),
      meta: readMeta(),
      settings: readSettings(),
    };
    try {
      await navigator.clipboard.writeText(JSON.stringify(payload, null, 2));
      this.feedbackStatusText?.setText('本地数据 JSON 已复制。');
      this.feedbackStatusText?.setColor('#4caf50');
    } catch {
      this.feedbackStatusText?.setText('当前环境不能自动复制导出数据。');
      this.feedbackStatusText?.setColor('#e05a5a');
    }
  }

  private async importLocalData(): Promise<void> {
    try {
      const raw = await navigator.clipboard.readText();
      const parsed = JSON.parse(raw) as { save?: SaveData | null; meta?: MetaProgress | null; settings?: Partial<GameSettings> | null };
      if (parsed.save && parsed.save.version !== SAVE_VERSION) throw new Error('save version');
      if (parsed.meta && parsed.meta.version !== META_VERSION) throw new Error('meta version');
      const importedSettings = parsed.settings ? normalizeSettings(parsed.settings) : null;
      if (parsed.settings && !importedSettings) throw new Error('settings version');

      if (parsed.save) writeSave(parsed.save);
      if (parsed.meta) writeMeta(parsed.meta);
      if (importedSettings) {
        this.settings = importedSettings;
        this.applyAndPersist();
        this.volumeText.setText(this.volumeLabel());
      }
      this.feedbackStatusText?.setText('本地数据已导入。');
      this.feedbackStatusText?.setColor('#4caf50');
    } catch {
      this.feedbackStatusText?.setText('导入失败:JSON 无效或版本不匹配。');
      this.feedbackStatusText?.setColor('#e05a5a');
    }
  }

  private confirmClear(kind: 'save' | 'meta' | 'all'): void {
    if (this.pendingClear !== kind) {
      this.pendingClear = kind;
      const label = kind === 'save' ? '当前存档' : kind === 'meta' ? '统计/成就' : '全部本地数据';
      this.feedbackStatusText?.setText(`再点一次确认清除${label}。`);
      this.feedbackStatusText?.setColor('#e05a5a');
      return;
    }

    if (kind === 'save' || kind === 'all') clearSave();
    if (kind === 'meta' || kind === 'all') clearMeta();
    if (kind === 'all') {
      clearSettings();
      this.settings = defaultSettings();
      this.applyAndPersist();
      this.volumeText.setText(this.volumeLabel());
    }
    this.pendingClear = undefined;
    const done = kind === 'save' ? '当前存档已清除。' : kind === 'meta' ? '统计/成就已清除。' : '全部本地数据已清除。';
    this.feedbackStatusText?.setText(done);
    this.feedbackStatusText?.setColor('#4caf50');
  }

  // ---------------------------------------------------------------------
  // 通用小按钮(开关状态 / -+ 步进) + 大按钮(返回),复用 StatsScene 的风格。
  // ---------------------------------------------------------------------

  private buildSmallButton(x: number, y: number, label: string, onClick: () => void): Phaser.GameObjects.Container {
    const bg = this.add
      .rectangle(0, 0, 56, MIN_TOUCH_SIZE, COLORS.witch, 0.85)
      .setStrokeStyle(2, COLORS.parchment)
      .setInteractive({ useHandCursor: true });
    const text = this.add
      .text(0, 0, label, {
        fontFamily: FONT_TITLE,
        fontSize: '16px',
        color: '#e8d5a3',
      })
      .setOrigin(0.5);
    const container = this.add.container(x, y, [bg, text]);
    bg.on('pointerdown', () => onClick());
    return container;
  }

  private buildButton(
    x: number,
    y: number,
    label: string,
    onClick: () => void,
    w = 200,
    h = 48,
  ): Phaser.GameObjects.Container {
    const bg = this.add
      .rectangle(0, 0, w, h, COLORS.witch, 0.85)
      .setStrokeStyle(2, COLORS.parchment)
      .setInteractive({ useHandCursor: true });
    const text = this.add
      .text(0, 0, label, {
        fontFamily: FONT_TITLE,
        fontSize: '16px',
        color: '#e8d5a3',
      })
      .setOrigin(0.5);
    const container = this.add.container(x, y, [bg, text]);
    bg.on('pointerdown', () => onClick());
    return container;
  }
}
