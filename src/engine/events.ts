/**
 * 类型化事件总线(纯逻辑层)。引擎发事件,UI(src/ui/)订阅;UI 不得反向持有引擎内部状态。
 * 遗物钩子(docs/relics.md)也挂在这些事件上。
 */
import type { Tile } from './tiles';
import type { ScoreBreakdown } from './scoring';

/** 事件负载定义。新增事件在此登记类型,订阅/发布即获得类型检查。 */
export interface GameEvents {
  /** 打出一个词并完成计分后 */
  onScore: { word: string; tiles: Tile[]; score: number; streakLevel: number; goldEarned: number };
  /** 抽牌后 */
  onDraw: { tiles: Tile[]; remaining: number };
  /** 弃牌/换牌后 */
  onDiscard: { tiles: Tile[] };
  /** 实时合法性判定后(拼词槽变化时) */
  onWordCheck: { word: string; legal: boolean; previewScore: number; illegalReason?: string; breakdown?: ScoreBreakdown };
  /** 进入商店时 */
  onShopEnter: { money: number; level: number };
  /** 首次或再次获得一个遗物时 */
  onRelicOwned: { relicId: string };
  /** 成功使用一个卷轴时 */
  onScrollUsed: { scrollId: string };
  /** 获得一张稀有字母牌时 */
  onRareLetterGained: { letter: string };
  /** 关卡结束 */
  onRoundEnd: { won: boolean; totalScore: number; target: number };
  /** 进入盲注选择(三选一)时 */
  onBlind: { levelIndex: number; options: { kind: 'risky' | 'safe' | 'skip'; targetMult: number; clearReward: number; skipReward: number }[] };
  /** 整局结束(通关或落败)时 */
  onRunEnd: { won: boolean };
}

export type EventName = keyof GameEvents;
export type Handler<K extends EventName> = (payload: GameEvents[K]) => void;

export interface EventBus {
  on<K extends EventName>(event: K, handler: Handler<K>): () => void;
  off<K extends EventName>(event: K, handler: Handler<K>): void;
  emit<K extends EventName>(event: K, payload: GameEvents[K]): void;
  /** 清空所有订阅(场景切换/重开一局时用) */
  clear(): void;
}

export function makeEventBus(): EventBus {
  const handlers: { [K in EventName]?: Set<Handler<K>> } = {};

  return {
    on(event, handler) {
      let set = handlers[event] as Set<typeof handler> | undefined;
      if (!set) {
        set = new Set();
        handlers[event] = set as never;
      }
      set.add(handler);
      return () => set!.delete(handler);
    },
    off(event, handler) {
      handlers[event]?.delete(handler as never);
    },
    emit(event, payload) {
      const set = handlers[event];
      if (!set) return;
      // 复制一份再遍历,允许处理器内部增删订阅而不影响本次派发。
      for (const handler of [...set]) handler(payload);
    },
    clear() {
      for (const key of Object.keys(handlers) as EventName[]) delete handlers[key];
    },
  };
}
