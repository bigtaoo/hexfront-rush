# commander：等级之路、战役一次性奖励、推荐战力、最高档快速对局、老玩家补发

第 1 期 `commander` 会话的交付。规矩见 `phase1.md`，数的来历见 `econ.md` 4.5、4.6。

## 1. 做了什么

代码在 `src/app/meta/commander/`，数在 `core/economy/commander.ts`，另改了 `src/app/campaignUi.ts`。`campaign.ts` 没有改。

| 内容 | 在哪 | 行为 |
|---|---|---|
| 等级之路 | `commander.ts` 的 `state / reward / claim`，面板 `commander` | 2–60 级每级一份，到级就能领，从低到高，一次全领；存档只记 `road`（领到第几级）；一次写盘，每级发一个 `roadClaim`；来源名 `road` |
| 战役一次性奖励 | `GoalPay.ts` | 首通、事件星、时限星，普通和困难各发一次，记在 `paid`；章末关算 boss；教程那份跟 1-1 普通首通一起；在 `match` 监听里同步发；来源名 `campaign` |
| 老玩家补发 | `commander.ts` 的 `welcomeOld`，`WelcomeNote.ts`，面板 `commander.welcome` | 总线 `open` 时发一次，同一张表、同一条 `paid`，再加每颗星 6 点经验；来源名 `welcome` |
| 推荐战力 | `stagePower.ts`、`powerMarks.ts` | 章节地图每关下面一个数，简报里“推荐战力 / 你的战力”一行 |
| 最高一档快速对局 | `topRival.ts` | 玩家战力超过这一档后，对手换成同战力的 `RivalLoadout.forPower`，AI 水平不变 |
| 面板 | `CommanderPage.ts`、`WelcomePanel.ts` | 头像和头像框、经验条、战力从哪来、等级之路、去 `home.career` 的按钮 |
| 头像框 | `FrameShelf.ts`，面板 `commander.frames`（`FramesPanel.ts`） | 点头像打开：有的点一下戴上，没有的只试看并写来源；到手时戴不戴由 `core/frames.ts` 的 `wornAfter` 决定；事件 `frameWorn`（0.12.1，D547） |

等级之路全部加起来：8122 王冠、222 图纸、600 宝石、18 券、33 张史诗卡、21 张传说卡，和 econ 的守卫一致；30 级另给一个头像框（D547）。

**补发怎么保证不丢不重。** 发奖、记 `paid`、记 `welcomed`、写“发了什么”的说明在同一次写盘里。说明存在 `seen` 的 `commander.gift.*`，玩家关掉面板才清；没看就关页面，下次还在，但不会再发。平台存档晚到会再说一次 `open`，按那份存档重新判断。

**推荐战力的口径。** 从 `npm run campaign` 的目标胜率反推：替身玩家（标准 1000）在这关的胜率换算成“和它五五开的战力”，取整到十。1-1 是 590，1-7 是 780，普通前四章都不超过 1000（有测试），6-7 是 1140，困难 6-7 约 1370。它只是路标，不锁任何东西，所以哪里都不写“打不过”，也不用红色：章节地图上够了的数字变淡，不够的正常显示；简报只并排写两个数。

**最高档从哪里开始换。** `topPower()` 直接对这一档的配置算 `Power.of`，会随权重变。换对手那一刻有没有跳变，两套权重都实打过（这个战力的五种风格对这一档，各 80 局）：

| 权重 | `topPower()` | 胜场 | 合计 |
|---|---|---|---|
| `meta` 上的草案 | 1060 | 32/35/37/39/39 | 182/400（45.5%） |
| `calib` 草稿 | 1255 | 45/37/39/53/32 | 206/400（51.5%） |

整体没有跳变。`calib` 草稿下各风格差得比较开：龟缩型 66%，赌徒型 40%。权重定稿后要再量一次。

## 2. D 条目草稿

### D405 等级之路只记“领到第几级”

