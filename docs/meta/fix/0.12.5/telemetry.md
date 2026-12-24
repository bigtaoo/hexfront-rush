# 0.12.5 `fix-telemetry` 交付说明

范围是 `FIX-PLAN-0.12.5.md` 第 2.4 节的十一条。分支 `claude/fix-telemetry-8a73ab`，从 `fix-0.12.5` 的 b718517b 开出。引擎、存档形状、文案、数值都没动。

| 方案里的条目 | 状态 |
|---|---|
| 1 公共字段 | 做完（D654） |
| 2 `panel_open`、`page_turn` | 做完（D647） |
| 3 `guide_show`、`guide_end` | 做完（D653） |
| 4 `system_unlock`、`commander_up` | 做完（D649），总线 `unlock` 也由这里发 |
| 5、6 `home_ready`、`home_leave`、`page_hidden` | 做完（D650） |
| 7 `js_error` | 做完（D648） |
| 8 四个广告位、月卡免看 | 做完（D651） |
| 9 `elite` | 做完（D652）；`offer_show.auto` 和 `arena_end.power, foe_power` 在别人的文件里，要集成会话接 |
| 10 `lazy()` | 工具和 `i18n.ts` 做完（D646）；其余五处要集成会话接 |
| 11 占位符全局替换 | 做完（D652） |

## 要集成会话接的行

`game.ts`、`boot.ts`、`metaBus.ts`、`metaState.ts` 都不用动。要接的全在 [telemetry-handover.patch](telemetry-handover.patch) 里，在仓库根目录执行：

```powershell
git apply docs/meta/fix/0.12.5/telemetry-handover.patch
```

补丁在 b718517b 上试过：类型检查干净，相关目录（arena、shop、elite、rewards、pass、ui）的测试通过，试完已退回。别的线里只有 `fix-clock` 改了其中一个文件（`arena/arena.test.ts`），改的不是同一处的话会自动对上；对不上就照下面手改。路径都在 `src/app/meta/` 下。

| 文件 | 位置 | 改成 |
|---|---|---|
| `arena/arena.ts` | 结算里 `delete seen[ON];` 之后、`Ladder.count(arena, won)` **之前** | 加 `const might = { power: hub.power(), foe_power: this.rival().power };`（算完分对手就换了） |
| 同上 | `hub.track('arena_end', said);` | `hub.track('arena_end', { ...said, ...might });` 总线上的 `arena` 不变 |
| `shop/offerBook.ts` | `seen()` 第一行 | 末尾加 `, auto = this.due(now) === o;`，下面的 `if` 改成 `if (auto) {` |
| 同上 | `hub.track('offer_show', { id });` | `hub.track('offer_show', { id, auto });` |
| `ui/MetaLang.ts` | `fetch()` 里 `(await this.packs[lang]!()).default` | ``(await lazy(this.packs[lang]!, `metaLang ${lang}`)).default`` |
| `arena/ClimbShow.ts` | `load()` 里 `import('./ClimbStrip')` | `lazy(() => import('./ClimbStrip'), 'climb')` |
| `rewards/ResultRewards.ts` | `load()` 里 `import('./ResultStrip')` | `lazy(() => import('./ResultStrip'), 'results')` |
| `elite/EliteScreens.ts` | `load()` 里 `import('./EliteParts')` | `lazy(() => import('./EliteParts'), 'elite')` |
| `pass/panels.ts` | 四个 `() => import('./X')` | `() => lazy(() => import('./X'), 'pass')` |
| 上面用到 `lazy` 的五个文件 | 文件头 | `import { lazy } from '../../lazy';` |
| `arena/arena.test.ts`、`shop/shop.test.ts` | 断言 `arena_end`、`offer_show` 的两处 | 见补丁 |

其余 `*/panels.ts` 和 `ui/PanelBook.ts` 里的 `import()` 也可以照 `pass/panels.ts` 改，不改也不影响这一版的事件。

另外三件要集成会话知道：

- **接完补丁或合进别的线之后，跑 `npx vitest run src/app/eventTable.test.ts`**。它拿代码里的事件和下面两张表比。第二张表已经写了 `auto`、`power`、`foe_power` 和 `fix-pay` 的 `checkout_start`、`checkout_end`，合之前和合之后都能过。别的线再加事件，在第二张表加一行。
- `fix-save` 用 `report('save_reset', '原因 长度')`。`js_error` 发出去之前会把五位以上的数字换成 `<n>`（防单号），所以长度到五位就看不到了。想看长度，可以改成千字节数。
- “上次看到的系统”只存在页面里，不进存档。一局里解锁了、没回主页就关掉页面，这次解锁不会被报。要补上就得在存档里加一个字段，由集成会话定，我没有加。

