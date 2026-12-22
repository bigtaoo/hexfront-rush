# 批 2 六个系统会话的共用简报

给 `arena`、`exped`、`tasks`（第 2 期，0.9.0）和 `pay`、`shop`、`pass`（第 3 期，0.10.0）。每个会话自己的任务在开场消息里，这里是六个都一样的部分，和互相之间的约定。集成会话是 `local_442b7a23-ec6e-487d-819b-2142fe6d03fa`，契约问题用 SendMessage 发给它。

## 1. 先读

1. `META-PLAN.md` 里自己那几节，加第 3、7、8 节；`pay`、`shop`、`pass` 加第 9 节。
2. `META-DEV-PLAN.md` 第 3、9、10 节。
3. `docs/meta/core.md` 第 2–5、7、10–13 节；`arena`、`exped` 加第 9 节，`pay`、`shop`、`pass` 加第 8 节。`docs/meta/kit.md` 第 1–6、8 节。
4. 已合并的系统，照它们的样子做：`docs/meta/units.md` 和 `src/app/meta/units/`；带每日次数和广告的看 `idle`，监听 `match` 发奖的看 `rewards`、`commander`。
5. `docs/meta/econ.md` 第 4 节：自己那张建议数值表。**字段名和导出名照抄**（`ARENA_ECONOMY` 这种），否则 `npm run econ` 认不出、`econGuard.test.ts` 会红。改数可以，改完跑 `npm run econ -- tables`，并在交付说明里写原因。

自己系统的空类已经在 `src/app/meta/<id>/<id>.ts`，登记好了（`pay` 没有系统类，它做的是平台层）。

## 2. 文件归属

自己的：`src/app/meta/<id>/**`、`src/app/meta/core/economy/<id>.ts`，加上：

| 会话 | 另外归它 |
|---|---|
| `arena` | `src/app/matchLaunch.ts`、`src/app/rival.ts`、`src/view/groundLook.ts` 和它们的测试；`src/app/recorder.ts` 的 `matchLabel`、`src/app/funnel.ts` 的 `matchDims`（只加新模式，见第 4 节） |
| `tasks` | `src/app/achievements.ts`、`src/app/achProgress.ts` |
| `pay` | `src/platform/**`、`vite.playgama.config.js`。没有 `src/app/meta/pay/` |

其他一律只读，包括其余 `meta/core`、`meta/ui`、别的系统目录、`src/sim/**`、`src/app/save.ts`、`src/app/game.ts`、`index.html`、现有 13 个 `src/app/lang/*.ts`、`DECISIONS.md`、`GAMEPLAY.md`、`STATUS.md`、`ENGINE.md`、`UI-AUDIT.md`、`docs/meta/` 里别人的文档。

需要改别人的文件时：写清楚要改什么、为什么，发给集成会话，同时先按“会改”往下做，不要停下来等。验证用的临时接线不提交。

## 3. 规矩

- 一文件一 class，每文件 ≤500 行；不写模块级 `let`，不写 `fn(owner, …)` 外挂方法（`scripts/checkClasses.mjs` 会查）。不跑 prettier。
- 花和发只走 `Wallet`，记账（`mark`）和花费在同一次写盘里。时间只走 `MetaClock`。不存“可领”状态：能不能领由存档和现在的时间推出来。
- 随机只用 `new Prng(seedOf(meta.salt, '用途', 计数))`，计数在 `mark` 里进位；不用 `Math.random()`。
- 表里不指名兵种的奖励（`g('card', 4, 0)`）用 `core/gift.ts`，发之前用 `core/giftDraw.ts` 的 `GiftDraw` 抽成 `Reward[]`。奖励行显示 `grant` 的**返回值**：满级兵种的卡到手时已经换成王冠。
- 红点用 `wallet.has(cost, save)` 从传入的存档算；“升级后”的数字用 `hub.trial`。兵种序号用 `UNIT_KEYS.indexOf`。
- 广告走 `MetaDeps.ads` 和 `core/ads.ts` 的配额。回调可能永远不来：按钮不能因此锁死。平台不支持激励广告时不出现按钮。
- 文案写在自己目录的 `lang/<语言>.ts`，13 种语言一起写。面板是 DOM，用 kit 的部件；频繁更新的地方只改值，不重建 DOM；动画只动 `transform` 和 `opacity`，遵守减少动态。
- 图标第 2、3 期的都已画好，名字见 `docs/meta/art-1.md`。
- `META_LEVEL` 现在是 0，玩家看到的必须和 0.7.4 完全一样。本地看效果：第 2 期用 `?meta=2`，第 3 期用 `?meta=3`，付费加 `&pay=fake`。

## 4. 系统之间的约定

**谁发什么**

- 每局固定奖励、每日首胜、翻牌仍归 `rewards`，竞技场和远征打完它也照发。`arena`、`exped` 只发自己多出来的，不重复发这些。
- `grant` 的来源名：`arena`：`arena_road`、`season`。`exped`：`exped`、`exped_shop`。`tasks`：`task_chest`、`checkin`、`achieve`。`shop`：`month_card`（每日领取）、`shop_trade`（宝石换东西）。`pass`：`pass`、`fund`。付费到手的由 Till 记成 `purchase`。

**赛季**（第 3 期，`gate.built('pass')` 才生效；第 2 期没有换季，`arena` 只记 `peak`）

