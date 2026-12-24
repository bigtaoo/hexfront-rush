# skins：城堡皮肤、城旗、藏品（第 5 期）

写给集成会话，以及 `pass`、`arena`、`mounts`。`META_LEVEL` 低于 5 时什么都不出现。本地看：`?meta=5&pay=fake`，控制台 `HexfrontMeta.commander(20)`，再 `HexfrontMeta.give('skin', 1, 3)`、`HexfrontMeta.give('piece', 1, 0)`。

## 1. 做了什么

- **十件皮肤**：城堡 0–5（秋叶、冰雪、丰收、巨龙、废墟、王家），城旗 6–9（橡树、狼、太阳、王冠）。指挥官 11 级解锁。
- **加成按拥有算**，穿不穿都一样，每件 1–3 星，每星 +1%。
- **穿戴**：城堡一套、城旗一面，存「编号 + 1」，0 是默认。默认城堡随时能换回来。
- **棋盘上的城堡**：玩家自己打的对局（单人、联机）里，自己的城堡换图。对手、回放、菜单背后的棋盘都是默认城堡。
- **城旗只在菜单里**：棋盘上没有旗的图，界面上写明了，也写明它和用星星解锁的旗帜是两回事（旧的没有动）。
- **藏品**：12 件，四组。每赢 15 局得一件，12 件机会相等。集齐一组永久激活一条加成，发一次 `setDone`。
- **三个面板**：`skins`（城堡、城旗两页，大图试穿）、`skins.page`（单件）、`skins.sets`（藏品柜）。
- **红点**：有多余的皮肤可以升星；多余的藏品够换一件缺的。用宝石能买的不亮。

| 文件 | 内容 |
|---|---|
| `src/app/meta/core/economy/skins.ts` | 全部的数 |
| `src/app/meta/skins/skinBook.ts` | 只读存档：有什么、几星、给多少。战令也读它 |
| `src/app/meta/skins/skins.ts` | 系统：穿戴、买、升星、掉藏品、换藏品、红点、补发 |
| `SkinsPage.ts`、`SkinPanel.ts`、`SetsPage.ts`、`SkinStage.ts`、`skinText.ts`、`SkinsEntry.ts` | 面板、大图、文字、入口卡片 |
| `lang/`、`skins.css` | 13 种语言；样式前缀 `m-skins` |
| `src/view/castleSkins.ts`、`castleSheet.ts` | 谁穿什么；一张图的下载、纹理、丢上下文后恢复 |
| `src/app/meta/pass/PassBook.ts` | `real`：战令 30 级换成当季皮肤 |

总线：发 `skinUp {id, stars}`、`setDone {id}`。遥测：`skin_worn`、`skin_up`、`set_done`。没有新的存档字段；胜场记在 `meta.stats['skins.wins']`。

## 2. 每件给什么，从哪儿来

| 皮肤 | 每星 +1% | 第一件 | 再来一件（宝石） |
|---|---|---|---|
| 秋叶城堡 | 城堡血量 | 900 宝石 | 600 |
| 冰雪城堡 | 哨塔伤害 | 战令 30 级（赛季号除以 3 余 0） | 600 |
| 丰收城堡 | 收入 | 战令 30 级（余 1） | 1000 |
| 巨龙城堡 | 全体伤害 | 竞技场第 12 小段 | 1000 |
| 废墟城堡 | 对建筑伤害 | 战令 30 级（余 2） | 600 |
| 王家城堡 | 全体血量 | 2400 宝石 | 1000 |
| 橡树旗 | 城堡血量 | 300 宝石 | 300 |
| 狼旗 | 对建筑伤害 | 竞技场第 6 小段 | 300 |
| 太阳旗 | 哨塔伤害 | 600 宝石 | 300 |
| 王冠旗 | 守卫 | 竞技场第 15 小段 | 600 |

| 藏品 | 三件 | 集齐后 |
|---|---|---|
| 石匠 | 抹泥刀、铅垂线、凿子 | 哨塔伤害 +3% |
| 厨房 | 长柄勺、大铁锅、面包 | 全体血量 +1% |
| 马厩 | 马蹄铁、缰绳、水桶 | 对建筑伤害 +3% |
| 礼拜堂 | 铜钟、蜡烛、彩窗 | 城堡血量 +3% |

