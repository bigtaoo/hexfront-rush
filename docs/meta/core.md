# core 交付：外围系统的数据契约

分支 `claude/meta-core-ab3a0a`，已变基到 `meta` 的 `6452ab5`。未推送、未合并。

后面写系统的会话只需要读这一份（界面件看 `docs/meta/kit.md`）。合并后 `src/app/meta/core/**` 冻结，例外只有第 10 节列出的数值表。文中的 ts 代码块都过了类型检查。

目录：1 总览 · 2 From empty to wired · 3 接口 · 4 存档字段表 · 5 事件表 · 6 遥测表 · 7 广告位 · 8 支付 · 9 对局 · 10 数值表 · 11 测试 · 12 开发工具 · 13 容易踩的坑 · 14 给集成会话

## 1. 总览

`Game` 里只有一个入口 `g.hub`（`MetaHub`）。系统和面板要的东西都从它拿。

| 从 `hub` 拿 | 是什么 | 规矩 |
|---|---|---|
| `hub.save` | 活的整份存档；外围的部分是 `hub.save.meta` | 每次现读，**不缓存任何一层** |
| `hub.wallet` | 发和扣一切货物 | 唯一写入口 |
| `hub.clock` | 时间 | 唯一的钟，别处不许调 `Date.now()` |
| `hub.bus` | 系统之间传消息 | 只订阅和发出第 5 节列的事件 |
| `hub.gate` | 哪些系统开了 | 入口显示与否只问它 |
| `hub.loadout` / `hub.power()` | 出战配置、战力 | 系统只往草稿里加 |
| `hub.till` | 卖东西 | 顺序由它保证 |
| `hub.quota` | 广告位当天剩几次 | 面板用 `g.ads.offer` / `g.ads.watch`，一般不直接用 |
| `hub.registry` | 找另一个系统 | 只调对方公开的方法 |
| `hub.perks()` | 各系统对产量的加成之和 | 发钱的系统读，不问是谁加的 |
| `hub.dots(id)` | 红点数 | 推导出来，不存 |
| `hub.track(name, data)` | 遥测 | 事件名用第 6 节的 |
| `hub.persist()` | 写盘 | 只有不经过钱包的改动才要自己调 |

**开关**：`META_LEVEL`（`metaGate.ts`）现在是 0。为 0 时 `hub` 照样存在，但不写存档、不发事件、不改对局配置，所有问题都答"没有"。本地用 `?meta=5` 全开。

**三个状态**：`gate.built(id)` 是这个版本有没有这个系统；`gate.open(id)` 是玩家解锁没有（包含前者）；`gate.level` 是期数。

## 2. From empty to wired

每个系统的目录已经建好，`src/app/meta/<id>/<id>.ts` 里是空实现，注册表已经引用它。步骤：

1. **数值**写进 `src/app/meta/core/economy/<id>.ts`（这个文件归你，见第 10 节）。只放表，不放逻辑。
2. **填系统类**。类名、文件名、`id`、构造参数不要改，注册表靠它们。`MetaSystem` 的六个方法都可选：

   | 方法 | 什么时候被调 | 做什么 |
   |---|---|---|
   | `start()` | 每页一次，所有系统造好之后；仅当期数到了 | 订阅 `bus`，向 `till` 登记商品 |
   | `contribute(save, draft, mode)` | 编译出战配置时；仅当系统已解锁且模式算养成 | 往草稿里加数 |
   | `perks(save, perks)` | 有人读 `hub.perks()` 时；仅当已解锁 | 加王冠、挂机的百分比 |
   | `dots(save, now)` | 有人读 `hub.dots(id)` 时；仅当已解锁 | 返回有几件事等着做 |
   | `arrives(save, r)` | 钱包发每一份奖励之前；仅当已解锁 | 返回这份奖励到手时是什么：原样，或换成别的（满级兵种的卡是王冠） |
   | `greets(save, now)` | 主界面每次露出时，按 `GREET_ORDER` 依次问，只开第一个；仅当已解锁 | 返回要自动弹出的面板，没有就 `null`。面板自己记下“看过了” |

   后五个是**纯读**：只看传进来的 `save` 和 `now`，不改任何东西，不读钟。它们也会被拿去算不是玩家本人的存档（预览）。
3. **存档字段**已经在 `metaState.ts` 里（第 4 节）。不用迁移，不用给默认值。
4. **面板**按 contract-0 命名：`<id>Panel.ts`、`panels.ts`、`lang/<语言>.ts`（13 个，见 kit.md）、`<id>.css`，都在你的目录里。界面件看 kit 的文档。
5. **接进菜单**的那一行不归你，写进你的交付文档给集成会话。
6. **测试**用 `metaRig`（第 11 节）。
7. 本地开 `?meta=<期数>`，用 `HexfrontMeta` 造状态（第 12 节）。

完整的例子，兵种升级：