- 换季降段、按本季最高段位发奖、发总线 `season`、弹窗 `arena.season` 归 `arena`。战令换季、赛季页 `pass.season` 归 `pass`。
- 两边各自拿 `clock.season` 和存档里自己的 `season` 比，互不调用。`pass.season` 页只读 `save.meta.arena`。
- 换季时没领的战令奖励：`pass` 换季那一刻自动补发已到达级数里没领的，玩家不会丢东西。

**活跃度**：只有 `tasks` 发总线 `activity`，`pass` 只订阅，不自己数。

**商品**：编号只用 `src/app/meta/core/products.ts` 里的（D535）。各自在 `start()` 里登记自己的：

- `shop`：`first_pack`、`gems_1…6`、`month_card`、`no_ads`、四个 `offer_*`。
- `pass`：`pass_gold`（进阶）、`pass_king`（至尊）、`pass_up`（进阶补差价升至尊）、`fund_growth`、`fund_tier`。
- 标 `once` 的必须写 `owned`。显示价格只用 `till.prices()` 给的文字；没有价格的商品不显示。`till.open` 为假时，付费入口整个不画；商店页里不花钱的部分（宝石换东西、招募入口）照常。

**基金**：登记、领取、`pay.funds/growth/tier` 归 `pass`；数在 `SHOP_ECONOMY.growth`、`SHOP_ECONOMY.tier`。整张 `SHOP_ECONOMY` 已按建议值填好，归 `shop` 改，这两项不要改名。

**月卡**：挂机上限 +4 小时走 `perks().idleHours`；免广告已由 `ads.offer` 的 `'free'` 处理，`shop` 只写 `pay.card`。

**自动弹窗**（D536）：系统实现 `greets(save, now)` 返回面板名，主界面每次露出只开一个。它是纯读，面板打开或关掉时自己记下“看过了”（自己的字段，或 `seen` 里键 `系统.名字`、值写天数）。谁会用：`arena`（换季）、`pass`（新赛季）、`tasks`（当天没签到，一天一次）、`shop`（特惠）。`shop` 的特惠另外遵守 META-PLAN 第 9 节：每次会话最多两次，教程和前三局之内不弹，关掉后当天不再弹。不要自己在别的时机弹面板。

**入口不归你们**：主界面两侧、冒险页横幅卡、底栏由 `home` 和集成会话放。交付说明里写：要放在哪儿、什么条件显示、图标、红点、要显示的倒计时。例外是 `shop`：用 `panels.ts` 登记 `shop` 页就自动接替现在的临时商店页，招募入口（免费次数、券数、保底还差几次）必须保留。

**对局**

- 开局只调用 `MatchLaunch.meta(模式, 对手, 我方修正)`。`exped` 不改 `matchLaunch.ts`。
- `arena` 改 `matchLaunch.ts` 时保留 `commander.quickRival` 那一行，和 `meta(...)` 的签名。
- 新模式现在被记成 `quick` 或 `other`。`arena` 把 `arena`、`exped`、`elite` 三种一起补进 `matchLabel`、`matchDims`，回放文件和遥测都要能分开；原有几种的写法一个字不变。
- 大段位只有 `floor(arena.rank / 3)` 这一种算法。`tierTable.ts` 的战力基准 `calib` 还会调，读表，不要抄数。
- 场地变体只改表现层的色调，不加模拟里的主题，不能影响回放。

**给 `tasks` 用的事件**：`match`、`pull`、`unitUp`、`buildUp`、`idleClaim`、`idleRush`、`cardFlip`、`roadClaim`、`ad`、`arena`、`expedStep`。任务池里某个系统没开（竞技场、远征），当天就不抽到它的任务。

**外部动作**：谁都不碰 Playgama 后台（商品表、上传、发布、流量），也不用它的连接器工具。真实付款没法在本地验证，写明没验证。

## 5. 做完的标准

- `npm run check` 全绿。
- 测试（用 `src/test/metaRig.ts`）至少覆盖：跨天、跨周、跨赛季的懒重置（用到哪个测哪个），同一份奖励领不到第二次，红点处理完为假，`greets` 看过后为 `null`，存档乱值不崩，`META_LEVEL` 低于自己那一期时什么都不发生。
- 空存档、老存档（`grownSave()`）、`META_LEVEL` 低于自己那一期，三种情况都在浏览器里走过，最后一种看不到任何东西。
- 面板在 360×640 和 640×360 下、13 种语言都量过（kit.md 第 8 节的 `measure.mjs`），中文和德文截图看过。
- 没验证的写明没验证。

## 6. 环境

- 端口：arena 5241、exped 5242、tasks 5243、pay 5244、shop 5245、pass 5246。写在自己 worktree 的 `.claude/launch.json`，不提交。5207、5224、5231、5236 有人在用。
- 只停自己启动的进程。陈列页和真游戏在后台浏览器面板里大约一秒一帧，看动画要等。
- 同时有八个会话在用这台电脑，其中 `calib` 在跑长时间的对局计算：整套测试加 `--maxWorkers=4`，平时只跑自己目录的测试，交付前跑一次全套。`metaState`、`v42ai` 这类在电脑忙时会超时，单独重跑一次再判断。
- 不用不带名字的 `git stash` / `git stash pop`：各 worktree 共用一个 stash。
- 不往外部服务发任何用户信息。

## 7. 交付

本地提交到自己的分支，结束前 rebase 到最新的本地 `meta`。**不推送、不合并、不发布。** 写 `docs/meta/<id>.md`：做了什么、D 条目草稿、要集成会话改的共享文件、入口清单、`GAMEPLAY.md` 要加的段落、没做完或没验证的。提交信息结尾：

```
Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>
```