## 事件表

字段的写法：`?` 表示不一定有；`…` 表示运行时才知道的字段，在最后一栏里列出。标 **玩家** 的事件另外都带 `session days commander payer`。标 **外围** 的事件除此之外还带 `game_version`，而且开着一局时算进每局 40 条的预算（`MATCH_CAP`）。标 **新** 的是这一版加的。

**外围系统**

| 事件 | 字段 | 什么时候发 |
|---|---|---|
| `panel_open` | id via ms | 新，外围。面板打开。`via` 是它下面的面板，没有就是主页的页，再没有就是游戏画面（如 result）；`ms` 只算搭建，不算下载 |
| `page_turn` | page ms | 新，外围。主页翻到另一页，回到主页不算 |
| `guide_show` | key | 新，外围。引导的手指出现 |
| `guide_end` | key how ms | 新，外围。`how`：target 点了指的地方，elsewhere 点了别处、按了键或去了别的画面，covered 自己被盖住或指的东西没了 |
| `system_unlock` | id | 新，外围。回到主页时发现一个系统刚开放；同时在总线发 `unlock` |
| `commander_up` | lv | 新，外围。指挥官升级 |
| `home_ready` | ms fallback | 新，外围。主页第一次画完；`fallback` 是走了 8 秒旧菜单兜底。页面在后台时不计 |
| `home_leave` | to sec long longest | 新，外围。离开主页：去哪、待了几秒、长任务几次、最长几毫秒。浏览器不支持长任务时后两个是 -1 |
| `reward_grant` | from skin … | 外围。到账。`…` 是各种货物的数量：crowns gems xp card plans 等，只写有的 |
| `spend` | to skin? piece? … | 外围。付出，`…` 同上 |
| `purchase` | id cents first | 外围。付款到账 |
| `unit_up` | unit lv | 外围。兵种升级 |
| `build_up` | building lv | 外围。建筑升级 |
| `pull` | pool n how | 外围。招募 |
| `idle_claim` | hours full | 外围。领矿车 |
| `arena_end` | won rank points streak | 外围。竞技场一局结束 |
| `exped_step` | step won | 外围。远征一战结束 |
| `task_chest` | span i | 外围。开活跃宝箱 |
| `offer_show` | id | 外围。限时礼包出现 |
| `offer_buy` | id | 外围。限时礼包买下 |
| `talent_up` | node lv left | 外围。天赋加点 |
| `talent_reset` | points | 外围。天赋洗点 |
| `relic_up` | id lv | 外围。遗物升级 |
| `relic_worn` | id lv | 外围。遗物换上 |
| `ascend` | unit tier | 外围。兵种升阶 |
| `gear_forge` | id lv | 外围。装备强化 |
| `gear_worn` | id lv n | 外围。装备换上 |
| `gear_salvage` | n | 外围。装备分解 |
| `gear_reroll` | id held n | 外围。装备重铸 |
| `gear_reroll_take` | id fresh | 外围。重铸结果留新的还是旧的 |
| `mount_hatch` | id grade | 外围。坐骑出蛋 |
| `mount_merge` | id grade rides | 外围。坐骑合成 |
| `skin_worn` | kind id | 外围。皮肤换上或脱下 |
| `skin_up` | id stars by | 外围。皮肤升星 |
| `set_done` | id | 外围。一套集齐 |
| `frame_worn` | frame | 外围。头像框换上 |

**广告**

| 事件 | 字段 | 什么时候发 |
|---|---|---|
| `ad_rewarded_offer` | placement | 玩家。广告按钮上了屏。这一版起外围四个位也发：idle_rush free_pull flip_all hatch_rush |
| `ad_rewarded_click` | placement | 玩家。点了 |
| `ad_rewarded_reward` | placement | 玩家。看完给了 |
| `ad_rewarded_fail` | placement why | 玩家。没给 |
| `ad_rewarded_free` | placement | 新，玩家。月卡免看，直接给了 |
| `ad_inter_request` | world level | 玩家。要一次插屏 |
| `ad_inter_shown` | world level | 玩家。插屏出来了 |
| `ad_inter_skip` | world level why | 玩家。这次不要插屏 |

**对局和菜单**

