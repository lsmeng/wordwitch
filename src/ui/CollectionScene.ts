import Phaser from 'phaser';
import { BOSS_RULES } from '../engine/boss';
import {
  ACHIEVEMENTS,
  bossResult,
  careerVocabCount,
  emptyMeta,
  rareLetterResult,
  relicResult,
  scrollResult,
} from '../engine/meta';
import { RELICS } from '../engine/relics/index';
import { RARE_PASSIVES } from '../engine/rareLetters';
import { SCROLLS } from '../engine/scroll';
import { wordInsight, wordRarity } from '../engine/lexicon';
import { readMeta } from '../save/storage';
import { COLORS, FONT_BODY, FONT_TITLE, GAME_HEIGHT, GAME_WIDTH } from './constants';

type CollectionTab = 'relics' | 'scrolls' | 'bosses' | 'words' | 'rare' | 'achievements';
type RelicFilter = 'all' | 'common' | 'uncommon' | 'rare';
type ScrollFilter = 'all' | 'target' | 'no-target';
type RelicSort = 'name' | 'rarity';

interface CollectionEntry {
  title: string;
  desc: string;
  onClick?: () => void;
}

export class CollectionScene extends Phaser.Scene {
  private tab: CollectionTab = 'relics';
  private page = 0;
  private relicFilter: RelicFilter = 'all';
  private scrollFilter: ScrollFilter = 'all';
  private relicSort: RelicSort = 'name';
  private wordPrefix = '';
  private wordPadOpen = false;
  private root?: Phaser.GameObjects.Container;
  private wordDetailOverlay?: Phaser.GameObjects.Container;
  private onBack?: () => void;

  constructor() {
    super('Collection');
  }

  create(data: { onBack?: () => void }): void {
    this.onBack = data.onBack;
    this.tab = 'relics';
    this.page = 0;
    this.render();
  }

  private render(): void {
    this.root?.destroy(true);
    this.wordDetailOverlay?.destroy(true);
    this.wordDetailOverlay = undefined;
    const children: Phaser.GameObjects.GameObject[] = [];
    const cx = GAME_WIDTH / 2;

    children.push(this.add.rectangle(cx, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, COLORS.bg, 0.98));
    children.push(
      this.add
        .text(cx, 50, '图鉴', {
          fontFamily: FONT_TITLE,
          fontSize: '28px',
          color: '#e8d5a3',
        })
        .setOrigin(0.5),
    );

    children.push(
      this.makeButton(32, 104, `遗物${Object.keys(RELICS).length}`, () => this.switchTab('relics'), 60, 42, this.tab === 'relics'),
      this.makeButton(97, 104, `卷轴${Object.keys(SCROLLS).length}`, () => this.switchTab('scrolls'), 60, 42, this.tab === 'scrolls'),
      this.makeButton(162, 104, `Boss${BOSS_RULES.length}`, () => this.switchTab('bosses'), 60, 42, this.tab === 'bosses'),
      this.makeButton(227, 104, `词${careerVocabCount(readMeta() ?? emptyMeta())}`, () => this.switchTab('words'), 60, 42, this.tab === 'words'),
      this.makeButton(292, 104, '稀有', () => this.switchTab('rare'), 60, 42, this.tab === 'rare'),
      this.makeButton(357, 104, `成就${this.achievementCountLabel()}`, () => this.switchTab('achievements'), 60, 42, this.tab === 'achievements'),
    );

    let listTop = 158;
    if (this.tab === 'relics' || this.tab === 'scrolls') {
      children.push(
        this.makeButton(this.tab === 'relics' ? 112 : cx, 148, this.filterLabel(), () => {
          this.cycleFilter();
          this.page = 0;
          this.render();
        }, 150, 34),
      );
      if (this.tab === 'relics') {
        children.push(
          this.makeButton(278, 148, this.sortLabel(), () => {
            this.relicSort = this.relicSort === 'name' ? 'rarity' : 'name';
            this.page = 0;
            this.render();
          }, 150, 34),
        );
      }
      listTop = 194;
    }
    if (this.tab === 'words') {
      children.push(
        this.makeButton(86, 148, `前缀 ${this.wordPrefix || '全部'}`, () => {
          this.wordPadOpen = !this.wordPadOpen;
          this.render();
        }, 126, 34),
        this.makeButton(204, 148, '退格', () => {
          this.wordPrefix = this.wordPrefix.slice(0, -1);
          this.page = 0;
          this.render();
        }, 82, 34, false, this.wordPrefix.length === 0),
        this.makeButton(300, 148, '清除', () => {
          this.wordPrefix = '';
          this.page = 0;
          this.render();
        }, 82, 34, false, this.wordPrefix.length === 0),
      );
      listTop = this.wordPadOpen ? 330 : 194;
      if (this.wordPadOpen) this.addWordPad(children);
    }

    const entries = this.entriesForTab();
    const pageSize = this.tab === 'bosses' ? 6 : 7;
    const maxPage = Math.max(0, Math.ceil(entries.length / pageSize) - 1);
    this.page = Math.min(this.page, maxPage);
    const start = this.page * pageSize;
    const visible = entries.slice(start, start + pageSize);
    let y = listTop;
    for (const entry of visible) {
      children.push(this.entryBlock(28, y, entry));
      y += this.tab === 'bosses' ? 90 : 78;
    }

    children.push(
      this.makeButton(96, 770, '上一页', () => {
        this.page = Math.max(0, this.page - 1);
        this.render();
      }, 110, 44, false, this.page === 0),
      this.add
        .text(cx, 756, `${this.page + 1}/${maxPage + 1}`, {
          fontFamily: FONT_BODY,
          fontSize: '13px',
          color: '#9b7fb0',
        })
        .setOrigin(0.5),
      this.makeButton(294, 770, '下一页', () => {
        this.page = Math.min(maxPage, this.page + 1);
        this.render();
      }, 110, 44, false, this.page === maxPage),
      this.makeButton(cx, 822, '返回', () => {
        this.scene.stop('Collection');
        this.onBack?.();
      }, 150, 42),
    );

    this.root = this.add.container(0, 0, children);
  }

