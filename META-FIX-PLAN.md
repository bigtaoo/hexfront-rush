# 外围系统：修复和优化方案（0.12.2）

2026-12-23。依据：对 0.12.1（本地 `main` 83c595cd，引擎 44，`META_LEVEL` 5）的核对。规矩沿用 `META-DEV-PLAN.md`：目录即归属、共享文件单一主人、一文件一 class、13 种语言一起改、每个决定一条 D。

## 1. 总则

- **不动引擎。** `src/sim/` 任何会话都不改，`ENGINE_VERSION` 保持 44。需要改规则才能修的，写进交付说明，不动手。
- **集成分支 `fix`**，从 `main` 83c595cd 拉（还没建，集成会话第一步建）。每个会话在自己的 worktree 里开分支 `claude/fix-<id>`，开会话时显式传 cwd `D:\new\game`。
- **集成会话**只合并、改共享文件、验收，一次合一个分支，合完跑 `npm run check`。全部合完后版本定为 0.12.2。
- **共享文件只有集成会话改**：`DECISIONS.md`、`STATUS.md`、`GAMEPLAY.md`、`package.json`、`src/app/game.ts`、`src/app/matchLaunch.ts`。各会话把 D 条目草稿和要集成会话接的行写进 `docs/meta/fix/<id>.md`。
- **同时开的会话不超过 6 个**：再多整套测试会误报超时。遇到超时先单跑那条（`npx vitest run <file>`）再下结论。
- **不推送、不发布、不写 Playgama 后台。** 这些等所有者点头。
- 每个会话交付时：`npm run check` 全绿；每条修复有一条先红后绿的测试；改了面板的，在 360×640 竖屏和 640×360 横屏、中文和德文下实际打开看过。

### 1.1 已经备好的公共部分（集成会话，在 `fix` 上）

`core/metaState.ts`、`core/metaBus.ts` 归集成会话，下面这些已经加好，直接用，不要再改这两个文件；还缺字段就写进交付说明，并给集成会话发消息。

| 字段或事件 | 给谁 | 含义 |
|---|---|---|
| `online {day, n}` | `fix-rewards` | 当天按全额付过的联机局数 |
| `arena.foe` | `fix-arena` | `[键, 显示的名字]`：上次生成的对手 |
| `arena.told` | `fix-arena` | 已自动发、还没给玩家看的上季最高段位，−1 是没有 |
| `elite.day` | `fix-growth` | 每日重打上次付奖的那天（接替 `seen['elite.day']`） |
| `talentDay {day, at[30]}` | `fix-growth` | `day` 那天开始时的点数 |
| `mounts.nests[].n` | `fix-growth` | 放蛋时的 `mounts.n`，`lay` 已写入，`inside` 还没用；旧存档里的蛋是 0 |
| 事件 `late {id, items}` | `fix-pay` 发、`fix-home` 听 | 早先付的钱现在才到货 |

晋级特惠的待发不加字段，沿用 `offers.bought` 里 `TOP`、`LOSSES` 那种按名字记数的写法。

先定死的两个名字：`Wallet.gearRoom(): number`（背包还剩几格，`fix-core` 写）；`Till.priced(id: string): boolean`（这个商品读到了价格，`fix-pay` 写，现有的私有字段 `priced` 改名让位）。

## 2. 第 1 波：十个会话，文件互不重叠

D 号按块预留，用不完的作废。