```ts
// src/app/meta/units/units.ts
import type { Save } from '../../save';
import type { LoadoutDraft } from '../core/loadoutDraft';
import type { MetaHub } from '../core/metaHub';
import type { MetaSystem } from '../core/metaSystem';
import type { Cost } from '../core/reward';

const CAP = 15, PER_LEVEL = 6;

export class UnitsSystem implements MetaSystem {
  readonly id = 'units';

  constructor(readonly hub: MetaHub) {}

  cost(u: number, lv: number): Cost[] {
    return [{ k: 'card', id: u, n: 4 * lv }, { k: 'crowns', n: 50 * lv }];
  }

  can(u: number): boolean {
    const lv = this.hub.save.meta.unitLv[u]!;
    return lv < CAP && this.hub.wallet.has(this.cost(u, lv));
  }

  upgrade(u: number): boolean {
    const { hub } = this;
    if (!this.can(u)) return false;
    // the level goes up inside the same save the price is taken in
    if (!hub.wallet.spend(this.cost(u, hub.save.meta.unitLv[u]!), 'unit_up', () => hub.save.meta.unitLv[u]!++)) return false;
    const lv = hub.save.meta.unitLv[u]!;
    hub.bus.emit('unitUp', { unit: u, lv });
    hub.track('unit_up', { unit: u, lv });
    return true;
  }

  contribute(save: Save, draft: LoadoutDraft): void {
    save.meta.unitLv.forEach((lv, u) => void draft.unit(u, PER_LEVEL * (lv - 1)));
  }

  dots(save: Save): number {
    const { unitLv, cards, crowns } = save.meta;
    return unitLv.filter((lv, u) => lv < CAP && cards[u]! >= 4 * lv && crowns >= 50 * lv).length;
  }
}
```

带每日重置的例子，任务：

```ts
// src/app/meta/tasks/tasks.ts
import type { Save } from '../../save';
import type { Moment } from '../core/metaClock';
import type { MetaHub } from '../core/metaHub';
import type { MetaState } from '../core/metaState';
import type { MetaSystem } from '../core/metaSystem';
import type { Reward } from '../core/reward';

const WIN = 1, NEED = 2;

export class TasksSystem implements MetaSystem {
  readonly id = 'tasks';

  constructor(readonly hub: MetaHub) {}

  start(): void {
    this.hub.bus.on('match', (m) => {
      if (!m.won) return;
      this.today().prog[0]!++;
      this.hub.persist();
    });
  }

  /** Today's record, begun anew when the stored one is another day's. */
  private today(): MetaState['tasks'] {
    const { meta } = this.hub.save, day = this.hub.clock.dayKey;
    if (meta.tasks.day !== day) meta.tasks = { day, ids: [WIN], prog: [0], done: 0, act: 0, chests: 0 };
    return meta.tasks;
  }

  claim(): Reward[] {
    const { hub } = this, t = this.today();
    if (t.prog[0]! < NEED || t.done & 1) return [];
    const got = hub.wallet.grant({ k: 'crowns', n: 100 }, 'task', () => {
      t.done |= 1;
      t.act += 20;
    });
    hub.bus.emit('taskDone', { id: WIN });
    hub.bus.emit('activity', { n: 20 });
    return got;
  }

  /** Reads only: another day's record counts as not begun, and is not reset here. */
  dots(save: Save, now: Moment): number {
    const { tasks: t } = save.meta;
    return t.day === now.day && (t.prog[0] ?? 0) >= NEED && !(t.done & 1) ? 1 : 0;
  }
}
```

## 3. 接口

### Wallet

```ts
const { wallet } = hub;
wallet.count('crowns');            // 有多少
wallet.count('card', 3);           // 第 3 个兵种的卡
wallet.has([{ k: 'plans', n: 5 }, { k: 'crowns', n: 200 }]);
wallet.has(cost, save);            // 查别的存档；`dots(save)` 里必须这样查。count(k, id, save) 同理

// 扣：多项要么全扣要么都不扣。第二个参数是去向，进遥测。第三个是"买到了什么"，和扣款在同一次写盘里
const paid: boolean = wallet.spend({ k: 'gems', n: 60 }, 'flip_all', () => hub.save.meta.loots++);

// 发：返回真正收到的，弹奖励窗要用返回值，不要用传进去的
const got = wallet.grant([{ k: 'relic', id: 4, n: 1 }, { k: 'xp', n: 30 }], 'chest');
```

- 余额不够、成本不合法（负数、小数、没有的兵种）：返回 `false`，什么都不变。`n: 0` 是免费。
- 不合法的奖励直接丢掉，其余照发。
- 重复的东西会折算，所以返回值可能和传入不同：已有的神器 → 每个 10 碎片；已有的皮肤 → 备用件（升星用）；装备背包满 200 → 按品质折成锻造石（2 / 5 / 14 / 50，等于分解值）；已有的头像框 → 丢掉。
- 奖励是空列表也会执行 `mark` 并写盘，用来"记一笔但没有东西发"。
- `mark` 里只改存档字段，不要再调钱包，不要抛错。
- 奖励到手前会问开着的系统 `arrives`：满级兵种的卡变成王冠。所以发卡的系统不用判断满级，但奖励行必须显示 `grant` 的**返回值**。
- 经验也走 `grant({k:'xp'})`，升级时钱包自己发 `level` 事件。

### MetaClock

```ts
const { clock } = hub;
clock.now();         // 毫秒，算挂机时长用
clock.dayKey;        // UTC 天序号
clock.weekKey;       // 周一起算
clock.season;        // 自然月序号
clock.left('week');  // 离下一次重置还有多少毫秒，倒计时用

// 懒重置：存下"这是哪一天的记录"，读的时候比一比
const m = hub.save.meta;
if (m.firstWin.day !== clock.dayKey) m.firstWin = { day: clock.dayKey, modes: {} };
```

