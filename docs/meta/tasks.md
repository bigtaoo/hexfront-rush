# tasks：每日活跃度、每周条、七天签到、成就（第 2 期）

写给集成会话，以及要接着这里写的 `pass`、`arena`、`exped`、`shop`。

系统没开时（现在 `META_LEVEL` 是 1，这里要 2；或指挥官不到 5 级），玩家看不到任何新东西，`meta` 里的 `tasks`、`week`、`checkin`、`ach` 一个字节不变。老界面的 12 个成就照旧。

## 1. 做了什么

- **每日：** 打开游戏 +10、打完一局 +20 两条固定，另外四条按日期从 12 条的任务池里抽，每条 +20，合计 110。30 / 60 / 100 三个箱子，「全部领取」一次开完。每天可以免费换掉一条抽到的任务。
- **每周：** 活跃度同时进周条，150 / 300 / 500 三个箱子。
- **跨天、跨周：** 懒重置。攒够了没领的箱子自动补发，面板上有一条说明。
- **签到：** 七天一轮，断签不清零，一天一次；当天没签时主界面自己弹出来。
- **成就：** 原有 12 个补上奖励，老玩家已达成的也能领，只领一次；新加 22 个，分容易、中等、长期三组。
- 13 种语言。任务行点一下去做它的地方。

| 文件 | 内容 |
|---|---|
| `core/economy/tasks.ts` | 全部数字，调数值只改这里（照 `econ.md` 4.9；任务池的次数是自己量的） |
| `tasks/taskPool.ts` | 任务池：每条听哪个事件、怎么数、去哪里、属于哪一组 |
| `tasks/TaskDraw.ts` | 当天抽哪四条、换成哪一条 |
| `tasks/DayBook.ts` | 进度、活跃度、日箱和周箱、跨天跨周 |
| `tasks/LateNote.ts` | 「昨天的箱子已补发」那一条 |
| `tasks/CheckIn.ts` | 签到 |
| `tasks/achList.ts`、`AchBook.ts` | 34 个成就的表；达成、领取 |
| `tasks/tasks.ts` | `TasksSystem {day, check, ach}`：接总线、红点、`greets` |
| `tasks/TasksPanel.ts`、`CheckinPanel.ts`、`AchievementsPanel.ts`、`ActBar.ts`、`panels.ts`、`tasks.css`、`lang/` | 面板 |

`src/app/achievements.ts`、`src/app/achProgress.ts` 没有改动：原有 12 个的判定和显示不变。

## 2. 入口和给别的系统

- **入口：** `tasks`（主界面右侧，已经由 `home` 画好）、`tasks.checkin`（主界面左侧，也由 `home` 画好；任务面板里；以及自动弹出）、`tasks.achievements`（任务面板里）。
- **红点：** `hub.dots('tasks')` = 可开的箱子 + 今天没签 + 可领的成就。纯读，跨天后还没重置的存档也算得对。
- **`pass`：**
  - `activity {n, span?}` 只在这里发。补发的箱子不发 `activity`，所以战令经验不会重复。
  - 跨赛季的第一次打开游戏，`activity`（登录的 10 点）可能比 `pass` 自己的 `open` 处理先到。`pass` 收到 `activity` 时会先查赛季，已在合并后的代码上试过，不丢。
- **`arena`：** 发 `arena` 事件即可计数。成就读 `meta.arena` 的 `wins`、`best`、`bestStreak`；`best` 按「每个大段三个小段」算，3 是白银、6 是黄金、最高是王者。段位名现在是自己的词 `tasks.tier.3/6/15`，等 `arena` 有了段位名再对一遍，两边要一样。
- **`exped`：** 每走一步发 `expedStep`，通关发 `expedClear`；通关次数记在 `meta.stats['exped.clears']`。成就读 `meta.exped.n` 作为出征次数。

## 3. 契约够不够用

两处要补，都已做成补丁，见第 5 节：系统问不到「这里能不能放激励广告」；从叠着的面板里打开一个页面，页面会被当成面板叠上去，而不是翻过去。

## 4. D 条目草稿

### D440 活跃度的数字不动，每天免费换一条任务（2026-12-22）

`META-PLAN.md` 6.3 写「可以漏一条」，按数字算不成立：满分 110，漏掉一条抽到的是 90，够不到 100。数字照 `econ` 模拟过的保留，改为每天可以免费把一条抽到的任务换成另一条。已经做完的不能换，换来的不会是「要花东西」的那类。

**代价。** 真想拿第三个箱子的人，除了「打开游戏」以外每条都要做。

**没选的。** 把第三个箱子降到 90，或每条加到 25：产出和战令经验都要重新模拟。

### D441 抽任务分组，每天至多一条可能做不了的（2026-12-22）

