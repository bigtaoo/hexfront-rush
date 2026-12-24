# 修复和优化方案（0.12.5）

2026-12-24。依据：对 0.12.4（分支 `fix-0.12.3-names` 39f53abd，引擎 44，`META_LEVEL` 5）的全面审计。规矩沿用 `META-FIX-PLAN.md`：目录即归属、共享文件单一主人、一文件一 class、13 种语言一起改、每个决定一条 D。条目后括号里的编号（A1、B3、体验 2 …）是审计报告里的编号。

## 1. 总则

- **不动引擎规则。** `src/sim/` 的行为不改，`ENGINE_VERSION` 保持 44，现有 `golden.json` 一个字节不动。第 2 波里对 `engine.ts` 的拆分是纯搬家，哈希必须不变。
- **集成分支 `fix-0.12.5`**，从 `fix-0.12.3-names` 39f53abd 拉（集成会话第一步建，并把本文件提交进去）。每个会话在自己的 worktree 里开分支 `claude/fix-<id>`，开会话时 cwd 传 `D:\new\wt-names`，基于 `fix-0.12.5`。
- **集成会话**只合并、改共享文件、验收，一次合一个分支，合完跑 `npm run check`。全部合完后版本定为 0.12.5。
- **共享文件只有集成会话改**：`DECISIONS.md`、`STATUS.md`、`package.json`、`src/app/game.ts`、`src/app/boot.ts`（`fix-perf` 的图集懒加载除外，见 2.7）、`src/app/meta/core/metaState.ts`、`src/app/meta/core/metaBus.ts`。各会话把 D 条目草稿、要集成会话接的行、没做完的事写进 `docs/meta/fix/0.12.5/<id>.md`。
- **同时开的会话不超过 6 个**。遇到测试超时先单跑那条（`npx vitest run <file>`）再下结论。
- **不推送、不合 `main`、不发布、不写 Playgama 后台。** 这些等所有者点头。不跑 prettier。
- 每个会话交付时：`npm run check` 全绿；每条修复有一条先红后绿的测试；改了面板的，在 360×640 竖屏和 640×360 横屏、中文和德文下实际打开看过；新文案 13 种语言都加。
- **存档形状不变**（`META_V` 不涨）是默认。确实要加字段的，写进交付说明给集成会话加，不要自己改 `metaState.ts`。

### 1.1 集成会话先备好的公共部分

| 名字 | 给谁 | 含义 |
|---|---|---|
| `src/app/faultReport.ts`，类 `FaultReport`，`report(kind: string, detail?: string): void` | 所有会话调用；`fix-telemetry` 接上发送 | 一处上报出错。集成会话先放一个只计数的实现（每会话每种 kind 最多 5 条），`fix-telemetry` 把它接成 `js_error` 事件。预留的 kind：`save_fail`、`save_reset`、`save_newer`、`till`、`bus`、`panel`、`chunk`、`store_held` |
| 总线事件 `unlock {id}` | `fix-telemetry` 发，`fix-newbie` 听 | 一个系统由关变开（回主页时比较上次看到的开放集合） |
| 总线事件 `saveFail` | `fix-save` 发，`fix-newbie` 听 | 存档没能落盘，每会话一次 |

集成会话已备好（基于 `fix-0.12.5`）：

- 上报用共享实例：`import { faultReport } from '…/faultReport'`，`faultReport.report('save_fail', detail)`。没人听时先存着，`fix-telemetry` 用 `faultReport.onReport(f)` 接发送，接上时补发之前的。测试里自己 `new FaultReport()`。
- `metaBus.ts` 里已加 `unlock {id}`、`saveFail {}`，监听器抛错已接 `report('bus', …)`，2.4 第 7 条里留给集成会话的那一行不用再接。
- 各会话的 worktree 没有 `node_modules`，先在自己的 worktree 里 `npm ci`（不要做目录联接，删 worktree 时会连带删掉别人的）。
- `npm run check` 拆开并行跑：`typecheck`、`vitest run`、`check:filelength`、`check:classes`，四项都要跑。

