import type { Relic, ScoreContext } from './types';
import vowelStorm from './R01_vowelStorm';
import consonantWall from './R02_consonantWall';
import palindromeMirror from './R03_palindromeMirror';
import sCult from './R04_sCult';
import wordScholar from './R05_wordScholar';
import inkpot from './R06_inkpot';
import shortSpell from './R07_shortSpell';
import twinLetter from './R08_twinLetter';
import rainbow from './R09_rainbow';
import doubleU from './R10_doubleU';
import eHoarder from './R11_eHoarder';
import longTail from './R12_longTail';
import consonantChain from './R13_consonantChain';
import vowelChoir from './R14_vowelChoir';
import doubleHex from './R15_doubleHex';
import zMaster from './R16_zMaster';
import qConjurer from './R17_qConjurer';
import pluralSage from './R18_pluralSage';
import alphaWalker from './R19_alphaWalker';
import sevenSeal from './R20_sevenSeal';
import tinyTitan from './R21_tinyTitan';
import vowelTax from './R22_vowelTax';
import halfMirror from './R23_halfMirror';
import gildedTongue from './R24_gildedTongue';
import streakRider from './R25_streakRider';
import virginWord from './R26_virginWord';
import echoGlutton from './R27_echoGlutton';
import tripleThreat from './R28_tripleThreat';
import yinYang from './R29_yinYang';
import vowelFlood from './R30_vowelFlood';
import consonantStorm from './R31_consonantStorm';
import twinTwins from './R32_twinTwins';
import hoardersEye from './R33_hoardersEye';
import tomeWeight from './R34_tomeWeight';
import diphthong from './R35_diphthong';
import xMarks from './R36_xMarks';
import jJoker from './R37_jJoker';
import grandWord from './R38_grandWord';
import minimalist from './R39_minimalist';
import witchFavor from './R40_witchFavor';
import cursedDictionary from './R41_cursedDictionary';
import vowelCrown from './R42_vowelCrown';
import consonantAnvil from './R43_consonantAnvil';
import tinyLibrary from './R44_tinyLibrary';
import wildContract from './R45_wildContract';

export type { Relic, ScoreContext, ScoreMod, DrawContext, DiscardContext, ShopContext, WordCheckContext, ScoredTile, Rarity } from './types';
export * as predicates from './predicates';

/** 遗物注册表:id → Relic。 */
export const RELICS: Record<string, Relic> = {
  [vowelStorm.id]: vowelStorm,
  [consonantWall.id]: consonantWall,
  [palindromeMirror.id]: palindromeMirror,
  [sCult.id]: sCult,
  [wordScholar.id]: wordScholar,
  [inkpot.id]: inkpot,
  [shortSpell.id]: shortSpell,
  [twinLetter.id]: twinLetter,
  [rainbow.id]: rainbow,
  [doubleU.id]: doubleU,
  [eHoarder.id]: eHoarder,
  [longTail.id]: longTail,
  [consonantChain.id]: consonantChain,
  [vowelChoir.id]: vowelChoir,
  [doubleHex.id]: doubleHex,
  [zMaster.id]: zMaster,
  [qConjurer.id]: qConjurer,
  [pluralSage.id]: pluralSage,
  [alphaWalker.id]: alphaWalker,
  [sevenSeal.id]: sevenSeal,
  [tinyTitan.id]: tinyTitan,
  [vowelTax.id]: vowelTax,
  [halfMirror.id]: halfMirror,
  [gildedTongue.id]: gildedTongue,
  [streakRider.id]: streakRider,
  [virginWord.id]: virginWord,
  [echoGlutton.id]: echoGlutton,
  [tripleThreat.id]: tripleThreat,
  [yinYang.id]: yinYang,
  [vowelFlood.id]: vowelFlood,
  [consonantStorm.id]: consonantStorm,
  [twinTwins.id]: twinTwins,
  [hoardersEye.id]: hoardersEye,
  [tomeWeight.id]: tomeWeight,
  [diphthong.id]: diphthong,
  [xMarks.id]: xMarks,
  [jJoker.id]: jJoker,
  [grandWord.id]: grandWord,
  [minimalist.id]: minimalist,
  [witchFavor.id]: witchFavor,
  [cursedDictionary.id]: cursedDictionary,
  [vowelCrown.id]: vowelCrown,
  [consonantAnvil.id]: consonantAnvil,
  [tinyLibrary.id]: tinyLibrary,
  [wildContract.id]: wildContract,
};

/**
 * 把一组持有的遗物在 onScore 的修改聚合成 scoreWord 需要的输入。
 * relicFlatBonus = Σ flatBonus;relicMult = (1 + Σ multAdd) × Π multTimes。
 * 不触发 onScore(或未提供该钩子)的遗物贡献 flatBonus 0 / multAdd 0 / multTimes 1。
 */
export function aggregateScoreMods(
  owned: Relic[],
  ctx: ScoreContext,
): { relicFlatBonus: number; relicMult: number } {
  let relicFlatBonus = 0;
  let multAddSum = 0;
  let multTimesProduct = 1;

  for (const relic of owned) {
    const mod = relic.hooks.onScore?.(ctx) ?? {};
    relicFlatBonus += mod.flatBonus ?? 0;
    multAddSum += mod.multAdd ?? 0;
    multTimesProduct *= mod.multTimes ?? 1;
  }

  const relicMult = (1 + multAddSum) * multTimesProduct;

  return { relicFlatBonus, relicMult };
}