任务池分三组：打着打着就会完成的（赢、翻牌、造金矿、地图事件、用史诗兵、竞技场、远征）一天至多三条；点一下就行的（招募、收矿车）至多两条；要花东西的（升兵种、升建筑、看广告）至多一条。四条由 `salt` 和日期决定，同一天怎么重开都一样。没解锁的系统、这里放不了激励广告、已经全部满级时，对应的任务不进池。

次数取中位数的两到三倍：40 局 AI 对 AI 里，一方每局翻 49 张牌、造 6 座金矿、碰 3 个地图事件、出 26 个史诗或传说兵。

**代价。** 刚解锁时池子小，几天里会见到重复的。

**没选的。** 四条完全随机：有的日子会抽到升兵种、升建筑和看广告三条，当天没有材料的人拿不到第三个箱子。

### D442 活跃度自动到账，箱子由玩家领；没领的跨天自动补发（2026-12-22）

做完任务活跃度立刻加上，不用逐条领。领取只有一次动作，就是开箱，「全部领取」把当天和本周能开的一起开。

换天或换周时，攒够了没开的箱子由系统补发，任务面板顶上写明补了几个箱子、里面是什么，关掉面板后不再出现。补发照样发总线 `chest`，但不发遥测 `task_chest`：那一项要数的是玩家自己来开的。没攒够的作废。

**代价。** 有人会发现不领也不丢，少一个每天点开的理由。红点和动画还在，够用。

**没选的。** 过期作废：玩家只会记得丢了东西。留着让他第二天领：两天的箱子要画两套。

### D443 签到按次数走，不按日期走（2026-12-22）

存档只有签过几次和最后一次是哪天，断签不影响下一格。时钟往回拨时，`MetaClock` 把日期压到今天，这天算已签。当天没签时，回到主界面弹一次，看过就不再弹，只留红点；领完自己关掉。人停在主界面上跨过零点时不弹，只亮红点。

**没选的。** 断签从头来：低频玩家永远到不了第七天。

### D444 旧成就从 `save.ach` 补奖励，领过的记在 `meta.ach.paid`（2026-12-22）

原有 12 个仍由 `save.ach` 一个数存，判定、横幅、老界面都不动；每个 30 宝石和 60 王冠。能不能领只看「达成了」和「不在 `paid` 里」，所以老玩家更新后一次能领完，重新打开也不会再领。

达成和领取分开，面板里有红点；不在登录时自动塞给他，老玩家要看得见这是补给他的。

**没选的。** 迁移时直接发：没有画面，也和「一次性奖励」的弹窗挤在一起。

### D445 新成就从存档读，不另外记数（2026-12-22）

22 个新成就都是「存档里某个数到了多少」：兵种等级总和与最高、招募次数、建筑等级总和、收矿车次数、竞技场胜场、段位、连胜、远征次数与通关、指挥官等级、签到次数。更新前做到的也算。一旦达成就记进 `meta.ach.got`，以后数字变小也不收回。同一个数的几档写成 I、II、III。

只有远征通关次数没有现成的字段，记在 `meta.stats`。

**没选的。** 每个成就自己记进度：存档多 22 个数，更新前做的也不算。

## 5. 要集成会话改的

**现在就改：**

- **激励广告，补丁 `tasks-ads.patch`**（`src/app/meta/core/metaHub.ts`、`src/app/game.ts`）：`HubDeps.adsPlay` 和 `MetaHub.adsPlay()`，`game.ts` 传 `() => platform.rewardedReady()`。不并也能跑，只是「看一次广告」永远不会被抽到。并入后，`tasks.ts` 里的本地类型 `Hub` 可以换回 `MetaHub`。
- **翻页，补丁 `tasks-pages.patch`**（`src/app/meta/ui/PanelStack.ts`、`MetaShell.ts`、`shell.test.ts`，带一条测试）：从叠着的面板里 `ctx.open('units')`，关掉所有面板并翻到那一页。不并时，「升一次兵种」「升一次建筑」会把兵种页、王城页当全屏面板叠在任务面板上，能用，但底下的页签不对。对所有系统都有用。
- **`pass` 的测试，补丁 `tasks-pass-test.patch`**（只有 `src/app/meta/pass/pass.test.ts`，**合并时必须一起打上**）：那里写的时候 `tasks` 还是空的，合并后打开游戏真的会有 10 点活跃度，主界面也真的会弹签到，8 个测试因此失败。产品行为是对的；补丁让那里的测试换用一个空的 `tasks`。两个真系统的衔接另有一条测试，在 `tasks.test.ts` 末尾。
- 三份补丁都在共享笔记目录，在仓库根目录用 `git apply` 打上。
- **`DECISIONS.md`**：并入第 4 节。
- **`META-PLAN.md` 6.3**：「可以漏一条」改成「每天可以免费换一条」（D440）。
- **`STATUS.md`** 的 Documents 表加一行：
  > | [docs/meta/tasks.md](docs/meta/tasks.md) | The day's tasks, the week's bar, the check-in and the achievements: the rules, the pool, what the other systems have to say on the bus. | current |