## 2. 第 1 波：九个会话，文件互不重叠

D 号按块预留，用不完的作废。

| 会话 | 只改这些 | D 号 | 改经济表 |
|---|---|---|---|
| `fix-clock` | `core/metaClock.ts`、`core/fields.ts`、`core/adQuota.ts`、`pass/pass.ts`、`arena/arena.ts`、`arena/Ladder.ts`、`idle/idle.ts`、`shop/monthCard.ts`、`talent/talent.ts`、`exped/exped.ts`、`recruit/recruit.ts`、`rewards/rewards.ts` | D624–D631 | 否 |
| `fix-save` | `src/app/save.ts`、`src/app/metaSave.ts`、`core/metaMigrate.ts`、`src/platform/types.ts`、`src/platform/playgama/bridgeStore.ts`、`src/app/otherTab.ts` | D632–D637 | 否 |
| `fix-pay` | `src/platform/purchaseToken.ts`、`src/platform/playgama/bridgePayments.ts`、`core/till.ts`、`core/wallet.ts`、`shop/`（除 `monthCard.ts`）、`pass/PassBuy.ts`、`pass/PassPage.ts` | D638–D645 | 否 |
| `fix-telemetry` | `src/app/telemetry.ts`、`pageTelemetry.ts`、`perfSample.ts`、`faultGuard.ts`、`faultReport.ts`、`loadMarks.ts`、`i18n.ts`、`ui/PanelStack.ts`、`ui/PanelLayer.ts`、`MetaShell.ts`、`home/HomeGuide.ts`、`home/HomeDoor.ts`、`home/HomeLink.ts`、广告遥测类、新文件 `lazy` | D646–D655 | 否 |
| `fix-platform` | `src/platform/playgama/bridge.ts` 及其测试、`src/app/ads.ts`、`src/app/screens.ts`、`src/app/campaignUi.ts`、`arena/RatingBoard.ts`、`rewards/FlipPanel.ts`、`ui/MetaButton.ts`、`vite.playgama.config.js` | D656–D661 | 否 |
| `fix-newbie` | `home/EntryRail.ts`、`home/BattlePage.ts`、`home/HomeBars.ts`、`home/AdventurePage.ts`、`city/CityPage.ts`、`units/UnitsPage.ts`、`rewards/ResultStrip.ts`、`arena/` 的面板文件（`VersusPanel.ts` 等，不碰 `arena.ts`、`Ladder.ts`、`RatingBoard.ts`）、奖励图标说明、全部 `lang/` 文案 | D662–D675 | 否 |
| `fix-perf` | `ui/iconList.ts`、`ui/MetaIcon.ts`、`ui/PanelBook.ts`、`ui/MetaFit.ts`、`ui/Countdown.ts`、`ui/RewardTrack.ts`、`home/HomeScreen.ts`、`home/StillBoard.ts`、`core/metaHub.ts`（只加战力缓存）、`idle/IdlePanel.ts`、`mounts/MountsPanel.ts`、`mounts/NestPanel.ts`、`src/view/atlasPages.ts`、`src/app/atlasFigure.ts`、`boot.ts` 里 `lateArt` 一段 | D676–D683 | 否 |
| `fix-release` | `.github/workflows/ci.yml`、`scripts/`（不含 `scripts/lab`）、`ENGINE.md`、新建项目级 `CLAUDE.md`、新的 golden 测试文件、根目录计划文档的归档 | D684–D689 | 否 |
| `fix-tune` | `core/economy/`、`core/metaGate.ts`、`relics/pool.ts`、`relics/relics.ts`、`skins/skins.ts`、`scripts/lab/`、`docs/meta/calib-3.md` | D690–D697 | 是 |

两个会话都要加文案时：各自只在自己系统的 `lang/` 文件末尾加键；`fix-newbie` 之外的会话不改已有文案。