| 会话 | 只改这些 | D 号 | 改了经济表 |
|---|---|---|---|
| `fix-arena` | `src/app/meta/arena/` | D549–D553 | 否 |
| `fix-exped` | `src/app/meta/exped/`、`core/economy/exped.ts` | D554–D558 | 是 |
| `fix-rewards` | `src/app/meta/rewards/`、`core/economy/rewards.ts` | D559–D563 | 是 |
| `fix-core` | `core/wallet.ts`、`core/fields.ts`、`core/metaClock.ts`、`core/tierTable.ts`、`core/economy/gear.ts` 和它们的测试 | D564–D568 | 否 |
| `fix-pay` | `core/till.ts`、`core/products.ts`、`src/app/meta/shop/`、`src/app/meta/pass/`、`src/platform/` | D569–D574 | 否 |
| `fix-home` | `src/app/meta/home/`、`src/app/meta/commander/` | D575–D579 | 否 |
| `fix-tasks` | `src/app/meta/tasks/` | D580–D582 | 否 |
| `fix-growth` | `src/app/meta/{talent,skins,mounts,relics,gear}/`、`elite/ElitePay.ts`、`elite/elite.ts` | D583–D588 | 否 |
| `calib-2` | `scripts/lab/`、`core/economy/power.ts`、`elite/eliteRival.ts`、精英关的对手表 | D589–D593 | 是 |
| `verify-upgrade` | 只加测试和 `docs/meta/fix/verify-upgrade.md`；发现缺陷就报给对应会话 | — | 否 |

`core/` 里没列出的文件谁都不改。两个会话都要碰同一个文件时，由表里先列出它的会话改，另一个把需求写进自己的交付说明。

### 2.1 `fix-arena`

1. **溢出积分带进下一小段**（`Ladder.ts:99-109`）。55/60 再加 25，升段后是 20 分，不是 0。到晋级赛门口时照旧停在满分，不带溢出。结算条显示的数和实际加的一致。
2. **跨月那一局按开打时的赛季结算**（`arena.ts:52-56`、`RatingBoard.ts:46-48`）。先 `turn()` 再记分，或者提交榜分时用开打那一刻的赛季前缀。测试：赛季最后一秒开打、下个月结束，新赛季榜上是降段后的分。
3. **对手名字进存档**（`RivalNames.ts:21-28`）。现在只存名字 id，从榜上读来的名字在内存里，刷新后同一个对手会换名。存下实际显示的字符串。
4. **不拿玩家自己的榜名当对手。** 读榜时去掉和本人显示名相同的行。
5. 上赛季奖励没领时现在是静默自动发：进竞技场页时补一个结算面板，列出发了什么。
6. 段位名文案现有三份（arena、tasks、pass），以 arena 的为准；另两处改引用的需求写进交付说明，由 `fix-tasks`、`fix-pay` 各自改。

### 2.2 `fix-exped`

1. **城堡血量继承失效**（`exped.ts:99-100`）。`castle === FULL ? mine : {...}` 在乘积恰好 100 时返回原配置，这场按满血打。去掉这个捷径，始终写入算出的值。测试用 125 × 80、200 × 50。
2. **对手强度不再只看竞技场大段**（D438）。基准改成"当前小段基准"和"玩家自己战力的 85%"两者取大，五场仍是 90% 到 130%。用 `scripts/lab/calib` 的量法量五场各自的胜率，目标第 1 场约 80%、第 5 场约 35%，量不到就调百分比，数字写进交付说明。
3. **商店买东西合成一次钱包写入**（`ExpedShop.ts:55-63`），扣款和发货同时落盘。
4. 竖屏第 4、5 场要滚动才看得到下一个对手：面板打开时滚到当前这一场。
5. 引导气泡盖住面板：面板开着时气泡让位。
6. 六种增益加进 `scripts/lab/econSim.ts` 的远征部分的需求，写给 `calib-2`。
7. 改完跑 `npm run econ`，12 个目标仍然全对上。

### 2.3 `fix-rewards`

1. **战役关卡奖励按难度打折**（`MatchPay.ts:38-43`）。关卡推荐战力 ÷ 我方战力：不低于 0.9 给 100%；每低 0.1 减 15 点，最低 40%；低于 0.7 时卡从 4 张减到 2 张。首通和星星的一次性奖励不变。目的是让反复刷 1-1 不再是最优解；打当前进度的关不受影响。
2. **联机奖励每天最多 5 局**（`MatchPay.ts:22,32`），第 6 局起只给经验。计数按 UTC 日懒重置。
3. **翻牌页关掉后保留"看广告翻另两张"**，直到离开结算。
4. **教程卡固定给民兵**（`core/economy/rewards.ts:37`，指定 id 0），和引导文案对上。
5. `FlipPanel.ts:80`：广告回调没来时 `asked` 一直为真。加超时或在广告结束事件里复位。
6. `SMALL_TIERS` 改用 `fix-core` 从 `tierTable.ts` 导出的那个；`fix-core` 没合进来之前先留本地常量，在交付说明里标出。
7. 改完跑 `npm run econ`，12 个目标仍然全对上；另跑一个"只刷 1-1"的玩家，确认每天收入明显低于正常打法，数字写进交付说明。

