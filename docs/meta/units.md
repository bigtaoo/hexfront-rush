# units：兵种等级、兵种页、详情页（第 1 期）

写给集成会话，以及要接着这里写的 `rewards`、`recruit`、`home`、`ascend`、`calib`、`econ`。

系统没开时（现在 `META_LEVEL` 是 0），玩家看到的和 0.7.4 一样：没有数值、没有红点、没有入口，图鉴逐字相同。

## 1. 做了什么

- 十个兵种，1–15 级，每级生命和伤害各 +6%。升级花**该兵种自己的卡**加王冠，扣费和升级同一次写盘。
- 兵种页（面板 `units`）：十格，等级、卡片进度、能升级时的红点。
- 详情页（面板 `units.page`，参数是 `UNIT_KEYS` 的序号或键名）：大图、卡片进度、「现在 → 升级后」（战力、生命、伤害，治疗兵多一行治疗）、精通条、其余数值、升级按钮。
- 图鉴的兵种页并入详情页（精通、数值、一句话说明都在）。
- 13 种语言，自己的词只有四条，其余用 kit 和本体已有的词。

| 文件 | 内容 |
|---|---|
| `core/economy/units.ts` | 全部数字，调数值只改这里 |
| `units/units.ts` | `UnitsSystem`：`next`、`ready`、`upgrade`、`spare`、`arrives`、`contribute`、`dots` |
| `units/UnitsPage.ts`、`UnitPanel.ts`、`MasteryBar.ts`、`units.css` | 两个面板 |
| `units/unitNumbers.ts` | 按出战配置算出局内真实的生命、伤害、治疗，和引擎的取整一致 |
| `units/statText.ts` | 图鉴数值的写法，从 `codexPanel.ts` 移出来共用 |
| `src/app/codexPanel.ts` | 系统打开后藏起兵种页签 |

## 2. 给别的系统

- **所有用到兵种序号的系统：** 序号按 `UNIT_KEYS`（`src/sim/rules.ts`），不是按 `UNIT_DESIGN` 的书写顺序。两者只差一处：`UNIT_KEYS` 里治疗兵是 4、食人魔是 5，`UNIT_DESIGN` 里食人魔写在前面。`cards`、`breakcards`、`unitLv`、`card` 奖励的 `id`、`draft.unit`、`unitHp` / `unitAtk` 都用这个序号。数错了不会报错，只会把卡发给另一个兵种，所以代码和测试里写 `UNIT_KEYS.indexOf('healer')`，不要写数字。
- **`rewards`、`recruit`：现在没有任何系统发兵种卡。** 发 `{ k: 'card', id: 兵种序号, n }` 就行，页面和红点自己跟上。曲线按每天普通约 12 张、稀有 6 张、史诗 3 张、传说 1–2 张（**每个兵种**）和约 500 王冠算的。
- **所有发兵种卡的系统：** 只管发卡，**不要判断满级**。满级兵种的卡到手就是王冠，每张按稀有度换 2 / 4 / 10 / 60（`UNITS_ECONOMY.spare`，D384）。`wallet.grant` 的返回值就是实际到手的东西，奖励行照它显示。（要等第 5 节那个 core 入口接上才生效；接上之前，发给满级兵种的卡会原样留在存档里。）
- **`home`：** `ctx.open('units.page', 序号)` 可以直接开某个兵种；页签红点用 `hub.dots('units')`。**挂上壳要和 `META_LEVEL` 升到 1 同一版发**：升到 1 以后图鉴就没有兵种页签了，壳没挂的话玩家哪里也看不到兵种。
- **`recruit`：** 系统开着时，详情页「获取更多」的说明框会多一个去招募的按钮，不用再接线。
- **`ascend`：** `UnitPanel.ts` 开头写了位置：星星进 `HeroHead`，突破说明在对比数字下面，按钮在升级按钮旁边。`contribute` 是往草稿上加，类别加成可以直接再加。
- **`calib`：** 要降强度只改 `hp`、`atk` 两个数，页面底部那句「每升一级…」跟着变。
- **`econ`：** 从 1 级到满级的总价：普通 2898 张、稀有 1482、史诗 751、传说 500；每个兵种王冠 10150。