### 2.1 `fix-clock`：时钟异常不再丢东西

1. **不信不可能的现在**（A2）。`moment()` 里真实日早于构建日期常量，或比 `clock.day` 早超过一个大阈值（建议 30 天）时，按 HOLD 处理：日子停住、不 rewind、不写 `clock.at`。测试：月卡剩 25 天，钟跳到 2020 年读一次再恢复，仍剩 25 天。
2. **赛季戳只进不退**（A1）。`seasonStamp` 的 rewind 不下调；`pass.look` 和 `arena.turn` 只在存档季 < 当前季时结算。测试：12 月 3 日回拨到 11 月打开再恢复，战令档位、经验、已领列表、竞技场段位都不变，不多发赛季奖励。
3. **矿车不能循环刷**（B2）。回拨时不下调 `idle.at`，未来的 at 等真实时间追上；`begin()` 里把未来的 at 修到现在的那句去掉。测试：拨快 8 小时领满、拨回、再拨快，第二次领到 0。
4. **月卡每日宝石**在回拨后逐日拨快时不重复发（C2）。优先不加字段的做法（按已领日戳只进不退）；做不到就把需要的字段写给集成会话。
5. **天赋快照**改成当日滚动最小值（C1）。
6. **一次操作只读一次钟**（C3）：`exped.ts:125-133`、`recruit.ts` 的 `take`、`rewards.ts` 的 `match`、`adQuota.ts:26-31`，入口取一次 `moment()` 往下传。

验收：现有 ≤2 天回拨的测试一条不改全过。

### 2.2 `fix-save`：存档出错要留底、要让人知道

1. **损坏不覆盖**（A3）。`loadSave` 解析失败或结构不对时，把原串写到 `hexfront_save_bad`（只留一份）再返回新存档，`FaultReport.report('save_reset')`。
2. **写失败可见**（A3）。`SafeStore.setItem` 抛错时 `report('save_fail')` 并发 `saveFail`（每会话一次），之后每次 persist 继续重试。
3. **宿主拒写的键重试**。`BridgeStore` 的 held 键在 `visibilitychange` 和一个 30 秒定时器上重发，仍失败 `report('store_held')`。
4. **版本回退只读**（B6）。读到 `metaV > META_V` 时本会话不写 meta（原样带着走），`report('save_newer')`。测试：新形状存档经旧 `META_V` 读写一轮，原字段还在。
5. **网页版写盘合批**（性能 10）。同一任务里的多次 persist 合成一次（微任务），页面隐藏时立即落盘，规则和 `bridgeStore.ts:144` 一样。`rev` 仍每次加一。
6. `OtherTab.behind` 在异步存储上每次 persist 多一次读（C8）：有读在途时不再发。

### 2.3 `fix-pay`：付款和商店

1. **消耗成功后删掉单号**（A5）。`till.give` 消耗确认后把该键从 `pay.done` 删除。测试：两笔同 orderId，第二笔走 restore（列表令牌不带 externalId），照样到账。
2. **回执和列表合并令牌**（A4）。`buy()` 拿到回执后再读一次列表，同商品且缺一部分的那条和回执合成全令牌再记账；回执两部分都缺时以列表为准。测试：回执只有 orderId、列表只有 externalId，只发一次货。
3. **购买队列的 catch 上报**（B1）。`till.ts:143` 走 `FaultReport.report('till', …)`。
4. **`wallet` 的 mark 抛错不留半写**（B4）。抛错时仍 persist、仍 emit，并 `report`。
5. **已买的限时特惠不重新上架**（B7）。`offerBook` 的 `standing` 同时看 `bought`。
6. **`pops` 跨天清零**（C4）。
7. **连输三局的补给包不自动弹**，只亮入口红点；**周特惠**的 `loots >= 3` 改成指挥官 5 级或安装第二天（体验 7）。
8. **战令页**用 `till.priced('pass_gold')` 判断画不画付费栏（体验 11）。
9. 小项：`PassBuy.going` 放进 finally；`asked ??= catalog()` 不缓存被拒的 promise；`GoodsTile` 的 async onTap 抛错时弹 `ui.failed`（C11、C12）。
10. 记录：结账开始、结束（成功、取消、失败）各调一次 `hub.track('checkout_start' / 'checkout_end', …)`。