  private entriesForTab(): CollectionEntry[] {
    if (this.tab === 'scrolls') {
      const meta = readMeta() ?? emptyMeta();
      return Object.values(SCROLLS).filter((scroll) => {
        if (this.scrollFilter === 'target') return scroll.needsTarget;
        if (this.scrollFilter === 'no-target') return !scroll.needsTarget;
        return true;
      }).map((scroll) => ({
        title: `${scroll.id} ${scroll.nameZh} / ${scroll.name}`,
        desc: `${this.scrollProgressLabel(meta, scroll.id)} · ${scroll.needsTarget ? '需选择手牌 · ' : ''}${scroll.desc}`,
      }));
    }
    if (this.tab === 'bosses') {
      const meta = readMeta() ?? emptyMeta();
      return BOSS_RULES.map((boss) => ({
        title: `${boss.id} ${boss.nameZh} / ${boss.name}`,
        desc: `${this.bossProgressLabel(meta, boss.id)} · ${boss.desc}`,
      }));
    }
    if (this.tab === 'words') {
      const meta = readMeta() ?? emptyMeta();
      if (meta.careerWords.length === 0) {
        return [{ title: '还没有生涯词汇', desc: '打一局后,你用过的不同单词会出现在这里。' }];
      }
      const words = [...meta.careerWords].filter((word) => word.startsWith(this.wordPrefix)).sort();
      if (words.length === 0) {
        return [{ title: `没有匹配 ${this.wordPrefix}`, desc: '换一个前缀试试。' }];
      }
      return words.map((word) => ({
        title: word,
        desc: wordInsight(word).label,
        onClick: () => this.showWordDetail(word),
      }));
    }
    if (this.tab === 'achievements') {
      const meta = readMeta() ?? emptyMeta();
      return ACHIEVEMENTS.map((achievement) => {
        const unlocked = achievement.isUnlocked(meta);
        return {
          title: `${unlocked ? '已达成' : '未达成'} · ${achievement.title}`,
          desc: `${achievement.progress(meta)} · ${achievement.desc}`,
        };
      });
    }
    if (this.tab === 'rare') {
      const meta = readMeta() ?? emptyMeta();
      return Object.values(RARE_PASSIVES).map((passive) => ({
        title: `${passive.letter} · ${passive.nameZh}`,
        desc: `${this.rareLetterProgressLabel(meta, passive.letter)} · ${passive.desc}`,
      }));
    }
    const rarityRank = { rare: 0, uncommon: 1, common: 2 };
    const meta = readMeta() ?? emptyMeta();
    return Object.values(RELICS).filter((relic) => this.relicFilter === 'all' || relic.rarity === this.relicFilter).sort((a, b) => {
      if (this.relicSort === 'rarity') {
        const rank = rarityRank[a.rarity] - rarityRank[b.rarity];
        if (rank !== 0) return rank;
      }
      return a.nameZh.localeCompare(b.nameZh);
    }).map((relic) => ({
      title: `${relic.nameZh} / ${relic.name}`,
      desc: `${this.relicProgressLabel(meta, relic.id)} · ${this.rarityLabel(relic.rarity)} · ${relic.desc}`,
    }));
  }

