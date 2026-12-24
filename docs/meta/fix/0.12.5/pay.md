# fix-pay 交付说明（0.12.5）

分支 `claude/fix-pay-37b835`，基于 `fix-0.12.5`。方案 2.3 的十条都做了，其中第 1 条没有照方案删单号，改成划掉（见 D638）。引擎、`golden.json`、`META_V`、文案都没动。

## 1. 要集成会话接的（都接好了）

### `src/app/meta/home/homeEntries.ts` 的特惠入口（必须接）

不接的话，补给包不再自动弹、入口又没有红点，玩家基本看不到它。把 `shop.offer` 那一条的 `when`、`until`、`dot` 换成下面三行，上面的 `nextEnd` 函数和它的注释随之删掉：

```ts
when: (hub) => hub.registry.get('shop').offers.ends(hub.clock.now()) > 0,
until: (hub) => hub.registry.get('shop').offers.ends(hub.clock.now()),
dot: (hub) => hub.registry.get('shop').offers.waits(hub.clock.moment()),
```

- 原来的入口只看存档里的到期时间。时钟往回拨以后，已经买掉的特惠仍会显示倒计时，点进去是空的。`ends()` 看的是现在真能买的那几个。
- 同一处注释里“Only what waits to be taken has a dot”要改，补给包的红点是例外。
- 接上以后 `home/laterSystems.test.ts` 会红一条（“an offer stands with its time under it…”），因为它的存档一局都没打过，晋级特惠不成立。在这个文件的 `offer()` 里给 `until` 赋值的下一行加：

  ```ts
  save.meta.loots = 3; // or a promotion's offer does not stand
  ```

- 我按这几行临时接过一次：`tsc` 无错，`home/` 的测试全过，然后还原了，所以本分支里没有这处改动。

### 不归本线的文档

| 文件 | 要改的 |
|---|---|
| `docs/meta/shop.md` 特惠表 | `offer_week` 的“什么时候来”改成“每周一次；指挥官 5 级，或安装第二天起”；`offer_supply` 加“不自己弹，只亮入口红点” |
| `docs/meta/shop.md` 特惠表下面一段 | “教程里和前 3 局不出现”改成“教程里不出现；前 3 局只可能出现周特惠” |
| `docs/meta/shop.md` 入口清单 | `shop.offer` 的红点从“无”改成“补给包在、今天还没看过” |
| `docs/meta/pass.md` D471 | 补一句：宿主没给 `pass_gold` 价格、玩家也没买过时，没有第二个标签页，路线上也没有付费栏（D644） |
| `GAMEPLAY.md` Limited offers | “None in the tutorial or before three matches”改成：`None in the tutorial; the week's own from commander level 5 or the second day on, the others after three matches. The supply never comes up by itself: the entry on the home has a dot until it was looked at (D643).` |
| `GAMEPLAY.md` Payments | 补：`A purchase that was consumed is struck out in the save, not forgotten: another one with the same order number is given (D638).` |

### 遥测

给 `telemetry.md` 那张表的两个事件：

| 事件 | 字段 | 什么时候 |
|---|---|---|
| `checkout_start` | `id`、`cents` | 真的要开宿主付款窗口时。商店不开、已经买过、有上一单挡着都不算 |
| `checkout_end` | `id`、`cents`、`how` | 窗口有了结果。`how`：`paid` 付成，`none` 没买成，`threw` 抛错 |

`how` 分不出取消和失败：`Payments.buy` 两种都只给 `null`，Bridge 也没有统一的错误码。超过 300 秒没回应也记 `none`。手里已有一笔付过款没发货的单时，`buy` 不开窗口直接发那一笔，这时也会记一对，`how` 是 `paid`。

`faultReport` 用到两个名字：`till`（`buy`、`restore`、`catalog` 加错误的类名）和 `wallet`（`grant mark`、`spend mark` 加错误的类名）。不带错误原文，因为宿主的错误里可能有单号。

### 归 `fix-tune` 的数

周特惠的“5 级”写在 `shop/offerBook.ts` 的 `WEEK_LEVEL`。经济表不归本线，想挪进 `core/economy/shop.ts` 的话由那一线搬。`npm run econ` 没有跑：模拟里周特惠来得早了，会不会影响目标值要看一次。

## 2. D 条目草稿

### D638 消耗成功后把单号划掉，不删

