# 遗物规格表(首发 40 个)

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

## 其余 30 个(Week 4,R11–R40)—— 待 Opus 补规格后由 content 批量实现

占位:元音/辅音/长度/首末字母/重复字母/回文/经济类的组合变体。补规格时严格沿用上表列格式,
每个遗物的条件必须是可由 predicates.ts 判定的字符串谓词。