按上面的产量，能到的等级（表算出来的，不是玩出来的）：

| | 第 1 天 | 第 1 周 | 第 1 个月 | 第 3 个月 |
|---|---|---|---|---|
| 7.2 的目标 | 2–3 | 5 | 8–9 | 12 |
| 普通、稀有 | 3 | 5 | 8 | 11 |
| 史诗 | 2 | 5 | 8 | 11 |
| 传说 | 2 | 4 | 7 | 10 |
| 王冠（十个兵种平均升） | 2 | 5 | 8 | 11 |

比目标略低，留给第 2–5 期多出来的来源。`econ` 后来用整套经济模拟过（docs/meta/econ.md 第 4 节），集成会话复跑，第 1、7、30 天都对上 7.2，卡片和王冠的价目不改。

## 3. 契约够不够用

做等级、面板和红点够用。`contribute`、`gate`、`wallet.spend(…, mark)`、`trial`、`dots`、`MetaDeps` 都直接能用。只差一处：满级后的卡换王冠，要在 `Wallet` 收奖励时问一句，见第 5 节。

## 4. D 条目草稿

### D380 兵种等级：卡片加王冠，生命和伤害同升（2026-12-22）

每级生命、伤害各 +6%，满级 +84%。两个数同升，兵种之间的克制关系不变，只是整体更硬。卡片按稀有度分四条曲线，传说要的最少，因为来得也最少；王冠所有兵种一个价，因为一级在哪个兵种上都值一样多。

**没选的。** 通用卡：玩家会全砸在一个兵种上，其余九个永远一级。

### D381 详情页的数字是局内真实的数字（2026-12-22）

「现在」和「升级后」都经过 `loadout.compile`，所以别的系统加的数也算在里面，取整和引擎一致：生命是整数，伤害显示到一位小数（引擎里一击留到百分位）。「升级后」用 `hub.trial` 在副本上算。`src/app/codex.ts` 仍然是标准数值，不含升级。

### D382 升级按钮不会因为材料不够而变灰（2026-12-22）

按下去会说还差几张卡，卡够了再说缺王冠。只有满级和系统没开时才是灰的。面板原地改数字，不重建，连点升级时手指下面一直是同一个按钮。

### D383 系统打开后，图鉴不再有兵种页签（2026-12-22）

兵种只在一个地方看。卫兵不是玩家的兵种，没有等级，移到建筑页签的第一个。教程没做完时系统还没开，图鉴照旧四个页签。图鉴的精通总数不变，仍然含兵种。

### D384 满级兵种的卡换成王冠（2026-12-22）

兵种到 15 级后，再得到它的卡，每张直接变成王冠：普通 2、稀有 4、史诗 10、传说 60。升到 15 级那一刻手里多出来的卡，按同样的价和升级一起换掉。详情页满级时写明这件事。换算只在 `UnitsSystem.arrives` 一处，发卡的系统不用知道等级。

**没选的。** 听到 `grant` 事件再补换：要多写一次盘，奖励行会显示「卡」而不是王冠，遥测也会记成先发卡再花卡。

## 5. 要集成会话改的

**现在就改：**

- **core 加一个入口，让系统说明一份奖励到手时是什么**（D384 靠它生效，要在第一个发兵种卡的系统之前合入）。`UnitsSystem.arrives` 已经写好，签名就是下面第一行：

  ```ts
  // metaSystem.ts，MetaSystem 里（可选，纯读取，和 dots 一样）
  /** What a reward comes as for the player of `save`: itself, or what it is changed into. */
  arrives?(save: Save, r: Reward): Reward;

  // metaRegistry.ts：只问开着的系统
  arrives(save: Save, r: Reward): Reward {
    return this.open(save).reduce((x, s) => s.arrives?.(save, x) ?? x, r);
  }

  // wallet.ts：WalletDeps 加 arrives?: (r: Reward) => Reward；grant 里 take(r) 改成
  const g = whole(r.n) ? this.take(this.d.arrives?.(r) ?? r) : null;

  // metaHub.ts：new Wallet({ …, arrives: (r) => this.registry.arrives(this.save, r) })
  ```

  先查 `whole(r.n)` 再问：不然 1.5 张会乘成整数混过去。在测试里把 `take` 包一层试过这个行为：一次写盘，`grant` 返回王冠，事件和遥测也是王冠。core 本身没有改，接上后请加一条从 `hub.wallet.grant` 走的测试，或者叫我加。

