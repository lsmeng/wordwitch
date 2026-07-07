# 遗物规格表(首发 45 个)

> `content`(Haiku)按本表 + `src/engine/relics/_template.ts` 模板批量实现,一个遗物一文件,
> 每个附 2+ 单测(触发场景 / 不触发场景)。看不懂的规格跳过并在返回里列出,禁止瞎猜。

## 钩子契约(relics 框架)

每个遗物注册到事件总线的若干钩子。钩子是**纯函数**,读上下文、返回对计分/经济的修改,不直接改状态。

```ts
interface Relic {
  id: string;              // 'vowel-storm'
  name: string;            // 显示名(英文)
  nameZh: string;          // 中文名
  desc: string;            // 一行规则文本(英文)
  rarity: 'common' | 'uncommon' | 'rare';
  hooks: {
    // 计分时被调用,可累加 relicFlatBonus / 累乘 relicMult / 改单牌
    onScore?(ctx: ScoreContext): ScoreMod;
    // 抽牌时
    onDraw?(ctx: DrawContext): void;
    // 弃牌/换牌时
    onDiscard?(ctx: DiscardContext): void;
    // 进商店时(常给钱/打折)
    onShopEnter?(ctx: ShopContext): void;
    // 合法性判定时(可放宽/收紧)
    onWordCheck?(ctx: WordCheckContext): void;
  };
}

interface ScoreContext {
  word: string;              // 大写单词
  tiles: ScoredTile[];       // 当前词的牌
  playedWordsThisRun: Set<string>;
  playedWordsThisRound: string[];
}
interface ScoreMod {
  flatBonus?: number;  // 累加进 relicFlatBonus
  multAdd?: number;    // 累加进 relicMult(多个遗物相加后作为一个乘数)
  multTimes?: number;  // 直接累乘进 relicMult
}
```

> 计分聚合:`relicFlatBonus = Σ flatBonus`;`relicMult = (1 + Σ multAdd) × Π multTimes`。
> 常用谓词工具放 `src/engine/relics/predicates.ts`:`vowelCount(word)`, `isPalindrome(word)`,
> `startsWith(word, ch)`, `allConsonants(word)`, `uniqueLetters(word)` 等。

## T13 框架落地(builder 先建这些)

- `src/engine/relics/predicates.ts`:纯谓词工具 `vowelCount(word)`、`consonantCount(word)`、
  `isPalindrome(word)`、`startsWith(word,ch)`、`allConsonants(word)`、`uniqueLetterCount(word)`、
  `countPairs(word)`(相同字母成对数)。每个带单测。
- `src/engine/relics/_template.ts`:遗物模板注释 + 一个示范 relic 的骨架(供 content 照抄)。
- `src/engine/relics/index.ts`:`RELICS: Record<string, Relic>` 注册表 + `aggregateScoreMods`:

```ts
// 把一组持有的遗物在 onScore 的修改聚合成 scoreWord 需要的输入。
export function aggregateScoreMods(
  owned: Relic[], ctx: ScoreContext
): { relicFlatBonus: number; relicMult: number } {
  // relicFlatBonus = Σ flatBonus;relicMult = (1 + Σ multAdd) × Π multTimes
}
```

- `src/engine/relics/R01_vowelStorm.ts` … 每遗物一文件,`export default` 一个 Relic 对象,并在 index.ts 注册。
- 各遗物 2+ 单测(触发 / 不触发);aggregateScoreMods 单测(多遗物叠加:multAdd 相加、multTimes 相乘、flatBonus 累加)。
- **不改 scoring.ts**:aggregateScoreMods 产出的两个数,由调用方(Round/后续)作为 scoreWord 的 relicFlatBonus/relicMult 传入。

## 首批 10 个(Week 3,R01–R10)

| id | 名 | 稀有 | 钩子 | 效果 |
|---|---|---|---|---|
| R01 vowel-storm | Vowel Storm 元音风暴 | common | onScore | 计分时每个元音(AEIOU)额外 flatBonus +3 |
| R02 consonant-wall | Consonant Wall 辅音壁垒 | common | onScore | 若词中辅音 ≥4,multAdd +2 |
| R03 palindrome-mirror | Palindrome Mirror 回文镜 | rare | onScore | 若词是回文,multTimes ×3 |
| R04 s-cult | S Cultist 首字母崇拜 | common | onScore | 若词以 S 开头,flatBonus +15 |
| R05 word-scholar | Word Scholar 词根学者 | uncommon | onScore | 若该词是本局已打出某词的前缀或后缀,multTimes ×2 |
| R06 inkpot | Inkpot 墨水瓶 | common | onScore | 若词长 ≥7,flatBonus +20(题材:长词溢墨) |
| R07 short-spell | Short Spell 速咒 | common | onScore | 若词长 =3,multAdd +1(奖励短词流) |
| R08 twin-letter | Twin Letters 叠字符 | uncommon | onScore | 词中每有一对相同字母,flatBonus +8 |
| R09 rainbow | Rainbow 全彩 | uncommon | onScore | 若词内字母全不重复(uniqueLetters==len),multAdd +1.5 |
| R10 double-u | Double-U 双生 U | common | onScore | 词中每个 U,multAdd +0.5 |

