import Phaser from 'phaser';
import type { Run } from '../engine/run';
import type { EventBus } from '../engine/events';
import { Shop, RELIC_PRICE, ENCHANT_PRICE, RARE_LETTER_PRICE } from '../engine/shop';
import type { EnchantId } from '../engine/enchants';
import type { Tile } from '../engine/tiles';
import { advanceTutorial, stepText } from '../engine/tutorial';
import type { TutorialState } from '../engine/tutorial';
import { SCROLLS } from '../engine/scroll';
import { makeRng } from '../engine/rng';
import { RELIC_SELL_VALUE, RELIC_SLOT_CAP, SCROLL_CAP } from '../engine/run';
import { GAME_WIDTH, GAME_HEIGHT, COLORS, FONT_TITLE, FONT_BODY } from './constants';
import type { Rarity } from '../engine/relics/types';
import { readSettings } from '../save/storage';
import { merchantLine, preloadPortraits } from './story';

/**
 * 卷轴商品价 [平衡占位](docs/phase6-ui.md T-UIA §4 取舍):目前引擎侧没有给玩家发放
 * 卷轴的途径(Shop 没有 buyScroll 方法),本任务在 UI 层直接加一个"买卷轴 $4"入口:
 * spend($4) 成功后从 SCROLLS 池随机挑一个 id 交给 run.addScroll。随机用场景私有 rng
 * (每次进商店按 run.levelIndex 派生种子,不用 Math.random()——与项目里其它 UI 派生
 * seed 的方式一致,即使 src/ui 层 ESLint 未强制)。addScroll 内部会在库存达
 * SCROLL_CAP 时返回 false——此时不显示购买按钮(而非扣钱后失败),避免"钱扣了但卷轴没拿到"。
 */
const SCROLL_SHOP_PRICE = 4;

/**
 * 商店场景(docs/shop.md 第五节唯一真源)。程序化绘制,零图片素材。
 * UI 只调用 Shop/Run 方法,不自行算价/改钱——按钮点击后统一 refresh() 重画,
 * 所有显示的数字(金钱/价格/是否已买)全部来自 shop.offering / run.money。
 *
 * 简化取舍(歧义就近取简):
 * - 附魔"选一张牌"简化为:选中附魔种类后,弹出手牌列表(取 run.round.hand),点其中一张即施加。
 *   不支持对抽牌堆里未在手的牌施加(原型阶段手牌已足够体现"真的影响计分")。
 * - scene data 的 `bus` 字段仅为与其它场景的 data 契约保持一致而声明,本场景不订阅事件——
 *   所有显示均由 refresh() 主动从 shop.offering / run.money 拉取,不依赖事件驱动。
 */
export class ShopScene extends Phaser.Scene {
  private run!: Run;
  private shop!: Shop;
  private scrollRng!: ReturnType<typeof makeRng>;

  private root!: Phaser.GameObjects.Container;
  private pendingEnchant?: EnchantId;
  private deckOverlay?: Phaser.GameObjects.Container;
  private sellOverlay?: Phaser.GameObjects.Container;
  private eventUsed = false;
  private eventResult = '';
  private scrollOfferId = '';
  private shopLog: string[] = [];

  // T21 新手引导:仅第一局(RunScene 用 localStorage 判定后传入非 undefined)展示。
  private tutorial?: TutorialState;
  private onTutorialChange?: (s: TutorialState) => void;
  private tutorialOverlay?: Phaser.GameObjects.Container;

  constructor() {
    super('Shop');
  }

  preload(): void {
    this.load.image('bg-shop', './assets/art/shop-bg.png');
    preloadPortraits(this);
  }