| 事件 | 字段 | 什么时候发 |
|---|---|---|
| `match_start` | world level mode difficulty chapter stage session? game_version | 一局开始 |
| `match_end` | world level outcome reason duration_sec game_version stars mode difficulty chapter stage hold_sec? … | 一局结束。`…`：tile_pct tiles_me tiles_foe head_start rival_skill rival_income relief luck luck_help session days commander power tier payer |
| `tutorial_step` | step_index step_id match_sec … | 教学一步出现。`…`：从第二步起带 prev_done，上一步没东西可指时是 prev_skipped |
| `tutorial_step_end` | step_index step_id how step_sec | 教学一步结束 |
| `tutorial_completed` | steps_done wall_sec how last_step match_sec … | 教学走完。`…`：last_done 或 last_skipped，最后一步已经结束时才有 |
| `tutorial_skip` | step_index step_id match_sec wall_sec via | 教学没走完就离开 |
| `brief_open` | world level | 打开简报 |
| `brief_back` | world level sec_on_brief | 从简报退回 |
| `menu_click` | target screen session sec | 点了一个入口。`target` 新增 `elite`，以前算在 `campaign` 里 |
| `first_flip` | session … | 第一次翻牌。`…`：world level match_sec sec |
| `first_win` | session matches … | 第一场胜。`…`：world level mode duration_sec |
| `mastery_up` | ups to2 to3 tiers top top_tier game_version … | 熟练度升阶。`…` 没有别的字段，只是代码里由外面传进来 |
| `reward_unlock` | kind key via at game_version … | 解锁外观。`…` 同上 |

**页面、性能和错误**

| 事件 | 字段 | 什么时候发 |
|---|---|---|
| `js_error` | kind message at screen game_version | 新。`kind`：error、rejection，或 `FaultReport` 的种类（save till bus panel chunk frame 等）。`message` 清洗过、最多 120 字符；`at` 只有文件名和行列号 |
| `page_hidden` | screen world level mode? match_sec tutorial_step tapped sec page panel … | 页面进后台。新增 `page`（主页的页）和 `panel`（最上面的面板），不在主页时是空的。`…`：对局里的 tile_pct tiles_me tiles_foe |
| `page_back` | screen away_sec match_sec sec | 页面回到前台 |
| `load_stage` | stage ms net game_version | 加载走完一段 |
| `ready_sent` | by ms frames cover … | 告诉宿主可以开始。`…`：screen in_view game_version |
| `first_frame` | ms … | 第一帧。`…` 同上，另有 cover |
| `early_beat` | n sec ms frames hidden … | 第一分钟每 5 秒一条。`…` 同上 |
| `seen_3s` | ms frames fps … | 画面看了 3 秒。`…` 同上 |
| `seen_10s` | ms frames fps … | 画面看了 10 秒。`…` 同上 |
| `first_pointer` | ms drawn seen_ms … | 第一次碰屏幕。`…` 同上 |
| `first_tap` | screen sec | 第一次点击 |
| `audio_open` | sec game_version … | 打开声音。`…`：ctx_ms chain_ms early tap_ms resume_ms |
| `gpu_warm` | page upload_ms settle_ms screen sec game_version | 一页图集上传到显卡 |
| `frame_stall` | ms frames … | 画面停住。`…` 同 `first_frame` |
| `frame_resume` | gap_ms ms … | 画面恢复。`…` 同 `first_frame` |
| `long_frame` | … | 对局里一帧特别长：frame_ms match_sec since_bld_down_ms since_warm_ms warm_page quality units mode loaf loaf_ms script_ms render_ms style_ms top_script top_script_ms top_invoker game_version |
| `performance_sample` | … | 一段帧时间统计：target_fps window_ms active_ms frame_count fps_avg fps_p10 frame_time_*_ms frames_over_*ms 和三个错误计数 |
| `pause_stale` | source held_sec match_sec sec | 宿主或广告的暂停没有收回，玩家按掉了 |
| `pause_hint` | held_ms | 提示玩家可以按掉暂停 |

## 别的线加的事件和字段

合之前代码里没有，合之后有；测试两边都认。

| 事件 | 字段 | 来自 |
|---|---|---|
| `offer_show` | id auto | 上面的补丁。`auto`：自己弹出来的，不是玩家点开的 |
| `arena_end` | won rank points streak power foe_power | 上面的补丁。双方开打时的战力 |
| `checkout_start` | id cents | `fix-pay`。写这份说明时它还没提交，字段以它的说明为准 |
| `checkout_end` | id cents how | `fix-pay`，同上 |

## 一个会话最多多少条