- **`src/app/meta/core/metaState.test.ts`**：「garbage never throws…」会超时。单独跑约 20 秒，全套一起跑、电脑又忙时量到 69 秒，上限是 30 秒。慢的不是存档清理（100 次共 34 毫秒），是 `junk` 每造一个对象就新建一份空存档。`junk` 前面加一行，里面换掉一处，抽到的乱值不变：

  ```ts
  const KEYS = Object.keys(META_STATE.fresh());
  // junk 里：Object.keys(META_STATE.fresh()).filter(…)  →  KEYS.filter(…)
  ```

  在副本上试过：5 个测试全过，整个文件 5.7 秒。
- **`DECISIONS.md`**：并入第 4 节。
- **`STATUS.md`** 的 Documents 表加一行：
  > | [docs/meta/units.md](docs/meta/units.md) | The troops' levels, their page and panel: numbers, what other systems need from it. | current |

**等 `META_LEVEL` 升到 1 再改 `GAMEPLAY.md`：**

- 「Mastery」那条之后加：
  > - **Troop levels** (`src/app/meta/units`, numbers in `src/app/meta/core/economy/units.ts`; D380–D382, D384): each of the ten troops has a level from 1 to 15. A level costs the troop's own cards and crowns and adds 6% of the standard health and damage (healing too). At level 15 a further card of the troop turns into crowns: 2, 4, 10 or 60 by rarity (D384). The *Troops* page shows the ten with their level and cards; a troop's panel compares its numbers now and after the next level as a match will have them, and keeps its mastery and the codex's other numbers. The levels count in the campaign, quick matches, the arena, the expedition and elite stages; the tutorial, the daily challenge and online are played without them.
- 「Codex」那条末尾加：
  > Once the troops' page is open the codex has no *Troops* tab, and the castle guard is the first of the *Buildings* (D383).

## 6. 验证过的

- 每日挑战、教程、联机的配置没有兵种字段；系统没开时快速对局的配置和原来一样。引擎里只有玩家自己的该兵种变强，对手的不变，整局从兵营出来的兵也对。
- 浏览器 `?meta=1`：治疗兵升到 2 级，战力 1000 → 1005，红点 1 → 0，快速对局里生命 87 → 92。
- 布局：兵种页三种存档、详情页十个兵种和满级、缺卡、缺王冠、说明框、提示条，13 种语言 × 两个尺寸共 494 个画面，0 处问题。中文和德文看过截图。
- 陈列页里真点了一次升级：等级、余额、对比数字原地更新，图像跳一下，按钮还是同一个。
- 满级换王冠：四种稀有度、差一级、别的兵种、别的东西、不存在的序号、超大数量都有测试；升到 15 级时的余卡在第一次写盘里就已经换好。满级详情页 13 种语言 × 两个尺寸另量过，0 处问题，中文和德文看过截图。
- 空存档和老存档，`META_LEVEL` 0 和 `?meta=1`，四种都在浏览器里开过图鉴，没有报错。
- 未开启时，新旧两版图鉴画出来的内容逐字比过（四个页签、五档数量），完全相同。
- `npm run check` 的四项分开跑：类型、文件长度、一文件一类通过；测试 1735 个过了 1734 个，没过的是第 5 节那个超时。

## 7. 没做、没验证的

- **`calib` 的胜率验收没有量**（战力 +5% 时胜率最多 +8 个百分点）。6% 是初稿。
- **两个面板只在陈列页里看过**，用的是真的 `MetaHub` 和假存档；没从真菜单走进来过，要等 `home`。
- 联机没有真连一局，只在测试里确认不带出战配置。
- 没在真手机上看过。除中文和德文外，其余语言的截图没有逐张看，文案也没有母语者看过。
- 战力、生命等图标还是木块，等美术。