### 2.4 `fix-telemetry`：让外围系统可测

事件名和字段在 D 里定死，写进 `docs/meta/fix/0.12.5/telemetry.md` 一张表。

1. **所有外围事件和广告事件统一带** `session, days, commander, payer`（体验 1）。
2. `panel_open {id, via, ms}`（`PanelStack.open`；`ms` 是 `build()` 同步耗时）和 `page_turn {page}`（`MetaShell.go`），每会话每个 id 只报第一次，另外超过 100 毫秒的总报。
3. `guide_show {key}`、`guide_end {key, how: target | elsewhere | covered, ms}`。
4. `system_unlock {id}`（同时发总线 `unlock`）、`commander_up {lv}`。
5. `home_ready {ms, fallback}`：从 `ready` 标记到主页第一次画完，带是否走了 8 秒旧菜单兜底。
6. 主页长任务：显示期间用 `PerformanceObserver('longtask')` 累计次数和最长一次，离开主页时随 `home_leave` 发出；`page_hidden` 带当前页和顶层面板。
7. `js_error {kind, message, at, screen}`：接 `FaultReport`，再加 `error` 和 `unhandledrejection` 的内容（截断、每会话 ≤5 条）。`metaBus.ts:132` 的 catch 由集成会话接一行。
8. 外围四个广告位在按钮上屏时发 `ad_rewarded_offer`；月卡免看发 `ad_rewarded_free`。
9. `offer_show` 加 `auto`；`arena_end` 加 `power, foe_power`；`HomeDoor.elite()` 的 target 改成 `elite`。
10. **懒加载统一**（C10）：新 `lazy()`，失败重试一次，再失败 `report('chunk')`；语言包、页面、`ClimbShow`、`ResultRewards`、`EliteScreens` 改用它的行交给各文件主人或集成会话。
11. `i18n.ts:88` 的占位符改成全局替换（工程 15）。

验收：写一个测试列出全部事件名和字段，和文档表对得上；开发版里走一遍首开到升一次兵种，控制台打印的事件序列贴进交付说明。

### 2.5 `fix-platform`：宿主、广告、榜单

1. **全时段榜读取加 8 秒超时**，`screens.ts` 的 `topScores(...).then` 补 catch（B5）。
2. **昵称先截到 64 字符**再过滤（C5）。
3. **`bridge.test.ts` 拆开**：`BridgeStore` 那段挪到 `bridgeStore.test.ts`，假件放 `testBridge.ts`（工程 7）。这一步先做。
4. **广告失败有提示**（体验 8）：没播成或超时时 toast 一句；按钮在等待期间显示进行中。
5. **插屏自限**：每 2 局或距上次 ≥180 秒才请求，看回放的断点不请求。
6. **开局 +60 金广告加日上限**（建议 6 次，简报和失败重试合计）。
7. **没有广告的平台**：`flip_all`、`idle_rush` 改成每天免费 1 次；翻牌面板不再亮出拿不到的两张牌。只认“平台没有广告”，不认拦截器。
8. **榜单钳制**（B3）：`ratingOf` 里把 `pts` 钳到 `roomOf(rank)`；每日连胜判定改成 `m.day > streakDay`；新写一个算上榜分数的小类，把 `dailyWins` 钳到 `min(wins, 首次游玩以来的天数)`，`boot.ts:126` 和 `game.ts:279` 改用它的两行交给集成会话。
9. `MetaButton` 的 async onTap 抛错时弹 `ui.failed`（C11）。

### 2.6 `fix-newbie`：新玩家看得懂、知道前面有什么