| 事件 | 上限 | 平常 |
|---|---|---|
| `panel_open`、`page_turn` | 每个面板、每一页各一次（现在 48 个面板、5 页）；超过 100 毫秒的另加，两种合计最多 10 条 | 新玩家 3～8 |
| `guide_show`、`guide_end` | 各 12 | 各 3～6 |
| `system_unlock` | 系统总数 19 | 第一次打开 2～3，以后 0～1 |
| `commander_up` | 升几级几条 | 0～2 |
| `home_ready` | 1 | 1 |
| `home_leave` | 8 | 每局 1 |
| `js_error` | 没人接的错误 5，游戏自己接住的 10；同一条只报一次；不占对局预算 | 0 |
| `ad_rewarded_offer`（外围四个位） | 12 | 0～4 |
| `ad_rewarded_free` | 这几个广告位的每日次数 | 没有月卡就是 0 |
| `page_hidden` | 12，没有变，只加了字段 | 1～2 |

对局开着时，外围事件仍算在每局 40 条里。页面刚起来、还不知道玩家情况时，外围事件先存着，最多 20 条。

## 开发服务器走了一遍

2026-12-24，`npm run dev`，端口 5232，网址加 `?tele`，空存档，英文界面。下面去掉了重复的公共字段和 `early_beat`、`load_stage`、`gpu_warm` 一类的性能事件。版本号还印 0.12.4，因为 `package.json` 归集成会话改。

第一次打开（`&speed=4`，教学局打输了）：

```
match_start        tutorial 1-1, session 1
first_frame
tutorial_step      {step_index:0, step_id:mine}
first_tap          {screen:match, sec:55}
first_flip
tutorial_step_end  {0 mine, how:done, step_sec:95}
tutorial_step      {1 barracks}
tutorial_step_end  {1 barracks, how:done, step_sec:31}
tutorial_step      {2 event}
tutorial_completed {steps_done:2, how:match_end, last_step:2, match_sec:167, wall_sec:65}
mastery_up
match_end          tutorial, lost, razed, 167 秒
ad_inter_skip      {why:early}
system_unlock      {id:units}
system_unlock      {id:recruit}
home_ready         {ms:135, fallback:false}
guide_show         {key:home.recruit}
guide_end          {key:home.recruit, how:target, ms:7307}
panel_open         {id:recruit, via:battle, ms:3}
reward_grant       {from:pull, card:10}
pull               {pool:units, n:1, how:free}
page_turn          {page:units, ms:6}
```

这时有卡没有金币，升不了兵。重新打开（`&speed=8&autoplay`，蓝方自己打），赢下 1-1 后升级：

```
home_ready         {session:2, ms:188, fallback:false}      ← 没有重报 system_unlock
guide_show         {key:home.adventure}
guide_end          {key:home.adventure, how:elsewhere, ms:7907}
menu_click         {target:campaign}
home_leave         {to:brief, sec:9, long:3, longest:132}
match_start        campaign 1-1
reward_unlock      {kind:title, key:0, via:mastery, at:8}
match_end          campaign 1-1, won, razed, 113 秒, 2 星
first_win          {matches:2}
reward_grant       {from:match, crowns:30, xp:20, card:4}
commander_up       {lv:2}
reward_grant       {from:first_win, crowns:20}
reward_grant       {from:campaign, crowns:100, plans:2, gems:5, card:4}
panel_open         {id:rewards.flip, via:result, ms:1}
reward_grant       {from:flip, crowns:40}
ad_inter_skip      {why:early}
guide_show         {key:home.units}
guide_end          {key:home.units, how:target, ms:2457}
page_turn          {page:units, ms:1}
guide_show         {key:home.raise}
guide_end          {key:home.raise, how:target, ms:1625}
panel_open         {id:units.page, via:units, ms:2}
guide_show         {key:home.raiseNow}
guide_end          {key:home.raiseNow, how:target, ms:7845}
spend              {to:unit_up, card:4, crowns:20}
unit_up            {unit:0, lv:2}
```

接着在控制台假装切到后台再回来，又抛了一个错 `walk test "some nickname" id 1234567890`，然后翻回主页、进 1-2：

```
page_hidden        {screen:menu, page:units, panel:units.page, sec:93}
page_back          {away_sec:2}
js_error           {kind:error, message:"Error: walk test <text> id <n>", at:""}
page_turn          {page:battle, ms:0}
menu_click         {target:campaign}
brief_open         {campaign 1-2}
home_leave         {to:brief, sec:23, long:0, longest:0}
match_start        campaign 1-2
```