### 2.4 `fix-core`

1. **背包满时掉的装备按品质折锻造石**（`wallet.ts:174-177`）。给的数等于这件的分解值，不再一律 5。计数只数合法的装备项。
2. **越界的存档值夹到边界**（`fields.ts` 的 `int`）。`unitLv` 为 16 变成 15，不是 1。负数和非数字仍回默认。
3. **时钟回拨时原地改字段**（`metaClock.ts` 的 `moment()`），不用 `Object.assign` 换掉子对象，消掉"先取对象、后读日期"之间的竞态。
4. `Wallet.take` 的神器分支校验 id 在 1–5。
5. `tierTable.ts` 导出 `SMALL_TIERS`；`metaGate.ts` 不在本会话范围，`CITY_STAGE` 的重复定义留给集成会话。
6. 满包提示所需的"背包剩几格"查询函数放在 wallet 上，给 `fix-growth` 的装备面板用；函数签名先写进 `docs/meta/fix/core.md`，本会话第一件事就做，好让别人照着写。

### 2.5 `fix-pay`

1. **`Till.buy` 自己检查购买条件**：月卡是否还有余量、战令档位是否可买、特惠是否在期。现在只有界面在挡。
2. **月卡天数超过 60 天上限时，多出的天数折成宝石**（每天 100），不丢。补测试：剩 35 天时到两张迟到的月卡。
3. **晋级特惠在价格没读到时记下待发**（`offerBook.ts:193-198`），由 `wake()` 在价格到了以后补开。
4. **首充入口看这个商品有没有价格**。入口在 `home/homeEntries.ts:37`，属于 `fix-home`：本会话在 till 上提供 `priced(id)`，把要改的那一行写进交付说明。
5. **假付款只在开发构建里动态引入**（`src/platform/web.ts:1`）。验收：`npm run build:playgama` 之后在 `dist-playgama` 里搜不到假付款的类名。
6. **迟到的到货**：till 发一个总线事件，主页据此提示一次（提示本身由 `fix-home` 做）。
7. 两个标签页同时买：购买开始前重读一次存档里的 `pay.done`，已有这笔就不再发。
8. 平台读列表失败和空列表分开处理：失败时不清本地的待补发状态。
9. `pass.tier.*` 的段位名改成引用 arena 的那一份。
10. 把 `docs/meta/pay.md` 第 6 节的真付款清单按这次的改动更新，订单号一致性那一步放到第一位。

### 2.6 `fix-home`

1. **兵种页引导只在有兵可升时出**（`guideSteps.ts:32`、`HomeGuide.ts:74`）。教程输了或跳过时不指向空页；等第一次有兵可升再出。
2. **页签红点数的是"有几个入口有事可做"**，不是可领项目的总数；超过 9 显示 9+。
3. 首充入口按 `fix-pay` 的 `priced(id)` 显示。
4. 迟到的到货在主页提示一次（收 `fix-pay` 的事件）。
5. "获取更多"里补上"矿车产图纸"；`ui.sys.idle` 的显示名改成「矿车」，13 种语言一起（和建筑「金矿」不再重名）。
6. `home/` 和 `commander/` 里没有任何引用的文件：逐个确认后删掉，列进交付说明。

`fix-home` 依赖 `fix-pay` 的两个接口。先按 `docs/meta/fix/pay.md` 里写的签名做，`fix-pay` 合进 `fix` 后再变基一次。

### 2.7 `fix-tasks`

1. **补位循环不放进第二条"要资源才能做"的任务**（`TaskDraw.ts:24`）：升兵、升建筑、看广告三类当天最多出一条。测试：只开放第 1 期系统时抽 1000 天，没有一天出现两条。
2. **`instead()` 返回 null 时"换一条"置灰**（`TaskDraw.ts:29-32`），带一句说明。
3. 段位名改成引用 arena 的那一份。
4. "看一次广告"的任务在没有广告的平台上不进任务池。

