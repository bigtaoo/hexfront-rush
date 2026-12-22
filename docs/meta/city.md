# city：王城四座建筑（第 1 期）

写给集成会话，以及要接着这里写的 `home`、`idle`、`rewards`、`commander`、`calib`、`talent`、`gear`、`mounts`。

系统没开时（现在 `META_LEVEL` 是 0），玩家看到的和 0.7.4 一样：没有数值、没有红点、没有入口。存档里就算有高等级，对局也不变。

## 1. 做了什么

- 城堡、金矿、哨塔、兵营，各 1–30 级，花图纸加王冠，四座同一张价目。扣费和升级同一次写盘，之后发总线 `buildUp { building, lv }`。
- 每级效果和 10 / 20 / 30 级的里程碑经 `contribute` 进出战配置，引擎没有改。
- 王城页（面板 `city`）：四座建筑一眼看全，每张卡有等级、下一级的图纸和王冠、能升时的红点、下一个里程碑是几级给什么。
- 建筑页（面板 `city.building`，参数是建筑名，如 `'mine'`）：大图、图纸进度、「现在 → 升级后」、里程碑、升级按钮。材料不够时按下去会说还差多少。
- 13 种语言，键都以 `city.` 开头。

| 文件 | 内容 |
|---|---|
| `core/economy/city.ts` | 全部数字，调数值只改这里 |
| `city/city.ts` | `CitySystem`：`level`、`next`、`ready`、`raised`、`upgrade`、`contribute`、`dots` |
| `city/gains.ts` | 某一级给什么、里程碑有哪些。对局和页面都问它，所以页面写的就是对局里有的 |
| `city/CityPage.ts`、`BuildingCard.ts` | 王城页 |
| `city/BuildingPanel.ts`、`MilestoneList.ts` | 建筑页 |
| `city/BuildingPic.ts`、`buildingText.ts`、`city.css` | 图集里的建筑图、数字的写法、样式 |

## 2. 给别的系统

- **`home`：** 页签放面板 `city`，红点用 `hub.dots('city')`，`ctx.open('city.building', 'mine')` 直接开某一座。`PanelBook.found` 要的依赖就是 `Game` 本身。
- **`idle`：** 金矿等级读 `hub.save.meta.build`，顺序是 `castle mine tower barracks`（`BUILDINGS`）。金矿页有一句「你不在的时候，它也会产出更多王冠」，`idle` 系统打开后才出现，不用再接线。
- **`rewards`、`commander`：** 图纸现在没有任何地方发。发 `{ k: 'plans', n }` 就行。「获取更多」里写的来源是翻牌、战役首通、战役星星、指挥官之路。`idle` 每 6 小时 1 张没有写进去，因为当时还没定要不要显示；要写就改 `city.source`，13 种语言。
- **`calib`：** 只改 `core/economy/city.ts`。每级百分比可以是小数，兵营改成 0.5 不用动别的，文案、页面和测试都从表里读。里程碑某一级没有东西就写成和前一级一样的值（塔 0、兵营 -1），页面自动不列。
  - 引擎只认整数百分比：各系统的加成按小数相加，最后只取整一次。所以金矿每级 0.4、兵营每级 0.5 时，有些级升完局内数字不变，要再升一级才跳。页面显示的是建筑自己的累计值（带小数），战力那行这时没有箭头，两处都是如实的。
  - 城堡的守卫加成同时加守卫的生命和伤害。
- **第 4、5 期的天赋、装备、坐骑入口：** 放在王城页四张卡下面，页面本来就能往下滚。现在没有放占位。

## 3. 契约够不够用

够用，没有要改的。`trial`、`wallet.spend(…, mark)`、`gate`、`loadout`、`dots` 都直接能用。

## 4. D 条目草稿

### D385 王城四座建筑：一张价目，四种好处（2026-12-22）

城堡加城堡生命和守卫，金矿加收入和开局金币，哨塔加塔伤和开局自带的塔，兵营加全体兵种生命和开局自带的兵营。四座价钱相同，玩家选的是要什么，不是哪座便宜。

**没选的。** 每座一种图纸：多三种货币，玩家却没有多一个选择。

### D386 每级的数字只在一张表里，页面和对局读同一处（2026-12-22）

`gains.ts` 是唯一把等级换成数值的地方，`contribute` 和两个页面都用它。每级百分比可以是小数，累加后只取整一次。里程碑按表自动列出，没有东西的那一级不列，所以哨塔和兵营的页面上只有 20、30 两级。

### D387 建筑的升级按钮不会因为材料不够而变灰（2026-12-22）

