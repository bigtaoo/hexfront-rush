# shop：商店页、首充、宝石包、月卡、去广告、限时特惠（第 3 期）

写给集成会话。`META_LEVEL` 低于 3 时，商店页只有招募，没有任何价格。本地看：`?meta=3&pay=fake`。

## 1. 做了什么

- **商店页** `shop`：先是招募（免费次数、券数、保底还差几次），然后是首充、正在进行的特惠、月卡、两个基金、去广告的横幅，再是宝石兑换和六档宝石包。登记后自动接替 `home` 的临时商店页。
- **首充** `shop.first`：一张传说兵种卡、300 宝石、专属头像框，买到就戴上。只能买一次，买完入口消失。
- **宝石包**：六档，每档第一次双倍。卡片上写原来的数，旁边标 ×2。
- **月卡** `shop.month`：立刻 300 宝石，之后 30 天每天领 100，矿车多装 4 小时，翻牌和矿车快速运送不用看广告。没到期可以续，最多叠到两张。
- **去广告** `shop.noads`：只去掉两局之间的插屏，自愿看的奖励广告还在，面板上写明。
- **四种特惠** `shop.offer`：每周、晋级、补给、兵种卡，倒计时是存档里真实的到期时间。
- **宝石换王冠、换图纸**：各一天 3 次。
- **不能付款时**（`till.open` 为假）：只剩招募、宝石兑换，以及还没到期的月卡。平台没给价格的单个商品也不显示。

| 文件（`src/app/meta/shop/`） | 内容 |
|---|---|
| `shop.ts` | 系统：登记商品、价格、购买、月卡的 `perks`、红点、`greets` |
| `offerBook.ts` | 四种特惠：什么触发、到什么时候、什么时候自己弹 |
| `monthCard.ts`、`tradeDesk.ts` | 月卡的天数和每日领取；宝石兑换 |
| `lateGoods.ts` | 没人按按钮就到的货（平台迟到的发货），记到玩家看见为止 |
| `goodsValue.ts` | 「几倍」怎么算 |
| `Checkout.ts` | 一次点按购买：到手展示、取消和失败的说明、不能连点 |
| `ShopPage.ts`、`GoodsTile.ts` | 商店页 |
| `GoodsPanel.ts`、`FirstPanel.ts`、`MonthPanel.ts`、`NoAdsPanel.ts`、`OfferPanel.ts`、`panels.ts` | 弹窗 |
| `lang/`、`shop.css` | 13 种语言，每种 37 条；样式前缀 `m-shop` |

### 数值

都在 `src/app/meta/core/economy/shop.ts`。`growth`、`tier` 没动，归 `pass` 读。价格和 `docs/meta/pay.md` 的商品表逐项对过，一致；那张表里三处「`shop` 正在改成」已经改完，可以把括号去掉。

| 特惠 | 价格 | 内容 | 什么时候来 | 多久 |
|---|---|---|---|---|
| `offer_week` | $4.99 | 600 宝石、5 券、30 图纸、1500 王冠 | 每周一次 | 72 小时，不超过这一周 |
| `offer_tier` | $2.99 | 400 宝石、3 券、1000 王冠 | 第一次升到一个新的大段位 | 24 小时 |
| `offer_supply` | $0.99 | 2 券、500 王冠、5 图纸 | 连输 3 局；结束后至少隔 3 天 | 24 小时 |
| `offer_cards` | $2.99 | 玩家自选兵种的卡（按稀有度 40/24/16/5 张）、2 券、1000 王冠 | 有 3 级以上的兵种，离下一级只差不到 40% 的卡；结束后至少隔 7 天 | 24 小时 |

教程里和前 3 局不出现。自己弹出来每次打开游戏最多两次，每天也最多两次，同一种当天只弹一次。

### 后台商品表：18 个商品

照 `src/app/meta/core/products.ts` 的编号和表里的美元价列的，没有增减。最后五个由 `pass` 登记，商店页只放两只基金的入口（`ctx.open` 打开 `pass` 的面板）。名称和说明的 13 种语言在 `docs/meta/pay.md`。