1. **锁着的下一个入口**（体验 2）。王城页、冒险页、兵种页各显示下一个要开的系统的灰卡和“指挥官 N 级解锁”（现成的 `ui.unlockAt`），只显示一个。
2. **解锁公告**。听总线 `unlock`：回主页时用现成的 GuideMark 指一次入口，配一句这个系统是干什么的。竞技场、任务、战令、远征、天赋、突破、装备各补这一句。
3. **结算条两行提示**：还差 X 经验升到 N 级（有系统在那一级解锁时写出系统名）；活跃度再 +N 开下一个箱（体验 6）。
4. **竞技场常驻规则一句**：赢了加分，分满升段；连胜多加分；大段位不会掉。对战页双方战力下加“你占优 / 势均力敌 / 对手更强”（体验 3、9）。主按钮从章节换成段位那一次给一句说明。
5. **主页“今日”一行**：远征 0/1 · 首胜 2/4 · 矿车多久后满；全做完显示明天几点刷新（本地时间）。跨零点自己刷新；冒险页的每日挑战卡跨零点也刷新（C4）。
6. **战力反馈**：升级成功时顶栏战力数字跳一下并飘 +N（只动 transform 和 opacity）；顶栏王冠、宝石加“+”进商店。
7. **16 种奖励各一句“用途 + 来源”**，所有奖励图标点开都显示它和拥有数。
8. **存档失败提示**：听 `saveFail`，主页一条“进度未能保存”的提示。
9. **文案**（体验 10），13 种语言：
   - 矿车那句改成攒王冠（`home/lang/zh.ts:20`）。
   - 统一成哨塔、攻城、金币、兵种卡；神器“攻城槌”改“破城锤”。
   - 天赋“从明天起生效（UTC 时间）”改成倒计时。
   - “词条 / 洗练”改“附加属性 / 重置属性”；“首充”改“首购礼包”；成就名“统帅”改掉。
   - en 里 Castle 同时指王城和局内城堡，分开。
   - 其余 11 种语言对照这张表查同类问题，查不了的写进交付说明。
10. **竖屏结算**：拥挤时“再来 / 菜单”不用滚动也点得到（0.12.3 交付说明第 5 节）。

### 2.7 `fix-perf`：首屏和主页运行时

先在开发版里用 CDP 量一遍基线（boot 字节数、主页首次画完、打开装备背包和通行证的耗时、十连一次的主线程时间），改完再量，数字写进交付说明。

1. **图标清单瘦身**：`iconList.ts` 里给画师的 `desc` 挪到 `tools/` 下的 JSON；URL 表不再经 `relicText` 进 boot（只改 `ui/` 这边，不碰 `relics/`）。
2. **后两页图集和数字的 JSON 懒加载**，跟各自图片一起来；`atlasFigure` 和 `FRAMES` 处理帧表还没到的情况。
3. **面板分块**：mounts、gear、shop、skins、arena 的面板改成和通行证一样的懒加载，主页画完后空闲时预取。CSS 保持单表。通行证的碎块（`LevelBadge`、`RewardRow`、`metaTable`）并回去。
4. **`MetaFit` 只排变动的子树**，先批量读再批量写，文字和宽度都没变的跳过。
5. **主页一串事件合成一次重画**（微任务）；战力按存档 `rev` 缓存。
6. **`Countdown` 共用一个每秒时钟**，外壳隐藏或页面不可见时停；`IdlePanel`、`MountsPanel`、`NestPanel` 的定时器并进来。
7. **通行证轨道**改用 `KeyedList` 按等级做 key。
8. `StillBoard.settled` 改成比较三个数。

验收：boot 块比基线小；`npm run build` 后在构建版里实际打开每个懒加载面板。

### 2.8 `fix-release`：发布护栏和文档

