/**
 * 遗物模板 —— 照抄这份文件来实现新遗物(见 docs/relics.md 表格取 id/名/稀有度/效果)。
 *
 * 使用方法:
 * 1. 复制本文件为 `R??_camelCaseName.ts`(文件名前缀用规格表里的编号,如 R11)。
 * 2. 按规格表填 id / name / nameZh / desc / rarity。
 * 3. 在 hooks.onScore 里用 `../predicates` 的纯谓词判断条件,返回 ScoreMod
 *    (只填你需要的字段:flatBonus 累加、multAdd 累加、multTimes 累乘)。
 * 4. 不触发条件时返回 `{}`(等价于三个字段都不贡献)。
 * 5. 在 `index.ts` 的 RELICS 里补一行注册。
 * 6. 在 `tests/relics.test.ts`(或按需拆分)加 2+ 单测:触发场景 + 不触发场景。
 *
 * 规则:
 * - hooks 是纯函数,只读 ctx,不改 ctx/tiles,不产生副作用。
 * - 条件必须是 `predicates.ts` 里已有的谓词;缺谓词就在返回里说明,不要自己现造隐藏逻辑。
 * - 一个遗物一文件,default export 一个 Relic 对象。
 */

import type { Relic, ScoreContext, ScoreMod } from './types';
// 按需从 predicates 引入你要用的谓词,例如:
// import { vowelCount, isPalindrome } from './predicates';

function onScore(_ctx: ScoreContext): ScoreMod {
  // 示范:不做任何加成的空实现。真实遗物请替换为规格表里的条件判断。
  // 例如(R01 Vowel Storm 的写法):
  //   const bonus = vowelCount(ctx.word) * 3;
  //   return bonus > 0 ? { flatBonus: bonus } : {};
  return {};
}

const templateRelic: Relic = {
  id: 'template-relic',
  name: 'Template Relic',
  nameZh: '模板遗物',
  desc: 'Does nothing. Copy this file to build a real relic.',
  rarity: 'common',
  hooks: {
    onScore,
  },
};

export default templateRelic;
