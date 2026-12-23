# 第 1 期六个系统会话的共用简报

给 `city`、`recruit`、`idle`、`rewards`、`commander`、`home`。每个会话自己的任务在开场消息里，这里是六个都一样的部分，和互相之间的约定。集成会话是 `local_442b7a23-ec6e-487d-819b-2142fe6d03fa`，契约问题用 SendMessage 发给它。

## 1. 先读

1. `META-PLAN.md` 里自己那几节，加第 3、7、8 节。
2. `META-DEV-PLAN.md` 第 3、9、10 节。
3. `docs/meta/core.md` 第 2–5、7、10–13 节；`docs/meta/kit.md` 第 1–6、8 节（`home` 加第 7 节）。
4. `docs/meta/units.md` 和 `src/app/meta/units/`：做完并合并的第一个系统，照它的样子做。
5. `docs/meta/econ.md` 第 4 节：自己那张建议数值表。**字段名和导出名照抄**，否则 `npm run econ` 认不出、`econGuard.test.ts` 会红。改数可以，改完跑 `npm run econ -- tables`，并在交付说明里写原因。

自己系统的空类已经在 `src/app/meta/<id>/<id>.ts`，登记好了。

## 2. 文件归属

自己的：`src/app/meta/<id>/**`、`src/app/meta/core/economy/<id>.ts`，加上开场消息里另列的。其他一律只读，包括其余 `meta/core`、`meta/ui`、别的系统目录、`src/sim/**`、`src/app/save.ts`、`src/app/game.ts`、现有 13 个 `src/app/lang/*.ts`、`DECISIONS.md`、`GAMEPLAY.md`、`STATUS.md`、`ENGINE.md`、`UI-AUDIT.md`、`docs/meta/` 里别人的文档。

需要改别人的文件时：写清楚要改什么、为什么，发给集成会话，同时先按“会改”往下做，不要停下来等。验证用的临时接线不提交。

## 3. 规矩

- 一文件一 class，每文件 ≤500 行；不写模块级 `let`，不写 `fn(owner, …)` 外挂方法（`scripts/checkClasses.mjs` 会查）。不跑 prettier。
- 花和发只走 `Wallet`，记账（`mark`）和花费在同一次写盘里。时间只走 `MetaClock`。不存“可领”状态：能不能领由存档和现在的时间推出来。
- 随机只用 `new Prng(seedOf(meta.salt, '用途', 计数))`，计数在 `mark` 里进位；不用 `Math.random()`。
- 表里写 `g('card', 4, 0)` 这种不指名兵种的奖励，用 `core/gift.ts`；发之前用 `core/giftDraw.ts` 的 `GiftDraw` 抽成钱包认得的 `Reward[]`。
- 奖励行显示 `grant` 的**返回值**：满级兵种的卡到手时已经换成王冠。
- 红点用 `wallet.has(cost, save)` 从传入的存档算；“升级后”的数字用 `hub.trial`。
- 兵种序号用 `UNIT_KEYS.indexOf`。`codex.ts` 只显示标准数值，不含养成。
- 广告走 `MetaDeps.ads` 和 `core/ads.ts` 的配额。回调可能永远不来：按钮不能因此锁死。平台不支持激励广告时不出现按钮。
- 文案写在自己目录的 `lang/<语言>.ts`，13 种语言一起写。面板是 DOM，用 kit 的部件；频繁更新的地方只改值，不重建 DOM；动画只动 `transform` 和 `opacity`，遵守减少动态。
- `META_LEVEL` 现在是 0，玩家看到的必须和 0.7.4 完全一样。本地看效果用 `?meta=1`。

## 4. 六个系统之间的约定

- **谁发什么。** 每局的固定奖励、每日首胜、翻牌归 `rewards`。战役的一次性奖励（首通、事件星、时限星）、**教程的一次性奖励**、等级之路、老玩家补发归 `commander`。教程那份跟着第 0 关（1-1）普通难度的首通一起发，用同一条记录，重打不再发；数在 `REWARDS_ECONOMY.tutorial`。
- **`grant` 的来源名。** `rewards`：`match`、`first_win`、`flip`。`commander`：`campaign`（含教程）、`road`、`welcome`。`idle`：`idle`、`idle_rush`。`recruit`：`pull`。遥测和结算奖励带都认这些名字。
- **结算奖励带。** `ResultPanel.show` 先出面板，`MatchTally.over` 随后发总线 `match`，各系统在监听里发奖。`rewards` 在这期间收 `grant` 事件，来源是 `match`、`first_win`、`campaign` 的都进奖励带，等这一轮监听跑完再画。所以 `commander` 必须在 `match` 监听里**同步**发战役奖励，自己不往结算页画东西。`level` 事件同理：升级提示由 `rewards` 画在奖励带的经验条上。
- **表的归属。** `REWARDS_ECONOMY` 已按模拟结果填好，归 `rewards` 改；`commander` 只读它的 `campaign`、`tutorial`、`welcomeXpPerStar`，`rewards` 不要给这三项改名。
- **挂机产量**读王城的金矿等级：直接用 `hub.save.meta.build`（顺序见 core.md 第 4 节），不依赖 `CitySystem` 的方法。大段位在 `arena` 做出来以前按 0 算。
- **入口归 `home`。** 其余五个只交面板和红点，不往主菜单、`index.html` 加东西。面板 id 见 `src/app/meta/ui/panelList.ts`。跨系统跳转用 `ctx.open('units.page', 序号)` 这种写法。
- **第 1 期的商店页**还没有 `shop` 系统：`home` 用 `book.add` 放一页，内容是招募入口（免费次数、券数、保底还差几次），第 3 期由 `shop` 接手。
- **指引**（每样东西第一次露出时的一次提示）归 `home`，记在 `seen`，键 `home.*`；别的系统自己的“新”标记用 `系统.名字`。

## 5. 做完的标准

- `npm run check` 全绿。
- 测试（用 `src/test/metaRig.ts`）至少覆盖：跨天的懒重置、同一份奖励领不到第二次、红点处理完为假、存档乱值不崩、`META_LEVEL` 低于 1 时什么都不发生。
- 空存档、老存档（`grownSave()`）、`META_LEVEL` 为 0 三种情况都在浏览器里走过，最后一种看不到任何入口。
- 面板在 360×640 和 640×360 下、13 种语言都量过（kit.md 第 8 节的 `measure.mjs`），中文和德文截图看过。
- 没验证的写明没验证。

## 6. 环境

- 端口：city 5231、recruit 5232、idle 5233、rewards 5234、commander 5235、home 5236。写在自己 worktree 的 `.claude/launch.json`，不提交。5207 和 5224 有人在用。
- 只停自己启动的进程。陈列页和真游戏在后台浏览器面板里大约一秒一帧，看动画要等。
- 同时有八个会话在用这台电脑：整套测试加 `--maxWorkers=4`，平时只跑自己目录的测试，交付前跑一次全套。慢命令拆开并行，但别把电脑占满。
- 不用不带名字的 `git stash` / `git stash pop`：各 worktree 共用一个 stash。
- 不往外部服务发任何用户信息。

## 7. 交付

本地提交到自己的分支，结束前 rebase 到最新的本地 `meta`。**不推送、不合并、不发布。** 写 `docs/meta/<id>.md`：做了什么、D 条目草稿、要集成会话改的共享文件、`GAMEPLAY.md` 要加的段落、没做完或没验证的。提交信息结尾：

```
Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>
```
