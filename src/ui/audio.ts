/**
 * 程序化 WebAudio 音效（T23，零素材）。仅用于连击音阶 beep：
 * 每 +1 连击档升半音（streakLevel 每级 +0.25 连击倍率，见 Round.streakLevel /
 * HUD 的 `连击 x${1 + 0.25*streakLevel}`；本文件的"档"直接取 streakLevel 整数值）。
 *
 * 无 AudioContext（不支持/被浏览器策略阻止/测试环境 jsdom 无该 API）时静默降级：
 * 所有方法内部 try/catch，绝不抛出、不阻塞调用方。
 */

const SEMITONE = Math.pow(2, 1 / 12);
const BASE_FREQ = 440; // A4，连击 0 档基准音

export class ComboBeeper {
  private ctx: AudioContext | undefined;
  private unavailable = false;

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
      gain.gain.setValueAtTime(0, now);
      gain.gain.linearRampToValueAtTime(0.18, now + 0.015);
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
