# exped：每日远征（第 2 期，0.9.0）

写给集成会话，以及用到远征的 `home`、`tasks`、`rewards`、`calib`。

指挥官 8 级解锁，`META_LEVEL` 到 2 才出现。本地看效果用 `?meta=2`，控制台 `HexfrontMeta.commander(8)`、`HexfrontMeta.hub.registry.get('exped')`。

**第 2 节的共享补丁必须一起合。** 没有它，城堡的伤不会带进下一局（一直是 100%），结算页也回不到远征。

## 1. 做了什么

- **五连战**：每个 UTC 日一次，五个打法不同的对手，战力是一个基准的 80%、94%、108%、122%、136%，基准取玩家所在小段的基准和自己战力的 98% 里大的那个；竞技场没开时按最低段位算（0.12.2 改，D555、D558，见 `docs/meta/fix/exped.md`）。对手由存档的盐和第几次远征决定，刷新不会换人。
- **城堡带伤**：这一局城堡剩百分之几，下一局就从百分之几开始，最低 10%。城堡被打掉但仍判赢时也按 10%。
- **每赢一局**：立刻发王冠、勋章、图纸，再翻一张增益牌。第五局之后没有牌。
- **增益牌**：六种里盖着放三张，只翻一张，效果到本次远征结束，同一种能叠加。城堡满血时不会出「修缮」。
- **输一局就结束**，已经拿到的都留着。中途离开、关页面、刷新都算输。
- **远征商店**：勋章换图纸、换指定兵种的卡、换神器碎片（神器开了才有这一行，D548），另有一行用王冠买图纸；每行每天限购，UTC 零点补货。远征打完也能买。

| 文件 | 内容 |
|---|---|
| `core/economy/exped.ts` | 全部数字，照 `econ.md` 4.8；对手强度在 0.12.2 重定（D558） |
| `exped/exped.ts` | 规则：一次远征的状态、开局、输赢、中途离开 |
| `exped/buffs.ts`、`exped/ExpedShop.ts` | 增益牌、商店 |
| `exped/ExpedPanel.ts`、`BuffPanel.ts`、`ShopPanel.ts`、`ShopLine.ts`、`panels.ts` | 三个面板 `exped`、`exped.buffs`、`exped.shop` |
| `exped/lang/`、`exped.css`、`expedText.ts` | 13 种语言；样式前缀 `m-exped` |

## 2. 要集成会话改的

补丁在共享笔记目录：`exped-shared.patch`，8 个文件，已在 `meta` 的 26819a3 上用 `git apply --check` 确认能直接套上。验证时带着它跑过，之后从本分支还原了。

| 文件 | 改什么 | 为什么 |
|---|---|---|
| `meta/core/metaBus.ts`、`matchTally.ts`（和测试） | `MatchDone` 多一个可选的 `castle`：自己城堡剩百分之几，被打掉是 0 | 远征靠它带伤。不写时按满血算 |
| `campaignUi.ts` | `playedOnce(m)`：只打一次、结果算数的对局，现在只有 `exped` | 下面三处共用。`arena` 要同样的行为时在这里加一种 |
| `game.ts` | 暂停菜单里 `playedOnce` 的对局不显示「重新开始」 | 不能重打 |
| `result.ts` | 结算页的「再来一局」换成「继续」（原有文案 `resume`） | 同上 |
| `pageWiring.ts` | 「继续」回主界面并打开 `exped` 面板 | 接着翻牌、打下一局 |
| `meta/rewards/rewards.ts` | `SHOWN` 加 `'exped'` | 结算奖励带里显示这一局的勋章和图纸 |

**和 `arena` 可能撞的地方：** `result.ts`、`pageWiring.ts`、`game.ts` 这三处，它若也改了「再来一局」，把条件并到 `playedOnce` 里即可。

不用改 `matchLaunch.ts`，也不用改引擎。

## 3. 入口清单

| 在哪 | 条件 | 图标 | 红点 | 倒计时 |
|---|---|---|---|---|
| 冒险页「远征」卡片 | `gate.open('exped')` | `bn_exped` | `hub.dots('exped')`：今天还有局可打，或有牌没翻 | 卡片上没有；面板里有当天剩余时间 |
| 结算页「继续」 | 刚打完的是远征 | — | — | — |

冒险页的卡片是 `home` 做的，已经在 `meta` 里。变基后走过一遍：卡片显示 0/5、有红点，点开就是远征面板；赢一局回来变成 1/5。

**给 `tasks` 的事件：** `expedStart {n}`、`expedStep {step, won}`（`step` 从 1 算起；中途离开也会发一次 `won: false`，在下次回到主界面打开面板、开始别的对局出结果或重开页面时）、`expedClear {n}`。

**遥测：** `exped_step {step, won}`，每局一条，`step` 从 1 算起。

## 4. D 条目草稿

### D435 一局远征先记账再开打（2026-12-22）

点下「第 N 局」时先把「第 N 局在打」写进存档（`seen['exped.fight']`），再开局。没有结果就离开的局，下次有人查看时判输。因此刷新、关页面、从菜单退出都不能重打。结果只认开局时绑定的那个对局对象。

跨过 UTC 零点打完的局算在旧的那次远征里，奖励照发，新的一天从头开始。

**没选的。**

- 存下对局快照，回来接着打：能反复试同一局，而且要给单机对局做存盘。
- 只在正常退出时记输：杀掉页面就能重打。

