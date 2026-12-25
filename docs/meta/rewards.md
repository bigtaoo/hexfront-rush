# 第 1 期 `rewards`：每局奖励、翻牌、贡献榜、结算奖励带

状态：做完。`META_LEVEL` 仍为 0，玩家看不到任何变化；本地看效果用 `?meta=1`。

## 1. 做了什么

| 部分 | 文件（`src/app/meta/rewards/` 下，另注明的除外） |
|---|---|
| 每局发什么、哪些局发 | `MatchPay.ts`；数字在 `core/economy/rewards.ts` |
| 听总线 `match`，发奖、记首胜、记欠着的一张牌 | `rewards.ts`（`RewardsSystem`） |
| 三张牌的内容 | `FlipHand.ts`；面板 `rewards.flip` 在 `FlipPanel.ts` |
| 本局每个兵种做了什么 | `TroopTally.ts`，由 `src/app/matchStats.ts` 喂事件；面板 `rewards.board` 在 `BoardPanel.ts` |
| 结算奖励带 | `Haul.ts`（收）、`ResultStrip.ts`（画）、`ResultRewards.ts`（和 `src/app/result.ts` 之间的接头） |

一局的顺序：结算面板先出 → `MatchTally.over` 发 `match` → 各系统在同一轮里发奖，`Haul` 把来源为 `match`、`first_win`、`campaign` 的都收下 → 微任务里把奖励带插进面板，赶在第一帧之前 → 随 `REVEAL` 入场 → 1200 毫秒入场结束后，赢了才自动打开翻牌面板。

**给 `commander`：** 战役一次性奖励只要在 `match` 的监听里同步 `grant(…, 'campaign')`，就会出现在奖励带里，谁的监听先跑都行。经验条和升级提示由奖励带画。

**奖励带最下面的一两行**（0.12.5，D664，`NextUp.ts`）：还差多少经验升级、升级会开放什么；任务开着时，活跃度再加多少开下一个箱。数字都从经济表和 `MetaGate` 读。

**按钮一直看得见**（D672，`rewards.css`）：结算卡比屏幕高时，“再来一局 / 主菜单”那一行钉在卡底，其余在它后面滚。竖屏矮于 700 时，输掉后的提示和广告按钮排在统计表前面。

**给别的系统：** `hub.registry.get('rewards').firstWinOpen(mode)` 说这个模式今天的首胜还在不在（冒险页的角标可以用）。

## 2. 要集成会话改的共享文件

**不需要接线。** 简报要的窄接口最后是 `ResultRewards.ts` 里的 `Desk`（`open(id)`、`depth`），直接从已经合并的 `g.meta.home.stack` 拿。壳还没下载完或下载失败时它是 `null`：结算页不出现翻牌和战报按钮，欠的那张牌在离开时自动给。

前两条的补丁在共享笔记文件夹的 `rewards-shared.patch`，和合并放在同一次提交里：

- **`src/app/meta/core/fakes.test.ts`（必须改，不改有一个测试挂）**：测试台里现在有真的 `rewards` 系统，打完一局会发王冠，而那个用例断言王冠是 0。补丁在这个测试台里把 `rewards` 换成空的替身；系统的行为不变。
- **`src/app/meta/ui/panelList.ts`**：`'rewards.board'` 的注释写着 “the first tasks, told once”，不对，应为 `// what each troop did in the match`。
- **`DECISIONS.md`**：并入第 3 节。
- **`STATUS.md`** 的 Documents 表加一行：
  > | [docs/meta/rewards.md](docs/meta/rewards.md) | What a match pays, the reward cards, the battle report, the results' strip. | current |

**等 `META_LEVEL` 升到 1 再改 `GAMEPLAY.md`：**

- 「Results」那条之后加：
  > - **Match rewards** (`src/app/meta/rewards`, numbers in `src/app/meta/core/economy/rewards.ts`; D400–D404): every match but the tutorial pays crowns, experience and cards of the troops fielded (won 30/20/4, lost 10/10/2); a quick match pays 50/80/100/120% of the crowns by difficulty. The first win of the day in each mode adds 20 crowns. A match against a friend pays as a lost one, won or lost, and nothing under 60 seconds. A strip under the stats lists all of it, one-time campaign rewards included, with the commander's experience bar.
  > - **Reward cards**: 1.2 s after a win's results, three face-down cards; one is the player's, and the other two then turn over. A rewarded ad (`flip_all`, 3 a day) gives those as well. Leaving without a pick turns the first card for the player; if the page is closed on it, it is given at the next start.
  > - **Battle report**: per troop, how many were fielded, the damage dealt, buildings razed and so on; a column nobody has anything in is left out.
- 「Keyboard on the boards」那条加：
  > Over the results Enter never picks a reward card and never starts an ad; Esc closes the cards, which stay open to be picked from the strip.
- 广告一节加 `flip_all`：
  > - **Rewarded ad `flip_all`** (3 a day): the other two reward cards after a win. Where the platform has no ads at all, once a day for nothing (D660); `idle_rush` the same. Not offered where an ad blocker is on.