**问题。** 0.12.4 把发过的单号一直留在 `pay.done` 里。宿主每笔用同一个 `orderId`、单子上又不带 `externalId` 时，第二笔从单子上补发就会被当成发过的，付了钱不到账。

**为什么不照方案删。** 删掉以后会重复发货。两种情况有测试：另一个标签页手里是消耗之前的旧单子；一次超时的读取在消耗之后才返回旧单子。两种都会把已经消耗的那笔当成新的再发一次。

**改法。** 宿主确认消耗以后，记录前面加 `=`，算“划掉”（`core/doneBook.ts`）。

- 没划掉的，按 D622 的宽松规则认：发过，只补消耗。
- 划掉的，只有 `externalId` 相同才算同一笔。`orderId` 相同不够。
- 这次没读到完整的单子，手里旧单子上有一笔和划掉的对得上、又确认不了：不发，等下次。
- 读到完整的单子，记着的单已经不在上面：划掉。消耗的回应丢了、0.12.4 及更早存档里的记录都靠这一条。
- 还有发过没消耗成的单时，开付款窗口之前先补消耗。

`pay.done` 仍是文字列表，最多 60 条，满了先丢划掉的。`META_V` 不变。旧版游戏读到带 `=` 的记录会当没见过；那一笔宿主已经不列，不影响。

买断的商品仍然只看存档里有没有（D622）。

### D639 回执和单子各给一半单号时合成一个

付款回执少 `orderId` 或 `externalId` 时，再读一次单子，把同一商品、单号不冲突的那一条和它拼成完整的再记账。两边没有共同的一半时，只有单子上恰好一条对得上才拼。回执两半都没有时用单子上的。原来按回执的一半记账，重开后单子只给另一半，就会再发一次。

### D640 记账那一步抛错，东西照样写盘

`wallet.grant` 和 `spend` 先动数量、再调 `mark` 记“领过了”。`mark` 抛错时原来直接中断：内存里已经加了，没写盘，也没通知界面。现在照样写盘、照样通知，并上报。付款那边，单号的记录放在 `finally` 里，商品自己的 `mark` 抛错也不会让同一笔再发一次。

`spend` 在 `mark` 抛错后仍返回 `true`，因为钱确实扣了。

### D641 付款出错要上报，结账开始和结束要有记录

付款队列、读价格抛错时走 `faultReport`。读价格被拒绝后不缓存，下次重新问。事件见第 1 节“遥测”。

### D642 买过的特惠不因为时钟回拨重新上架

原来买下时只把到期时间改成当时，时钟往回拨它就又没到期。现在另记一个“这一轮买过了”，放在 `offers.bought` 的 `out.<种类>`，下一轮开始时删掉。没有加存档字段。“每天最多弹两次”的计数也改成看存档里的日期，页面开着跨天会清零。

### D643 补给包不自己弹，周特惠看等级或天数

- 连输三局以后补给包照样上架，但不自己弹出来，只在入口亮红点，看过就灭。刚连输的人不该先看到一个要付钱的弹窗。
- 周特惠从“领过 3 次战利品”改成“指挥官 5 级，或安装第二天起”。另外三种仍是 3 次。

### D644 战令页没有价格就不画付费内容

宿主没给 `pass_gold` 价格、玩家也没买过进阶时，路线只有免费一栏，也没有第二个标签页。价格晚到会补画。买过的人一直看得到。

### D645 购买途中抛错，按钮要能再点，也要说一声

`PassBuy` 的“正在买”标记放进 `finally`。商品格子的点按抛错时弹 `ui.failed`。

### D631 正在看别的标签页写了什么时，特惠先不开始（集成会话补）

**问题。** 玩家回到这个标签页，正在问宿主存着什么，这时价格到了，周特惠就开始并写盘，把另一个标签页的进度盖掉。

**改法。** `OfferBook.wake` 先问 `hub.waiting`（页面隐藏，或还在等答复），是就什么都不做，下一局后再问。`gameTabs.test.ts` 有一条专测它。

**没挡住的。** 两个标签页在一两秒内先后打开，后开的那个读完存档、价格还没到，前一个正好写盘：仍会盖掉。慢宿主上写盘前问也来不及，只能接受。

## 3. 测试

钱的两个方向在 `playgama/bridgeTokens.test.ts`（20 条，改之前 15 条红、5 条绿）。任务点名的几种都有：

