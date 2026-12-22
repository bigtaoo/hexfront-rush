# home：新主界面（第 1 期）

写给集成会话，以及以后要往主界面加东西的 `arena`、`tasks`、`exped`、`shop`、`pass`。

系统没开时（现在 `META_LEVEL` 是 0），旧主菜单、菜单背后的演示对局、图鉴入口都和 0.7.4 一样，新主界面的代码块不下载。本地看效果用 `?meta=1`。

## 1. 做了什么

- **战斗页**：顶栏（头像、等级、战力、王冠、宝石）；中间是当前章节和进度；主按钮「继续战役 1-4」；右侧矿车和招募；底栏五页，横屏时变成左侧竖栏。
- **冒险页**：战役、每日挑战、快速对局（难度在卡上选，点了直接开局）三张横幅卡，带今日奖励和「首胜」角标；联机卡只在有中继的版本出现，没有首胜角标，因为联机不发首胜。
- **商店页**：招募入口（免费次数、券数、保底还差几次），等第 3 期 `shop` 接手。
- **生涯面板** `home.career`：图鉴、成就、排行榜、战绩、怎么玩、设置。按的是游戏原来那几个按钮，设置一项不少。
- **静态棋盘**：背后是下一关的场地，引擎不跑，画面定下来后连画都不画。
- **一次性指引**：第 4 节。
- **自动弹出的面板**：每次回到主界面问一次 `registry.greets`，最多开一个（D536），关掉后才轮到指引。现在只有 `commander` 的补发说明用它。

| 文件（`src/app/meta/home/`） | 内容 |
|---|---|
| `HomeLink.ts`、`StillBoard.ts` | 游戏这一侧，唯一在首次下载里的部分（压缩后约 2.7 KB）：取代码块、失败退回旧菜单、告诉循环能不能停画 |
| `HomeScreen.ts` | 另一个代码块的入口：挂壳、登记页面、来去、红点刷新 |
| `HomeDoor.ts` | 页面能对游戏做的事，全在这一处 |
| `BattlePage.ts`、`HomeCentre.ts`、`ChapterCentre.ts`、`TierCentre.ts` | 战斗页和两种中心 |
| `AdventurePage.ts`、`StorePage.ts`、`CareerPanel.ts` | 其余页面和面板 |
| `HomeBars.ts` | 顶栏和底栏说什么，哪个系统的红点显示在哪一页 |
| `HomeGuide.ts`、`guideSteps.ts`、`GuideMark.ts`、`markPlace.ts` | 指引：什么时候出、出什么、画成什么样、放在哪边 |
| `lang/`、`home.css` | 13 种语言，每种 21 条；样式前缀 `m-home` |

`index.html` 只多了一条按 `body.newHome` 藏起旧菜单的规则。

## 2. 从哪里回来，停在哪

| 从 | 回到 |
|---|---|
| 首次打开 | 直接进教程，不等主界面下载 |
| 教程结算的「下一关」 | 有兵可升时先回主界面，指引带着升一次；否则直接到下一关的简报 |
| 一局打完或退出（结算、暂停的「菜单」，Esc） | 离开时的那一页 |
| 从主按钮进的简报，按返回 | 主界面，不是章节地图 |
| 章节地图、联机大厅、排行榜 | 离开时的那一页；通常是冒险页，因为入口在那里 |
| 从生涯面板进的图鉴、成就、排行榜、设置、怎么玩 | 生涯面板重新打开 |

结算页上 `g.meta.home.stack` 一样能用，`rewards` 的翻牌就开在里面。

代码块下载失败，或者 8 秒还没到，旧菜单（带演示对局）顶上，下次回菜单时再试一次。玩家不会看到空白页。旧菜单顶替过以后，回来时棋盘换成下一关的场地，不会停在演示对局的半路上。

## 3. 给别的系统

- **打开面板**：主界面里用 `ctx.open(id, 参数)`；主界面以外用 `await g.meta.home.open(id, 参数)`，返回 `false` 说明没有地方可开。
- **自动弹面板**：系统里写 `greets`，主界面这边不用改。面板还没登记的，跳过不弹。
- **右侧入口**：`BattlePage.ts` 的 `RIGHT` 加一行（系统、面板、图标、文字）。系统没解锁时自动不出现，红点取该系统的 `dots`。第 3 期左侧的付费入口照这样加一列；现在没有内容，也就没留空位。
- **红点归哪一页**：`HomeBars.ts` 的 `ON_PAGE`。红点只来自各系统的 `dots`，主界面不另算。
- **`arena`**：`gate.open('arena')` 为真时，战斗页中间自动从章节换成段位（`TierCentre`），主按钮也跟着换。段位和分数读存档里的 `save.meta.arena`，点牌子和主按钮都打开面板 `arena`，所以 `arena` 登记好面板、往存档写段位就行。
- **`shop`**：接手后删掉 `StorePage.ts`，用自己的页面登记 `shop`。
- **`exped`、`elite`**：在 `AdventurePage.ts` 加卡片，图和角标的写法照现有三张。