**代价。** 浏览器崩溃、手机没电也算输。开局画面还没出来的约 0.25 秒里被别的界面顶掉，同样算输。

### D436 带走的是城堡百分比，下限 10%（2026-12-22）

存百分比，不存血量：两局之间升了王城，血量跟着涨，百分比不变。下限 10% 保证惨胜之后还能打，不会一开局就输。守卫、哨塔、兵营每局都是新的，不带伤。

### D437 增益牌三张由种子定，翻哪张由玩家选（2026-12-22）

三张是什么、各在哪个位置，由盐、第几次远征、第几局决定，关掉再开不会换。翻开后另外两张也亮出来。「修缮」当场加进城堡百分比，其余五种在下一局开打时叠加到我方。

**没选的。** 翻的时候才抽：关页面重开就能重抽。直接亮着选：每次都选同一张，也没有翻牌的手感。

### D438 对手按大段位的基准，不按玩家战力（2026-12-22）

养成越高，远征越好打，升级才看得出用处。段位上去后对手跟着变强。五局的 AI 打法各不相同，起点每次远征轮换。

**没选的。** 按玩家战力的百分比：练得再强也一样难。

### D439 勋章只在远征商店花，卡片指定兵种（2026-12-22）

0.12.1 起多一行神器碎片，见 D548。

商店的四行卡片让玩家自己点兵种，和招募的随机互补。每行每天限购，攒着勋章不会一天买空。满级兵种的卡照通例换成王冠，按钮旁直接写明会得到什么。

## 5. `GAMEPLAY.md` 要加的段落

> **Expedition** (`src/app/meta/exped/`, from commander level 8, `META_LEVEL` 2): once a UTC day, five fights in a row against five different AI styles, at 90, 100, 110, 120 and 130 percent of the base power of the player's big arena tier.
> - The castle goes into each fight with the percentage of hp the last one left it, 10 percent at least; everything else starts anew.
> - A fight won pays crowns, medals and blueprints at once. After the first four, one of three face-down buff cards is turned; it lasts for the rest of the run: +30 starting gold, +10% troop damage, 20% castle hp back at once, +25% guard and tower strength, +20% damage to buildings, +10% income. The same buff adds up.
> - The first fight lost ends the run; what it paid is kept. A fight left through the menu, a reload or a closed page counts as lost. There is no restart and no head-start ad.
> - **Expedition shop:** medals for blueprints and for cards of a troop the player names, for relic shards once relics are open, and one row of blueprints for crowns. Each row has a daily limit and restocks at midnight UTC.
> - Numbers: `src/app/meta/core/economy/exped.ts`.

## 6. 验证过的

真实对局，无头 Chrome，中文，390×844，带着第 2 节的补丁：

- **五局全胜**：每局后奖励到账（勋章 8、18、32、50、76），前四局后各翻一张牌，战力随增益上涨，第五局后面板显示「五个对手全部击败！」、按钮「今天已结束」。为了走完全程，兵种设为 14 级，并在每局后段把对手建筑的血压低。
- **带伤**：在引擎里把城堡打到 70%，下一局从 2430 开始（70%）；再打一次变 49%，第三局从 1680 开始。变基到 26819a3 之后又走了一遍：60%，下一局从 1800 开始。
- **输**：自然输过两次（兵种 14 级在第 2 局输，兵种 3 级在第 3 局输），远征结束，奖励保留，结算页是「继续」。第二天能重新开始。
- **不能重打**：对局中刷新，回来已判输；从暂停菜单离开也判输；暂停菜单没有「重新开始」，输了没有「看广告重试」。
- **跨零点**：零点前开打、零点后打赢，奖励发给旧的那次，面板显示新一天的 0/5。
- **养成生效**：14 级兵种在远征里生命和伤害都是 152%，王城等级也生效，对手不受影响。
- **商店**：每行限购、扣勋章、刷新后保留、次日补货、王冠不够时提示缺什么。
- **存档**：空存档不出现；7 关老存档未解锁；30 关老存档已解锁。`?meta=1` 和 `?meta=0` 时哪里都没有「远征」。
- **排版**：13 种语言 × 360×640、640×360，三个面板的六种状态（含翻开的牌），最后 0 处问题；中文和德语截图都看过。

- **测试**：
  - 变基到 80761bc 后跑了全套，2354 条里 2353 条通过。剩下一条是 `src/sim/replayTools.test.ts` 的「counts solo and AI matches」，在电脑满载时超过了 30 秒限时。第一次单独重跑时工作进程意外退出，第二次把限时放到 120 秒，11 条全过。
  - 再变基到 26819a3 后，带着补丁重跑了远征、`home`、`rewards`、`matchTally`、暂停和面板外壳的测试，185 条全过；全套没有再跑。
  - 类型检查、`check:filelength`、`check:classes` 通过。

## 7. 没做、没验证的

- **自然受伤后带进下一局没有碰到**：自然赢下的几局城堡都没掉血，带伤只用引擎里压低血量验证过。
- **难度没有调过。** 对手强度是 `econ` 模拟的，自动对战样本太少，说明不了真人能赢几局，留给 `calib`。六种增益的强度不在模拟里。
- **没试过真机触屏，也没试过 Playgama 版。**
- **没有和 `arena` 合在一起走过。** 段位不为 0 时的对手强度只有单元测试。
- 顺带看到（归 `home`）：脚本在加载后立刻打开面板时，指引气泡「新：你的兵种」会压在面板上面。正常点击没有碰到过。