按顺序领，可以一次全领，存档一个数。没有选“每级记一位”，因为那只换来跳着领，没有用处。经验曲线以后改了，已领的不会再发。卡的兵种由存档盐和等级决定，看到的就是领到的。

### D406 战役一次性奖励和老玩家补发走同一处

同一张表、同一条 `paid`，`GoalPay` 是唯一算“还欠什么”的地方。补发之后再打同一关不会重复。欠不欠看 `paid`，不看存档里的星，因为补发还没跑到的老存档里，星已经有了。没有选“给老玩家一个固定礼包”，因为那样打得多的和打得少的拿一样多。

### D407 补发的说明存到玩家看过为止

发奖和说明同一次写盘。没有选“弹完再发”（关页面会丢），也没有选“下次重新算”（那时可能又打赢了别的关，算出来不是当时发的）。

### D408 推荐战力由目标胜率反推，只做路标

用 econ 反推对手战力的同一条公式，不手填 42 个数。它不拦人也不标红：关卡和星星仍按标准战力设计，打得好的玩家在推荐值以下照样赢。

### D409 最高一档从它自己的战力开始跟随玩家

阈值从这一档的配置算出来，不写死。econ 估的 1200 不用：战力 1200 的一方对这一档已经赢 81%，到那时才换，中间一段会太容易。风格和主力兵种由本局种子决定。其他三档、战役、每日挑战、教程、联机不变。

## 3. 请集成会话改的共享文件

两个补丁放在共享笔记目录：`commander-shared-tests.patch`（第 0 条）、`commander-wiring.patch`（第 1、2 条）。

0. **两处共用测试，合并时必须一起改，否则全套测试有 6 项失败**（`fakes`、`metaHub` 等，都在 `core`）。原因：`grownSave()` 有 42 关通关，但没标“已补发”，外围一打开就真的补发了 3820 王冠。

   ```ts
   // src/test/metaRig.ts，grownSave() 里，salt 那行后面
   s.meta.welcomed = true;
   s.meta.paid.normal = [...s.stages];

   // src/app/meta/core/metaHub.test.ts，“the console's tools do what they say”，dev.clear() 前面
   r.save.stages = []; // or the commander's welcome pays for them at once
   ```

   开发控制台的 `clear()` 不用改：清空后等于老玩家第一次打开，再补发一次是对的。

1. **`src/app/matchLaunch.ts`，`config()`**：没有指定对手时问一次最高档。不加，最高档不会跟随玩家。

   ```ts
   if (!set) {
     if (!tutorial) c.red = hub.registry.get('commander').quickRival(m, seed) ?? c.red;
     return c;
   }
   ```

2. **`src/app/screens.ts`**：两处多传一个参数。不加，推荐战力不显示。

   ```ts
   showChapter(/* 原来的四个参数 */, g.hub.registry.get('commander').shownPower());
   showBrief(g.save, m, g.hub.registry.get('commander').shownPower());
   ```

3. **`home`**（骨架已在 `meta` 里，头像按钮已经能打开 `commander`，红点也接好了）：
   - 还差一处：回到主城时，`hub.registry.get('commander').welcome()` 不为空就打开 `commander.welcome`。不接，老玩家收到补发但看不到说明。
4. **`scripts/lab/econFacts.ts`**：`stagePower` 可以改用 `STAGE_POWER`（现在是两份相同的数）；`QUICK_POWER` 最后一个 1200 应改成直接调用 `topPower()`，不要换成另一个常数：旧权重下是 1060，`calib` 的草稿下是 1255。改完要重跑 `npm run econ`，本会话没有跑过改后的结果。

`STAGE_POWER.steep` 已改成 `calib` 量出的 5.45（2026-12-22）；最高档换对手处的跳变也重量过，见 `calib.md` 5.3。

## 4. `GAMEPLAY.md` 要加的段落

放在 “Campaign, quick match, daily” 一节末尾：