- 比较用 `!==`，不要用 `<`。
- 时间差自己夹到 0 以上：`Math.max(0, clock.now() - m.idle.at)`。
- 钟往回拨：两天以内，天数停住；两天到 40 天，晚于今天的时间戳一起降到今天，赛季除外；超过 40 天，或早于 2026-10-01，不信这个钟，停在上次的读数，什么都不写（D624、D625）。例外：早了 40 天以上、但不早于 2026-10-01 的日期自己走满 3 天，就当存档里的日期是错的，全部降到现在，赛季也降（D630）。记在 `meta.seen` 里的时刻平时不降，新加一个要登记进 `core/seenTimes.ts`。降的时候改的是原对象，先取出来的 `meta.tasks` 之后照样能写。
- 钟往前拨照信，当成真过了那么久。拨回来就按上一条处理。

### MetaBus

```ts
const off = hub.bus.on('match', (m) => console.log(m.mode, m.won));
off();
hub.bus.emit('unitUp', { unit: 2, lv: 5 });
```

先写盘再发事件。一个订阅者抛错只打印，不影响别人，也不影响发事件的一方。面板关闭时要调 `off`。

### MetaGate

```ts
if (hub.gate.open('arena')) { /* 显示入口 */ }
hub.gate.built('shop');  // 这个版本有没有，不管解锁
```

解锁条件（`metaGate.ts`，取自 META-PLAN）：

| 系统 | 条件 |
|---|---|
| rewards、commander、home | 一开始就开 |
| units、recruit | 教程完成 |
| city、idle、shop | 通过 1-3 |
| arena | 通过第一章（第 7 关） |
| tasks / pass | 指挥官 6 / 7 级（D690） |
| exped | 8 级 |
| relics / talent / skins | 9 / 10 / 11 级 |
| ascend | 12 级 |
| elite | 通过第二章（第 14 关） |
| gear / mounts | 13 / 16 级（D691） |

改高的三个（tasks、pass、skins）对老存档仍按原来的等级算：`meta.seen['gate.from']` 记着这份存档第一次遇到新等级时的指挥官等级，当时已经开了的不锁回去（D690）。

### 出战配置

系统只在 `contribute` 里往草稿加。百分数是**在 100 之上加多少**，各系统相加，不相乘，和先后次序无关。

```ts
const d = new LoadoutDraft();
d.unit(3, 24, 18);       // 第 3 个兵种 生命 +24%、攻击 +18%；第三个参数不写就和生命一样
d.all(5);                // 全部兵种 +5%
d.more('tower', 12);     // tower guard raze castle income 五选一
d.gold(30);              // 开局多 30 金
d.towers(1);             // 开局多一座瞭望塔
d.barracks(1);           // 开局兵营的稀有度，取最好的一个
d.relic(2, 4);           // 带神器 2，4 级
const side: MetaSide = d.side();  // 夹到范围内，等于标准的字段不出现

hub.loadout.compile(hub.save, 'quick');  // 玩家此刻的配置；空档是 {}
```

范围：兵种、塔、守卫 100–400，`raze` 100–200，`castle`、`income` 10–1000，金币 0–5000，塔 0–3，兵营 0–3。

模式：`stage`（普通和困难）、`quick`、`arena`、`exped`、`elite` 算养成；`tutorial`、`daily`、`online` 对任何存档都返回 `{}`。

### 战力、对手、段位

```ts
hub.power();                                   // 玩家战力，标准配置是 1000
const next = hub.trial((meta) => void meta.unitLv[3]!++);  // 改在副本上，活存档不动：「现在 → 升级后」
hub.power(next);                               // 升级后的战力；也可以 hub.loadout.compile(next, 'quick')
Power.of(side);                                // 任意一方
const roll = new Prng(seedOf(hub.save.meta.salt, 'arena', hub.save.meta.arena.wins + hub.save.meta.arena.losses));
const want = rivalPower(hub.save.meta.arena.rank, roll.int(1000) / 1000);  // 段位基准 ±5%
const foe = RivalLoadout.forPower(want, roll.int(RIVAL_STYLES), 77);
tierOf(4);     // { rank: 4, big: 'silver', step: 2, base: 1220 }
nextBig(4);    // 晋级赛对手所在的小段
```

- 战力 920–3500 之间，`forPower` 做出来的对手误差一两点。`style` 0–4 决定强项在哪。
- `rank` 0 是青铜 III，15 是王者（`KING`）。

### 随机

抽卡、掉落、对手都由存档的种子决定，退出重进结果不变：

```ts
const { meta } = hub.save;
const rng = new Prng(seedOf(meta.salt, 'pull', meta.pull.n));  // 第二个参数每个用途一个名字
const unit = rng.int(10);
hub.wallet.grant({ k: 'card', id: unit, n: 2 }, 'pull', () => meta.pull.n++);  // 次数进位，下一次才不同
```

**表里的奖励写成 `Gift`**（`src/app/meta/core/gift.ts`）：和 `Reward` 一样，多一个 `rar`，意思是“某个这种稀有度的兵种的卡”。发之前用 `GiftDraw`（`giftDraw.ts`）抽出是哪个兵种，得到钱包认得的 `Reward[]`：

```ts
const rewards = new GiftDraw(seedOf(meta.salt, 'road', lv), weights).out(gifts);  // weights 只管没写稀有度的卡，不给就十个兵种一样多
```

同一个种子抽出同一个兵种，所以面板能先把要发的东西画出来。一件 `Gift` 里的卡全是同一个兵种；要逐张抽就自己循环 `troop()`。按整数权重抽一格用 `pick()`。