  private switchTab(tab: CollectionTab): void {
    this.tab = tab;
    this.page = 0;
    this.render();
  }

  private filterLabel(): string {
    if (this.tab === 'scrolls') {
      if (this.scrollFilter === 'target') return '筛选 需目标';
      if (this.scrollFilter === 'no-target') return '筛选 无目标';
      return '筛选 全部卷轴';
    }
    if (this.relicFilter === 'common') return '筛选 常见';
    if (this.relicFilter === 'uncommon') return '筛选 进阶';
    if (this.relicFilter === 'rare') return '筛选 稀有';
    return '筛选 全部遗物';
  }

  private sortLabel(): string {
    return this.relicSort === 'rarity' ? '排序 稀有度' : '排序 名称';
  }

  private cycleFilter(): void {
    if (this.tab === 'scrolls') {
      const filters: ScrollFilter[] = ['all', 'target', 'no-target'];
      this.scrollFilter = filters[(filters.indexOf(this.scrollFilter) + 1) % filters.length];
      return;
    }
    const filters: RelicFilter[] = ['all', 'common', 'uncommon', 'rare'];
    this.relicFilter = filters[(filters.indexOf(this.relicFilter) + 1) % filters.length];
  }

  private addWordPad(children: Phaser.GameObjects.GameObject[]): void {
    const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
    const startX = 42;
    const startY = 190;
    const w = 46;
    const h = 28;
    const gapX = 10;
    const gapY = 8;
    letters.forEach((letter, i) => {
      const col = i % 6;
      const row = Math.floor(i / 6);
      children.push(
        this.makeButton(startX + col * (w + gapX), startY + row * (h + gapY), letter, () => {
          this.wordPrefix += letter;
          this.page = 0;
          this.render();
        }, w, h),
      );
    });
  }

  private rarityLabel(rarity: string): string {
    if (rarity === 'rare') return '稀有';
    if (rarity === 'uncommon') return '进阶';
    return '常见';
  }

  private wordRarityLabel(word: string): string {
    return this.rarityLabel(wordRarity(word));
  }

  private bossProgressLabel(meta: ReturnType<typeof emptyMeta>, bossId: string): string {
    const progress = bossResult(meta, bossId);
    return `遇到 ${progress?.encounters ?? 0} · 击败 ${progress?.defeats ?? 0}`;
  }

  private relicProgressLabel(meta: ReturnType<typeof emptyMeta>, relicId: string): string {
    const progress = relicResult(meta, relicId);
    return `拥有过 ${progress?.ownedCount ?? 0}`;
  }

  private scrollProgressLabel(meta: ReturnType<typeof emptyMeta>, scrollId: string): string {
    const progress = scrollResult(meta, scrollId);
    return `使用过 ${progress?.usedCount ?? 0}`;
  }

  private rareLetterProgressLabel(meta: ReturnType<typeof emptyMeta>, letter: string): string {
    const progress = rareLetterResult(meta, letter);
    return `获得 ${progress?.gainedCount ?? 0} · 打出 ${progress?.playedCount ?? 0}`;
  }