这一遍不是手机上的真实体验：浏览器面板没有显示在屏幕上，不给动画帧，我用 16 毫秒的定时器顶替；第二局由电脑代打。所以帧率、停顿、每步用时这些数字都不能当数据看，只有事件的先后和字段可信。

## 检查

`npm run typecheck`、`npx vitest run`（298 个文件，3418 条）、`npm run check:filelength`、`npm run check:classes` 四项都过。接上补丁后，类型检查、`arena`、`shop` 和事件表测试也过。

## 没做完和没验证的

- 上面“要集成会话接的行”没接之前，`offer_show` 没有 `auto`，`arena_end` 没有双方战力，五处懒加载失败不会重试也不会上报。
- 没在 Playgama 上验证过。真实平台上只看过代码路径：新事件和旧事件走同一个 `Platform.track`。
- 外围四个广告位的 `ad_rewarded_offer` 只有测试，没在真浏览器里见过：网页版没有激励广告，按钮不出现。`ad_rewarded_free` 也只有测试。
- 有些浏览器会记住一次失败的 `import()`，重试还是失败。那时 `lazy()` 只多等 0.4 秒，然后照样上报。
- 长任务只有 Chrome 系浏览器给，Safari 和 Firefox 上是 -1，读数据时要排除。
- `PanelTele`、`LongTasks`、`GateTele`、`AdSight`、`HomeTele` 是新文件，测试和代码一起写的，没有单独看过测试先红。
- 0.12.4 和以前的数据里，进精英关算在 `menu_click` 的 `campaign` 里。跨版本比较时要把 `elite` 加回去。
- 方案里写的 `src/app/meta/MetaShell.ts` 实际在 `src/app/meta/ui/MetaShell.ts`，改的是后者。

## D 条目草稿

### D646 懒加载走一个 `lazy()`，失败重试一次

**问题。** 页面、结算条、语言包各自 `import()`，失败各自吞掉：玩家看到缺一块，我们什么都不知道。手机网络常常只断一下。

**改法。** 新 `src/app/lazy.ts`。第一次失败等 0.4 秒再要一次；还失败就 `report('chunk', 名字)`，错误照样抛给调用处。名字是我们自己写的固定词，不带网址。语言包先用上，其余各处由集成会话接。

**没选的。** 多次重试加退避：有些浏览器记住失败的 `import()`，多试没有用，只让玩家多等。失败后自动刷新页面：会丢掉正在打的一局。

**验证。** `lazy.test.ts`：第二次成功就当没事；两次都失败报一次、抛出原来的错。

### D647 面板和页各报第一次，慢的另报

**问题。** 外围有 48 个面板，玩家打开过哪些没有数据。每次打开都报又太多。

**改法。** `panel_open {id, via, ms}`、`page_turn {page, ms}`，每个会话每个只报第一次；搭建超过 100 毫秒的另报，合计最多 10 条。`ms` 不含下载时间。确认框和弹出提示不算。`page_turn` 比方案多带一个 `ms`，不然慢的那几条看不出多慢。

**没选的。** 会话结束时汇总成一条：玩家多半直接关页面，汇总发不出去。

**验证。** `PanelTele.test.ts`、`shell.test.ts`。

### D648 `js_error` 说出错在哪，不带玩家的内容

**问题。** `performance_sample` 只数错误个数，不知道是什么错。但错误信息可能带玩家的东西：`JSON.parse` 会引用存档的一段，收款的错误会带单号。

**改法。** 三个来源：没人接的错误、没人接的 promise、`FaultReport`。发之前清洗：引号里的内容、网址、邮箱、五位以上的数字、带数字的长串、非英文的词都换掉，只留一行、120 个字符；调用栈只取第一处的文件名和行列号。同一条只报一次，没人接的最多 5 条，`FaultReport` 的最多 10 条。不占对局预算：长局后段的错正是最想知道的。

**没选的。** 发整个调用栈：太长，也可能带网址参数。只发错误类型：`TypeError` 一个词定位不了问题。

**已知的边界。** 不带引号的纯英文昵称出现在错误信息里时认不出来。查过 `src/app` 和 `src/platform` 里自己抛的错，没有一处带昵称。

**验证。** `faultText.test.ts`、`faultTele.test.ts`；在开发版里抛了一个带引号和长数字的错，两样都被换掉。

### D649 解锁和升级在回主页时比出来

**问题。** 系统开放没有自己的事件，存档条件满足了就算开了，不知道玩家什么时候得到什么。