- **重复的皮肤**：先存着，点「升星」变成一星。星满之后再从战令或竞技场拿到，换成 300 宝石。段位赛季奖励也会给 7 号和 9 号，按同一条规则。
- **多余的藏品**：3 件换一件缺的（自己选）；一件都不缺之后，每件卖 200 王冠。柜子里的那一件从不动用，所以集齐的组不会散。平均要 19 件凑齐 12 件。
- **全部升满**要 16800 宝石（战令和竞技场的第一件不算在内）。免费玩家一天约 80 宝石，还有别的用处，所以这是很长的线。

**对局里量的**（两边同样的 AI，同一张图两边各打一次，95% 区间）：

| 一方多出的加成 | 胜率 | 局数 |
|---|---|---|
| 全部升满，四组集齐（战力 +10.1%） | 64.6% ± 4.1 | 500 |
| 只有全体血量 +4%、伤害 +3% | 56.8% ± 3.9 | 500 |
| 只有城堡血量、哨塔、对建筑各 +9%，守卫 +3% | 56.3% ± 2.9 | 500 |
| 只有收入 +3% | 54.7% ± 3.9 | 500 |

量出来的上限是战力 +5% 不超过 +8 个点、+20% 不超过 +25 个点，按比例 +10.1% 对应约 +13.8 个点。全部升满是 +14.6，就在线附近：点估计高出 0.8 个点，误差是 4.1，这个局数分不出过没过线。它要 16800 宝石，免费玩家一天约 80 宝石，90 天攒不到一半；和其他系统叠加后如果偏强，先把收入（丰收城堡）降下来，它 +3% 就值 4.7 个点。

**战力**：起始 1000 分时，十件各 1 星 +2.9%，四组藏品 +1.2%，全部升满 +10.1%。单件 3 星：丰收 +3.0%，巨龙 +2.4%，王家 +1.9%，冰雪和太阳各 +0.4%，其余 +0.1%。城堡血量、攻城、守卫在战力公式里的权重小，升一星时战力数字可能不变。单件面板所以先写加成本身，再写战力。

**经济**（`npm run econ`，`META_LEVEL` 5，90 天，40 个种子，正常活跃的免费玩家）：

| | 兵种 | 建筑 | 段位 | 和 META-PLAN 7.2 比 |
|---|---|---|---|---|
| 第 1 天 | 2.7 | 3.3 | 青铜 III | 对得上 |
| 第 7 天 | 5.5 | 8.5 | 白银 II | 对得上 |
| 第 30 天 | 9.0 | 16.0 | 铂金 I | 对得上 |
| 第 90 天 | 12.3 | 25.3 | 王者 | 目标是钻石，偏快 |

换成这张表之前，第 90 天也是王者（兵种 12.3、建筑 25.3），偏快不是皮肤带来的。第 31–90 天宝石的 12% 花在皮肤上。

## 3. 要集成会话改的

补丁在共享笔记目录：`side-session-notes/local_442b7a23-ec6e-487d-819b-2142fe6d03fa/skins-shared.patch`，10 个文件。已确认能直接 `git apply` 到 `meta` 的 `9234cc5` 上，合进本分支之后也能；在本地用着它跑过全部测试和浏览器。只含别人的文件，我的分支里没有它。

1. **战令认得皮肤**，`pass/pass.ts` 的 `book()`：`new PassBook(save, this.hub.gate.built('skins'))`。不接的话 30 级一直给宝石。
   **会和 `mounts` 冲突**：它的补丁给同一个构造函数的同一个位置加了 `mounts`。两个都要，顺序定成 `constructor(save, skins = false, mounts = false)`，`book()` 里写 `new PassBook(save, this.hub.gate.built('skins'), this.hub.gate.open('mounts', save))`。它的测试里如果写了 `new PassBook(save, true)`，要改成 `new PassBook(save, false, true)`。它改 `reward()` 的第一行，我改最后一行（`PassBook.real` 变成了 `this.real`），两处都留。