- 消耗的回应丢了但宿主其实消耗成功；宿主一直不回话
- 消耗失败后重开
- 同一单回调两次
- 两笔 `orderId` 相同、`externalId` 不同
- 单子不带 `externalId`
- 0.12.4 及更早存档里已有的 `pay.done`

第 5 到 9 条的 12 条新测试，改之前 11 条红。绿的那条是“下一轮照样再来”，防止改过头。

**没有先见红的**：`doneBook.test.ts`、`tillFaults.test.ts`、`walletFaults.test.ts` 是实现之后写的，只证明现在是对的。

**改了期望的旧测试**，请合并时看一眼：

| 文件 | 改了什么 |
|---|---|
| `shop/shop.test.ts` | 三条特惠测试按 D642、D643 的新规则改：周特惠不等三局；跨天后重新弹；第二天弹的是周特惠，不再是补给 |
| `pass/panels.test.ts` | 不能付款时，付费页和标签栏由“不存在”改成“存在但隐藏” |
| `pass/pass.test.ts` | 测试台换掉商店系统，不然周特惠会先弹出来 |
| `playgama/bridgePayments.test.ts` | 只是把 `Player` 挪到 `testPlayer.ts`，断言没动 |
| `src/app/gameTabs.test.ts` | **不在本线的文件表里。** “nor does one begin while the platform…”开头加了一行等价格到齐，断言没动。原因见第 5 节“两个标签页” |

四项检查（2026-12-24，提交前的代码）：

| 检查 | 结果 |
|---|---|
| `npm run typecheck` | 过 |
| `npx vitest run`（分两片同时跑） | 294 个文件、3416 条全过 |
| `npm run check:filelength` | 过 |
| `npm run check:classes` | 过 |

## 4. 实际看过的

开发服务器，`?pay=fake`（开发用的假商店，没有真实付款）：

| 界面 | 中文 360×640 | 中文 640×360 | 德文 360×640 | 德文 640×360 |
|---|---|---|---|---|
| 特惠弹窗 | 看过 | 没看 | 看过 | 看过 |
| 战令页，有价格 | 看过 | 看过 | 看过 | 看过 |
| 战令页，没有价格 | 只截到过场动画中 | 看过 | 没看 | 没看 |
| 商店页 | 没看 | 看过 | 看过 | 看过 |

用假商店买过周特惠和两次 `gems_1`：都到账，周特惠消失，`pay.done` 三条都带 `=`，控制台没有报错。

## 5. 没验证的和认不准的

**真实支付没有验证过。** 正式环境的回执和单子各给哪些单号，要按 [pay.md](../../pay.md) 第 6 节第 1 步买一次才知道。新加的保护都是按假 Bridge 和 2.5.3 的源码写的。

### 两个标签页：价格晚到时会盖掉另一页的进度（旧问题，D631 修了大半）

标签页 b 刚打开、价格还没到时，如果另一页 a 正好写了新进度，b 的价格一到就会开始周特惠并写盘，把 a 的进度盖掉。存档的 `rev` 也被追平，b 不会再去取 a 的存档。

- 0.12.4 就有：把 `offerBook.ts` 换回旧版，给测试存档加上战利品次数，同一条测试照样红。
- 本线把它碰到的人变多了：原来要领过 3 次战利品，现在 5 级或第二天就算。窗口只有打开页面到价格返回这一小段。
- 在商店里先读一次宿主存档再决定的做法试过，没有修好那条测试，已撤掉。
- 要在写盘那一层挡：`game.ts` 的 `persist()` 现在只在页面隐藏或 `owed` 时才拦。这两处归集成会话和 `fix-save`（`otherTab.ts`）。

### 单号认不准的几种

下面几种都要单子上缺 `externalId` 或者读不到单子才会碰到：

- **可能多发一次**
  - 单子上两个单号都不给，付完没消耗成就重开。
  - 回执只给 `orderId`，当时又读不到单子，重开后单子只给 `externalId`。
  - 宿主确认消耗后还列着这一笔，又只给 `orderId`。
  - Bridge 读失败时不报错，给出旧单子，又只给 `orderId`。
  - 两个标签页前后差几毫秒，单子只给 `orderId`。
  - 旧版存档里只有 `orderId` 的记录，升级后第一次又没读到单子。
- **可能先不到账**
  - 每笔 `orderId` 都一样、单子不给 `externalId`，上一笔还没消耗成时付的下一笔（换一个商品也算）会被当成上一笔。开窗口之前会先补消耗，那次也失败才会碰到。