| 编号 | 类型 | 美元 | 给什么 |
|---|---|---|---|
| `first_pack` | non_consumable | 0.99 | 一张传说兵种卡、300 宝石、6 号头像框 |
| `gems_1` | consumable | 0.99 | 100 宝石，第一次 200 |
| `gems_2` | consumable | 2.99 | 320 宝石，第一次 640 |
| `gems_3` | consumable | 4.99 | 550 宝石，第一次 1100 |
| `gems_4` | consumable | 9.99 | 1200 宝石，第一次 2400 |
| `gems_5` | consumable | 19.99 | 2600 宝石，第一次 5200 |
| `gems_6` | consumable | 49.99 | 7000 宝石，第一次 14000 |
| `month_card` | consumable | 4.99 | 立刻 300 宝石，30 天每天 100 |
| `no_ads` | non_consumable | 2.99 | 去掉两局之间的插屏 |
| `offer_week` | consumable | 4.99 | 见上表 |
| `offer_tier` | consumable | 2.99 | 见上表 |
| `offer_supply` | consumable | 0.99 | 见上表 |
| `offer_cards` | consumable | 2.99 | 见上表 |
| `pass_gold` | consumable | 4.99 | 进阶战令 |
| `pass_king` | consumable | 9.99 | 至尊战令 |
| `pass_up` | consumable | 5.00 | 进阶升至尊 |
| `fund_growth` | non_consumable | 4.99 | 成长基金，共 5500 宝石 |
| `fund_tier` | non_consumable | 4.99 | 段位基金，共 5500 宝石 |

平台没给价格的商品不在 `till.prices()` 里，商店页就不画它。

### 给别的系统的

- 发：总线 `offer {id, act: 'show' | 'close'}`；`till` 发的 `purchase`。收：`open`、`day`、`match`、`promoted`、`purchase`。
- `offer_tier` 靠 `arena` 发 `promoted {rank, big}`，`big` 为真时才算，大段位按 `rank / 3` 取整。
- 遥测：`offer_show`、`offer_buy`，都带 `id`。资源来源名：`month_card`、`shop_trade`，购买是 `purchase`。

## 2. 要集成会话改的

**代码**

1. 打上共享笔记目录里的 `shop-home-test.patch`。`HomeScreen.test.ts` 有一条测试拿 `shop.offer` 当「还没有的面板」，现在有了，所以会失败；补丁换成一个永远不存在的名字。不打补丁，整套测试只有这一条不过。
2. 可以删 `src/app/meta/home/StorePage.ts`、`HomeScreen.ts` 里补登记它的那一行、`home.css` 的 `.m-home-pity`，以及 `laterSystems.test.ts` 里没有 `shop` 的那半条测试。**`home.freePull`、`home.noFree`、`home.tickets` 三条文字要留**，商店页在用。

**文档**

- `DECISIONS.md`：并入第 5 节。
- `STATUS.md` 的 Documents 表加一行：
  > | [docs/meta/shop.md](docs/meta/shop.md) | The shop: its page, the products and what each gives, the limited offers and what brings them, the month card, gems for goods. | current |
- `GAMEPLAY.md`：第 6 节，等 `META_LEVEL` 升到 3 再加；同时把 Home 一段里 *Shop* 只有招募的说法改掉。
- `docs/meta/pay.md`：去掉那三处「正在改成」。

## 3. 入口清单

| 入口 | 放哪儿 | 什么时候显示 | 图标 | 红点 | 倒计时 |
|---|---|---|---|---|---|
| 商店 → `shop` | 底栏，已有 | 一直 | 已有 | `hub.dots('shop')`：月卡今天没领 | 无 |
| 首充 → `shop.first` | 主界面左侧，`home` 已接好 | 没买过，且能付款 | 已有 | 无 | 无 |
| 特惠 → `shop.offer` | 主界面左侧，`home` 已接好 | 有没到期的特惠 | 已有 | 无 | 最早到期的那个 |
| 月卡 → `shop.month` | 商店页横幅；主界面可不放 | 能付款，或月卡还没到期 | `in_month` | 商店的红点已包含 | 面板里写剩几天 |
| 去广告 → `shop.noads` | 商店页横幅；主界面可不放 | 没买过，且能付款 | `in_noads` | 无 | 无 |
| 成长基金、段位基金 | 商店页横幅 | `PassOffers.funds(hub)` 里有，且有价格或已经买过 | `in_fund`、`in_rankfund` | 有能领的档位 | 无 |