## 4. 指引（Guides）

`guideSteps.ts` 里一行是一个指引，按重要程度排。加一个就是加一行：

- `key`：记在 `seen` 的 `home.*`，显示过就记，一辈子一次。
- `on`：在哪个页面或面板上出。
- `due`：现在该不该出，一般是 `opened('系统')`。
- `find`：指着哪个元素；找不到就不出。
- `say`：说的话，13 种语言都要有，一两句短句。

规则：

- 每次回到主界面最多出一个，在回来 0.7 秒之后。升兵那两步跟着翻页和开面板走，不算在内。
- **不会困住玩家**：点旁边，那一下照常生效，指引同时收起；点被指的东西也一样。返回键只收起指引。点指引的文字只收起指引。
- 有面板开着时不出。
- 过了第 1 章的老玩家，如果同时有超过 3 样新东西，只指第一样，其余直接记为看过。

## 5. 怎么确认真的省了

旧菜单背后一直在跑一局电脑对电脑，每秒约 30 个引擎步、60 帧。新主界面：

- **引擎不跑**：在控制台反复看 `Hexfront.game.eng.tick`，一直是 0。
- **画面停**：最后一次变动后 1.5 秒，`Hexfront.game.meta.home.asleep` 变成 `true`。数过 WebGL 调用：刚进来约 740 次，停下后 7.5 秒内 0 次。改窗口大小会重画 186 次，然后又是 0。
- **循环**：睡着时每秒 10 次，只更新声音。

**看遥测时注意：** 画面停住以后，循环每秒只有 10 次，所以在新主界面上 `seen_3s`、`seen_10s` 的 `fps`、`frames` 和 `early_beat` 的 `frames` 会读到每秒 10 左右，这不是卡顿。要看流畅度，用 `performance_sample` 和 `long_frame`，它们只算对局。`frame_stall` 的门槛是 1 秒，不受影响。

会叫醒它的：换场地、画布大小变、镜头还在滑、晚到的图集、标签页重新可见、显卡上下文恢复。`HomeLink.test.ts` 和 `StillBoard.test.ts` 钉住了这些，也钉住了等级 0 时演示对局照跑。

## 6. 要集成会话改的

**代码没有要改的。** 相机的改动已经在这个分支里：`src/view/camera.ts` 多一个 `demoHold`，取景的纯函数在新文件 `src/view/backdropFrame.ts`。没有主界面时 `demoHold` 是 `null`，取景和原来一样，`backdropFrame.test.ts` 用原来的相机算出的数字钉住。笔记文件夹里的 `home-shared.patch` 已作废。

**和合并放在同一次提交：**

- **`DECISIONS.md`**：并入第 7 节。
- **`STATUS.md`** 的 Documents 表加一行：
  > | [docs/meta/home.md](docs/meta/home.md) | The new home: its pages, where each way back leads, the guides and how one is added, what stands still behind it. | current |

**等 `META_LEVEL` 升到 1 再改 `GAMEPLAY.md`：**

- 「Menu」那条换成：
  > - **Home** (`src/app/meta/home`, D410–D418): five pages under a top bar with the commander's level, power, crowns and gems. *Battle*: the chapter being played and a main button to the next stage's brief, the mine cart and recruiting at the side. *Adventure*: the campaign, the daily challenge, quick matches with their difficulty, online where the build has a relay; a corner says while today's first win is still to be had. *Shop*: recruiting. *Troops* and *City* are the systems' own. Behind the pages stands the next stage's board; nothing is played on it. The avatar leads to the commander and from there to the career panel: codex, achievements, leaderboard, record, how to play, settings. A page not open yet says what opens it. If the home's code does not arrive within 8 s the old menu stands in until the menu is next opened.
  > - **Guides** (D414): each new thing is pointed out once, at most one for each return to the home. A tap anywhere does what it always does and puts the guide away; so does the back key.
- 「Keyboard on the boards」那条加：
  > On the home Esc puts away a guide, then closes the top panel, then goes back to the battle page.
- 「Until the tutorial is done」那段加：
  > After the tutorial's win *Next* goes by the home while a troop can be raised, and a guide shows how (D415).

## 7. D 条目草稿

### D410 新主界面站在旧菜单的位置上（2026-12-22）

游戏的状态仍叫 `menu`，来去的路都不改；`HomeLink` 只在这个状态下把壳显示出来、把旧菜单藏起来。页面和所有面板在一个单独的代码块里。下载失败或超过 8 秒，旧菜单顶上，下次回菜单再试。

