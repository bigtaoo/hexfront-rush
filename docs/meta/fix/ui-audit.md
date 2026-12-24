# ui-audit 交付

从 `fix` cea4945e 起，分支 `claude/ui-audit`。外围全部面板在 360×640 和 640×360 下过一遍，展示页和真实面板都量，量出的毛病都修了。没有存档字段的改动。

## 1. 改了什么

| 看到的 | 改动 |
|---|---|
| 突破卡的来源按钮通向“还没做”的牌子：`elite` 这个面板 id 没有面板，精英战役在冒险页里 | `ascend/AscendBlock.ts` 改去 `home.adventure`；`ui/panelList.ts` 删掉 `elite`。`home/HomeScreen.test.ts` 加一条：每个面板 id 背后都有面板 |
| 指挥官页横屏时经验条被压扁；战力分解一项拆成两行 | `commander/commander.css` |
| 小数点一律是英文点；多句拼接、列举各写各的，换行时分隔号落在行首 | `ui/words.ts` 加 `decimal`、`listed`、`sentences`、`dotted`，十一处改用它们；`ui/words.test.ts` |
| 行标题放不下时把词从中间断开（德语“Gewöhnliches Ei”、日语的词） | 行标题先缩小字号，仍放不下才断：`ui/ListRow.ts`、`mounts/NestRow.ts` 加 `m-fitWord`，`ui/parts.css` 去掉 `overflow-wrap: break-word` |
| 远征商店的标题在西、意、俄语里挤出省略号；德语看广告、俄语史诗任务太长；中文“天小时”之间没有空格 | 改短文案 |
| `ui.fresh`、`ui.nav`、`ui.ready` 没人用 | 13 种语言都删 |

## 2. 量的结果

- 展示页：728 个视图（13 种语言 × 2 种尺寸）0 处问题。之后抽出共用的量测代码、改了行标题，又量了德、俄、中、日 224 个视图，仍是 0 处。
- 真实面板：全量 8294 个视图（13 种语言 × 2 种尺寸 × 前期、中期、养满三份存档）查出 42 条，去掉脚本自己的问题，真问题是上表那几处。改完后重量了相关语言的相关面板，0 处；**没有再跑一遍全量**。

量的是：横向溢出、词被断开、省略号、压住别的东西、点得到的地方太小。

## 3. 怎么重跑

先起开发服务器：`npx vite --port 5231 --strictPort`。

```
node src/app/meta/ui/showcase/measure.mjs --port 5231 --debug-port 9700 --jobs 4 [--langs de,ru]
node --import ./scripts/tsResolve.mjs src/app/meta/ui/showcase/measureReal.mjs --port 5231 --debug-port 9640 --jobs 6 [--langs de,zh] [--sizes 360x640] [--saves early,mid,full] [--views tasks,exped] [--shots <目录>]
```

`look.mjs` 是两个脚本共用的量法，`realStates.mjs` 是真实面板的清单和怎么打开它们。存档来自 `src/test/fullSave.ts`。

## 4. 突破特性的特效

`splashSweep`、`splashFall`、`splashRise`、`hitBlock` 四个在雪地、沙地、深绿地上单放看过，看得清，也分得开。

## 5. 图标

代码里用到的 199 个名字都有图，三页图集每边都在 4096 以内。

## 6. 没做、没验证

- 特效没有在真打里等引擎触发；其余六个突破特性只核对了代码。
- 横屏中文的截图联系表看了一张，其余 15 张只靠量测，没有用眼睛看。
- 没有上真机。
- 开发服务器上量的；正式构建的样式次序另由 `scripts/lab/verify/styles.mjs` 查。
