import { describe, it, expect, vi } from 'vitest';
import { makeEventBus } from '@engine/events';

describe('makeEventBus', () => {
  it('on/emit 传递类型化负载', () => {
    const bus = makeEventBus();
    const seen: number[] = [];
    bus.on('onScore', (p) => seen.push(p.score));
    bus.emit('onScore', { word: 'CAT', tiles: [], score: 5, streakLevel: 0, goldEarned: 0 });
    bus.emit('onScore', { word: 'DOG', tiles: [], score: 8, streakLevel: 1, goldEarned: 0 });
    expect(seen).toEqual([5, 8]);
  });

  it('多个订阅者都收到', () => {
    const bus = makeEventBus();
    const a = vi.fn();
    const b = vi.fn();
    bus.on('onDraw', a);
    bus.on('onDraw', b);
    bus.emit('onDraw', { tiles: [], remaining: 42 });
    expect(a).toHaveBeenCalledOnce();
    expect(b).toHaveBeenCalledOnce();
  });

  it('on 返回的取消函数能退订', () => {
    const bus = makeEventBus();
    const fn = vi.fn();
    const off = bus.on('onDiscard', fn);
    bus.emit('onDiscard', { tiles: [] });
    off();
    bus.emit('onDiscard', { tiles: [] });
    expect(fn).toHaveBeenCalledOnce();
  });

  it('off 显式退订', () => {
    const bus = makeEventBus();
    const fn = vi.fn();
    bus.on('onWordCheck', fn);
    bus.off('onWordCheck', fn);
    bus.emit('onWordCheck', { word: 'CAT', legal: true, previewScore: 5 });
    expect(fn).not.toHaveBeenCalled();
  });

  it('未订阅的事件 emit 不报错', () => {
    const bus = makeEventBus();
    expect(() => bus.emit('onShopEnter', { money: 10, level: 1 })).not.toThrow();
  });

  it('clear 清空所有订阅', () => {
    const bus = makeEventBus();
    const fn = vi.fn();
    bus.on('onRoundEnd', fn);
    bus.clear();
    bus.emit('onRoundEnd', { won: true, totalScore: 100, target: 80 });
    expect(fn).not.toHaveBeenCalled();
  });

  it('处理器内部退订自身不影响本次派发', () => {
    const bus = makeEventBus();
    const order: string[] = [];
    const off = bus.on('onScore', () => {
      order.push('a');
      off(); // 派发途中退订
    });
    bus.on('onScore', () => order.push('b'));
    bus.emit('onScore', { word: 'X', tiles: [], score: 1, streakLevel: 0, goldEarned: 0 });
    expect(order).toEqual(['a', 'b']);
    // 第二次派发 a 已退订
    order.length = 0;
    bus.emit('onScore', { word: 'X', tiles: [], score: 1, streakLevel: 0, goldEarned: 0 });
    expect(order).toEqual(['b']);
  });
});