不要用 `Math.random()`。

### 产量加成

天赋、月卡写 `perks`，发钱的系统读总和：

```ts
const crowns = Math.round((120 * (100 + hub.perks().crowns)) / 100);  // 另有 idle（%）、idleHours（小时）
```

### 找别的系统

```ts
const units = hub.registry.get('units');  // 类型就是 UnitsSystem
units.hub.gate.level;
```

能用事件就用事件。确实要问对方数据时才用它，并在交付文档里写明依赖了哪个方法。

## 4. 存档字段表

存档版本 `metaV` 3，全部字段在 `src/app/meta/core/metaState.ts` 的 `META_STATE`，五期一次定完。读存档时每个字段各自清洗：类型不对的取默认值；等级、段位这类超过上限的取上限；时间戳和是非位越界当作没有。都不影响别的字段。

"钱包"一栏打勾的**只能由 `Wallet` 写**。其余归标出的系统，别的系统只读。

| 字段 | 归谁 | 内容 |
|---|---|---|
| `clock {at, day}` | MetaClock | 见过的最晚时刻和天。谁都不要碰 |
| `salt` | hub | 本存档的随机数，首次打开时抽一次 |
| `crowns gems xp tickets plans medals shards forge eggs` | 钱包 ✓ | 王冠、宝石、指挥官经验（累计）、招募券、图纸、勋章、神器碎片、锻造石、蛋 |
| `cards[10]` `breakcards[10]` | 钱包 ✓ | 手里的兵种卡、突破卡，`UNIT_KEYS` 顺序 |
| `frames` `frame` | 钱包 ✓ / commander | 拥有的头像框；戴着的（0 是默认框，人人都有；其余编号在 `core/frames.ts`，也是图标 `rw_frame_<n>` 的编号） |
| **第 1 期** | | |
| `unitLv[10]` | units | 1–15 |
| `build[4]` | city | 1–30，顺序 `castle mine tower barracks`（`BUILDINGS`） |
| `pull {n, pity, freeDay}` | recruit | 累计抽数、离保底已抽几次、哪天领过免费 |
| `idle {at, n}` | idle | 上次收取时刻（0 是没开始）、收过几次 |
| `road` | commander | 等级之路领到第几级（按顺序领） |
| `paid {normal, hard, elite}` | commander；`elite` 归 elite | 每关已付奖的目标位 0–7（`campaign.ts` 的 `GOAL_*`） |
| `welcomed` | commander | 老玩家补发做过了 |
| `loots` | rewards | 发过奖的局数，掉落的种子 |
| `firstWin {day, modes}` | rewards | 今天哪些模式付过首胜 |
| `online {day, n}` | rewards | 当天按全额付过的联机局数（0.12.2） |
| `seen` | 各系统 | 看过的指引和"新"标记，键用 `系统.名字` |
| **第 2 期** | | |
| `arena {season, rank, pts, peak, best, promo, streak, bestStreak, wins, losses, road, owed, names, foe, told}` | arena | `rank` 0–15；`peak` 本季最高，`best` 历史最高；`promo` 该打晋级赛；`owed` 上季奖励没领时记段位，−1 是没有；`names` 最近 12 个对手名；`foe` 上次生成的对手 [键, 显示的名字]；`told` 已自动发、还没给玩家看的上季最高段位，−1 是没有（后两个 0.12.2） |
| `exped {day, step, over, castle, buffs, n, shopDay, bought}` | exped | `step` 今天赢了几场 0–5；`castle` 带进下一场的城堡血量 % |
| `tasks {day, ids, prog, done, act, chests}` | tasks | 当天任务、进度、已领位、活跃度、宝箱位。`prog` 有几项，当天就有几条任务；`ids` 比它多一个就是换过了（D599） |
| `week {week, act, chests}` | tasks | 每周条 |
| `checkin {n, day}` | tasks | 累计签到天数、最后一次 |
| `ach {got, paid}` | tasks | 新增成就（前十二个仍在 `save.ach`）；领过奖的全部成就 |
| `stats` | tasks | 成就要的累计数，按名字 |
| `ads {day, used}` | AdQuota | 广告位当天用量。不要直接写 |
| **第 3 期** | | |
| `pay {first, noAds, funds, doubled, card, cardDay, growth, tier, cents, n, done, late}` | shop；`funds growth tier` 归 pass；`cents n done late` 归 Till | `funds` 位 1 成长、位 2 段位；`card` 月卡最后一天；`growth`、`tier` 是基金领过的档；`late` 是已经给了、还没告诉玩家的迟到货 `{id, items}`，最多 20 笔（D601） |
| `offers {day, pops, shown, until, bought}` | shop | 限时特惠 |
| `pass {season, xp, tier, free, paid, top}` | pass | `tier` 0 免费、1 高级、2 至尊；三轨领过的等级 |
| **第 4 期** | | |
| `relicPull {n, pity, freeDay}` | relics | 神器池 |
| `relics {lv, worn[2]}` | `lv` 首次获得由钱包写，升级归 relics | 编号 → 等级；带上场的两件 |
| `talent[30]` | talent | 每点 0–5，三条线各十个 |
| `talentDay {day, at[30]}` | talent | `day` 那天每个节点到过的最低点数（0.12.5） |
| `ascend[10]` | ascend | 位 0、1、2 对应 5、10、15 级的突破 |
| `elite {goals, best, day}` | elite | 每关目标位、最好成绩；每日重打上次付奖的那天（0.12.2） |
| **第 5 期** | | |
| `gear {next, items, worn[6]}` | `items` 新增由钱包写，其余归 gear | 每件 `{uid, id, lv, seed, rolls, aff, lock}` |
| `mounts {grid[20], nests, n, worn[3]}` | mounts | 合成格、孵化窝、出战 |
| `skins {stars, spare, castle, flag}` | `stars` 首次和 `spare` 由钱包写，其余归 skins | |
| `pieces` | 钱包 ✓ | 藏品件数；成不成套现算 |

