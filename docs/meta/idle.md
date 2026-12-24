# idle：挂机奖励，一辆一直在装货的矿车（第 1 期）

写给集成会话，以及要接着这里写的 `home`、`city`、`arena`、`shop`、`talent`、`econ`。

系统没开时（现在 `META_LEVEL` 是 0），玩家看到的和 0.7.4 一样：矿车不走、没有红点、没有入口，存档里 `idle` 保持 `{at: 0, n: 0}`。

## 1. 做了什么

- 通过 1-3 之后，矿车从那一刻开始装：王冠，每 2 小时一张普通或稀有兵种卡，每 6 小时一张图纸，8 小时装满。
- 车里有什么由时间差算出来，存档只有「上次清空的时刻」和「清空过几次」。
- 快速收取：看一次广告立刻拿 2 小时的量，每天 3 次，不碰车里的，也不受封顶影响。
- 面板 `idle`：矿车按装载程度换图、已攒时长和上限、还有多久装满、车里的东西、每小时产量和它的组成、下一张卡和图纸的倒计时、两个按钮。
- 13 种语言，自己的词 13 条，其余用 kit 已有的。

| 文件 | 内容 |
|---|---|
| `core/economy/idle.ts` | 全部数字，调数值只改这里（照 `econ` 的建议值，没有改动） |
| `idle/haul.ts` | 纯函数：一段时间里装了什么 |
| `idle/idle.ts` | `IdleSystem`：`load`、`rate`、`inside`、`next`、`claim`、`rush`、`dots` |
| `idle/cartIcon.ts` | 装载程度对应哪张图，面板和 `home` 共用 |
| `idle/IdlePanel.ts`、`panels.ts`、`idle.css`、`lang/` | 面板 |

## 2. 给别的系统

- **`home`：** 右侧的矿车这样画：

  ```ts
  const load = hub.registry.get('idle').load(); // { ms, cap, ratio: 0–1, full }
  icon.set(cartIcon(load));                     // idle/cartIcon.ts
  hub.dots('idle');                             // 装满才是 1
  ctx.open('idle');
  ```

  `load()` 只读，不写存档，可以每秒问一次。系统没开时 `ratio` 是 0；要不要画入口问 `hub.gate.open('idle')`。装满用的句子是 `idle.full`。
- **`city`：** 金矿等级直接读 `save.meta.build`，升级后不用通知。车里没领的王冠立刻按新等级算（D397）。金矿详情页要写「每小时 +0.3 王冠」的话，读 `IDLE_ECONOMY.perMine`。
- **`arena`：** 大段位只在 `IdleSystem.tier` 一处读，现在是 `floor(arena.rank / 3)`，竞技场没开时为 0。段位编号若不是「每个大段三个小段」，改那一行。
- **`shop`、`talent`：** 往 `perks().idle` 加百分点、往 `perks().idleHours` 加小时数即可，面板会多出「加成」一行、上限跟着变。上限变大时，已经装满的车接着装；上限变小时，超出的部分没有了。月卡免广告走 `ads.offer` 的 `'free'`，已经接好。
- **`econ`：** 满一车恒为 4 张卡、1 或 2 张图纸（长期平均 1.33），和模拟器一致。

## 3. 契约够不够用

够用，没有要改的。

## 4. D 条目草稿

### D395 矿车从解锁那一刻开始装；时钟往回拨从现在重新开始（2026-12-22）

> 回拨的那一半已被 D626 修正（0.12.5）：从上次领取的时刻算起，不看钟拨到哪。

`idle.at` 为 0 表示还没出发。系统第一次可用时（打开游戏，或刚赢下 1-3）写成现在，之前的时间不补。时钟往回拨时，`MetaClock` 把 `at` 压到现在，于是这段不产出、也不报错；往前拨能多拿，接受。

**没选的。** 按解锁前离开的时间补发：老玩家更新后会突然拿到一车来历不明的东西，而一次性奖励已经补过战役进度。

### D396 货按时钟的固定时刻到，不按「上次领取之后多久」（2026-12-22）

每个偶数整点（UTC）到一张卡，每 6 小时整点到一张图纸，王冠也从同一个零点累计。一段时间里装的，就是这段里到的，起点不算、终点算。所以两段首尾相接，加起来恒等于一整段：领得勤不丢零头，也不多拿。装满以后到的没有了。

车里的卡由 `seedOf(salt, 'idle', n)` 决定，后到的不改变先到的，看到的就是领到的。车是空的时候领取不算一次：`at` 和 `n` 都不动。

**代价。** 8 小时里图纸有时 1 张有时 2 张，看从几点开始；刚领完，下一张卡可能几分钟就到，也可能要等满 2 小时。面板写着倒计时。

**没选的。** 从上次领取起算、零头存进存档：要多存三个余数，两份存档合并时也不好取舍。从上次领取起算、零头丢掉：每小时领一次的人永远拿不到卡。

### D397 金矿升级时，车里没领的一律按新等级算（2026-12-22）

产量不分段记，领取时按现在的等级算整车。升级立刻看得见效果，也不用在升级时先替玩家领一次。最多多拿 8 小时的差额：金矿升一级是 2.4 王冠。加成和段位的变化同理，段位掉了，车里的也跟着少。