**改法。** 回到主页时把开着的系统和上次比，多出来的发 `system_unlock {id}` 和总线 `unlock`。页面第一次看到的、宿主后来送来的存档，只当起点，所以老玩家装上新版不会一次报出所有系统。`commander_up {lv}` 听总线的 `level`。

**没选的。** 把“上次看到的”写进存档：要改存档形状，只为补上解锁后直接关页面的情况。留给集成会话决定。

**验证。** `GateTele.test.ts`：老存档第一次打开一条不报；教学后报 units 和 recruit；重开不重报（开发版里也看到了）。

### D650 主页多久画出来，离开时卡没卡

**问题。** 主页是分包加载的，慢到什么程度、有没有退回旧菜单，没有数据。

**改法。** `home_ready {ms, fallback}` 每页一次，从启动结束或来到菜单算起，取晚的那个。`home_leave {to, sec, long, longest}` 每次离开发一条，最多 8 条，带这段时间的长任务次数和最长一次。`page_hidden` 加 `page` 和 `panel`，知道人是在哪一页走的。页面在后台时不计时。

**没选的。** 每个长任务报一条：太多，而且逐条看不出什么。

**验证。** `HomeTele.test.ts`、`LongTasks.test.ts`、`HomeLink.test.ts`、`telemetry.test.ts`。

### D651 外围的广告按钮上屏才算一次机会

**问题。** 外围四个广告位只报点击，不知道多少人看见过，算不出点击率。月卡免看也没有记录。

**改法。** 面板打开时每 0.3 秒看一次带胶片图标的按钮是不是真的在屏幕上，看到就发一次 `ad_rewarded_offer`，然后停。每会话最多 12 条。月卡直接给的发 `ad_rewarded_free`，不算机会。

**没选的。** 面板一开就发：按钮可能在列表下面，或者要先翻完牌才出来，点击率会被压低。让每个面板自己报：要改四个别人的文件，以后新加的位又会漏。

**验证。** `AdSight.test.ts`、`HomeLink.test.ts`。没在有广告的平台上看过。

### D652 精英入口有自己的名字，占位符全部替换

**问题。** 从主页进精英关，`menu_click` 记成 `campaign`，两个入口分不开。另外同一句话里一个占位符出现两次时只换第一个。

**改法。** `HomeDoor` 进精英关记 `elite`。`I18n.t` 一次扫完整句，出现几次换几次；填进去的内容里就算有花括号，也不会再被替换；没给值的占位符原样留着。

**验证。** `HomeDoor.test.ts`、`i18nLoad.test.ts`。

### D653 引导的手指有没有用

**问题。** 主页的引导指着一个地方，不知道玩家是照着点了，还是绕开了。

**改法。** `guide_show {key}`，结束时 `guide_end {key, how, ms}`：点了指的地方是 target，点了别处、按了键或去了别的画面是 elsewhere，指的东西自己被盖住或没了是 covered。各最多 12 条。

**没选的。** 只报 target：分不清是没看懂，还是被别的东西盖住了。

**验证。** `HomeGuide.test.ts`；开发版里 target 和 elsewhere 都见到了。

### D654 外围和广告事件都带玩家的四个字段

**问题。** 新玩家很少，每条事件要能单独回答“是第几次来的、几级、付没付过钱的人”。以前只有 `match_end` 带。

**改法。** `playerFacts.ts` 给出 `session days commander payer`，由 `Telemetry.metaEvent` 和 `AdTelemetry` 统一加上，各系统不用自己写。启动时还不知道的先存着，最多 20 条，知道了再发。

**没选的。** 所有事件都带：启动和性能事件发生时还没有存档，也不需要。

**验证。** `playerFacts.test.ts`、`telemetry.test.ts`。

### D655 事件表由测试和代码对照

**问题。** 事件七十多个，文件头的说明和代码早就对不全，读数据的人只能翻代码。

**改法。** 这份说明里有一张全表。`eventTable.test.ts` 用 TypeScript 的类型检查器找出每个收 `TrackData` 的调用，读出事件名和字段，和表比。多一个、少一个、改了字段都会红，并印出代码里的字段。

**没选的。** 用正则找：事件名经常是变量或两选一，字段来自展开，正则读不出来。运行时记录：要走遍所有系统才齐。

**已知的边界。** 运行时才拼出来的字段只写成 `…`，靠表里的文字说明。这个测试要跑约 8 秒。

**验证。** 测试本身：表没写时列出全部事件，写完通过。