> **With the meta game on** (`META_LEVEL` ≥ 1; none of this exists at 0). The first clear, the events' star and the par star of every stage each pay once, on Normal and on Hard apart (`REWARDS_ECONOMY.campaign`, noted in `meta.paid`); the tutorial's reward comes with the first Normal clear of 1-1. A save from before the meta game is paid for the goals it holds once, from the same table, plus 6 experience a star. The commander's level pays a reward from 2 to 60, taken in order (`COMMANDER_ECONOMY.road`). The chapter map and the brief show a recommended power, read back from the stand-in's target win rate; it locks nothing. The last quick match difficulty keeps its own setup up to its own power (`topPower()`, counted from that setup); above that the rival is a side of the player's power (`RivalLoadout.forPower`), with the same AI. The other difficulties never change.

## 5. 量到的问题：战力换胜率太陡

这是草案权重的事，不归本会话改，但会影响第 1 期的手感。

| 对局 | 结果 |
|---|---|
| 标准 1000 对最高档 | 赢 32% |
| `forPower` 1100 / 1200 / 1300 对最高档 | 赢 64% / 81% / 94% |
| 标准 1000 对 `forPower(1200)`，五种风格 | 赢 3% / 1% / 8% / 5% / 4% |

最后一行换算成陡度约 15–17，`META-PLAN.md` 7.3 允许的最陡是 6。现在战力差两成，胜负基本就定了。`STAGE_POWER.steep` 按目标值 6 填；真值定下来以前，推荐战力高过玩家的那几关会显得差距偏大。

## 6. 验证

- **全套测试**：rebase 到 `meta` ac7288b 后，临时加上第 3 节的第 0、1、2 条，1841 项全部通过。提交里不含这几条；不加第 0 条会有 6 项失败（rebase 前跑出来的：1810 项通过，6 项失败）。类型、文件长度、类检查通过，`npm run econ -- tables` 能跑。
- **本目录测试**：35 项。覆盖重打、先困难后普通、同一局补两颗星、补发幂等、补发后再打、跳几级领取、换日、存档乱值、存档晚到、`META_LEVEL` 0、其他模式不受影响、总额和表一致。
- **面板**：`measure.mjs`，两个面板、13 种语言、360×640 和 640×360，共 52 个视图，没有溢出和过小的按钮。
- **真游戏**（临时加上第 3 节的 1、2，已撤掉，没有提交）：
  - 空存档：开关两种情况走法一样，不弹补发。
  - 老存档（77 星）：补发 4830 王冠，等于各行之和；刷新不重发，说明还在；看过后不再出现；等级之路全部领取后红点消失。
  - `META_LEVEL` 0：看不到任何入口；菜单、章节地图、简报和打开时去掉本系统节点后一样，只差关卡按钮的读屏文字。
  - rebase 到 `meta` ac7288b 后，从 `home` 的真实入口又走了一遍（zh 竖屏、de 横屏）：头像打开等级之路；主按钮进简报，推荐战力正常显示。
  - 最高档快速对局：战力 1216 时对手换成同战力的一方；战力 1000 时还是原来的配置；第三档在战力 1216 时也不变。自动对打打完一整局，没有报错。
  - 自动对打赢下 1-2（首通加时限星）：结算时发了 60 王冠、2 图纸、5 宝石，`paid` 记为 5。
  - 章节地图和简报走过 13 种语言、两个方向；横屏简报另查了各块不重叠、推荐战力不滚动就看得到。中文和德文截图看过。

## 7. 没做或没验证

- 主城自动弹补发：等第 3 节第 3 条接上。`commander.welcome` 是用代码打开验证的。
- 最高档换对手后的难度手感没有人试玩过，只有模拟胜率。
- `calib` 的权重还没定稿。用 2026-12-22 的草稿临时试过：代码不用改；加上第 3 节第 0 条，全套测试里原先失败的 6 项通过，其余本来就通过。定稿后要重看 `STAGE_POWER.steep`。
- 和 `rewards` 的结算奖励带没有联调：只确认了奖励在 `match` 监听里同步发、来源名是 `campaign`。
- 只在桌面 Chrome 里看过，没有上真机。