升级的瞬间王冠重新取整，和逐段算相比最多差 1 个。

**没选的。** 分段记录产量：存档要多一张表，差的只是几个王冠。

### D398 快速收取是另外一份，不动矿车（2026-12-22）

每次是 2 小时的量：按当前产量算的王冠和 1 张卡。一天的三次首尾相接成 6 小时，所以三次里正好有 1 张图纸；每天的起点往后挪一次，一天只看一次的人每三天也能得到一张。卡由「第几天、第几次」决定，不动 `idle.n`，车里已经显示的卡不变。

广告没看完不发，也不扣次数。是当天第几次，在广告看完时才定，所以连点两下得到的是两份不同的东西。

**没选的。** 把矿车的时间往前推 2 小时：装满时看广告就什么也得不到。

### D399 面板每秒改一次数字，东西变了才重建（2026-12-22）

一个 1 秒的定时器只改字；奖励格和按钮只在内容变了时才重画，所以手指下面一直是同一个按钮。领取按钮在车空时是灰的。没有广告的平台每天免费一次，用完后不显示（D660）；装了拦截器的不显示，也不提它；当天用完时写明用完了。

装满之前不会再到的卡或图纸，那一行整行收起。

红点只在装满时亮，因为只有那时再不领才会有损失。

## 5. 要集成会话改的

**现在就改：**

- **`DECISIONS.md`**：并入第 4 节。
- **`STATUS.md`** 的 Documents 表加一行：
  > | [docs/meta/idle.md](docs/meta/idle.md) | The mine cart: what it loads and when, the quick haul, what the home page draws it by. | current |
- **`ui/lang/*.ts` 的 `ui.sys.idle`**：现在和建筑「金矿」同名（Gold mine、Goldmine、金矿……），所以面板标题是「金矿」，里面又有一行「金矿 12 级」，城里还有一座真的金矿。建议换成矿车：en `Mine cart`、de `Minenlore`、es `Vagoneta`、fr `Wagonnet`、id `Kereta tambang`、it `Carrello`、ja `トロッコ`、ko `광차`、pl `Wagonik`、pt `Vagonete`、ru `Вагонетка`、tr `Maden vagonu`、zh `矿车`。最长 14 个字符，和旧词里最长的（波兰语）一样；用到它的入口由 `home` 量。

**等 `META_LEVEL` 升到 1 再改 `GAMEPLAY.md`**，「Mastery」那条之后加：

> - **Mine cart** (`src/app/meta/idle`, numbers in `src/app/meta/core/economy/idle.ts`; D395–D399): from the win of stage 1-3 on a cart loads by itself, whether the game is open or not: 6 crowns an hour, 0.3 more for each level of the gold mine and 2 for each big tier of the arena, a common or rare troop card every 2 hours and a building plan every 6. It is full after 8 hours and loads no more; only then does it have a red dot. The goods come at fixed times of the clock, so claiming often neither loses nor wins anything, and what the panel shows is what a claim gives, at the rate of that moment. A quick haul brings two hours' worth at once for a rewarded ad, three times a day, whatever the cart holds.

## 6. 验证过的

- 类型、文件长度、一文件一类通过；全套 1818 个测试通过（`--maxWorkers=4`，165 秒），其中自己的 37 个。之后只删了一个没人用的方法并改了相应测试，重跑了 `src/app/meta` 的 399 个，通过。

- 任务里点名的六件事都有测试：封顶后不涨、回拨不产出、领完再领是空的、分多次领和一次领总量相同、攒到一半升金矿、广告没看完不发不扣。另外测了广告永远不回来、面板关掉后广告才结束、坏存档和老存档。
- **浏览器里的真游戏**（`?meta=1`，真的 `MetaHub` 和存档）：没解锁时过 5 小时仍是空车；解锁后从 0 开始；20 小时后停在 8:00:00，红点亮；领到的（77 王冠、1 图纸、4 张卡）和面板显示的一致；快速收取三次各约 19 王冠和 1 张卡，合计 1 张图纸，矿车时间不变，之后按钮消失；时钟往回拨 3 小时后从 0 重新开始。控制台没有报错。
- 不带 `?meta` 时：没有界面、没有写入 `idle`、没有报错。
- **布局：** 13 种语言 × 两个尺寸（360×640、640×360）× 四种状态，共 104 个画面，0 处问题。德、俄竖屏和德、法、波、日横屏看过截图。
- **图：** 本分支没有新图，矿车用镐子顶着、图纸是木块。把 `art-1` 分支的 `cart_empty`、`cart_half`、`cart_full`、`in_idle`、`rw_plans` 临时放进来看过，空、半满、满三种自动换上，不用改代码；图没有提交，随 `art-1` 合并。

## 7. 没做、没验证的

- **没从真菜单走进来过。** 入口归 `home`，现在还没有；浏览器里的面板是用脚本把真的壳挂上去打开的，广告也是替身，没有放过真广告。
- **赢下 1-3 那一刻开始装，只在测试里确认**，浏览器里没有真打赢那一局。
- 俄语竖屏、车半满时内容比面板略高，要滚动一点；没有字被切掉。
- 广告恰好跨过 UTC 零点时，这一次算在新的一天。
- 没在真手机上看过。文案没有母语者看过。