### 2.8 `fix-growth`

1. **洗点后的局外加成第二天才生效**（`talent/talent.ts`）。洗点仍然免费、不限次；经济线里影响矿车和日常的那几项，按"今天开始时的点数"和"现在的点数"取小。堵住领矿车前切经济线、领完切回去。
2. **买皮肤合成一次写**（`skins/skins.ts:112-113`）：在 `spend(..., mark)` 里发放。
3. **藏品多余件和皮肤备份的扣减补 `spend` 遥测**（`skins/skins.ts:125,170`）。
4. **精英每日重打改用日戳字段**，和别的日常同一套回拨规则（现在是 `meta.seen['elite.day']`，`ElitePay.ts:74`）；`ElitePay` 发奖前查 `gate.open('elite')`。
5. **词条表改动时逐条替换失效词条**（`gear/affixes.ts:68-73`），不整件退回种子词条。测试：把一种词条置 0，洗练过的另外几条还在。
6. **装备面板在背包剩不到 10 格时提示**，结算掉落处也提示一次（用 `fix-core` 的查询函数）。
7. 厨房藏品组的加成改成建筑类（方案原文），或者保留"全体生命 +1%"并补一条 D 说明理由：本会话自己定，写进草稿。
8. 孵蛋的种类改成按这颗蛋放下时的序号取种子（`mounts/Nests.ts:66-70`），再放一颗不改变已熟那颗。

### 2.9 `calib-2`

只量和改数，不改面板。

1. **第 5 期满配少算的战力**（D545）。中段对等战力时满配方赢 57.6% ± 4.3。把装备、坐骑、皮肤、藏品的权重在 `core/economy/power.ts` 里重新拟合，跑 `calib.ts stack`，四组"对等战力"都落在 50 ± 4 以内。
2. **精英 42 关在 0.12.x 上重量。** 对手配装补上装备、坐骑、皮肤；先看 1-7、3-7、4-6、4-1（偏易）和 4-7、2-2、5-4（偏难）。目标胜率沿用 `docs/meta/elite.md`。
3. **神器**：守护石和攻城锤 1 级的胜率；神器加天赋叠加的胜率。权重偏小就一起改。
4. **重跑两条验收线**（`calib.ts finalgrown 400`，约 40 分钟）。+5% 在 1.1 倍处现在是 +7.7 点，离 8 点的线很近：改完权重后若越线，压权重，不动陡度。
5. `scripts/lab/econFacts.ts` 里写死的 1200 改成调 `topPower()`；`econTables1.ts` 兵营仍是 1 的那一处改对；模拟器把晋级赛算进连胜；三种限时特惠和远征的六种增益加进模拟。
6. 最后跑 `npm run econ` 和 `npm run econ -- pace`，结果贴进交付说明。

`calib-2` 的数会被 `fix-exped`、`fix-rewards` 的改动影响，所以它排在这两个之后合并，合并前在 `fix` 的最新提交上把第 4、6 步重跑一遍。

### 2.10 `verify-upgrade`

不写功能，只验证和加测试。

1. **老玩家升级**：从 `origin/main`（0.7.4）另开 worktree 打包，在浏览器里打出一份真实存档（过几关、拿几颗星、有精通），再用 `fix` 分支的构建打开。核对补发清单、星星、精通、旧外观。把这份存档做成夹具放进迁移测试。
2. **公平**：用一份养满的存档开每日挑战和联机，引擎拿到的配置和空存档逐字段相同（已有测试，补上第 5 期字段）。
3. **整圈真打**：空存档起真打，不用假结果。教程 → 领卡 → 升级 → 战力涨 → 下一局对手更强 → 竞技场一局 → 远征一轮（观察自然打出来的残血继承）→ 装备掉落。每步截图。浏览器面板在后台时约一秒一帧，要用 ticker 泵帧，结算迟到不算缺陷。
4. **`META_LEVEL` 降到 1–4 各走一遍首页**：高期的入口完全看不到。
5. **不带内购的平台**（网页版）：DOM 里搜不到任何付费入口。
6. **联机**：起中继（引擎 44），两个标签页连一局，逐 tick 比 `eng.hash()`，中继日志里没有 DESYNC。