## 其余 30 个(Week 4,R11–R40)—— 已实现

> 全部 onScore 型,条件用 predicates.ts 谓词(新增 endsWith / isStrictlyAscending /
> firstEqualsLast / maxSameLetterCount / hasAdjacentVowels)。效果只用 flatBonus / multAdd / multTimes。
> 聚合:relicFlatBonus = Σflat;relicMult = (1+ΣmultAdd) × Πmult。数值 [平衡] 占位,待 T20 模拟器压测。

| id | 名 | 稀有 | 效果(onScore) |
|---|---|---|---|
| R11 e-hoarder | E Hoarder 囤E者 | common | 每个 E,flatBonus += 4×个数 |
| R12 long-tail | Long Tail 长尾 | uncommon | 词长≥6,multAdd += 0.5×(len−5) |
| R13 consonant-chain | Consonant Chain 辅音链 | uncommon | 全辅音,multTimes ×2.5 |
| R14 vowel-choir | Vowel Choir 元音合唱 | rare | 全元音(len≥1),multTimes ×4 |
| R15 double-hex | Double Hex 双字诅咒 | common | countPairs≥1,flatBonus +12 |
| R16 z-master | Z Master 之字大师 | uncommon | 含 Z:multTimes ×2 且 multAdd += 0.5×Z数 |
| R17 q-conjurer | Q Conjurer Q法师 | rare | 含 Q,flatBonus +25 |
| R18 plural-sage | Plural Sage 复数贤者 | common | 以 S 结尾,flatBonus +10 |
| R19 alpha-walker | Alphabet Walker 字母行者 | rare | 字母严格升序(len≥2),multTimes ×3 |
| R20 seven-seal | Seven Seal 七封印 | uncommon | 词长==7,multTimes ×2 且 flatBonus +30 |
| R21 tiny-titan | Tiny Titan 微巨人 | uncommon | 词长==3,multTimes ×1.5 |
| R22 vowel-tax | Vowel Tax 元音税 | common | flatBonus += 3×辅音数 |
| R23 half-mirror | Half Mirror 半镜 | rare | 首字母==末字母,multTimes ×2 |
| R24 gilded-tongue | Gilded Tongue 镀金舌 | uncommon | ctx.tiles baseScore 之和≥15,multAdd +2 |
| R25 streak-rider | Streak Rider 连击骑士 | uncommon | multAdd += 0.5×本关已打词数 |
| R26 virgin-word | Virgin Word 初见词 | common | 本局未打出过该词,flatBonus +8 |
| R27 echo-glutton | Echo Glutton 回声饕餮 | uncommon | 本局已打出过该词,multTimes ×2 |
| R28 triple-threat | Triple Threat 三连威胁 | rare | 某字母≥3次,multTimes ×2.5 |
| R29 yin-yang | Yin-Yang 阴阳调和 | uncommon | 元音数==辅音数(len≥2),multTimes ×2 |
| R30 vowel-flood | Vowel Flood 元音潮 | common | 元音>辅音,multAdd +1.5 |
| R31 consonant-storm | Consonant Storm 辅音暴 | common | 辅音 > 2×元音,multAdd +1.5 |
| R32 twin-twins | Twin Twins 双生双 | rare | countPairs≥2,multTimes ×3 |
| R33 hoarders-eye | Hoarder's Eye 囤积之眼 | common | uniqueLetterCount≤3 且 len≥3,flatBonus +18 |
| R34 tome-weight | Tome Weight 卷册之重 | uncommon | flatBonus += 2×len |
| R35 diphthong | Diphthong 双元音 | common | 含相邻两元音,multAdd +1 |
| R36 x-marks | X Marks X标记 | uncommon | 含 X,multTimes ×2 且 flatBonus +15 |
| R37 j-joker | J Joker J弄臣 | uncommon | 含 J,multAdd +2 |
| R38 grand-word | Grand Word 宏词 | rare | 词长≥8,multTimes ×4 |
| R39 minimalist | Minimalist 极简主义 | rare | 词长≤4 且字母不重复,multTimes ×2.5 |
| R40 witch-favor | Witch's Favor 女巫恩宠 | rare | 无条件 multAdd +1 |

## 扩展 5 个(R41–R45)—— 已实现

> 从 `contentExpansion.ts` 的扩展目录中挑选低副作用的 onScore 型遗物落入主池。
> `cursed-dictionary` 暂用 rare 稀有度注册,副作用以负 flatBonus 表达。

| id | 名 | 稀有 | 效果(onScore) |
|---|---|---|---|
| R41 cursed-dictionary | Cursed Dictionary 诅咒词典 | rare | 词长≥6,multTimes ×2;词长==3,flatBonus -10 |
| R42 vowel-crown | Vowel Crown 元音冠冕 | rare | 元音数>3,multAdd +1.5 |
| R43 consonant-anvil | Consonant Anvil 辅音铁砧 | uncommon | 存在连续 4 个辅音,flatBonus +40 |
| R44 tiny-library | Tiny Library 袖珍书库 | uncommon | 本局每 5 个不同已打词,multAdd +0.25 |
| R45 wild-contract | Wild Contract 百搭契约 | rare | 每张 wild 牌,flatBonus +15 |