- **不存"可领"**。只存"领过没有"，可不可领现算。
- `table` 类字段（`seen`、`stats`、`offers.shown` 等）的键最长 40 字符，只能用字母、数字、`_`、`.`；值等于默认值时不写进存档。
- 缺字段时写进交付文档，由集成会话加。加字段不用升 `metaV`，旧存档会自动得到默认值。
- **迁移**：`metaV` 0、1、2 的存档原字段全部保留，`meta` 从空开始；迁移两次等于一次。老玩家该补的东西不在迁移里发，由 commander 在外围第一次打开时发一次（`welcomed`）。这样 `META_LEVEL` 还是 0 时就升到 v3 的玩家也能拿到。

## 5. 事件表

全部定义在 `metaBus.ts` 的 `MetaEvents`，类型写死。"谁发"之外的系统不要发。

| 事件 | 内容 | 谁发、什么时候 |
|---|---|---|
| `open` | `day` | core：页面第一次打开，或平台存档晚到换了一份 |
| `day` | `day, away` | core：新的一天，回到菜单时说一次；`away` 是离开几天 |
| `match` | `kind, mode, won, secs, goals, flips, units, builds, events` | core：单机或联机一局出结果。演示、录像、中途退出不发 |
| `grant` / `spend` | `items, from` / `costs, to` | 钱包 |
| `level` | `lv, was` | 钱包：指挥官升级 |
| `ad` | `placement, free` | core：外围广告位用掉一次 |
| `purchase` | `id, cents, first` | Till |
| `unitUp` / `buildUp` | `unit, lv` / `building, lv` | units / city |
| `pull` | `pool, n, top` | recruit、relics |
| `idleClaim` / `idleRush` | `hours` / `free` | idle |
| `cardFlip` | `n, paid` | rewards：`paid` 是 `free`、`ad`、`gems` |
| `roadClaim` | `lv` | commander |
| `arena` | `won, rank, points, streak` | arena |
| `promoted` / `season` | `rank, big` / `season, peak` | arena |
| `expedStart` / `expedStep` / `expedClear` | `n` / `step, won` / `n` | exped |
| `checkin` / `taskDone` / `chest` | `n` / `id` / `span, i` | tasks |
| `activity` | `n` | tasks：加了多少活跃度，战令靠它涨 |
| `achieved` / `achieveClaim` | `id` | tasks |
| `offer` | `id, act` | shop：`show` 或 `close` |
| `passUp` / `passClaim` | `lv` / `lv, track` | pass |
| `relicUp` / `relicWorn` | `id, lv` / `slot, id` | relics |
| `talentUp` / `talentReset` | `node, lv` / `points` | talent |
| `ascended` | `unit, tier` | ascend |
| `eliteClear` | `id, goals, first` | elite |
| `gearWorn` / `forged` / `rerolled` / `salvaged` | `slot, id` / `id, lv` / `id` / `n` | gear |
| `mountMerged` / `hatched` | `id, grade` / `id` | mounts |
| `skinUp` / `setDone` | `id, stars` / `id` | skins |

`match` 里：`mode` 比 `kind` 多 `tutorial` 和 `online`；`goals` 是这局达成的战役目标位；`units`、`builds`、`events` 是玩家这一方出过的兵、建筑、触发过的事件。

`open` 和 `day` 在 `Game` 构造时就发，那时界面还没有。面板打开时自己查一次状态，不要指望收到过事件。

## 6. 遥测表

全部走 `hub.track(name, data)`，`META_LEVEL` 为 0 时不发。`data` 是平的，只放数字、短字符串、布尔。

| 事件 | 谁发 | 字段 |
|---|---|---|
| `reward_grant` / `spend` | 钱包，自动 | `from` 或 `to`，加每种货物的总数 |
| `purchase` | Till，自动 | `id, cents, first` |
| `unit_up` / `build_up` | units / city | `unit, lv` / `building, lv` |
| `pull` | recruit、relics | `pool, n, how` |
| `idle_claim` | idle | `hours, full` |
| `arena_end` | arena | `won, rank, points, streak` |
| `exped_step` | exped | `step, won` |
| `task_chest` | tasks | `span, i` |
| `offer_show` / `offer_buy` | shop | `id` |
| `talent_up` / `talent_reset` | talent | `node, lv, left` / `points` |
| `skin_worn` / `skin_up` / `set_done` | skins | `kind, id` / `id, stars, by` / `id` |
| `mount_merge` / `mount_hatch` | mounts | `id, grade, rides` / `id, grade` |

`match_end` 在外围打开时多四项：`commander, power, tier, payer`。core 只写死了 `reward_grant`、`spend`、`purchase` 和这四项；其余几行的字段是建议。