2. **竞技场在第 5 期之前不给皮肤**，`arena/arena.ts` 的 `road()` 和 `seasonPay()`。第 5 期开的那天，走过的段位由 `skins.ts` 的 `catchUp` 补发，不用迁移。赛季奖励里的皮肤不补。`arena.test.ts` 改一条、加三条：第 5 期前每一格和原来的表逐项相同；第 4 期走到王者、第 5 期打开时补三件，再打开不重复；赛季奖励第 4 期没有皮肤，第 5 期有。
3. **棋盘换图**，`game.ts` 的 `setupEngine`：在 `renderer.reset()` 和 `renderer.setView()` 之间加 `this.hub.registry.get('skins').board(this.mode, local)`。必须在画面建起来之前。
4. **提前下载穿着的那一张**，`boot.ts` 的 `lateArt()` 之后加 `prepare()`。不接也能用，只是第一局开头会先看到默认城堡。
5. **入口**，`city/CityPage.ts` 放 `SkinsEntry`，在天赋旁边；底栏红点 `home/HomeBars.ts` 的 `ON_PAGE.city` 加 `'skins'`。`mounts` 的补丁也改这两处，两边都留。
6. **一个测试的上限**，`core/econGuard.test.ts` 的 `CAP` 加 `skin: 3`。补发的就是段位路上这三件，没有另算一份。**不改的话 `npm run check` 只红这个文件的两条。**
7. **样板页**，`ui/showcase/demoPanels.ts:183` 拿 `skins.sets` 当故意坏掉的例子。要把真的皮肤面板放进样板页，那一行得先换个名字；不放就不用管。
8. **登记三个遥测事件**，`src/app/telemetry.ts` 顶上的清单和 `docs/meta/core.md` 的表各加一行。

**文档**：`DECISIONS.md` 并入第 5 节，D466 改成「已由 D524 取代」；`GAMEPLAY.md` 第 6 节，等 `META_LEVEL` 升到 5 再加；`STATUS.md` 的 Documents 表加一行：

> | [docs/meta/skins.md](docs/meta/skins.md) | Castle skins, city flags and the collection: what each gives and comes from, the castle on the board, the panels. | current |

## 4. 入口清单

| 入口 | 放哪儿 | 什么时候显示 | 图标 | 红点 |
|---|---|---|---|---|
| 皮肤 → `skins` | 主城页，天赋旁边，`SkinsEntry` | 自己判断 `gate.open('skins')`（指挥官 11 级、第 5 期） | `in_skins` | 自己画；底栏用 `hub.dots('skins')` |
| 藏品柜 → `skins.sets` | 皮肤面板里的按钮 | 同上 | `in_sets` | 自己画 |

## 5. D 条目草稿

### D520 皮肤的加成按拥有算（2026-12-23）

穿着才算的话，玩家会为了 1% 去穿不喜欢的城堡，外观就不再是选择。所以拥有就生效，穿什么只管好看。代价是加成会叠起来，所以每件最多 +3%，而且大多落在影响小的几项上。

### D521 三颗星，每星整整 1%（2026-12-23）

`LoadoutDraft` 把每一项取成整数百分比，半个百分点会花了宝石却什么都没得到。没有选「五星、总共 +3%」，因为其中两星是空的。

### D522 只有自己的城堡换图（2026-12-23）

对手、回放、菜单背后的棋盘都用默认城堡。这样敌我永远分得清，对局配置和联机消息里也不用带外观，回放和两边的计算与外观无关。代价是对手看不到你的皮肤；以后要给对手看，得在联机的开局消息里加一个只给画面用的字段。

### D523 城旗只在菜单里显示（2026-12-23）

棋盘上没有旗的图，城堡皮肤已经占了那个位置。它们叫「城旗」，和用星星解锁的旗帜用不同的名字，面板上写明是两回事。旧旗帜原样不动。

### D524 战令 30 级给当季的城堡皮肤，取代 D466（2026-12-23）

