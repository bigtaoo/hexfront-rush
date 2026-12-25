# w2-lint 交付说明（0.12.5）

分支 `claude/w2-lint`，基于 `fix-0.12.5` 的 905f896e。eslint 接上了，只开 5 条规则，现有代码全绿，已进 `npm run check`。引擎仍是 44，`src/sim` 没有改任何文件，golden 没动，正常情况下玩家看不到变化。找到并修了一处真会漏错的地方，见第 4 节。

## 1. 规则

配置在 `eslint.config.js`，命令是 `npm run lint`，查 `src`、`scripts`、`server` 里的 1357 个 `.ts` 文件。没有用任何预设，也没有排版规则。

| 规则 | 管什么 | 选项 |
|---|---|---|
| `no-restricted-imports` | 哪一层能引哪一层 | 见下表 |
| `no-floating-promises` | 没人管的 promise | 默认 |
| `no-misused-promises` | 把 async 函数交给不等它的地方 | 默认 |
| `switch-exhaustiveness-check` | 联合类型的 `switch` 要写全 | 写了 `default` 就算写全 |
| `consistent-type-imports` | 只当类型用的要写 `import type` | 放行 `typeof import('…')`，懒加载的块靠它写类型 |

`tsconfig.json` 加了 `noImplicitOverride` 和 `noFallthroughCasesInSwitch`。

每层能引什么（不算自己）：

| 层 | 能引 |
|---|---|
| `sim`、`shared` | 没有 |
| `net` | `sim` |
| `view` | `sim`、`shared`、`assets` |
| `platform` | `shared` |
| `app` | `sim`、`shared`、`net`、`view`、`platform`、`assets` |
| `server` | `sim`、`net` |

`src/*.ts`（入口）、`src/test`、`scripts` 本来就是把各层拼起来的，不限。

**例外。** 各层的 `*.test.ts` 都能引 `src/test`；`app` 的测试还能引 `scripts`（经济模拟和页面构建脚本）。另有 9 个文件，每个只放行写出来的那个模块：

| 文件 | 放行 | 原因 |
|---|---|---|
| `platform/playgama/testPlayer.ts` | `test/metaRig` | 测试台，成品不引它 |
| `app/meta/arena/arenaRig.ts` | `test/metaRig` | 同上 |
| `app/meta/home/test/homeRig.ts` | `test/metaRig` | 同上 |
| `app/meta/ui/test/fakeNode.ts` | `test/fakes/fakeClassList` | 同上 |
| `sim/setup.test.ts` | `app/meta/core/loadoutSide` | 只引类型，核对两边的出战配置字段一致 |
| `platform/names/NameFilter.test.ts` | `app/meta/arena/nameList` | 虚拟对手的名字要能过昵称过滤 |
| `view/atlasPreload.test.ts` | `app/save`、`app/settings`、`scripts/atlasPreload.mjs` | 页头脚本自己读存档，要和正式的读法对上 |
| `view/castleSkins.test.ts` | `app/meta/skins/skinBook` | 每个皮肤都要有图 |
| `server/packCollector.test.ts` | `scripts/packCollector.mjs` | 测的就是这个打包脚本 |

**没查的：**

- `scripts/lab/verify/`：归验证线，配置里先跳过。那里只有 `fullSave.ts` 一个 `.ts`，单独查过，没有报错。
- 所有 `.mjs` 和 `.js`（包括 `scripts/cdp.mjs`）：它们不在 tsconfig 里，没有类型，五条里有四条查不了。
- 动态的 `import('…')`：`no-restricted-imports` 不看它。现在没有跨层的动态引用，以后有人写，lint 不会报。

## 2. 每条规则都试过会报

临时写了违规文件，看到报错后删掉。

- 分层：7 层各写一个普通文件和一个测试文件，每个都引一遍其他所有位置。该拦的全拦，该放的全放。`import type`、`export … from`、`export * from` 也会拦。
- 9 个例外文件：放行的模块通过，换成旁边另一个模块就报。
- 另外四条规则和两个 tsconfig 开关：各写一处，都报。

## 3. 改了哪些代码

| 种类 | 处数 | 在哪 |
|---|---|---|
| 只当类型用的引用改成 `type` | 6 | `server/staticFiles.ts`、`fxSheet.ts`、`guardView.ts`、`hudRail.ts`、`hudStatus.test.ts`、`exped.test.ts` |
| `switch` 写全 | 4 | `buildingView.ts` 补 `tower`；`eventFx.ts`、`TroopTally.ts`、`balanceMatch.ts` 补 `default`，各写了原因 |
| 去掉 `case` 贯穿 | 1 | `balanceMatch.ts`：`mysteryNothing` 和 `mysteryWin` 并成一段，两个种子的输出和改前一样 |
| 浮动的 promise | 1 | `CommanderPage.ts` 的 `ctx.gain` 加 `void`。出错由面板栈自己接住并上报，另外两个领奖页也是这样写的 |
| async 函数当事件监听 | 1 | `settings.ts` 换语言那段挪成 `relang()` 方法，步骤不变 |
| 补 `override` | 0 | 原来就写全了 |

没有用 `eslint-disable`。`game.ts`、`boot.ts`、`metaState.ts`、`metaBus.ts` 都没动。

## 4. 真问题