**没选的。** 删掉旧菜单、把主界面放进首次下载：第一次来的玩家要先为看不到的东西多等，下载失败时也没有退路。

### D411 背后的棋盘放进空出来的那块（2026-12-22）

各条栏、章节牌和主按钮盖住了屏幕的一大半。镜头按剩下的那块矩形取景，让城堡和前线露在外面，而不是对着整个屏幕居中。

### D412 静态棋盘：引擎不跑，画完就停（2026-12-22）

棋盘是下一关开局的样子。最后一次变动 1.5 秒后停止绘制，循环降到每秒 10 次。等的是「没有东西再变」，不是固定的时间：慢机器上镜头要滑更久，图集也会晚到。

**没选的。** 换成一张预先画好的图片：每种场地、方向、分辨率都要一张，还会和真的棋盘不一样。

### D413 战斗页有两种中心，由 `MetaGate` 选（2026-12-22）

竞技场开放前是章节，开放后是段位。主按钮归中心管，因为「开始」的意思跟着中心变。主按钮到简报，不直接开局：玩家先看到这一关的目标。

### D414 指引一次一个，从不挡路（2026-12-22）

规则见第 4 节。被指的东西照常能点，点别处也照常生效。老玩家一次解锁一堆时只指第一样，因为他们早就会玩，连弹五个只会让人不看就点掉。补发说明排在指引前面。

**没选的。** 盖一层暗幕，只许点一个地方：玩家要是不想按，就被困住了。

### D415 教程之后先回主界面升一次兵（2026-12-22）

教程的奖励够升一次兵。结算的「下一关」在有兵可升、又没指引过时先回主界面。只此一次，之后「下一关」照旧直接到简报。

### D416 红点显示在通往它的那一页（2026-12-22）

招募的红点在商店页签和战斗页入口上，矿车的在战斗页，兵种、王城在自己的页签，头像上是指挥官的。数目都由各系统给。

### D417 生涯面板借用游戏原有的界面（2026-12-22）

图鉴、成就、排行榜、设置、怎么玩还是原来的界面，从面板里按同一批按钮进去，返回时面板重新打开。只写一份设置，两个等级不会有一处忘了改。

### D418 从主界面进的简报，返回到主界面（2026-12-22）

从章节地图进的，返回到章节地图。以前两种都回到地图，从主按钮进来的玩家会落到一个没去过的地方。

## 8. 验证过的

- 真浏览器里走通：
  - 空存档：教程 → 赢 → 结算翻牌 →「下一关」→ 主界面 → 指引到兵种页 → 指引到兵种 → 指引到升级按钮。`commander` 发的教程奖励真的够升一次。
  - 老存档（1-1 到 2-2 全三星）：补发说明 → Esc 关掉 → 指引 → 主按钮 → 简报 → 开局 → 打完 → Esc → 主界面，引擎步数回到 0。
  - 生涯面板 → 怎么玩、设置 → 返回到生涯面板；在设置里换语言，整页跟着换。
  - 对局中 → 暂停 →「菜单」点两次 → 主界面，引擎步数回到 0，随后停画。
  - 挡住代码块的下载：旧菜单顶上；再从排行榜返回，新主界面出来，棋盘是下一关的场地。
  - 等级 0，空存档和老存档：旧菜单、图鉴四个页签都在，演示对局在跑，新主界面的代码块没有下载。
- 布局：13 种语言 × 两个方向 × 23 个画面 = 598 个，用真图标和真面板，0 处问题。中文和德文看过截图。段位中心（等级 2）用假存档另量了 52 个，0 处问题。
- 流畅度（这台电脑的 Chrome，手机大小的窗口）：主界面停下后每秒画 0 帧；从停画的主界面开一局，对局每秒 60 帧，相邻两帧最长隔 18–20 毫秒。
- 恢复瞬间：逐帧录下主界面 → 简报、简报 → 开局、对局 → 主界面、翻页，没有空白帧，也没有闪一下又变回去的帧。
- 测试：整套 2205 个全过，类型、文件长度、一文件一类通过。
- 构建：`vite build` 通过，主界面是单独的块：`HomeScreen` 66.0 KB（gzip 22.8），样式 19.8 KB（gzip 4.5）。

## 9. 没做、没验证的

- **没在真手机上看过**，省电也没有实测，只数过引擎步和绘制调用；流畅度是电脑上量的。
- 除中文和德文外，其余语言的截图没有逐张看，文案没有母语者看过。
- 段位中心只用假存档看过，按钮要打开的 `arena` 面板还不存在，等第 2 期。
- 联机没有从新主界面真连过一局；冒险页的联机卡按下去进大厅，只有单元测试。
- 排行榜入口在本地不出现（平台没有就藏起来），没有在平台上看过。