和兵种页一样（D382）：按下去会说还差几张图纸、多少王冠，两样都缺就两条都说。满级时按钮是灰的，图纸进度条和「获取更多」一起收起。按一下升一级，连点就连着升，每一级按自己的价钱扣。

### D388 王城的红点是「各自买得起」的建筑数（2026-12-22）

四座共用图纸，数字表示现在有几座可以升，不表示能把它们全升一遍。升了一座，另外几座的红点可能一起灭掉。

**没选的。** 算出一共还能升几次：数字很大，而且取决于先升哪座。

### D389 建筑图用对局里的图，名字用对局里的词（2026-12-22）

大图直接取自对局图集，玩家在王城看到的就是战场上的那座。兵营的图跟着自带兵营的稀有度变。名字沿用游戏已有的词，所以中文是「哨塔」，不是方案里的「瞭望塔」。

## 5. 要集成会话改的

**现在就改：**

- **`DECISIONS.md`**：并入第 4 节。
- **`STATUS.md`** 的 Documents 表加一行：
  > | [docs/meta/city.md](docs/meta/city.md) | The city's four buildings, their page and panel: numbers, what other systems need from it. | current |

**等 `META_LEVEL` 升到 1 再改 `GAMEPLAY.md`**，放在 units.md 给的「Troop levels」那条后面（数字按 `calib` 定下来的表改）：

> - **The city** (`src/app/meta/city`, numbers in `src/app/meta/core/economy/city.ts`; D385–D389): four buildings with a level from 1 to 30, open once stage 1-3 is won. A level costs building plans and crowns, the same for all four. Every level of the *castle* adds 3% castle health, of the *gold mine* 0.4% income, of the *watchtower* 3% tower damage, of the *barracks* 1% health of every troop. Levels 10, 20 and 30 bring more: the castle's guards +25 / 50 / 100% health and damage; the mine 15 / 30 / 50 more starting gold; the watchtower one tower beside the castle from the start at level 20 and two at 30; the barracks a common barracks from the start at level 20 and a rare one at 30. The match plays whole percents, so a small gain may show only every second or third level. The levels count in the campaign, quick matches, the arena, the expedition and elite stages; the tutorial, the daily challenge and online are played without them.

## 6. 验证过的

- **到引擎：** 四座建筑 1–30 级逐级和引擎里的数对过；里程碑买到后，下一局的开局盘面真的变了；四座满级打完一整局，两次结果一致。
- **不该变的：** 每日挑战、教程的配置和开局盘面、联机的配置，升级前后完全相同；`META_LEVEL` 0 时对局配置和没升级一样。
- **真实游戏页，老存档（`?meta=1`）：** 在建筑页点升级，扣费和存档都对，满级的金矿点了没反应，买不起后红点归零。城堡 11、金矿 30、哨塔 20、兵营 20 级开快速对局和战役：城堡生命 3000 → 3900，多一座普通兵营和一座塔，开局金币 +50。同一种子的每日挑战和 `META_LEVEL` 0 的开局，与全部 1 级时逐项相同。
- **真实游戏页，空存档（`?meta=1`）：** 1-3 没过，系统没开，没有红点，硬点升级不扣也不升。
- **不带 `?meta`，存档里等级很高：** 菜单照旧，页面上没有任何王城的东西，红点 0，战力 1000。
- **布局：** `measure.mjs`，13 种语言 × 360×640 和 640×360，王城页加四座建筑共 130 个画面，0 处问题。中文和德文看过截图。
- `npm run econ -- tables`：`city` 和 econ.md 的表没有差别。
- `npm run check` 的四项分开跑：类型、文件长度、一文件一类通过；全套测试（`--maxWorkers=4`）1852 项里 1851 项过，剩下一项 `src/sim/v42ai.test.ts` 的 `ai 42` 在电脑忙时超过它自己的 60 秒时限，单独重跑 10 秒通过，不是这个系统的文件。

## 7. 没做、没验证的

- **胜率没有量。** 每级百分比是初稿，等 `calib`。
- **没从真菜单走进来过**，要等 `home` 挂壳。上面「真实游戏页」是在控制台里用游戏自己的存档和真面板把壳打开的。
- 满级的建筑页收起进度条以后，只用城堡重新量过，另外三座是收起之前量的（0 处问题）。
- 联机没有真连一局，只在测试里确认不带出战配置。
- 没在真手机上看过。除中文和德文外，其余语言的截图没有逐张看，文案也没有母语者看过。
- 图纸、战力、金币等图标还是占位的字母框，等 `art-1`。