**等 `META_LEVEL` 升到 2 再改 `GAMEPLAY.md`**，「Achievements」那条之后加：

> - **Tasks** (`src/app/meta/tasks`, numbers in `src/app/meta/core/economy/tasks.ts`; D440–D445), from commander level 5: opening the game is worth 10 activity a day, a match played to its end 20, and each of four tasks drawn for the day 20 more. Chests open at 30, 60 and 100 activity; the same activity fills a week's bar with chests at 150, 300 and 500. One drawn task a day may be swapped for another. A task is only drawn when it can be done: its system is open, the host plays rewarded ads. Days and weeks turn at 00:00 UTC; chests that were full and not opened by then are given by themselves, and the panel says so.
> - **Check-in**: seven days of gifts, then the first again. A missed day costs nothing, the next visit goes on where the last one stopped. It comes up by itself once a day.
> - **Achievement rewards**: each of the twelve pays 30 gems and 60 crowns, once, also when it was earned before the update. Twenty-two more in three groups are read from what the save has (troop and building levels, recruits, the cart, the arena, the expedition, the commander, check-ins) and pay 20 gems and 60 crowns, 40 and 150, or 80 and 400.

## 6. 验证过的

- 类型、文件长度、一文件一类通过；全套测试通过（235 个文件，2376 个测试），跑的时候打着 `tasks-pass-test.patch`，基线是 `meta` 的 `14805eb`。不打这份补丁时 `pass.test.ts` 有 8 个失败。
- 广告和翻页两份补丁打上后，类型通过，`meta/ui`、`meta/core`、`meta/tasks` 的 491 个测试通过，之后撤掉，没有提交。
- **布局：** 13 种语言 × 360×640、640×360，三个面板、有内容和没内容的状态都量过，0 处问题；任务面板带着补发说明量的。横屏中、德、俄、日看过截图。

浏览器里的真游戏（`localhost:5243`，真的 `MetaHub` 和存档，过天过周用开发入口的 `days()`，没有改系统时间）：

- **空存档，`?meta=2`：** 指挥官 5 级之前没有入口、没有弹窗；到 5 级后入口带红点，签到自己弹出，领到 50 王冠后自己关掉。
- **打一局（1-1，自动对战，胜）：** 活跃度 10 → 30，翻牌 18、史诗兵 14、事件 1、胜 1 都记上；三个旧成就达成，红点 4。
- **领箱子、换任务、领成就：** 王冠 +40；翻牌换成了造金矿，之后换按钮消失；三个成就 +90 宝石、+180 王冠。
- **过一天：** 活跃度手工设成 60、只领了第一个箱子，过天后只补第二个，有说明；换了新任务，周条接着算，签到到第 2 天。
- **过一周：** 周条手工设成 300，两个周箱补发，周条归零重来；面板开着时跨过去也对；关掉后说明不再出现。
- **时钟往回退 8 天（重新加载）：** 日期压到今天，没有报错。
- **老存档（没有 `meta`，5 个成就，40 胜）：**
  - 不带 `?meta`（跑的时候 `META_LEVEL` 是 0）：老菜单，成就 5/12，`meta` 只有全空的初始值。
  - `?meta=1`：没有任务入口，四个字段都没动。
  - `?meta=2`：五个旧成就领到 150 宝石、300 王冠，重新加载后不能再领。
- **点任务行：** 打一局类的关掉面板回到主界面；打上翻页补丁后，「升级一次兵种」关掉面板并翻到兵种页。
- **和 `pass` 一起（`?meta=3`）：** 过一天，战令 +10；再过一个月换了赛季，新赛季从登录的 10 点开始。
- **`home` 的两列入口合进来后（`14805eb`，`?meta=2`）：** 左列「签到」和右列「任务」都在，签到前都带红点；签到自己弹出，领完两个红点都灭；点左列「签到」能再打开面板。
- **现在的默认等级 1（不带 `?meta`）：** 没有任务入口，四个字段都没动。

## 7. 没做、没验证的

- 竞技场、远征还没合进来，那两条任务和对应的成就只在测试里用事件和存档字段验证过。
- 「看一次广告」只在测试里抽到过；补丁在浏览器里没有单独验证，也没有放过真广告。
- 过天、过周的活跃度是手工设的，没有真的打满 100 或 300。
- 没在真手机上看过，文案没有母语者看过。