## 3. 第 2 波：等第 1 波全部合进 `fix` 再开

这三个要改很多系统的 `lang/` 或图集，和第 1 波同时做会冲突。

| 会话 | 内容 |
|---|---|
| `copy` | 13 种语言的全部外围文案过一遍：术语一致（王冠、图纸、矿车、哨塔）、按钮不溢出、占位符齐全。每种语言出一张问题表，直接改。母语者审校仍然要所有者另找人，这一遍只保证没有硬伤。 |
| `art-3` | 清点图标：哪些还是占位木块。列表写进 `docs/meta/fix/art-3.md`，按首页入口 → 货币 → 兵种页 → 其余的顺序用 Blender 补齐（规矩见 `STYLE.md`），重打图集后核对三页都在 4096 以内。 |
| `ui-audit` | `UI-AUDIT` 全套在 `fix` 上过一遍，覆盖所有外围面板的竖屏、横屏；浴火火圈偏淡、十个突破特性的画面逐个看。发现的问题就地修。 |

## 4. 合并顺序

1. `fix-core`（别人依赖它的导出）
2. `fix-pay`
3. `fix-arena`、`fix-tasks`、`fix-growth`、`fix-home`（任意顺序；`fix-home` 在 `fix-pay` 之后）
4. `fix-exped`、`fix-rewards`
5. `calib-2`
6. `verify-upgrade`（它在第 5 步之后的 `fix` 上重走第 3 项）
7. 第 2 波三个
8. 集成会话：`CITY_STAGE` 去重、DECISIONS 收 D549–D593 里实际用到的条目、STATUS 和 GAMEPLAY 更新、版本改 0.12.2、`npm run check`、`npm run econ`、`npm run build` 和 `npm run build:playgama` 都打得出来，再合进 `main`。

## 5. 开工建议

第一批开 6 个：`fix-core`、`fix-pay`、`fix-arena`、`fix-exped`、`fix-rewards`、`fix-growth`。
有会话交付就补上 `fix-tasks`、`fix-home`、`verify-upgrade`、`calib-2`。

每个会话的简报照这个模板：

```
仓库 D:\new\game，从分支 fix 拉 claude/fix-<id>，在自己的 worktree 里做。
读 META-FIX-PLAN.md 第 1 节和第 2.x 节，只做 2.x 节列的事，只改表里归你的文件。
不改 src/sim、DECISIONS.md、STATUS.md、package.json；D 条目草稿和要别人接的行写进 docs/meta/fix/<id>.md。
每条修复先写一条会红的测试。交付前 npm run check 全绿；整套超时先单跑那条。
不推送，不合并，做完在交付说明里写：改了什么、量到的数、没做和没验证的。
```

## 6. 代码做不了、要所有者或真设备的

这些不进任何会话，0.12.2 合进 `main` 之后按顺序做，每一步单独确认。

| 事 | 谁 | 备注 |
|---|---|---|
| 中继和收集服务器升到引擎 44 | 所有者点头后做 | 推 `main` 之前；升完不能退回 0.7.x |
| 推 `main`（CI 会更新网页版） | 所有者点头 | |
| Playgama 后台填 18 个商品、建 `arena_rating` 榜 | 2026-12-24 都已做完 | 填表会删掉没列出的商品；表在 `docs/meta/pay.md` 第 7 节 |
| 真付款走一遍 `docs/meta/pay.md` 第 6 节 | 所有者 | 先验购买和补发两条路的订单号一致；再验断网补发、换设备恢复去广告 |
| 真广告三个点位、声音 | 真机 | |
| A16 上看主界面和结算的帧时间；坐骑拖动、装备面板的触屏 | 真机 | 量法见记忆里的真机一节 |
| Playgama QA 自检、发资格页、开流量 | 所有者点头，各问一次 | |
| 母语者审文案 | 所有者找人 | |
| 上线后一周 | 看遥测 | 用段位分布校基准表；精英七关的真人胜率；洗点、刷关的频率 |