## 3. D 条目草稿

### D400 哪些局发奖、发多少（2026-12-22）

战役、每日挑战、远征、精英按表发足；快速对局的王冠按难度乘 `quickPct`，竞技场按大段乘 `arenaPct`；经验和卡不乘。卡在本局出过的兵种里按稀有度权重抽，一个都没出就抽普通稀有度。教程这里不发，`loots` 也不进位：它的奖励是一次性的，由 `commander` 发。

联机不论输赢都按“输”的一行发，没有首胜和翻牌，不到 60 秒不发，每天 5 局，见 D560。**原因：** 两台设备轮流认输会是全游戏最赚的玩法。META-PLAN 7.1 和 `econSim.ts` 都没有写联机怎么算，这一条是新定的。

### D401 三张牌各自独立，位置不影响好坏（2026-12-22）

三张的内容由 `seedOf(salt, 'flip', n)` 定，三张同分布、互相独立，允许重复。翻开的就是那个位置上原来的牌，不在点的时候再抽。**没选的：** 点了再定内容。那样另外两张就是编出来给人看的。

### D402 赢了就欠一张牌，不会白丢也不会领两次（2026-12-22）

发每局奖励的那次写盘同时记下 `seen['rewards.owed'] = n`。玩家翻了，或离开结算页时自动翻第一张，或关掉页面后下次打开补发，三条路都在发牌的同一次写盘里清掉这个记号，所以只给一次。从结算页去看回放也算离开。自动给的不发总线 `cardFlip`：玩家没有翻，任务不该算。

因为三张同分布，自动给第一张不比自己翻差。没有要求玩家必须先翻才能走：“再来一局”不能被挡住。

关页之后只补那一张免费的，看广告拿另外两张的机会不补。

### D403 贡献榜只写引擎说过的（2026-12-22）

数据全部来自引擎事件。城堡守卫、箭塔的伤害不算进任何兵种。没有“对兵的伤害”这一列，因为引擎不发这个事件；为了一张榜去改 `src/sim` 不值得。没有任何兵种做到过的列不画。

### D404 奖励带的位置和时间（2026-12-22）

奖励带跟着 `REVEAL` 的时间表进场，翻牌面板在 1200 毫秒（`BOARD_HOLD_MS`）之后才开，棋盘为它再多停 500 毫秒，不和入场抢 GPU（D195）。横屏时奖励带放在左半边，按钮在右半边直接可见；高度不到 700 像素时隐藏徽章图。看完回放回到结算页不再显示奖励带：奖励只报一次。

翻牌面板里按 Enter 不翻牌也不看广告。没翻之前，那个看不见的广告按钮是禁用的，不只是隐藏。

## 4. 验证过的

- `src/app/meta/rewards` 下 50 个测试：一局只发一次、看完回放回来不再发、输了没有牌、首胜跨天重置、各模式的比例、欠牌的三条路各只给一次、广告没看完不发、广告回调一直不来时面板照样能关、广告在路上时不能重开面板再点出第二条、真引擎跑一局后的贡献榜、`META_LEVEL` 为 0 时结算页的 DOM 不变。回放、演示、中途离开不发是 core 的 `matchTally.test.ts` 保证的，广告只在看完时扣次数是 `ads.watch` 管的。
- **用真的壳在无头 Chrome 里走完整流程**（360×640，`?meta=1`）：赢 → 牌自动打开 → Enter 没反应 → Esc → 从奖励带重新打开 → 翻 → 看广告拿另外两张 → 看回放再回来 → 输 → 赢了不翻直接回菜单。每一步的王冠数都对，控制台没有错误。广告用的是假回调。
- **`META_LEVEL` 0 在浏览器里打一局**：结算页没有新元素，存档的王冠和 `loots` 仍是 0，外围系统的代码和样式没有下载。同一份存档再用 `?meta=1` 打开，能正常进菜单、打赢、出奖励带。
- 布局：13 种语言 × 两个尺寸，翻牌前后、战报、两种奖励带，没有截断和重叠。360×640、640×360、568×320 都不用滚动就能看到“下一关”和“再来一局”。
- 两份 `tsc`、文件长度、一文件一类、`npm run econ -- tables` 都通过。整套 1855 个测试过了 1854 个，剩下的就是上面 `fakes.test.ts` 那一个，打上补丁后通过。那次之后只改了结算页打开翻牌的一处判断和测试，重跑了本目录的测试和 `tsc`，没有再跑整套。

## 5. 没做、没验证的

- **真手机没有测**：入场那一秒的 GPU 负担（D195 的原因）、触屏翻牌、真实广告平台的回调。
- 竞技场的比例只有测试，第 2 期才有竞技场。
- 联机没有真连一局，只在测试里走了发奖规则。
- 票券、图纸等图标的美术没到，先显示占位。
- 除中文、英文、德文外，其余语言只量了布局，文案没有母语者看过。