`from`、`to` 用短的蛇形名字，一个来源一个，例如 `match`、`chest`、`road`、`unit_up`。精英战役用两个：`elite`（首通和目标奖励）、`elite_daily`（每日重打）。对局后要在结算条上显示的来源，还要写进 `src/app/meta/rewards/rewards.ts` 的 `SHOWN`。

## 7. 广告位

| 名字 | 用在哪 | 每天 | 月卡免广告 |
|---|---|---|---|
| `flip_all` | 结算翻牌全翻 | 3 | 是 |
| `idle_rush` | 挂机快速收取 | 3 | 是 |
| `free_pull` | 免费招募 | 1 | 否 |

没有广告的平台：`flip_all`、`idle_rush` 每天免费 1 次（D660）。次数在 `economy/ads.ts`。面板这样用：

```ts
const how = g.ads.offer('flip_all');  // 'free' 月卡，或平台没有广告；'ad' 能放广告；null 不显示按钮
if (how) g.ads.watch('flip_all', (earned) => {
  if (earned) g.hub.wallet.grant({ k: 'crowns', n: 80 }, 'flip_all');
});
```

- 次数由 `watch` 记，看到一半退出或失败不扣。
- **回调可能永远不来**：广告没放出来之前玩家又点了别的，后点的会顶掉它。点了之后不要锁死按钮或面板。
- 买了去广告后插屏不再出现，激励广告照旧。
- 三个名字已写进 `vite.playgama.config.js` 的 `BRIDGE_CONFIG`。Playgama 后台没有动。

## 8. 支付

系统在 `start()` 里登记商品，面板按编号买。编号只能用 `src/app/meta/core/products.ts` 里的（D535）：

```ts
hub.till.sell({
  id: 'pass_gold', cents: 499,
  give: () => [{ k: 'gems', n: 50 }],
  mark: () => void (hub.save.meta.pass.tier = 1),  // 不是货物的部分，和发货同一次写盘
});
hub.till.sell({
  id: 'no_ads', cents: 299, give: () => [],
  mark: () => void (hub.save.meta.pay.noAds = true),
  owned: () => hub.save.meta.pay.noAds,            // 一次性商品才写，写了就永不消耗
});

if (hub.till.open) {                                // 付费入口都先问它，false 就整个不画
  const price = (await hub.till.prices()).get('pass_gold');  // 平台给的价格文字；没有就不显示这个商品
  const got = await hub.till.buy('pass_gold');      // 收到的东西；取消或失败是 null
}
```

- 顺序固定：付款 → 发货并写盘 → 消耗。断在哪一步，下次启动都能接上，不会重复发，也不会丢。
- 平台存档还没确认时（`Platform.saveSettled()` 为假）不卖也不补发。
- `cents` 只用于统计，**不能显示给玩家**。
- 商品的 `give()` 在 `mark()` 之前读，所以"首次双倍"可以在 `give` 里看 `doubled`，在 `mark` 里写它。

`pay` 会话要实现的是 `src/platform/payments.ts` 的 `Payments`：`supported`、`catalog(ids)`、`buy(id)`、`pending()`（返回 `{ list, whole }`，`whole` 是单子有没有读全）、`consume(p)`，另有可选的 `stored(key)`，挂在平台的 `payments` 上，所有 Promise 都不许拒绝。`FakePayments` 是可照抄的行为样板，只在开发服务器上，用 `?pay=fake` 打开（D574）。

## 9. 对局

`MatchKind` 多了三种：`{kind:'arena'}`、`{kind:'exped', step}`、`{kind:'elite', id}`。开局：

```ts
const side: MetaSide = RivalLoadout.forPower(1200, 2, 77);
const rival: MetaRival = { ...side, name: 'Ada', frame: 0, commander: 9, power: Power.of(side), tier: 3 };
g.launch.meta({ kind: 'arena' }, rival);

// 远征：我方带着上一场剩下的城堡血量。第三个参数给了就完全代替玩家的配置，所以先编译再改
const mine = hub.loadout.compile(hub.save, 'exped');
g.launch.meta({ kind: 'exped', step: 1 }, rival, { ...mine, castle: Math.round(((mine.castle ?? 100) * hub.save.meta.exped.castle) / 100) });

g.launch.rival;  // 正在打或刚打完的对手；结算页用。不是这三种模式时是 null
```

- "再来一局"用同一个对手。对手只对那一局有效，别的对局不会带上。
- 竞技场和远征关掉运气，精英保留。
- 战役关卡自己给的条件和玩家配置叠加：城堡、收入相乘，金币、塔相加，兵营取好的（`sides.ts`）。
- 没有经过 `meta(...)` 就开这三种模式，会退回快速对局的对手。

## 10. 数值表

`src/app/meta/core/economy/<id>.ts` 是 `core` 冻结的例外：**每张表归同名系统的会话**，现在多数是空壳 `<ID>_ECONOMY`，可以改成你要的结构和导出名。以下已有内容，改动要小心：

| 文件 | 内容 | 归谁 |
|---|---|---|
| `commander.ts` | `COMMANDER_MAX` 60、经验曲线 `xpAt(lv)`、`commanderLevel(xp)` | commander。名字别改，`gate`、`wallet` 在用 |
| `ads.ts` | 每天次数、月卡免哪些 | rewards、idle、recruit 各管自己那行 |
| `relics.ts` | `RELIC_DUP_SHARDS` | relics |
| `gear.ts` | `GEAR_ECONOMY` | gear |
| `power.ts` | 战力权重 | calib，由集成会话改 |
| `../tierTable.ts` | 段位基准 | calib，由集成会话改 |

