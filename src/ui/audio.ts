/**
 * 程序化 WebAudio 音效（T23，零素材）。仅用于连击音阶 beep：
 * 每 +1 连击档升半音（streakLevel 每级 +0.25 连击倍率，见 Round.streakLevel /
 * HUD 的 `连击 x${1 + 0.25*streakLevel}`；本文件的"档"直接取 streakLevel 整数值）。
 *
 * 无 AudioContext（不支持/被浏览器策略阻止/测试环境 jsdom 无该 API）时静默降级：
 * 所有方法内部 try/catch，绝不抛出、不阻塞调用方。
 *
 * T24：接入设置页。setEnabled(sfxOn)/setVolume(volume) 由 RunScene 在启动时（读一次
 * 已持久化的设置）与 SettingsScene 改动时（实时）调用同步到本单例，playCombo 据此
 * 决定是否发声 / 用多大增益。本文件不 import src/engine/settings 的类型，只接收裸
 * boolean/number，避免与设置数据结构强耦合。
 */

const SEMITONE = Math.pow(2, 1 / 12);
const BASE_FREQ = 440; // A4，连击 0 档基准音

export class ComboBeeper {
  private ctx: AudioContext | undefined;
  private unavailable = false;

  // T24:全局音效开关 + 音量,由 SettingsScene/RunScene 在设置变更时调用 setEnabled/setVolume
  // 同步;默认开启、满音量,与 defaultSettings() 保持一致但本文件不 import engine/settings
  // 具体类型(避免 audio.ts 与设置结构强耦合),只接收裸的 boolean/number。
  private enabled = true;
  private volume = 0.8;

  /** 音效总开关(对应 GameSettings.sfxOn)。关闭后 playCombo 直接不发声。 */
  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
  }

  /** 音量(对应 GameSettings.volume,调用方负责钳制到 0..1;此处仍兜底钳制一次）。 */
  setVolume(volume: number): void {
    this.volume = Math.min(1, Math.max(0, volume));
  }

  private getContext(): AudioContext | undefined {
    if (this.unavailable) return undefined;
    if (this.ctx) return this.ctx;
    try {
      const Ctor = (globalThis as { AudioContext?: typeof AudioContext; webkitAudioContext?: typeof AudioContext }).AudioContext ??
        (globalThis as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) {
        this.unavailable = true;
        return undefined;
      }
      this.ctx = new Ctor();
      return this.ctx;
    } catch {
      this.unavailable = true;
      return undefined;
    }
  }

  /**
   * 播放连击音阶 beep：streakLevel 每 +1 档升半音，短促方波/正弦 envelope。
   * 任何失败（无 AudioContext、被挂起、resume 失败等）均静默吞掉。
   */
  playCombo(streakLevel: number): void {
    try {
      if (!this.enabled || this.volume <= 0) return;
      const ctx = this.getContext();
      if (!ctx) return;
      if (ctx.state === 'suspended') {
        // 部分浏览器要求用户手势后才能 resume；此处尽力而为，失败也不影响其它演出。
        void ctx.resume().catch(() => {});
      }

      const freq = BASE_FREQ * Math.pow(SEMITONE, Math.max(0, streakLevel));
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, ctx.currentTime);

      const now = ctx.currentTime;
      const duration = 0.18;
      const peakGain = 0.18 * this.volume;
      gain.gain.setValueAtTime(0, now);
      gain.gain.linearRampToValueAtTime(peakGain, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + duration + 0.02);
    } catch {
      // 静默降级:零音频资源时不影响任何交互。
    }
  }
}

/** 模块级单例，避免每次 onScore 都新建 AudioContext(浏览器对并发 context 数量有限制)。 */
export const comboBeeper = new ComboBeeper();

const BGM_SRC = './assets/audio/gymnopedie-no1.ogg';

export class BgmPlayer {
  private audio: HTMLAudioElement | undefined;
  private enabled = true;
  private volume = 0.8;
  private armed = false;

  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (!enabled) {
      this.audio?.pause();
      return;
    }
    this.tryPlay();
  }

  setVolume(volume: number): void {
    this.volume = Math.min(1, Math.max(0, volume));
    if (this.audio) this.audio.volume = this.musicVolume();
  }

  armAutoplay(): void {
    if (this.armed || typeof document === 'undefined') return;
    this.armed = true;
    const unlock = () => this.tryPlay();
    document.addEventListener('pointerdown', unlock, { once: true });
    document.addEventListener('keydown', unlock, { once: true });
  }

  private getAudio(): HTMLAudioElement | undefined {
    if (typeof Audio === 'undefined') return undefined;
    if (!this.audio) {
      this.audio = new Audio(BGM_SRC);
      this.audio.loop = true;
      this.audio.preload = 'auto';
      this.audio.volume = this.musicVolume();
    }
    return this.audio;
  }

  private musicVolume(): number {
    return this.volume * 0.35;
  }

  private tryPlay(): void {
    try {
      if (!this.enabled || this.volume <= 0) return;
      const audio = this.getAudio();
      if (!audio) return;
      void audio.play().catch(() => {});
    } catch {
      // 静默降级:浏览器自动播放策略或无音频环境不影响游戏。
    }
  }
}

export const bgmPlayer = new BgmPlayer();
