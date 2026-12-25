# w2-structure 交付说明（0.12.5）

分支 `claude/w2-structure`，基于 `fix-0.12.5` 的 de723381。八条都做了，没有改变玩家看得到的东西。引擎仍是 44，`golden.json`、`goldenLoadout.json` 没有变。`npm run econ` 的输出和 de723381 逐字节相同。

**有一处没照任务写的做：** `gate.keep()` 放在发 `open` **之后**，不是之前。放在之前会把一部分老玩家的任务和战令锁回去，见第 1 节第 8 条。

## 1. 每条的状态

| 条 | 状态 | 提交 |
|---|---|---|
| 1 `game.ts` | 做了。拆出 `lateSave.ts`（存档晚到时怎么接）和 `matchLoop.ts`（一局的时钟和每帧） | 70e78975 |
| 2 `engine.ts` | 做了。拆出 `engineCodec.ts`（状态、哈希、快照、恢复）和 `entities.ts`（造守卫、建筑、小兵） | 471a69f4 |
| 3 挪到 `src/shared/` | 做了。除了 `i18n`、`version`、`products`，还有它们带着的 `lang/`、`lazy`、`faultReport` | 4165f88a、4df3c920 |
| 4 `meta/core`、`meta/ui` | 做了。`percent` 从三份并成一个文件，里面有两种写法，原因见下 | 7963cb3f |
| 5 `Subs`、`SystemEntry` | 做了。30 个面板改用 `Subs`，五张入口卡继承 `SystemEntry` | 6f0aa1a8 |
| 6 `BattlePage` 的定时器 | 做了。跟 `HomeScreen` 的 5 秒定时器走 | a9bb9804 |
| 7 死导出 | 删了 4 个：`digitSize`、`loadFx`、`LineId`、`econLedger` 的 `Entry` | c0981c16 |
| 8 `gate.keep()` | 做了，位置和任务写的不同 | 5832ea62 |

**第 4 条，百分数为什么留两种。** `added(n)` 用我们自己的文案（“+12%”），`percent(n)` 用浏览器的本地格式。俄语和西语里两种读起来不一样，后者在数字和百分号之间有空格。并成一种就会改文案。

**第 5 条，没有改的。** 皮肤的三个面板（`SetsPage`、`SkinPanel`、`SkinsPage`）只有一个 `skins.watch()` 要停，套上 `Subs` 反而更长。

**第 6 条，为什么不用 D681 的每秒时钟。** `SecondClock` 是给每秒变的倒计时用的，没人听的时候会停。主页平时没有倒计时，挂上去就要每秒醒一次。现在 `MetaPanel` 有一个可选的 `tick()`，`HomeScreen` 的定时器到点先叫当前页，再画红点和引路。周期、盖着面板也重画、主页收起就停，这三点都和原来一样。

**第 7 条，还剩一个。** `metaState.ts` 的 `PoolState` 也没人用，那个文件不归本线，没有动。

**第 8 条，为什么在 `open` 之后。** 老存档（0.7.x）的指挥官等级是在 `open` 里补发的。放在之前，记下的是补发前的等级。例如 12 关全三星的老存档会补到 5 级，任务和战令本该照旧开着，却会锁上，和 D690 相反。`core/metaHub.test.ts` 加了一条测试守着这个顺序。

## 2. 行数

| 文件 | 拆前 | 拆后 |
|---|---|---|
| `src/app/game.ts` | 493 | 368 |
| `src/app/matchLoop.ts` | 新 | 132 |
| `src/app/lateSave.ts` | 新 | 47 |
| `src/sim/engine.ts` | 485 | 396 |
| `src/sim/engineCodec.ts` | 新 | 115 |
| `src/sim/entities.ts` | 新 | 71 |
| `src/sim/combat.ts` | 304 | 287 |
| 五个 `*Entry.ts` 合计 | 183 | 111 |
| `src/app/meta/ui/SystemEntry.ts` | 新 | 36 |
| `src/app/meta/ui/Subs.ts` | 新 | 29 |
| `src/app/meta/ui/percent.ts` | 新 | 16 |
| `src/app/meta/home/BattlePage.ts` | 76 | 85 |

`BattlePage` 多出来的是 `tick()` 和 `Subs` 的几行。480 行以上的还有 `shop.test.ts`（491）和 `view/art.ts`（490），不在本线范围。

## 3. 层间依赖现状

不算测试，数字是 import 的条数：

| 从 | 到 |
|---|---|
| `sim` | 没有 |
| `shared` | 没有 |
| `net` | `sim` 1 |
| `view` | `sim` 77，`shared` 7，`assets` 6 |
| `platform` | `shared` 2，`test` 1 |
| `server` | `sim` 8，`net` 2 |
| `app` | `sim` 148，`shared` 67，`view` 58，`platform` 33，`net` 5，`test` 3 |
| `src/*.ts`（入口） | `app` 12，`platform` 4，`shared` 1 |

