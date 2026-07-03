import { describe, expect, it } from 'vitest';
import { advanceTutorial, startTutorial, stepText } from '../src/engine/tutorial';
import type { TutorialState, TutorialStep } from '../src/engine/tutorial';

describe('tutorial state machine', () => {
  it('startTutorial 初值为 spellWord + active', () => {
    expect(startTutorial()).toEqual({ step: 'spellWord', active: true });
  });

  it('spellWord + wordPlayed → redraw', () => {
    const s = advanceTutorial(startTutorial(), 'wordPlayed');
    expect(s).toEqual({ step: 'redraw', active: true });
  });

  it('redraw + redrawUsed → shop', () => {
    const s0: TutorialState = { step: 'redraw', active: true };
    const s = advanceTutorial(s0, 'redrawUsed');
    expect(s).toEqual({ step: 'shop', active: true });
  });

  it('redraw + shopEntered → shop（没换牌直接过关也算数）', () => {
    const s0: TutorialState = { step: 'redraw', active: true };
    const s = advanceTutorial(s0, 'shopEntered');
    expect(s).toEqual({ step: 'shop', active: true });
  });

  it('shop + shopEntered → 保持 shop（重复进店不推进）', () => {
    const s0: TutorialState = { step: 'shop', active: false };
    const s = advanceTutorial(s0, 'shopEntered');
    expect(s).toEqual({ step: 'shop', active: true });
  });

  it('shop + wordPlayed → done', () => {
    const s0: TutorialState = { step: 'shop', active: true };
    const s = advanceTutorial(s0, 'wordPlayed');
    expect(s).toEqual({ step: 'done', active: false });
  });

  it('完整路径：spellWord → redraw → shop → done', () => {
    let s = startTutorial();
    s = advanceTutorial(s, 'wordPlayed');
    expect(s.step).toBe('redraw');
    s = advanceTutorial(s, 'redrawUsed');
    expect(s.step).toBe('shop');
    s = advanceTutorial(s, 'shopEntered');
    expect(s.step).toBe('shop');
    s = advanceTutorial(s, 'wordPlayed');
    expect(s.step).toBe('done');
    expect(s.active).toBe(false);
  });

  it('没换牌直接过关路径：spellWord → redraw → (shopEntered) → shop', () => {
    let s = startTutorial();
    s = advanceTutorial(s, 'wordPlayed');
    expect(s.step).toBe('redraw');
    s = advanceTutorial(s, 'shopEntered');
    expect(s).toEqual({ step: 'shop', active: true });
  });

  it('dismiss 使 active=false 且 step 不丢（任意步骤）', () => {
    const steps: TutorialStep[] = ['spellWord', 'redraw', 'shop'];
    for (const step of steps) {
      const s0: TutorialState = { step, active: true };
      const s = advanceTutorial(s0, 'dismiss');
      expect(s).toEqual({ step, active: false });
    }
  });

  it('dismiss 后其它事件仍可继续推进（关闭浮层不阻断状态机）', () => {
    let s: TutorialState = { step: 'spellWord', active: true };
    s = advanceTutorial(s, 'dismiss');
    expect(s.active).toBe(false);
    s = advanceTutorial(s, 'wordPlayed');
    expect(s).toEqual({ step: 'redraw', active: true });
  });

  it('done 是吸收态：任何事件都不再改变', () => {
    const done: TutorialState = { step: 'done', active: false };
    const events: Array<'wordPlayed' | 'redrawUsed' | 'shopEntered' | 'dismiss'> = [
      'wordPlayed',
      'redrawUsed',
      'shopEntered',
      'dismiss',
    ];
    for (const ev of events) {
      expect(advanceTutorial(done, ev)).toEqual(done);
    }
  });

  it('advanceTutorial 不修改入参（纯函数）', () => {
    const s0: TutorialState = { step: 'spellWord', active: true };
    const snapshot = { ...s0 };
    advanceTutorial(s0, 'wordPlayed');
    expect(s0).toEqual(snapshot);
  });

  it('stepText 每一步都非空（done 除外，done 不再展示浮层）', () => {
    const steps: TutorialStep[] = ['spellWord', 'redraw', 'shop'];
    for (const step of steps) {
      expect(stepText(step).length).toBeGreaterThan(0);
    }
  });

  it('stepText(done) 返回空字符串（无提示可展示）', () => {
    expect(stepText('done')).toBe('');
  });
});