1. **部署后验版本**：抓入口文件，断言含 `buildId.mjs` 生成的 `version+sha`；`check` 用 upload-artifact 交出 `dist`，`deploy-web` 下载后直接发。
2. **包体预算脚本**：boot、HomeScreen、meta css、三页图集各一个上限，超了失败，接进 `npm run check`。boot 的上限先定在当前值 +2%，等 `fix-perf` 合完由集成会话下调。`pixiPreload.mjs:35` 的过时注释改掉。
3. **CI 构建 Playgama 包**（不打 zip）；`pack_playgama.py` 固定 zip 时间戳并打印 sha256。
4. **版本一致性测试**：`STATUS.md` 首行版本等于 `package.json` 版本。
5. **带出战配置的 golden**：新文件钉 2 局非标准 loadout 的种子，现有 `golden.json` 不动。
6. **文档对齐**：`ENGINE.md` 补 `muster`、`remnants`、`fortune`、tick 顺序、目录表；删 `matchLaunch.engine.test.ts:26` 的死条件。
7. **项目级 `CLAUDE.md`**：一类一文件、500 行、不跑 prettier、check 命令、共享文件规矩。
8. **计划文档归档**：`META-PLAN.md`、`META-DEV-PLAN.md` 挪进 `docs/meta/` 标 archived；`UI-FIX-PLAN`、`UI-AUDIT`、`COUNTERPLAY` 挪进 `docs/archive/`。`STATUS.md` 里的表由集成会话改。

### 2.9 `fix-tune`：节奏和数值

每改一组跑 `npm run econ` 和 `npm run econ -- days`，结果写进 `docs/meta/calib-3.md`，12 项目标不能有一项变红。

1. **拆开首日和 10 级的扎堆**（体验 2）：任务 5→6 级，战令 5→7 级；神器 10→9，皮肤 10→11，天赋留 10。
2. **填后期空窗**：装备 15→13，坐骑 18→16。改完核对战力曲线、精英和远征的推荐战力。
3. **日常拿得满**（体验 6）：日箱阈值 30/60/100 改 30/60/90，周箱 500 改 420。
4. **神器**（体验 4）：第一次打开送一件指定神器；每周一次免费抽。`RELICS_WORN = 2` 而界面只用一格，查清是不是留的口子，写进交付说明。
5. **没有付款的平台**上三件带属性的赛季皮肤放进免费栏 30 级（体验 5）；有付款的平台不变。
6. **轻度付费兵种进度**仍是免费的 3 倍以上（0.12.3 交付说明第 5 节）：再量一次，能靠表收敛就收，收不了写清原因。

竞技场黄金以上的失败扣分（−10 → −8）**这一波不动**，等 `arena_end` 带回真实胜率。

## 3. 第 2 波：等第 1 波全部合进 `fix-0.12.5` 再开

这几条会动到很多文件，和第 1 波并行必然冲突。

| 会话 | 做什么 | D 号 |
|---|---|---|
| `w2-structure` | `game.ts` 拆出 `LateSave`、`MatchLoop`；`engine.ts` 拆出 `EngineCodec` 和实体工厂（哈希不变）；`i18n.ts`、`version.ts` 挪到 `src/shared/`，`products.ts` 的商品 ID 挪到 platform 能依赖的位置；`addUp`、`poolType` 进 `core/`，`percent`（三份并一份）、`tierFace`、`BuildingPic` 进 `ui/`；`ui/Subs` 和 `ui/SystemEntry` 收掉订阅样板和五个 Entry；`BattlePage` 的 5 秒定时器并进主页的；删 4 个死导出 | D698–D705 |
| `w2-lint` | 等 `w2-structure` 合完。eslint flat config 只开 5 条：分层 `no-restricted-imports`、`no-floating-promises`、`switch-exhaustiveness-check`、`consistent-type-imports`、`no-misused-promises`；tsconfig 加 `noImplicitOverride`、`noFallthroughCasesInSwitch`；试开 `noUncheckedIndexedAccess`，报错量写进交付说明，不强行开。接进 `npm run check` | D706–D709 |
| `w2-verify` | 和上面两个并行。`scripts/lab/verify/` 的 `sweep`、`crawl`、`styles` 接进 CI（无头 Linux 先在本地容器或 workflow_dispatch 试通），`loop`、`late`、`online` 放 workflow_dispatch；用构建版把中后期界面实走一遍（每个 `META_LEVEL`、360×640 和 640×360、中文和德文），截图和问题写进交付说明 | D710–D713 |

