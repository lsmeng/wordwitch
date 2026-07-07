# 素材与授权署名(上架"关于"页展示)

> 每引入一个第三方素材,在此加一行。CC BY 类必须署名。**不要用 TWL/Collins(SOWPODS)官方词表。**

| 素材 | 来源 | 授权 | 用途 | 状态 |
|---|---|---|---|---|
| ENABLE 词表(172,823 词) | github.com/dolph/dictionary (enable1.txt) | 公有领域 | 判词词典 | ✅ public/assets/enable1.txt |
| SCOWL 词表分级 | wordlist.aspell.net | MIT/BSD 类(需附版权声明) | 常用度分级、Boss"仅常用词"规则 | 待下载 |
| LDNOOBW 脏词表 | github.com/LDNOOBW | CC BY 4.0 | 过滤系统生成词 | 待下载 |
| 字体:标题 | Google Fonts:Cinzel | OFL(无需署名) | 场景标题/关卡名/大按钮/遗物名 | ✅ index.html 接入 |
| 字体:正文/牌面 | Google Fonts:Inter | OFL(无需署名) | HUD 数字、牌面字母/分值、正文 | ✅ index.html 接入 |
| 遗物/卷轴图标 | game-icons.net | CC BY 3.0 | 遗物图标 | 未做(当前遗物/卷轴无独立图标,靠文字+牌面变体表达) |
| UI/音效 | kenney.nl | CC0 | 按钮/面板/通用音效 | 未做(当前 SFX 走程序化 WebAudio beep,见下一行) |
| 打牌/爆分音效 | 程序化生成(src/ui/audio.ts,WebAudio 振荡器) | 自产,无授权问题 | 打出词/连击音阶(每档升半音) | ✅ 已接入,零素材 |
| BGM:Satie Gymnopédie No. 1 (Robin Alciatore/Musopen recording) | Wikimedia Commons `File:Erik Satie - gymnopedies - la 1 ere. lent et douloureux.ogg` | Public domain(PD-author;Musopen requested attribution) | 游戏背景音乐循环 | ✅ public/assets/audio/gymnopedie-no1.ogg |
| App 图标 / 背景插画 | 阿里云通义万相(bailian-cli 生成) | 按阿里云商用条款(自有生成内容) | App 图标、宣传素材 | 见本次会话产出(docs/store-listing.md 附路径) |
| 商店/路线/事件背景 | OpenAI 图片生成(本次 Codex 会话生成) | 自有生成内容 | ShopScene / RouteScene / EventScene 背景 | ✅ public/assets/art/shop-bg.png, route-bg.png, event-bg.png |
