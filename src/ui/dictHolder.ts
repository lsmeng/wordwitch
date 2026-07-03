/**
 * 轻量单例:PreloadScene 加载完 Dict 后存这里,HandScene 取用。
 * 只是运行期传值的容器,不持有任何引擎状态逻辑。
 */
import type { Dict } from '../engine/dict';

let dict: Dict | undefined;

export function setDict(d: Dict): void {
  dict = d;
}

export function getDict(): Dict {
  if (!dict) {
    throw new Error('Dict 尚未加载:必须先经过 PreloadScene。');
  }
  return dict;
}