**修了：换语言时一个界面重画出错，会连累后面的。** `MetaLang.load` 换完词后逐个通知主页和面板重画。其中一个抛错，后面的就收不到通知，设置页等的 promise 也跟着失败，剩下的步骤全跳过：语言已经存成新的，菜单和设置页还是旧的字。现在每个单独接错，用 `faultReport` 报 `lang`，其余照常。先写了测试（`metaLang.test.ts`），改前是红的。这是读代码找到的，没有见过哪个界面真的抛错。

**看到但没修：** `platform/laterPayments.ts` 会把加载失败的 promise 一直留着，之后每次都失败。它只在开发服务器上用，不影响玩家。

原来就写着 `void` 的 promise 也逐个看过，其余的都有人接错。漏网的还有 `faultTele.ts` 兜底，它听 `unhandledrejection` 并上报。

## 5. `noUncheckedIndexedAccess` 试开的结果

共 492 处报错，没有开。

| 目录 | 普通文件 | 测试 |
|---|---|---|
| `src/sim` | 410 | 12 |
| `scripts/lab` | 19 | 0 |
| `src/view` | 13 | 0 |
| `src/net` | 6 | 0 |
| `server` | 5 | 0 |
| `src/app` | 0 | 11 |
| `src/platform` | 0 | 11 |
| `src/test` | 0 | 5 |
| 合计 | 453 | 39 |

按种类：直接用了可能是 `undefined` 的值 382 处，把它赋给或传给不收 `undefined` 的地方 79 处，拿它当下标 29 处，其他 2 处。最多的是 `economy.ts`（84）、`layoutTilt.ts`（54）、`cardLayout.ts`（43）、`troops.ts`（40）。

**建议：** 0.12.5 不开，之后单独开一条线做。`app` 和 `platform` 的正式代码已经是 0，剩下九成在 `sim`。大多是按队伍、按格子取数，补 `!` 就行，`!` 编译后不留痕迹，哈希不会变。但要逐处看，不能批量加：真可能越界的那几处才是开它的意义。没法只给某个目录开，因为 `app` 引了 `sim`，`sim` 的错会一起报出来。

## 6. 给集成的人

1. `CLAUDE.md` 的检查命令里加一行 `npm run lint`。
2. `.github/workflows/ci.yml` 不用改步骤，它跑的是 `npm run check`。文件开头那段列了 check 包含什么，可以补上 lint。
3. 验证线合进来以后，把 `eslint.config.js` 里 `ignores` 的 `'scripts/lab/verify/**'` 删掉，再跑一次 lint。
4. 合别的分支后要重跑 `npm install` 和 lint。新代码可能会报。
5. `package-lock.json` 只多了 90 个包，都是开发依赖，原有的包版本没变。

## 7. D 条目草稿

### D706 `npm run lint` 只开五条规则
**问题。** 分层、漏接的 promise、没写全的 `switch` 只靠人看。
**决定。** 用 eslint 和 typescript-eslint，只开五条：`no-restricted-imports`、`no-floating-promises`、`no-misused-promises`、`switch-exhaustiveness-check`、`consistent-type-imports`。`tsconfig` 加 `noImplicitOverride` 和 `noFallthroughCasesInSwitch`。lint 是 `npm run check` 的一步，CI 跟着跑。
**规矩。** 要关掉某一行，必须在那里写原因；多余的关闭注释会报错。`switch` 可以写 `default`，写了就表示其余的想过了。
**没选的。** 推荐预设和排版规则：报出来的多是写法，会盖住这五条。

### D707 各层能引什么，写在 `eslint.config.js` 的 `LAYERS`
**决定。** `sim`、`shared` 不引别的层；`net` 只引 `sim`；`view` 引 `sim`、`shared`、`assets`；`platform` 只引 `shared`；`server` 只引 `sim`、`net`；`app` 不引 `server`、`scripts` 和 `src/test`。测试可以引 `src/test`。
**规矩。** 例外写进 `EXCEPTIONS`，一个文件只放行一个写明的模块，并写原因。eslint 里后面的配置块会整个盖掉前面的同名规则，所以每块都由同一个函数生成完整的一份，不要手写补充块。
**限制。** 动态的 `import('…')` 不在检查之内。

### D708 换语言时，一个界面出错不连累别的
**问题。** `MetaLang` 换完词后逐个通知界面重画。一个抛错，后面的收不到，设置页也停在半路：语言存了新的，字还是旧的。
**决定。** 每个通知单独接错，用 `faultReport` 报 `lang`，`load()` 照常完成。
**规矩。** `void` 一个 promise 之前，先确认它的错误有人接。

### D709 暂不开 `noUncheckedIndexedAccess`
**问题。** 按下标取数可能拿到 `undefined`，TypeScript 默认不提醒。
**决定。** 试开有 492 处报错，422 处在 `src/sim`，这一版不开。要开就单独做一次，逐处看，不批量加 `!`。
**没选的。** 只给 `app` 开：它引了 `sim`，`sim` 的错会一起报。

四个号都用了。

## 8. 检查

- `npm run check` 整条跑通：typecheck；vitest 337 个文件、3663 条全过（比原来多 1 条）；`check:filelength`；`check:classes`；lint；构建和包体上限。
- 包体：boot 936.6 kB，上限 955.5；`HomeScreen` 117.9，上限 120.9。
- lint 在本机 17 到 28 秒。
- Playgama 配置能构建，没有打 zip。

## 9. 没验证的事

- 没有在浏览器里点过换语言，`relang()` 是原样挪过去的，也没有它自己的测试。
- CI 上 lint 要多久没有测，那边的机器慢一些。
- 没有上真机，没有上传 Playgama。
