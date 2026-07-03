# 词典规格(build-dict.ts + dict.ts 的唯一真源)

> 目标(design §4.1):~500KB gzip、O(词长)级查询、支持前缀查询(实时合法性预览 + 平衡 bot 贪心找词)。
> **[决策]**:v1 用「排序词表 + 前缀压缩二进制 + 二分查找」,不上手写 DAWG。理由:满足全部性能/体积
> 目标,正确性风险远低于自写 DAWG,单测零歧义。日后若体积/速度不够再换 DAWG,dict.ts 接口不变。

## 源数据

- `public/assets/enable1.txt`:172,823 词,已排序、全小写、每行一词(公有领域 ENABLE)。

## 代码组织

前缀压缩的**纯编解码**(`filterWords`/`normalizeWords`/`encodeWords`/`decodeWords`)放
`src/engine/dictCodec.ts`(无 Node/Phaser 依赖),由构建期 `scripts/build-dict.ts` 与运行期
`src/engine/dict.ts` 共用。`build-dict.ts` 只做 Node 文件 I/O 与 CLI 入口,不被任何模块 import。

## build-dict.ts(构建期,`npm run build-dict`)

1. 读 enable1.txt,过滤到 `/^[a-z]{2,}$/`(丢弃异常行),去重,升序排序(ENABLE 已排序,兜底再排一次)。
2. **前缀压缩(front-coding)**写出 `public/assets/dict.bin`,格式:
   ```
   [4 字节 LE uint32] 词数 N
   然后 N 条记录,每条:
     [1 字节] shared = 与上一词共享前缀长度(首词为 0)
     [1 字节] suffixLen = 本词去掉共享前缀后的字节数
     [suffixLen 字节] suffix(ASCII a-z)
   ```
   (词长 ≤255、共享前缀 ≤255 对 ENABLE 恒成立;若越界 build 报错。)
3. 打印:词数、dict.bin 字节数、预估 gzip 体积(可选)。
4. **SCOWL 分级(tier)v1 暂缺**:`tier()` 先返回占位(见下)。SCOWL 合并留作后续任务,不阻塞 T02/T03。

## dict.ts(运行期,纯数据 + 纯函数)

加载 dict.bin(ArrayBuffer)→ 解码前缀压缩 → 内存中得到**升序词数组** `words: string[]`。

```ts
loadDict(buf: ArrayBuffer): Dict   // 解码前缀压缩,构建 words[](升序)
interface Dict {
  isWord(w: string): boolean;      // 二分查找,大小写不敏感(内部 toLowerCase)
  hasPrefix(p: string): boolean;   // 是否存在以 p 开头的词(二分下界 + 前缀比对)
  tier(w: string): number;         // 常用度分级;v1 SCOWL 缺失时:isWord→0(常用占位)、否则 -1
  size: number;                    // 词数
}
```

- `isWord('cat')===true`、`isWord('CAT')===true`、`isWord('zzzz')===false`、`isWord('q')===false`(单字母不收)。
- `hasPrefix('qu')===true`、`hasPrefix('zx')===false`。
- 查询实现用二分,`O(log N × 词长)`;在注释里记录一次基准(1e5 次 isWord 的耗时/次,应 <0.1ms)。

## 测试(tests/dict.test.ts)

- 用**小型内联夹具**(直接构造几十词的 dict.bin 或用 build 函数导出的纯函数在内存构建)测 isWord/hasPrefix/tier 边界,
  不依赖 172k 全量文件跑 CI。
- 另加一个「集成」测试:若 public/assets/dict.bin 存在则加载并抽查 isWord('witch')/isWord('quixotic')/!isWord('xyzzyq');
  文件不存在时该用例 skip(避免未跑 build-dict 时红)。
- build-dict 的前缀压缩编码/解码做一对往返单测(编码→解码==原词表)。
