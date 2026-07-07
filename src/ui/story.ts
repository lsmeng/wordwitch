import Phaser from 'phaser';
import type { BossRule } from '../engine/boss';
import { GAME_WIDTH, GAME_HEIGHT, COLORS, FONT_TITLE, FONT_BODY } from './constants';

export interface StoryLine {
  speaker: string;
  body: string;
  portraitKey: string;
}

export const PORTRAITS = {
  wordwitch: {
    key: 'portrait-wordwitch',
    path: './assets/art/portraits/wordwitch.webp',
  },
  merchant: {
    key: 'portrait-merchant',
    path: './assets/art/portraits/merchant.webp',
  },
  pageWarden: {
    key: 'portrait-page-warden',
    path: './assets/art/portraits/page-warden.webp',
  },
  silentLibrarian: {
    key: 'portrait-silent-librarian',
    path: './assets/art/portraits/silent-librarian.webp',
  },
  livingPress: {
    key: 'portrait-living-press',
    path: './assets/art/portraits/living-press.webp',
  },
} as const;

export function preloadPortraits(scene: Phaser.Scene): void {
  for (const portrait of Object.values(PORTRAITS)) {
    if (!scene.textures.exists(portrait.key)) {
      scene.load.image(portrait.key, portrait.path);
    }
  }
}

export function bossPortraitKey(levelIndex: number): string {
  if (levelIndex >= 7) return PORTRAITS.livingPress.key;
  if (levelIndex >= 5) return PORTRAITS.silentLibrarian.key;
  return PORTRAITS.pageWarden.key;
}

export function bossIntroLine(levelIndex: number, boss: BossRule): StoryLine {
  if (levelIndex >= 7) {
    return {
      speaker: '活字印刷魔',
      body: `每一个字都要付给我铅与墨。规则:${boss.desc}`,
      portraitKey: PORTRAITS.livingPress.key,
    };
  }
  if (levelIndex >= 5) {
    return {
      speaker: '沉默图书馆员',
      body: `嘘。错放一个音节,整排书架都会醒来。规则:${boss.desc}`,
      portraitKey: PORTRAITS.silentLibrarian.key,
    };
  }
  return {
    speaker: '书页守卫',
    body: `访客,请用合格的词穿过这一页。规则:${boss.desc}`,
    portraitKey: PORTRAITS.pageWarden.key,
  };
}

export function merchantLine(money: number, relics: number): StoryLine {
  if (relics === 0) {
    return {
      speaker: '柜台商人',
      body: `第一件遗物总像第一句咒语。金币 $${money},别让它睡在口袋里。`,
      portraitKey: PORTRAITS.merchant.key,
    };
  }
  return {
    speaker: '柜台商人',
    body: `遗物会互相低语。你带着 ${relics} 件,我带着更危险的报价。`,
    portraitKey: PORTRAITS.merchant.key,
  };
}

export function wordwitchLine(levelIndex: number): StoryLine {
  if (levelIndex === 0) {
    return {
      speaker: '字灵',
      body: '字母不是牌,是门。拼出第一个词,图书馆就会让路。',
      portraitKey: PORTRAITS.wordwitch.key,
    };
  }
  return {
    speaker: '字灵',
    body: '别急着打最高分。先看手牌能不能为下一词留下元音。',
    portraitKey: PORTRAITS.wordwitch.key,
  };
}

export function renderStoryModal(
  scene: Phaser.Scene,
  line: StoryLine,
  onClose: () => void,
): Phaser.GameObjects.Container {
  const cx = GAME_WIDTH / 2;
  const cy = GAME_HEIGHT / 2;
  const dim = scene.add.rectangle(cx, cy, GAME_WIDTH, GAME_HEIGHT, COLORS.bg, 0.82).setInteractive();
  const panel = scene.add.rectangle(cx, cy + 118, GAME_WIDTH - 36, 188, COLORS.bg, 0.97).setStrokeStyle(2, COLORS.parchment);
  const portrait = scene.add
    .image(cx, cy - 110, line.portraitKey)
    .setDisplaySize(188, 188);
  const portraitFrame = scene.add.rectangle(cx, cy - 110, 196, 196, 0x000000, 0).setStrokeStyle(2, COLORS.parchment);
  const speaker = scene.add
    .text(42, cy + 42, line.speaker, {
      fontFamily: FONT_TITLE,
      fontSize: '18px',
      color: '#e8d5a3',
    })
    .setOrigin(0, 0);
  const body = scene.add.text(42, cy + 72, line.body, {
    fontFamily: FONT_BODY,
    fontSize: '14px',
    color: '#c9b8d8',
    wordWrap: { width: GAME_WIDTH - 84 },
    lineSpacing: 5,
  });
  const closeBg = scene.add
    .rectangle(0, 0, 120, 38, COLORS.legalGreen, 0.9)
    .setStrokeStyle(2, COLORS.parchment)
    .setInteractive({ useHandCursor: true });
  const closeText = scene.add
    .text(0, 0, '继续', {
      fontFamily: FONT_TITLE,
      fontSize: '14px',
      color: '#e8d5a3',
    })
    .setOrigin(0.5);
  const close = scene.add.container(cx, cy + 160, [closeBg, closeText]);
  const container = scene.add.container(0, 0, [dim, portrait, portraitFrame, panel, speaker, body, close]).setDepth(1500);
  closeBg.on('pointerdown', () => {
    container.destroy(true);
    onClose();
  });
  dim.on('pointerdown', () => {
    container.destroy(true);
    onClose();
  });
  return container;
}

export function renderDialogueStrip(
  scene: Phaser.Scene,
  x: number,
  y: number,
  w: number,
  line: StoryLine,
): Phaser.GameObjects.Container {
  const h = 76;
  const bg = scene.add.rectangle(x + w / 2, y + h / 2, w, h, COLORS.bg, 0.72).setStrokeStyle(1, COLORS.parchment, 0.75);
  const portrait = scene.add.image(x + 40, y + h / 2, line.portraitKey).setDisplaySize(58, 58);
  const speaker = scene.add.text(x + 76, y + 10, line.speaker, {
    fontFamily: FONT_TITLE,
    fontSize: '13px',
    color: '#e8d5a3',
  });
  const body = scene.add.text(x + 76, y + 30, line.body, {
    fontFamily: FONT_BODY,
    fontSize: '11px',
    color: '#c9b8d8',
    wordWrap: { width: w - 88 },
    lineSpacing: 2,
  });
  return scene.add.container(0, 0, [bg, portrait, speaker, body]);
}