  private achievementCountLabel(): string {
    const meta = readMeta() ?? emptyMeta();
    const unlocked = ACHIEVEMENTS.filter((achievement) => achievement.isUnlocked(meta)).length;
    return `${unlocked}/${ACHIEVEMENTS.length}`;
  }

  private showWordDetail(word: string): void {
    this.wordDetailOverlay?.destroy(true);
    const cx = GAME_WIDTH / 2;
    const insight = wordInsight(word);
    const detailText = insight.definition ?? '暂未收录完整释义,先按长度和稀有度标记。';
    const shade = this.add.rectangle(cx, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, COLORS.bg, 0.72);
    const panel = this.add.rectangle(cx, 410, GAME_WIDTH - 56, 260, COLORS.bg, 0.98).setStrokeStyle(2, COLORS.parchment);
    const title = this.add
      .text(cx, 314, insight.word, {
        fontFamily: FONT_TITLE,
        fontSize: '28px',
        color: '#e8d5a3',
      })
      .setOrigin(0.5);
    const stats = this.add
      .text(56, 360, `长度 ${insight.word.length} · 稀有度 ${this.wordRarityLabel(insight.word)}`, {
        fontFamily: FONT_BODY,
        fontSize: '14px',
        color: '#e8d5a3',
      });
    const desc = this.add.text(56, 392, detailText, {
      fontFamily: FONT_BODY,
      fontSize: '14px',
      color: '#e8d5a3',
      wordWrap: { width: GAME_WIDTH - 112 },
      lineSpacing: 6,
    });
    const label = this.add.text(56, 480, insight.known ? '释义已收录' : '词汇提示', {
      fontFamily: FONT_BODY,
      fontSize: '12px',
      color: '#9b7fb0',
    });
    const close = this.makeButton(cx, 548, '关闭', () => {
      this.wordDetailOverlay?.destroy(true);
      this.wordDetailOverlay = undefined;
    }, 140, 42);
    shade.setInteractive();
    shade.on('pointerdown', () => {
      this.wordDetailOverlay?.destroy(true);
      this.wordDetailOverlay = undefined;
    });
    this.wordDetailOverlay = this.add.container(0, 0, [shade, panel, title, stats, desc, label, close]).setDepth(1000);
  }

  private entryBlock(x: number, y: number, entry: CollectionEntry): Phaser.GameObjects.Container {
    const children: Phaser.GameObjects.GameObject[] = [];
    if (entry.onClick) {
      const hit = this.add
        .rectangle((GAME_WIDTH - 56) / 2, 30, GAME_WIDTH - 56, 66, COLORS.witch, 0.12)
        .setStrokeStyle(1, COLORS.witch, 0.4)
        .setInteractive({ useHandCursor: true });
      hit.on('pointerdown', () => entry.onClick?.());
      children.push(hit);
    }
    const titleText = this.add.text(0, 0, entry.title, {
      fontFamily: FONT_TITLE,
      fontSize: '13px',
      color: '#e8d5a3',
      wordWrap: { width: GAME_WIDTH - 56 },
    });
    const descText = this.add.text(0, 24, entry.desc, {
      fontFamily: FONT_BODY,
      fontSize: '12px',
      color: '#9b7fb0',
      wordWrap: { width: GAME_WIDTH - 56 },
    });
    children.push(titleText, descText);
    return this.add.container(x, y, children);
  }

  private makeButton(
    x: number,
    y: number,
    label: string,
    onClick: () => void,
    w: number,
    h: number,
    active = false,
    disabled = false,
  ): Phaser.GameObjects.Container {
    const fill = active ? COLORS.slotHighlight : disabled ? COLORS.illegalGray : COLORS.witch;
    const bg = this.add
      .rectangle(0, 0, w, h, fill, disabled ? 0.4 : 0.82)
      .setStrokeStyle(2, active ? COLORS.parchment : COLORS.illegalGray);
    const text = this.add
      .text(0, 0, label, {
        fontFamily: FONT_BODY,
        fontSize: '13px',
        color: disabled ? '#9b7fb0' : '#e8d5a3',
        align: 'center',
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