  create(data: {
    run: Run;
    bus?: EventBus;
    shop: Shop;
    tutorial?: TutorialState;
    onTutorialChange?: (s: TutorialState) => void;
  }): void {
    this.run = data.run;
    this.shop = data.shop;
    this.pendingEnchant = undefined;
    this.eventUsed = false;
    this.eventResult = '';
    this.shopLog = [];
    this.onTutorialChange = data.onTutorialChange;
    // 派生 seed:与 RunScene.deriveShopSeed 同族写法,levelIndex 混合一个不同常量避免
    // 与 Shop 自己的 offering rng 撞种子(仅用于本商店实例内挑随机卷轴,不影响其它随机性)。
    this.scrollRng = makeRng((this.run.levelIndex + 1) * 0x85ebca6b);
    this.scrollOfferId = this.rollScrollOfferId();

    // 进入商店 → shopEntered 事件推进引导(redraw 步骤会被直接带到 shop;
    // shop 步骤自身重复进店会保持 shop 并重新展示提示)。
    this.tutorial = data.tutorial ? advanceTutorial(data.tutorial, 'shopEntered') : undefined;
    if (this.tutorial) this.onTutorialChange?.(this.tutorial);

    this.root = this.add.container(0, 0);
    this.refresh();

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.pendingEnchant = undefined;
      this.tutorialOverlay = undefined;
      this.deckOverlay = undefined;
      this.sellOverlay = undefined;
    });
  }

  // ---------------------------------------------------------------------
  // 整页重绘(简单粗暴但保证与 Shop/Run 状态一致,不做增量 diff)
  // ---------------------------------------------------------------------

  private refresh(): void {
    this.root.removeAll(true);
    const cx = GAME_WIDTH / 2;
    let y = 36;
    this.renderBackdrop();

    // 标题 + 金钱
    this.addText(cx, y, '商店', { fontSize: '24px', color: '#e8d5a3', fontFamily: FONT_TITLE }, 0.5);
    y += 34;
    this.addText(cx, y, `金钱 $${this.run.money} · 遗物 ${this.run.owned.length}/${RELIC_SLOT_CAP}`, { fontSize: '16px', color: '#d4af37' }, 0.5);
    this.buildButton(GAME_WIDTH - 92, y - 6, '牌库', 76, 28, () => this.showDeckOverlay());
    this.renderShopLog(16, y + 24);
    this.renderMerchantCameo();
    y += 34;

    const offering = this.shop.offering;
    const relicPrice = this.priceWithTome(RELIC_PRICE);
    const enchantPrice = this.priceWithTome(ENCHANT_PRICE);

    // 遗物区
    const relicSlotsFull = this.run.owned.length >= RELIC_SLOT_CAP;
    this.addText(
      16,
      y,
      relicSlotsFull ? `遗物($${relicPrice}) · 槽位已满,可先卖出` : `遗物($${relicPrice})`,
      { fontSize: '14px', color: relicSlotsFull ? '#e05a5a' : '#9b7fb0' },
      0,
    );
    y += 22;
    if (offering.lockedRelicIds.length > 0) {
      const lockedNames = offering.lockedRelicIds
        .map((id) => offering.relics.find((relic) => relic.id === id)?.nameZh ?? id)
        .join('/');
      this.addText(16, y, `已锁定:${lockedNames} · 刷新会保留`, { fontSize: '11px', color: '#d4af37' }, 0);
      y += 18;
    }
    for (const relic of offering.relics) {
      this.buildRelicCard(16, y, relic);
      y += 82;
    }
    if (offering.relics.length === 0) {
      this.addText(16, y, '(本店遗物已售罄)', { fontSize: '12px', color: '#6b5b7a' }, 0);
      y += 24;
    }
    y += 8;

    // 附魔服务区
    this.addText(16, y, `附魔服务($${enchantPrice})`, { fontSize: '14px', color: '#9b7fb0' }, 0);
    y += 22;
    y = this.buildEnchantRow(16, y, offering.enchants);
    y += 8;

    // 附魔选牌面板(若正在选)
    if (this.pendingEnchant) {
      y = this.buildEnchantTilePicker(16, y, this.pendingEnchant);
      y += 8;
    }

    // 稀有字母区
    this.addText(16, y, `稀有字母($${RARE_LETTER_PRICE})`, { fontSize: '14px', color: '#9b7fb0' }, 0);
    y += 22;
    y = this.buildRareLetterRow(16, y, offering.rareLetters);
    y += 8;

    // 卷轴区(T16 收尾,取舍见文件顶部注释:随机 scroll id,买后直接 addScroll)
    y = this.buildScrollShopRow(16, y);
    y += 12;

    y = this.buildEventRow(16, y);
    y += 8;

    y = this.buildOwnedRelicRow(16, y);
    y += 8;

    // 刷新按钮
    const rerollBtn = this.buildButton(16, y, this.buyLabel('刷新', offering.rerollCost), 140, 36, () => {
      const cost = offering.rerollCost;
      if (this.shop.reroll()) {
        this.pushShopLog(`刷新商品 -$${cost}`);
        this.refresh();
      }
    });
    if (this.run.money < offering.rerollCost) this.dimContainer(rerollBtn);

    // 继续按钮
    this.buildButton(GAME_WIDTH - 16 - 140, y, '继续 →', 140, 36, () => {
      this.run.leaveShop();
    }, true);

    this.renderTutorialOverlay();
  }

  // ---------------------------------------------------------------------
  // T21 新手引导浮层:shop 步骤时画同款提示(半透明底 + 文字 + "知道了"关闭按钮)。
  // refresh() 每次整页重绘都会重新调用本方法,浮层始终叠在最上层。
  // ---------------------------------------------------------------------

  private renderTutorialOverlay(): void {
    this.tutorialOverlay?.destroy(true);
    this.tutorialOverlay = undefined;

    const t = this.tutorial;
    if (!t || !t.active || t.step !== 'shop') return;

    const cx = GAME_WIDTH / 2;
    const cy = 90;
    const w = GAME_WIDTH - 32;
    const h = 64;

    const bg = this.add.rectangle(cx, cy, w, h, 0x000000, 0.78).setStrokeStyle(2, COLORS.slotHighlight);
    const text = this.add
      .text(cx - w / 2 + 12, cy, stepText(t.step), {
        fontFamily: FONT_TITLE,
        fontSize: '13px',
        color: '#e8d5a3',
        wordWrap: { width: w - 100 },
      })
      .setOrigin(0, 0.5);

    // buildButton 内部已把按钮 container 加入 this.root——这里不再重复添加,
    // 只把 bg/text 归入一个新 container 便于统一 destroy,dismissBtn 单独持有。
    this.tutorialOverlay = this.add.container(0, 0, [bg, text]);

    this.buildButton(cx + w / 2 - 92, cy - 14, '知道了', 80, 28, () => {
      this.dismissTutorial();
    });
  }

  private renderBackdrop(): void {
    const tex = this.textures.get('bg-shop');
    if (tex && tex.key !== '__MISSING') {
      const reduced = readSettings()?.reducedMotion ?? false;
      const src = tex.getSourceImage() as HTMLImageElement | HTMLCanvasElement;
      const coverScale = Math.max(GAME_WIDTH / src.width, GAME_HEIGHT / src.height);
      const img = this.add.image(GAME_WIDTH / 2, GAME_HEIGHT / 2, 'bg-shop').setScale(coverScale).setAlpha(reduced ? 0.2 : 0.5);
      const dim = this.add.rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, COLORS.bg, reduced ? 0.72 : 0.5);
      this.root.add([img, dim]);
    }
  }

  private renderShopLog(x: number, y: number): void {
    const line = this.shopLog.length > 0 ? this.shopLog.join(' / ') : '最近操作:暂无';
    this.addText(x, y, `最近操作:${line.replace(/^最近操作:/, '')}`, {
      fontSize: '11px',
      color: '#9b7fb0',
      wordWrap: { width: GAME_WIDTH - 32 },
    }, 0);
  }

  private renderMerchantCameo(): void {
    const line = merchantLine(this.run.money, this.run.owned.length);
    const portrait = this.add.image(42, 62, line.portraitKey).setDisplaySize(48, 48).setAlpha(0.95);
    const bubble = this.add.rectangle(134, 94, 172, 30, COLORS.bg, 0.62).setStrokeStyle(1, COLORS.parchment, 0.55);
    const text = this.add
      .text(60, 84, line.body, {
        fontFamily: FONT_BODY,
        fontSize: '10px',
        color: '#c9b8d8',
        wordWrap: { width: 148 },
      })
      .setOrigin(0, 0);
    this.root.add([portrait, bubble, text]);
  }

  private pushShopLog(message: string): void {
    this.shopLog = [message, ...this.shopLog].slice(0, 3);
  }

  private dismissTutorial(): void {
    if (!this.tutorial) return;
    const next = advanceTutorial(this.tutorial, 'dismiss');
    this.tutorial = next;
    this.onTutorialChange?.(next);
    this.renderTutorialOverlay();
  }

  // ---------------------------------------------------------------------
  // 遗物卡:名 + 效果 + 价,点击购买,买后灰掉(从 offering 移除后天然不再显示;
  // 若购买失败——钱不够——保留原样不刷新提示,按钮仍可再点直到钱够或本身消失)。
  // ---------------------------------------------------------------------

  private buildRelicCard(
    x: number,
    y: number,
    relic: { id: string; name: string; nameZh: string; desc: string; rarity: Rarity },
  ): void {
    const w = GAME_WIDTH - 32;
    const h = 74;
    const g = this.add.graphics();
    g.fillStyle(COLORS.witch, 0.25);
    g.lineStyle(2, COLORS.parchment, 1);
    g.fillRoundedRect(x, y, w, h, 8);
    g.strokeRoundedRect(x, y, w, h, 8);
    this.root.add(g);

    this.addText(x + 10, y + 8, `${relic.nameZh} (${relic.name})`, {
      fontSize: '12px',
      color: '#e8d5a3',
      fontFamily: FONT_TITLE,
      wordWrap: { width: w - 188 },
    }, 0);
    this.addText(
      x + 10,
      y + 30,
      `${this.rarityLabel(relic.rarity)} · ${relic.desc}`,
      { fontSize: '11px', color: this.rarityColor(relic.rarity), wordWrap: { width: w - 188 } },
      0,
    );

    const price = this.priceWithTome(RELIC_PRICE);
    const slotsFull = this.run.owned.length >= RELIC_SLOT_CAP;
    const canAfford = this.run.money >= price && !slotsFull;
    const locked = this.shop.offering.lockedRelicIds.includes(relic.id);
    const lockBtn = this.buildButton(x + w - 160, y + 12, locked ? '解锁' : '锁定', 66, 28, () => {
      this.shop.toggleRelicLock(relic.id);
      this.pushShopLog(`${locked ? '解锁' : '锁定'}遗物 ${relic.nameZh}`);
      this.refresh();
    });
    if (locked) this.highlightContainer(lockBtn);
    const buyBtn = this.buildButton(x + w - 82, y + 34, slotsFull ? '槽满' : this.buyLabel('买', price), 70, 28, () => {
      if (this.shop.buyRelic(relic.id)) {
        this.pushShopLog(`买入遗物 ${relic.nameZh} -$${price}`);
        this.refresh();
      }
    });
    if (!canAfford) this.dimContainer(buyBtn);
  }

  // ---------------------------------------------------------------------
  // 附魔服务:一行按种类列出;点击进入"选一张牌"选择模式。
  // ---------------------------------------------------------------------

  private buildEnchantRow(x: number, y: number, enchants: EnchantId[]): number {
    let cx = x;
    const rowY = y;
    for (const id of enchants) {
      const label = this.enchantLabel(id);
      const w = 74;
      const active = this.pendingEnchant === id;
      const btn = this.buildButton(cx, rowY, label, w, 32, () => {
        this.pendingEnchant = active ? undefined : id;
        this.refresh();
      });
      if (this.run.money < this.priceWithTome(ENCHANT_PRICE)) this.dimContainer(btn);
      if (active) this.highlightContainer(btn);
      cx += w + 8;
    }
    return rowY + 40;
  }

  private enchantLabel(id: EnchantId): string {
    switch (id) {
      case 'copper':
        return '铜边';
      case 'silver':
        return '银边';
      case 'gold':
        return '金边';
      case 'doubler':
        return '双倍';
      case 'wild':
        return '百搭';
      default:
        return id;
    }
  }

  private rarityLabel(rarity: Rarity): string {
    if (rarity === 'rare') return '稀有';
    if (rarity === 'uncommon') return '进阶';
    return '常见';
  }

  private rarityColor(rarity: Rarity): string {
    if (rarity === 'rare') return '#d4af37';
    if (rarity === 'uncommon') return '#c9b8d8';
    return '#9b7fb0';
  }

  /** 简化:列出当前手牌(run.round.hand),点击其中一张即对其施加所选附魔并扣钱。 */
  private buildEnchantTilePicker(x: number, y: number, enchantId: EnchantId): number {
    const round = this.run.round;
    const hand: readonly Tile[] = round ? round.hand : [];

    this.addText(x, y, `选一张手牌施加「${this.enchantLabel(enchantId)}」:`, { fontSize: '12px', color: '#d4af37' }, 0);
    let ty = y + 20;

    if (hand.length === 0) {
      this.addText(x, ty, '(当前无手牌可选——需在本关内先出牌前使用)', { fontSize: '11px', color: '#6b5b7a', wordWrap: { width: GAME_WIDTH - 48 } }, 0);
      return ty + 24;
    }

    let cx = x;
    const rowW = GAME_WIDTH - 32;
    const tileW = 40;
    const gap = 6;
    let row = 0;
    hand.forEach((tile) => {
      if (cx + tileW > x + rowW) {
        cx = x;
        row += 1;
      }
      const tileY = ty + row * (tileW + gap);
      this.buildButton(cx, tileY, tile.letter, tileW, tileW, () => {
        if (this.shop.buyEnchant(enchantId, tile)) {
          this.pushShopLog(`附魔 ${tile.letter} ${this.enchantLabel(enchantId)} -$${this.priceWithTome(ENCHANT_PRICE)}`);
          this.pendingEnchant = undefined;
          this.refresh();
        }
      });
      cx += tileW + gap;
    });

    const rows = row + 1;
    return ty + rows * (tileW + gap);
  }

  // ---------------------------------------------------------------------
  // 稀有字母
  // ---------------------------------------------------------------------

  private buildRareLetterRow(x: number, y: number, letters: string[]): number {
    let cx = x;
    for (const letter of letters) {
      const w = 60;
      const btn = this.buildButton(cx, y, this.buyLabel(letter, RARE_LETTER_PRICE), w, 32, () => {
        if (this.shop.buyRareLetter(letter)) {
          this.pushShopLog(`买入稀有字母 ${letter} -$${RARE_LETTER_PRICE}`);
          this.refresh();
        }
      });
      if (this.run.money < RARE_LETTER_PRICE) this.dimContainer(btn);
      cx += w + 8;
    }
    return y + 40;
  }

  private buildOwnedRelicRow(x: number, y: number): number {
    this.addText(x, y, `持有遗物(卖出 +$${RELIC_SELL_VALUE})`, { fontSize: '14px', color: '#9b7fb0' }, 0);
    y += 22;

    if (this.run.owned.length === 0) {
      this.addText(x, y, '(暂无遗物)', { fontSize: '11px', color: '#6b5b7a' }, 0);
      return y + 24;
    }

    let cx = x;
    let row = 0;
    const btnW = 112;
    const gap = 6;
    const rowW = GAME_WIDTH - 32;
    for (const relic of this.run.owned) {
      if (cx + btnW > x + rowW) {
        cx = x;
        row += 1;
      }
      const yy = y + row * 38;
      this.buildButton(cx, yy, `卖 ${relic.nameZh}`, btnW, 32, () => {
        this.showSellRelicOverlay(relic);
      });
      cx += btnW + gap;
    }
    return y + (row + 1) * 38;
  }

  private showSellRelicOverlay(relic: { id: string; name: string; nameZh: string; desc: string; rarity: Rarity }): void {
    this.sellOverlay?.destroy(true);
    const cx = GAME_WIDTH / 2;
    const cy = GAME_HEIGHT / 2;
    const dim = this.add.rectangle(cx, cy, GAME_WIDTH, GAME_HEIGHT, COLORS.bg, 0.78).setInteractive();
    const panel = this.add.rectangle(cx, cy, GAME_WIDTH - 44, 260, COLORS.bg, 0.98).setStrokeStyle(2, COLORS.parchment);
    const title = this.add
      .text(cx, cy - 92, `卖出 ${relic.nameZh}`, {
        fontFamily: FONT_TITLE,
        fontSize: '22px',
        color: '#e8d5a3',
      })
      .setOrigin(0.5);
    const body = this.add.text(54, cy - 52, `${this.rarityLabel(relic.rarity)} · ${relic.name}\n${relic.desc}\n\n卖出后获得 $${RELIC_SELL_VALUE}。`, {
      fontFamily: FONT_BODY,
      fontSize: '13px',
      color: '#c9b8d8',
      wordWrap: { width: GAME_WIDTH - 108 },
      lineSpacing: 5,
    });
    const cancel = this.makeOverlayButton(cx - 78, cy + 90, '取消', 120, 38, () => {
      this.sellOverlay?.destroy(true);
      this.sellOverlay = undefined;
    });
    const confirm = this.makeOverlayButton(cx + 78, cy + 90, `卖出 +$${RELIC_SELL_VALUE}`, 120, 38, () => {
      if (this.run.sellRelic(relic.id)) {
        this.pushShopLog(`卖出遗物 ${relic.nameZh} +$${RELIC_SELL_VALUE}`);
      }
      this.sellOverlay?.destroy(true);
      this.sellOverlay = undefined;
      this.refresh();
    });
    dim.on('pointerdown', () => {
      this.sellOverlay?.destroy(true);
      this.sellOverlay = undefined;
    });
    this.sellOverlay = this.add.container(0, 0, [dim, panel, title, body, cancel, confirm]).setDepth(1000);
  }

  private makeOverlayButton(
    x: number,
    y: number,
    label: string,
    w: number,
    h: number,
    onClick: () => void,
  ): Phaser.GameObjects.Container {
    const bg = this.add
      .rectangle(0, 0, w, h, COLORS.witch, 0.9)
      .setStrokeStyle(2, COLORS.parchment)
      .setInteractive({ useHandCursor: true });
    const text = this.add
      .text(0, 0, label, {
        fontFamily: FONT_TITLE,
        fontSize: '13px',
        color: '#e8d5a3',
      })
      .setOrigin(0.5);
    bg.on('pointerdown', onClick);
    return this.add.container(x, y, [bg, text]);
  }

  // ---------------------------------------------------------------------
  // 卷轴购买(T16 收尾,取舍见文件顶部注释):库存未满时显示"买卷轴 $4"按钮,
  // 点击 spend(4) 成功 → 从 SCROLLS 随机挑一个 id → run.addScroll;满仓则显示提示文字。
  // ---------------------------------------------------------------------

  private buildScrollShopRow(x: number, y: number): number {
    this.addText(x, y, `卷轴($${SCROLL_SHOP_PRICE})`, { fontSize: '14px', color: '#9b7fb0' }, 0);
    y += 22;

    if (this.run.scrolls.length >= SCROLL_CAP) {
      this.addText(x, y, `(卷轴库存已满 ${this.run.scrolls.length}/${SCROLL_CAP})`, { fontSize: '11px', color: '#6b5b7a' }, 0);
      return y + 24;
    }

    const scroll = SCROLLS[this.scrollOfferId] ?? SCROLLS[Object.keys(SCROLLS)[0]];
    this.addText(x, y, `${scroll.nameZh} · ${scroll.desc}`, {
      fontSize: '11px',
      color: '#c9b8d8',
      wordWrap: { width: GAME_WIDTH - 48 },
    }, 0);
    y += 30;

    const canAfford = this.run.money >= SCROLL_SHOP_PRICE;
    const btn = this.buildButton(x, y, this.buyLabel('买卷轴', SCROLL_SHOP_PRICE), 176, 32, () => {
      if (!this.run.spend(SCROLL_SHOP_PRICE)) return;
      this.run.addScroll(this.scrollOfferId);
      this.pushShopLog(`买入卷轴 ${scroll.nameZh} -$${SCROLL_SHOP_PRICE}`);
      this.scrollOfferId = this.rollScrollOfferId();
      this.refresh();
    });
    if (!canAfford) this.dimContainer(btn);

    return y + 40;
  }

  private rollScrollOfferId(): string {
    return this.scrollRng.pick(Object.keys(SCROLLS));
  }

  private buildEventRow(x: number, y: number): number {
    this.addText(x, y, '路线事件', { fontSize: '14px', color: '#9b7fb0' }, 0);
    y += 22;

    if (this.eventUsed) {
      this.addText(x, y, this.eventResult ? `本店事件:${this.eventResult}` : '(本店事件已处理)', {
        fontSize: '11px',
        color: this.eventResult ? '#d4af37' : '#6b5b7a',
        wordWrap: { width: GAME_WIDTH - 32 },
      }, 0);
      return y + 24;
    }

    this.buildButton(x, y, '调查事件', 140, 32, () => {
      this.eventUsed = true;
      this.scene.launch('Event', {
        run: this.run,
        seed: (this.run.levelIndex + 1) * 0x27d4eb2d,
        onDone: (result: string) => {
          this.eventResult = result;
          this.pushShopLog(`事件 ${result}`);
          this.scene.bringToTop('Shop');
          this.refresh();
        },
      });
      this.scene.bringToTop('Event');
      this.refresh();
    });
    return y + 40;
  }

  // ---------------------------------------------------------------------
  // 牌库查看器:商店内模态,帮助玩家决定买附魔/稀有字母/遗物。
  // ---------------------------------------------------------------------

  private showDeckOverlay(): void {
    this.deckOverlay?.destroy(true);

    const cx = GAME_WIDTH / 2;
    const cy = 420;
    const w = GAME_WIDTH - 32;
    const h = 560;
    const tiles = this.run.deckTiles;
    const letterCounts = this.countLetters(tiles);
    const enchantCounts = this.countEnchants(tiles);

    const bg = this.add.rectangle(cx, cy, GAME_WIDTH, GAME_HEIGHT, COLORS.bg, 0.88).setInteractive();
    const panel = this.add.rectangle(cx, cy, w, h, COLORS.bg, 0.98).setStrokeStyle(2, COLORS.parchment);
    const title = this.add
      .text(cx, cy - h / 2 + 18, `牌库 ${tiles.length} 张`, {
        fontFamily: FONT_TITLE,
        fontSize: '20px',
        color: '#e8d5a3',
      })
      .setOrigin(0.5, 0);

    const lines = [
      `遗物 ${this.run.owned.length} · 卷轴 ${this.run.scrolls.length}/${SCROLL_CAP}`,
      this.deckQualitySummary(tiles, enchantCounts),
      this.deckCompositionSummary(tiles),
      this.deckBuildAdvice(tiles),
      this.lowestValueCandidates(tiles),
      `附魔 铜 ${enchantCounts.copper} · 银 ${enchantCounts.silver} · 金 ${enchantCounts.gold} · 双倍 ${enchantCounts.doubler} · 百搭 ${enchantCounts.wild}`,
      '',
      this.formatLetterCounts(letterCounts),
    ];

    const body = this.add.text(cx - w / 2 + 18, cy - h / 2 + 62, lines.join('\n'), {
      fontFamily: FONT_BODY,
      fontSize: '13px',
      color: '#c9b8d8',
      lineSpacing: 8,
      wordWrap: { width: w - 36 },
    });

    const close = this.buildButton(cx - 60, cy + h / 2 - 48, '关闭', 120, 34, () => {
      this.deckOverlay?.destroy(true);
      this.deckOverlay = undefined;
    }, true);
    this.root.remove(close);

    this.deckOverlay = this.add.container(0, 0, [bg, panel, title, body, close]);
    this.deckOverlay.setDepth(1000);
  }

  private countLetters(tiles: readonly Tile[]): Map<string, number> {
    const counts = new Map<string, number>();
    for (const tile of tiles) {
      counts.set(tile.letter, (counts.get(tile.letter) ?? 0) + 1);
    }
    return counts;
  }

  private countEnchants(tiles: readonly Tile[]): Record<EnchantId, number> {
    const counts: Record<EnchantId, number> = { copper: 0, silver: 0, gold: 0, doubler: 0, wild: 0 };
    for (const tile of tiles) {
      for (const enchant of tile.enchants) {
        if (enchant in counts) counts[enchant as EnchantId] += 1;
      }
    }
    return counts;
  }

  private formatLetterCounts(counts: Map<string, number>): string {
    const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
    const groups: string[] = [];
    for (let i = 0; i < letters.length; i += 7) {
      groups.push(
        letters
          .slice(i, i + 7)
          .map((letter) => `${letter}:${counts.get(letter) ?? 0}`)
          .join('  '),
      );
    }
    return groups.join('\n');
  }

  private deckQualitySummary(tiles: readonly Tile[], enchantCounts: Record<EnchantId, number>): string {
    if (tiles.length === 0) return '牌库为空';
    const totalScore = tiles.reduce((sum, tile) => sum + tile.baseScore + tile.bonusScore, 0);
    const average = totalScore / tiles.length;
    const rareCount = tiles.filter((tile) => ['Q', 'Z', 'X', 'J'].includes(tile.letter)).length;
    const bestTiles = [...tiles]
      .sort((a, b) => (b.baseScore + b.bonusScore) - (a.baseScore + a.bonusScore))
      .slice(0, 3)
      .map((tile) => `${tile.letter}${tile.bonusScore > 0 ? `+${tile.bonusScore}` : ''}`)
      .join(' ');
    return `均分 ${average.toFixed(1)} · 高分 ${bestTiles} · 稀有 ${rareCount} · Wild ${enchantCounts.wild}`;
  }

  private lowestValueCandidates(tiles: readonly Tile[]): string {
    if (tiles.length === 0) return '移除候选:无';
    const candidates = [...tiles]
      .sort((a, b) => (a.baseScore + a.bonusScore) - (b.baseScore + b.bonusScore))
      .slice(0, 5)
      .map((tile) => `${tile.letter}${tile.bonusScore > 0 ? `+${tile.bonusScore}` : ''}:${tile.baseScore + tile.bonusScore}`)
      .join(' ');
    return `移除候选 ${candidates}`;
  }

  private deckCompositionSummary(tiles: readonly Tile[]): string {
    if (tiles.length === 0) return '构成 元音 0% · 辅音 0% · 稀有 0%';
    const vowels = new Set(['A', 'E', 'I', 'O', 'U']);
    const rare = new Set(['Q', 'Z', 'X', 'J']);
    const vowelCount = tiles.filter((tile) => vowels.has(tile.letter)).length;
    const rareCount = tiles.filter((tile) => rare.has(tile.letter)).length;
    const consonantCount = tiles.length - vowelCount;
    const pct = (n: number) => `${Math.round((n / tiles.length) * 100)}%`;
    return `构成 元音 ${vowelCount}/${tiles.length}(${pct(vowelCount)}) · 辅音 ${consonantCount}/${tiles.length}(${pct(consonantCount)}) · 稀有 ${rareCount}/${tiles.length}(${pct(rareCount)})`;
  }

  private deckBuildAdvice(tiles: readonly Tile[]): string {
    const relicIds = new Set(this.run.owned.map((relic) => relic.id));
    const rareCount = tiles.filter((tile) => ['Q', 'Z', 'X', 'J'].includes(tile.letter)).length;
    const vowels = tiles.filter((tile) => ['A', 'E', 'I', 'O', 'U'].includes(tile.letter)).length;
    if (relicIds.has('long-tail')) return '建议 围绕长词构筑,优先保留元音与常见连接字母。';
    if (relicIds.has('tiny-titan')) return '建议 短词遗物已成型,优先买高分字母和便宜附魔。';
    if (relicIds.has('vowel-crown')) return '建议 元音收益较高,删牌时别过度削掉 A/E/I/O/U。';
    if (rareCount > 0) return '建议 稀有字母已入库,留意卷轴和换牌去寻找 Q/Z/X/J。';
    if (tiles.length > 0 && vowels / tiles.length < 0.3) return '建议 元音偏少,优先补元音或保留换牌次数。';
    return '建议 当前牌库均衡,优先按遗物方向选择附魔和删牌。';
  }

  // ---------------------------------------------------------------------
  // 通用小工具:文字 / 按钮 / 灰化 / 高亮
  // ---------------------------------------------------------------------

  private addText(
    x: number,
    y: number,
    text: string,
    style: Phaser.Types.GameObjects.Text.TextStyle,
    originX = 0,
  ): Phaser.GameObjects.Text {
    const t = this.add
      .text(x, y, text, { fontFamily: FONT_BODY, ...style })
      .setOrigin(originX, 0);
    this.root.add(t);
    return t;
  }

  private buildButton(
    x: number,
    y: number,
    label: string,
    w: number,
    h: number,
    onClick: () => void,
    primary = false,
  ): Phaser.GameObjects.Container {
    const bg = this.add
      .rectangle(0, 0, w, h, primary ? COLORS.legalGreen : COLORS.witch, 0.85)
      .setStrokeStyle(2, COLORS.parchment)
      .setInteractive({ useHandCursor: true });
    const text = this.add
      .text(0, 0, label, {
        fontFamily: FONT_TITLE,
        fontSize: '12px',
        color: '#e8d5a3',
        align: 'center',
        wordWrap: { width: Math.max(24, w - 8) },
      })
      .setOrigin(0.5);
    this.fitButtonText(text, w - 8, h - 8);
    const container = this.add.container(x + w / 2, y + h / 2, [bg, text]);
    bg.on('pointerdown', () => onClick());
    this.root.add(container);
    return container;
  }

  private dimContainer(container: Phaser.GameObjects.Container): void {
    const bg = container.list[0] as Phaser.GameObjects.Rectangle;
    bg.setAlpha(0.35);
    bg.disableInteractive();
    const text = container.list[1] as Phaser.GameObjects.Text;
    text.setAlpha(0.7);
  }

  private highlightContainer(container: Phaser.GameObjects.Container): void {
    const bg = container.list[0] as Phaser.GameObjects.Rectangle;
    bg.setStrokeStyle(3, COLORS.slotHighlight);
  }

  private priceWithTome(basePrice: number): number {
    return basePrice + this.run.shopPriceBonus;
  }

  private buyLabel(label: string, price: number): string {
    if (this.run.money >= price) return `${label} $${price}`;
    return `差 $${price - this.run.money}`;
  }

  private fitButtonText(text: Phaser.GameObjects.Text, maxWidth: number, maxHeight: number): void {
    let size = Number.parseInt(String(text.style.fontSize ?? '12'), 10);
    while ((text.width > maxWidth || text.height > maxHeight) && size > 9) {
      size -= 1;
      text.setFontSize(size);
    }
  }
}