`view`、`platform`、`net`、`sim`、`shared` 都不再引 `src/app`。

**`w2-lint` 写规则时要留的例外：**

- 测试台，不是 `*.test.ts` 但引 `src/test`：`platform/playgama/testPlayer.ts` 一处，`app` 里三处。
- 测试里还倒着引 `app` 的：`platform/names/NameFilter.test.ts`（`arena/nameList`），`sim/setup.test.ts`（只引类型 `LoadoutSide`），`view/atlasPreload.test.ts`（`save`、`settings`），`view/castleSkins.test.ts`（`skins/skinBook`）。
- `src/test/` 引 `app` 19 处，都是造存档和对局用的。

## 4. 要集成会话接的

1. **`STATUS.md` 第 125 行**：`src/app/lang/*.ts` 改成 `src/shared/lang/*.ts`。
2. **`scripts/lab/verify/online.mjs`** 改了一处：`g.simStep` 变成 `g.loop.simStep`。`w2-verify` 也在改这个目录，合并时留意。那边的新脚本如果直接碰 `game.simStep`，要改成 `game.loop.simStep`。
3. 历史文档（DECISIONS、各期计划、以前的交付说明）里的旧路径没有改。
4. `DECISIONS.md` 接第 5 节。

## 5. D 条目草稿

### D698 `src/shared/` 放各层都要用的东西
**问题。** `view` 和 `platform` 为了文案、版本号、商品编号倒着引 `src/app`。
**决定。** `i18n`、`lang/`、`version`、`lazy`、`faultReport`、`products` 放进 `src/shared/`。它不引任何别的层。`sim` 不引它。
**规矩。** 只有两层以上都要用、自己又不依赖别人的才放进来。

### D699 `Game` 拆出 `MatchLoop` 和 `LateSave`
**决定。** 一局的时钟、每帧推进、追帧、哈希上报归 `game.loop`。宿主存档晚到时的处理归 `game.late`。`Game.frame` 留一行转发，`boot` 和脚本照旧叫它。

### D700 `Engine` 拆出 `EngineCodec` 和 `EntityFactory`
**决定。** 状态字段仍全在 `Engine` 上，两个新类只拿着引擎，自己不存状态。新加一个状态字段，要写进 `engineCodec.ts` 的 `EngineState`、`state()` 和 `load()`。`stateOf`、`hash`、`snapshot`、`restore`、`addBuilding`、`spawnUnit` 留在 `Engine` 上各转发一行，因为测试和量测脚本有八十多处在用。

### D701 面板的订阅走 `Subs`，入口卡继承 `SystemEntry`
**决定。** 面板用 `Subs` 记下要停的东西，`drop()` 一次停完。通到某个系统的入口卡只写 `says()`。写法在 `docs/meta/kit.md`。

### D702 主页只有一个 5 秒定时器
**问题。** `BattlePage` 和 `HomeScreen` 各有一个。
**决定。** 页面写可选的 `tick()`，由 `HomeScreen` 的定时器叫。
**没选的。** 挂到 D681 的每秒时钟上：主页平时没有倒计时，会从每 5 秒醒一次变成每秒一次。

### D703 `gate.keep()` 在 `open` 之后叫
**问题。** 它原来借放在皮肤系统的 `open` 里。
**决定。** 由 `MetaHub` 每次发完 `open` 叫一次。必须在后面：老存档的指挥官等级是在 `open` 里补发的，先记就会按补发前的等级锁住任务和战令。

## 6. 检查

- typecheck、`check:filelength`、`check:classes` 通过；vitest 337 个文件、3662 条全过。
- 包体都在上限内，没有东西被拉进 boot：boot 936.5 kB（改前 936.7），`HomeScreen` 117.9（118.5），其余各块变化不超过 0.1 kB。
- `npm run econ` 能跑，输出和改前逐字节相同。
- 构建版在自己起的无头 Chrome 里（端口 5341）：
  - 空存档：直接进教学局，打完到结算。
  - 满级存档：主页、竞技场打一局、回主页、战役打一局。主页定时器 11 秒里走了 2 次，对局中不走。
  - 对局中取快照再恢复，哈希相同。
  - 两种存档的控制台都没有错误。
- `online.mjs` 两个浏览器联机一局（171 秒，中途断一次线再连上）：比了 5306 拍，哈希全部一致，中继没有 DESYNC。这也顺带验证了脚本里改的那一处。
- Playgama 配置能构建，没有打包成 zip。

## 7. 没验证的事

- 没有在真机上跑，也没有量帧时间。
- 没有上传 Playgama，也没有在它的宿主里试过。
- 宿主存档晚到（`LateSave`）只有单元测试，没有在真的慢宿主上试过。
- 看回放和观战没有在浏览器里点过，只有测试。

发现但没修的 bug：没有。