经验曲线、战力权重、段位基准都是**初稿**，没有用对局量过。

## 11. 测试

`src/test/metaRig.ts` 给出一个真的 `hub`，不需要 `Game`：

```ts
const r = metaRig({ level: 2 });       // 可选：level save at makers payments settled
const heard = r.hear('unitUp');        // 从现在起听到的
r.hub.start();                          // 订阅、首次打开
r.hub.wallet.grant({ k: 'crowns', n: 500 }, 'test');
r.at += DAY;                            // 过一天
r.hub.look();                           // 相当于回到菜单
JSON.parse(r.disk);                     // 最后一次写盘；r.writes 是次数
r.sent;                                 // 发出的遥测
heard.length;
```

默认存档 `grownSave()` 已经解锁全部系统，时间是 2026-11-18 周三中午 UTC。`metaRig` 用的是真的系统类，你的实现会被一起跑到；要隔离时用 `makers` 换掉别的。写法参考 `src/app/meta/core/fakes.test.ts`。

每个系统至少测：跨天重置、同一奖励领不了两次、处理完红点为 0、把自己的字段改成乱值后 `META_STATE.clean` 再跑不崩、`level` 低于本期时什么都不发生。

## 12. 开发工具

只在 localhost 生效，`?pay=fake` 还要是开发服务器，打好的包里没有它（D574）。`?meta=N` 临时改期数，`?pay=fake` 打开假支付，可以一起用：`?meta=5&pay=fake`。`?pay=late` 是会迟到的假支付：付款窗口说没买成，5 秒后货才到。没消耗的假购买记在浏览器存储的 `hexfront_fake_pay` 里，两个标签页看到的是同一份。

控制台里有 `HexfrontMeta`：

| 命令 | 作用 |
|---|---|
| `give('gems', 500)`、`give('card', 20, 3)` | 发任何奖励，第三个是编号 |
| `set('crowns', 0)` | 改到正好这么多 |
| `days(1)`、`hours(3)`、`days(-1)` | 拨钟，只对本页有效 |
| `unit(3, 10)`、`unit(null, 10)` | 一个或全部兵种到 10 级 |
| `build('mine', 12)`、`commander(20)` | 建筑、指挥官等级 |
| `power()`、`save()` | 看战力、看外围存档 |
| `clear()` | 外围部分清成新玩家 |

## 13. 容易踩的坑

1. **存 `const { tasks } = hub.save.meta` 过后再用**。跨过一次 `await`、一次事件或一次广告后，它可能已经被换掉。每次重新取。
2. **在 `dots` 里做重置**。`dots` 是纯读，重置放在动作里。
3. **先 `grant` 再另外改字段**。中间断掉就会重复领。改字段放进 `mark`。
4. **弹奖励窗用传进去的奖励**。要用 `grant` 的返回值。
5. **给 `daily` 加配置**。加不进去，这是设计。
6. **用 `Math.random()` 或 `Date.now()`**。前者能靠刷新重抽，后者绕过回拨保护。
7. **在 `start()` 里碰界面**。那时没有界面。

## 14. 给集成会话

### 没做、没验证

- **"进了 `EngineConfig`"的测试已写，但在本分支上跳过**：`src/app/matchLaunch.engine.test.ts`，引擎低于 43 时自动跳过，因为 engine-1 还没有合进 `meta`。合并 engine-1 后它会自己启用，不用改。我在本地临时合并了 engine-1（`c16e34f`）和 kit 当时的提交（`6be89e0`，未完成稿）：没有冲突，三项都通过，整套类型检查、测试、文件长度和类检查也全过。那次合并没有保留。
- 战力公式、段位基准、经验曲线没有用对局校准。
- 真支付没有接，只在 `FakePayments` 上测过。三个新广告位没有在 Playgama 上真放过。
- 手机上没有测。`META_LEVEL` 为 0 时在本机浏览器走过菜单和一局快速对局，和以前一样，控制台没有报错。
- 空系统没有任何界面，`?meta=5` 现在看不出变化。

### 合并时要知道

- 入口文件不需要加行。`hub` 在 `Game` 构造函数里建好并启动。
- 新模式在两处还没有自己的名字，不影响运行，不在我的文件范围里：`src/app/recorder.ts` 的 `matchLabel` 把三种新模式记成 `quick`；`src/app/funnel.ts` 的 `matchDims` 归进 `other`。建议 arena 合并时一起改。
- **发版顺序**：engine-1 提到旧服务器会丢掉录像里的出战配置，所以 `META_LEVEL` 升到 1 之前要先更新中继和收集服务器。
- 存档升到 v3 从本分支合并起就发生，和 `META_LEVEL` 无关。退回旧版本时，旧代码会把 `meta` 丢掉；现在里面没有东西，`META_LEVEL` 升到 1 之后就不能再退到 0.7.x。

### D 条目草稿

**D351 存档 v3：外围状态一次定完，字段定义只有一份。**
**问题。** 五期约十六个会话都要存东西，各加各的会互相冲突，每次还要升版本号。
**改法。** `MetaState` 由 `META_STATE` 一张表推出：类型、默认值、读档清洗、钟回拨时怎么降，都来自同一个字段定义（`fields.ts`）。五期字段一次写全。迁移只有一步：v3 以前没有外围，给一份空的。
**代价。** 加字段不用升版本，但改字段的含义仍然要。老玩家补发不在迁移里做，因为外围关着时就升到 v3 的玩家会错过。
**验证。** v0、v1、v2 存档逐字段比对，迁移两次等于一次，随机乱值不崩。