`home` 左侧的「首充」只看 `till.open`，不看平台有没有给这一件的价格。平台漏配这件商品时入口还在，点开后按钮写「现在买不了」，按不动。

## 4. 契约够不够用

够用。两处可以更好，都不急：

- **平台迟到的货在商店页才提示。** 东西在启动时就进了存档，但「你买的东西到了」要等玩家打开商店页或任一商店弹窗才看见。要在主界面提示，得在 `purchase` 事件里加一个「迟到」标记，由 `home` 来弹。
- 首充的框只在玩家没戴别的框时自动戴上；0.12.1 起在指挥官页点头像可以换（D547）。

## 5. D 条目草稿

### D455 价格就是按钮（2026-12-22）

购买按钮上只有平台给的价格，没有「购买」二字，也没有自己拼的货币符号。平台没给价格的商品整个不画。首充和去广告买过之后直接从页面消失，不留「已拥有」的横幅。

**没选的。** 没有价格时显示灰按钮：玩家会以为是自己的问题。

### D456 「几倍」按同价的宝石包算，只舍不入（2026-12-22）

首充和特惠写「相当于同价宝石的几倍」。把里面的东西按商店自己的宝石价折成宝石，除以同样价钱的宝石包能买到的宝石（不算第一次双倍），小数舍去。数是从表里现算的，改表就跟着变，没有划掉的原价。

**没选的。** 拿双倍的宝石包比：玩家买过一次后就不成立了。

### D457 特惠的到期时间一开始就写进存档（2026-12-22）

特惠开始的那一刻，把结束时间写进 `offers.until`，倒计时只读它，到点就没有。刷新页面、关掉再开都不会重新计时。每周特惠最长 72 小时，也不会拖过这一周。

### D458 特惠不堆在一起（2026-12-22）

晋级和补给是因为玩家刚经历了什么才来的，错过就没有意义，所以到了就开始。兵种卡可以等，那两种有一个还在时它不开始。关掉一个，不会立刻接着弹下一个；想看别的，面板里有按钮换过去。玩家自己从入口打开，也算今天看过，当天不再自己弹。

### D459 兵种卡特惠由玩家选兵种（2026-12-22）

打开时默认是差得最少的那个兵种，玩家可以换成任何还能升级的。选择在付款之前就写进存档，付款过程中不能换：平台晚一天才发货，给的也是当时选的那种。

**没选的。** 只卖系统挑的那个：玩家正在练的往往是另一个。

### D460 月卡最多叠两张，漏领的不补（2026-12-22）

没到期再买，往后加 30 天，最多到 60 天。剩余天数超过 30 天时按钮按不动，旁边写明原因。当天没领的 100 宝石过了就没有，面板在购买之前就写明不补。月卡停售，或换到不能付款的平台，已经买的照样能领。

**没选的。** 漏的天数自动补发：每天回来看一眼正是月卡的用处。

### D461 购买失败时不说「没有扣款」（2026-12-22）

取消和失败都说「购买没有完成。如果已经付款，东西会在下次进游戏时送到。」扣没扣款只有平台知道，游戏不能替它保证。下次启动时自动补上，补到时有提示。付款窗口开着时再点任何价格，只提示正在处理。

### D462 首充的框直接戴上，不顶掉别的框（2026-12-22）（“没有选择界面”已由 D547 取代）

理由和 D467 相同：没有选择界面，不戴上就看不见。玩家已经戴着段位或战令的框时不换，那是花更多力气得来的。

### D463 宝石兑换不再确认一次（2026-12-22）

换王冠、换图纸点一下就成交，用提示说明换到了什么。价钱写在按钮上，一天最多 3 次、共 180 宝石，点错的损失小，多一步确认却天天都要点。