三件城堡按赛季号轮流：冰雪、丰收、废墟，三个赛季一轮。已经有的，再来一件用来升星；星满了给 300 宝石，付款前奖励格里就显示宝石。低于第 5 期时照旧给 300 宝石。

### D525 藏品按胜场给，重复的能换（2026-12-23）

每赢 15 局一件，算得准，面板上有进度条，不靠单局运气。12 件机会相等；重复的 3 件换一件缺的，最后一件不会一直等下去。没有选「放进宝箱掉」，因为宝箱已经有很多东西，玩家看不出藏品从哪儿来。

## 6. `GAMEPLAY.md` 要加的

> - **Skins and the collection** (`src/app/meta/skins`, D520–D525): from commander level 11. Six castle skins and four city flags; each has up to three stars and gives +1% a star for as long as it is owned, worn or not (castle health, watchtower damage, income, troops' damage, troops' health, damage to buildings, guard). They come from gems, the paid pass's level 30 (one of three castles, by season; on the free side where the host takes no payments, D695) and the arena's road; a further copy is a star, and with all three stars there 300 gems. The castle worn stands on the board in the player's own matches, in the side's colour; the rival, replays and the menu's board show the plain one. Flags show in the menu only and are not the ones unlocked with stars. Every 15 matches won bring one of twelve pieces; a set of three gives its bonus for good, three spare pieces buy a missing one, and with none missing a spare is worth 200 crowns.

## 7. 验证过的

- **浏览器，竖屏和横屏**（带着第 3 节的补丁）：
  - 老存档 `?meta=5`：主城入口和红点、两个标签、试穿、换上和取下、用多余的一件升星、来源说明、藏品柜。
  - 花宝石和领奖：太阳旗 600 宝石买下，得一星；用 3 件多余的换到大铁锅，厨房组激活，`setDone` 只发一次；战令 30 级进阶格领到当季的废墟城堡，已经有了，所以存成多余的一件。
  - 真打：草地上的秋叶、沙漠上的巨龙、雪地上的冰雪，都是蓝方屋顶，红方是默认城堡。整局打到胜利一次，胜场计数 6 → 7。
  - 只下载穿着的那一张图；菜单里皮肤纹理 0 张，对局里 1 张。
  - 丢掉 WebGL 上下文再恢复，皮肤还在。下载失败时画默认城堡，控制台一条警告。
  - 同一份存档 `?meta=4`：战力 1000，没有入口，竞技场路上没有皮肤，战令 30 级是宝石，城堡是默认的。
  - 空存档 `?meta=5`：没解锁，没有红点，没有报错。
- **尺寸**：13 种语言，360×640 和 640×360，共 312 个画面。只有日文、韩文的单字标签太窄（38 像素），改成至少 56 像素后，中、英、日、韩的 16 个画面重新量过，0 处问题。俄、德、中的截图看过。
- **首屏**：`index.html` 不变（94.95 kB），里面没有皮肤的地址。`boot` +9.0 kB（gzip +2.9），是规则和表；主界面的代码 +8.8 kB（gzip +2.9），样式 +2.0 kB（gzip +0.3）；每种语言约 +2.3 kB（gzip +0.8）。六张城堡图各自成文件，28–35 kB，穿了才下载。
- **测试**：带着补丁，`tsc`、`check:filelength`、`check:classes` 都过，整套测试 258 个文件、2916 条全过。不带补丁时只有 `econGuard.test.ts` 的 2 条红，原因见第 3 节。

## 8. 没做、没验证的

- 不带 `?meta` 的页面没有单独走，只走了 `?meta=4`。
- 联机对局里没有真的连两个人看过；外观不进对局配置，由测试守着。
- 没在真手机上看过。除中文、德文、英文外，文案没有母语者看过。
- 皮肤和神器、天赋、坐骑、装备叠在一起的强度没有量。

## 9. 顺手看到的，不归我改

- 第 90 天段位到王者，目标是钻石；建筑 25.3，目标 24。换表之前就是这样，等第 5 期合完再调。
- 默认城堡的图标是红屋顶，皮肤的图标是绿屋顶，放在一起不太齐。能认清，要不要统一由美术定。