**D352 `META_LEVEL` 和十九个空系统。**
**问题。** 几个月的开发要能随时发版，又不能让半成品露出来。
**改法。** 一个数控制期数，0 是全关。`MetaGate` 是"能不能看到"的唯一答案，`MetaRegistry` 从第一天起引用全部十九个系统，没写的是空类。
**验证。** 为 0 时，教程、战役普通和困难、快速、每日的对局配置和改动前逐字段相同，存档不写、遥测不发。

**D353 货物只走 `Wallet`，"买到了什么"和扣款同一次写盘。**
**问题。** 扣了钱没升级、领了奖没记已领，都来自两次写盘。
**改法。** `spend` 和 `grant` 带一个 `mark`，在写盘之前执行。多项成本先整体核对再扣。重复物品的折算也在这里，返回真正收到的。

**D354 钟回拨：两天内停住，更久则整体降下来。**
**问题。** 拨钟能白领每日奖励；严格禁止又会误伤跨时区、时钟本来就错的人。
**改法。** 记住见过的最晚一天。往回不到两天，天数停在那天；超过两天，当成以前的钟是错的，把存档里晚于今天的时间戳降到今天。
**代价。** 往前拨照信，能提前拿到之后的奖励，但拨回来要等。没有服务器时间，这是能做到的上限。

**D355 系统之间只靠事件表。** 五期需要的事件一次列全，类型写死，标明谁发。先写盘后发，一个订阅者出错不影响别人。

**D356 出战配置相加、战力、对手生成。**
**改法。** 各系统的百分比相加再夹到范围内，结果与先后次序无关。战力由配置单独算出，标准是 1000；对手由目标战力反推，和玩家用同一个公式。教程、每日、联机对任何存档都是空配置。
**修订 D45 规则二**（不做"+10% 全属性"）：允许属性成长，但只走这条通道，并受 META-PLAN 7.3 的验收线约束（战力 +5% 胜率最多 +8 个百分点，+20% 最多 +25）。D6、D12、D42、D158、D169 不变。

**D357 三种新对局和 `MatchLaunch.meta`。** 对手跟着那一局的对象走，"再来一局"还是他，别的对局不会误带。关卡条件和玩家配置叠加而不是覆盖。竞技场和远征关运气。

**D358 支付顺序：付款、发货写盘、消耗。**
**改法。** `Till` 排队处理，记住最近 60 笔已发的购买。平台存档没确认时不卖：写进一份即将被替换的存档，等于付了钱丢了货。平台不给交易号时，同一商品上一笔没消耗掉就不卖下一笔。
**验证。** 断在每一步都测了补发，不重复、不丢。

**D359 三个广告位、每日次数、外围遥测、开发工具。** 月卡免 `flip_all` 和 `idle_rush` 的广告，次数照算。买了去广告只去插屏。遥测名字预先登记。`?meta=N` 和 `HexfrontMeta` 只在 localhost 有效，`?pay=fake` 只在开发服务器上有（D574）。

### 共享文档要改的段落

现在就该改（合并 core 时）：

- **GAMEPLAY.md「Platform」**，`head_start` 那条之后加：
  > - **Meta game's rewarded ads** (`src/app/meta/core/economy/ads.ts`, `Ads.offer` / `Ads.watch`): `flip_all` and `idle_rush` three times a day each, `free_pull` once. The use is counted when the ad was watched to its end. None is offered while `META_LEVEL` is 0.
  > - **Payments** (`src/platform/payments.ts`, `src/app/meta/core/till.ts`): paid, given and saved, then consumed; what was cut short is given at the next start. Nothing is sold while the host has not said which save is the player's (`Platform.saveSettled`). No host has it yet.
- **GAMEPLAY.md「Dev switches」**加：
  > - `?meta=N`: the meta game up to phase N (`META_LEVEL` otherwise), with `window.HexfrontMeta` in the console: `give`, `set`, `days`, `hours`, `unit`, `build`, `commander`, `power`, `save`, `clear`.
  > - `?pay=fake`: a shop that sells everything for nothing (the dev server only).
- **STATUS.md「Rules every change keeps」**加：
  > - The meta game (`src/app/meta`, docs/meta/core.md) is off while `META_LEVEL` is 0: nothing shown, saved or sent, and every match's config as it was. Goods change only through `Wallet`, time is read only from `MetaClock`, and the tutorial, the daily challenge and online never carry a loadout.
- **STATUS.md「Documents」**加 `META-PLAN.md`（设计）、`META-DEV-PLAN.md`（分工）、`docs/meta/*.md`（各部分交付）。
- **STATUS.md「Latest decision」**改到合并时的最后一条。

等 `META_LEVEL` 升到 1 再改：

- **GAMEPLAY.md 第 3 行**"…none of it touches the balance…"改成：
  > What the player owns makes their side stronger in the campaign, quick matches, the arena, the expedition and elite stages, and only there; the tutorial, the daily challenge and online are played with the standard setup by everyone.
- **GAMEPLAY.md「Campaign, quick match, daily」**加出战配置和关卡条件怎么叠加（上面 D357）。

ENGINE.md 没有要改的。