## 6. `GAMEPLAY.md` 要加的

> - **Shop** (`src/app/meta/shop`, D455–D463): from stage 1-3. Recruiting stands at the top. Sold for money, where the host takes payments: a first purchase pack (a legendary card, 300 gems, an avatar frame; once), six packs of gems (twice the gems the first time), a month card (300 gems at once, 100 to claim each day for 30 days, 4 more hours in the mine cart), no ads between matches. Every price is the host's own text; what has none is not shown.
> - **Limited offers** (D457–D459): the week's own for up to 72 hours; and for 24 hours each, one after a big arena tier reached for the first time, one after three defeats in a row, and one with cards of a troop of the player's choice when a troop is close to its next level. None in the tutorial or before three matches. At most two come up by themselves a day.
> - **Gems for goods**: 60 gems for 300 crowns or for 6 plans, three times a day each. Where the host takes no payments, this and recruiting are the whole shop.

## 7. 验证过的

**自动检查**

- 全套测试分三片跑（基于 `14805eb`）：2372 条通过，1 条不过，就是第 2 节第 1 条说的那条 `HomeScreen` 测试。随后 rebase 到 `26819a3`，`src/app` 的测试重跑：1454 条通过，还是只有这一条不过。临时打上补丁，那个测试文件 23 条全过。
- 另有一条测试把商店的每样商品各买一次，逐项核对存档里多出来的和表里写的一样，头像框也在内。去掉框的编号，它就失败。它是上面几次之后加的，加完重跑了商店的 42 条，全过。
- 类型检查、文件长度、一个文件一个类、`npm run econ -- tables` 都通过。
- 版面：商店页和四个弹窗，13 种语言、360×640 和 640×360，共 130 个视图，0 个问题。中、德、俄、西、葡看过截图。

**在浏览器里（`?meta=3&pay=fake`）**

- 每样商品都点按买过一遍：首充、六档宝石包、月卡、去广告、四种特惠。东西当场到手，买过一次的东西消失，双倍标记用掉后不再出现。
- rebase 之后又走了一遍：买宝石包、领月卡、从横幅打开基金页，都正常。
- 首充买完，头像框当场戴上，指挥官页能看到，主界面的首充入口消失。
- 月卡：每天领一次 100，第二次点不了；到期后不再给。
- 拒绝付款：什么都没变，有说明。付款卡住：下次启动补发，只补一次，只提示一次。付款途中再点：提示正在处理。
- 每周特惠自己在主界面弹出；调过一周后重新来，倒计时跟着新的到期时间走。弹过两次后不再自己弹。
- 遥测的 `offer_show`、`offer_buy`、`purchase` 四种特惠都发了。

**不能付款时（`?meta=3`，不带 `pay`）**：只有招募、没到期的月卡、宝石兑换，没有任何付费入口。

**等级 1、2，以及不带 `?meta`**：商店页只有招募，带 `pay=fake` 也一样。

**老玩家第一次打开**（养成部分为空）：没有特惠、没有弹窗、没有红点。**全新存档**：1-3 之前商店锁着，左侧没有首充入口。

## 8. 没做、没验证的

- **真实付款没有验证**，只用了 `?pay=fake`。平台上的价格文字有多长、退款、换设备后的恢复都没试过。没有碰 Playgama 后台。
- `arena` 还没合并，晋级特惠是在控制台发 `promoted` 触发的。合并后要真升一次大段位。
- 晋级、补给、兵种卡三种特惠不在 `econ` 的模拟里，模拟只算每周特惠。它们的量比每周特惠小，但没有数字证明对进度的影响。
- 没在真手机上看过。文案没有母语者看过。

## 9. 顺手看到的，不归我改

- **`FakePayments` 刷新后会「买了没东西」。** 它的凭证每次开页面都从 `fake-1` 编起，而存档记得上次给过的 `fake-1`，收银台就当成已经给过：窗口关掉，什么也没到。只影响 `?pay=fake`，真实平台的凭证不重复。试买时遇到，在控制台执行 `HexfrontMeta.hub.save.meta.pay.done = []`。根治是让编号带上每次开页面都不同的部分。