集成会话最后做：`DECISIONS.md` 按 D 号分卷到 `docs/decisions/`，根目录留索引，注明 D615–D619 是跳号；`STATUS.md` 的 Now 表改成每格一句话加链接，0.11 以前的历史挪到 `docs/history.md`；`META-FIX-PLAN.md` 和本文件补进文档表。

## 4. 合并顺序

1. `fix-release`（和谁都不冲突，先合，后面的合并就有预算和版本检查守着）
2. `fix-clock` → `fix-save` → `fix-pay`
3. `fix-platform` → `fix-telemetry`（集成会话接 `boot.ts`、`game.ts`、`metaBus.ts` 的几行和各处 `lazy()`）
4. `fix-perf` → `fix-newbie`（两边都动主页，后合的那个在浏览器里再看一遍主页）
5. `fix-tune`（最后合，合完重跑 econ）
6. 第 2 波：`w2-structure` → `w2-lint`，`w2-verify` 随时
7. 集成会话收尾：文档分卷、版本号 0.12.5、`docs/meta/fix/0.12.5.md` 总交付说明、全套检查和两种构建

## 5. 开工建议

- 第一批 6 个：集成、`fix-release`、`fix-clock`、`fix-save`、`fix-pay`、`fix-telemetry`。
- 有一个交付就补一个：`fix-platform`、`fix-newbie`、`fix-perf`、`fix-tune`。
- 每个会话的开场白：

  > 在 `D:\new\wt-names` 的仓库里，基于分支 `fix-0.12.5` 开 worktree 和分支 `claude/fix-<id>`。读根目录 `FIX-PLAN-0.12.5.md` 的第 1 节和你那一节，只做 `<id>` 这一线，只改表里归你的文件。每条修复先写一条会红的测试。做完跑 `npm run check`，把 D 条目草稿、要集成会话接的行、没做完和没验证的事写进 `docs/meta/fix/0.12.5/<id>.md`，提交到自己的分支。不推送、不合并、不碰 Playgama 后台、不跑 prettier。回答用中文。

- 集成会话的开场白：

  > 在 `D:\new\wt-names` 里从 `fix-0.12.3-names` 建分支 `fix-0.12.5`，提交 `FIX-PLAN-0.12.5.md`，按 1.1 备好公共部分并提交。之后按第 4 节的顺序一次合一个 `claude/fix-<id>` 分支，接各会话交付说明里留给你的行，每次合完跑 `npm run check`。全部合完做第 4 节第 7 步。不推送、不合 `main`、不碰 Playgama 后台。回答用中文。

## 6. 代码做不了、要所有者或真设备的

1. **真实支付**：2.3 的第 1、2 条是按推测的宿主行为写的防守，要在真实宿主上买两笔、其中一笔中途刷新，才算验过。
2. **真机**：`MetaFit`、主页重算、头像整页解码这三处的实际耗时和内存；D598 的跨标签检测在真实宿主上是否起作用。
3. **网页版不发任何遥测**。要不要给网页版接一个收集端，由所有者定。
4. **价格**：月卡 499 美分给 3300 宝石，同价宝石包只给 550。大包是不是只当锚点，由所有者定。
5. **有付款的平台上**赛季皮肤是否保留付费独占。
6. **昵称词表**和 zh、en 之外 11 种语言的文案，需要母语者看。
7. **发布**：合 `main`（会自动发布网页版，从 0.12.2 直接到 0.12.5）、推送、Playgama 上传、QA、发布到资格页，逐项问所有者。0.12.4 的包已打好未上传，建议跳过它直接传 0.12.5。
