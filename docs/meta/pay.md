# pay：Playgama 支付与竞技场榜（第 3 期，0.10.0）

`Till`、`metaHub`、`products.ts` 都没有改。Playgama 上的支付由 `src/platform/playgama/bridgePayments.ts` 实现 `Payments`，挂在平台的 `payments` 上。

**真实付款没有验证过。** 没有往 Playgama 后台写过任何东西，没有上传、发布、付款。上线前要手工走的步骤在第 6 节。

## 1. 做了什么

| 文件 | 内容 |
|---|---|
| `src/platform/playgama/bridgePayments.ts` | `BridgePayments`：`supported`、`catalog`、`buy`、`pending`、`consume`、`stored`、`onLate`、`recheck` |
| `src/platform/purchaseToken.ts` | 0.12.4 起：一笔付款的单号怎么拼、两个单号算不算同一笔（D622）；0.12.5 起还管把两边各给一半的单号合成一个（D639） |
| `src/app/meta/core/doneBook.ts` | 0.12.5 起：存档里 `pay.done` 怎么记、消耗后怎么划掉、两笔分不清时怎么办（D638） |
| `src/platform/payments.ts` | 接口多一个可选的 `onLate(listener)`：有付过款的单在 `buy` 结束以后才到，就叫一声。0.12.2 起 `pending()` 给 `{ list, whole }`，`whole` 为假就是没读到；另有可选的 `stored(key)`，读宿主那边现在的存档 |
| `src/platform/playgama/PlaygamaPlatform.ts` | 付款窗口开着时静音、暂停，和广告同一条路；网络恢复时重读未完成的单；`monthScores` |
| `src/platform/playgama/bridgeStore.ts` | `confirm()`：立刻把存档发出去，宿主确认存下才算真 |
| `src/platform/playgama/bridge.ts` | 支付和按月榜单的类型；竞技场榜 `arena_rating` |
| `src/platform/types.ts`、`web.ts` | `Board` 加 `'arena'`，新方法 `monthScores` |
| `vite.playgama.config.js` | 配置里的 `payments` 直接由 `PRODUCT_IDS` 生成，没有第二份编号表；榜单加 `arena_rating` |
| `testBridge.ts`、`testShop.ts`、`testClock.ts` | 假 Bridge：窗口、付过的单、存档、榜单和时间都由测试控制 |

所有 Promise 都有结果，从不拒绝：

| 调用 | 等多久 | 等不到时 |
|---|---|---|
| 商品目录、未完成的单、消耗、存档 | 5 秒 | 目录为空、未完成的单用已知的并标明没读到（`whole` 为假）、消耗算没成 |
| 付款窗口 | 300 秒（和广告一样） | 告诉 `Till` 没买成，但窗口继续记着；之后付成了，进 `pending()` 并叫 `onLate` |

### 不丢货、不重复发

- **买的顺序**：付款 → `Till` 发货并写盘 → 等宿主确认存下 → 消耗。没确认就不消耗，下次启动再消耗。
- **付款报失败**：再读一次宿主的单子。单子上有这个商品没发过的一笔，就当买成。答复丢了的情况靠它接住。
- **关掉页面**：下次启动 `Till.restore()` 从 `pending()` 接上。发过、还没消耗成的，靠存档 `pay.done` 里的单号认出来，只补消耗。
- **同一单回调两次**：按宿主的单号认，只发一次。单号由 `orderId` 和 `externalId` 拼成，有几个用几个；两笔至少有一个相同、又没有一个不同，才算同一笔（D622）。
- **消耗成功以后把单号划掉，不删**（D638）：`pay.done` 里的记录前面加一个 `=`。没划掉的记录按上一条认；划掉的只认 `externalId` 相同的那一笔。所以宿主每笔都用同一个 `orderId` 时，第二笔照样到账；另一个标签页手里的旧单子、超时后才到的旧单子，也不会让第一笔再发一次。
- **消耗的回应丢了**：下次读到完整的单子，记着的单已经不在上面，就当消耗过了，划掉。0.12.4 及更早存档里留下的记录也这样处理。
- **分不清就先不发**：这次没读到宿主的单子，手里只有旧的，上面有一笔和划掉的单号对得上、又没有 `externalId` 可以确认：不发，也不消耗，等下次读到完整的单子。
- **回执和单子合成一个单号**（D639）：付款回执少一半单号时再读一次单子，把同商品、单号不冲突的那一条和它拼成完整的再记账；回执两半都没有时用单子上的。单子上有不止一条对得上、分不出是哪条时不拼。
- **有没消耗掉的单时，开窗口之前先收拾**：再读一次单子，发过的补消耗。不收拾的话，下一笔可能被当成它。
- **消耗按商品编号**：Bridge 会消耗单子上这个商品的第一笔。第一笔不是我们要的那笔时不消耗，免得吃掉一笔没发货的。
- **一次性商品**永不消耗，发没发过只看存档里有没有，不看单号。编号表里没有的单也不消耗、不发货。

## 2. D 条目草稿

### D450 存档确认以后才消耗（2026-12-22）

`consume()` 先把存档发出去，宿主确认存下才调用 Bridge 的消耗。平时的存档是攒一批再发，先消耗的话，页面这时关掉，货和单子就都没了。代价是存档失败时单子会留到下次启动，但不会重复发货，因为单号已记在存档里。

### D451 付款窗口超时不等于失败（2026-12-22）

等 300 秒后告诉 `Till` 没买成，让界面能继续用，但窗口仍然记着。之后付成了，进 `pending()` 并通知游戏。没选一直等：宿主永远不回话时，商店会一直卡住。没选直接丢掉：玩家可能正在付款。

### D452 付款报失败时再读一次单子（2026-12-22）

官方文档没有区分“取消”和“失败”，也没说答复丢了怎么办，所以不看错误内容，只看宿主的单子。每次取消多一次查询。

### D453 商品没有平台价格就不卖（2026-12-22）

`catalog` 只留价格文字里有数字的商品。后台没填价时 Bridge 会给出 `undefined Gam` 这样的字。

### D454 按月榜单是单独一个方法，`null` 表示平台不支持（2026-12-22）

`monthScores(board)` 返回 `null` 是“这里没有按月榜”或没答上来，空数组是“这个月还没人”。没有用总榜代替月榜，那样会把历史最高当成本月成绩。

## 3. 要集成会话改的共享文件

1. **`src/app/meta/core/metaHub.ts`**，`start()` 里 `this.registry.start()` 之后加一行：

   ```ts
   this.d.payments?.onLate?.(() => void this.till.restore());
   ```

   没有它也不丢货，只是超时以后才付成的单、断网恢复后才看到的单，要等下次启动或再买同一个商品时才发。
2. **`GAMEPLAY.md`**：第 5 节的段落。
3. **`DECISIONS.md`**：第 2 节。
4. **`STATUS.md`** 文档表加 `docs/meta/pay.md`。

### 给 arena 的榜单接口

```ts
platform.leaderboardReady();                         // false：榜单入口不画
platform.submitScore('arena', rating);               // 0 不发
const rows = await platform.monthScores('arena');    // { rank, name, score }[] | null
```

- `null`：这个平台没有按月榜，或 8 秒没答上来。`[]`：这个月还没人。
- 月份是 UTC 自然月，每月 1 日 00:00 UTC 重置。
- **每个新月份要重新提交一次分数**，否则玩家不在当月榜上。
- 榜单按最高分记，段位分掉了，当月成绩不会跟着降。
- 本地用 `?lb=fake` 看假榜。
- 现有的 `topScores('arena')` 是总榜，不分月份。

## 4. 入口清单

本会话没有做界面。入口都由 `shop`、`pass` 画，先问 `hub.till.open`。

| 平台 | `payments` | 付费入口 |
|---|---|---|
| 网页版 | 没有（本地开发服务器 `npm run dev` 上的 `?pay=fake` 除外；打好的包里没有假付款） | 不出现 |
| Playgama，Bridge 说支持支付 | `supported` 为真 | 由 `hub.till.open` 决定 |
| Playgama，Bridge 说不支持，或没连上 Bridge | `supported` 为假 | 不出现 |
| 任何平台，`META_LEVEL` 0 | 不会被调用 | 不出现 |

## 5. `GAMEPLAY.md` 要改的段落

替换 Platform 一节里的 **Payments**：

> - **Payments** (`src/platform/payments.ts`, `src/app/meta/core/till.ts`): paid, given and saved, then consumed; what was cut short is given at the next start. Nothing is sold while the host has not said which save is the player's (`Platform.saveSettled`). On Playgama it is Bridge's payments (`playgama/bridgePayments.ts`): a purchase is consumed only after the host confirmed the save with its goods; a purchase that failed is looked up in the host's list before it counts as not bought; a window that answers after 300 s is still honoured. The game is paused and muted while the window is open. The products in `playgama-bridge-config.json` are written from `core/products.ts`. A product without a price from the host is not sold. The web build has no payments.

在两个榜单后面加：

> - **Leaderboard `arena_rating`** (numeric, highest first): the arena's rating, read by the calendar month (UTC) with `Platform.monthScores`; null where the host keeps no months. A player is on a month's list only once they sent a score in it.

## 6. 没做完、没验证的

### 验证过的

- 假 Bridge 的测试：取消、失败、不回话、付完没发货就关页面、同一单两次、消耗失败后重试、一次性商品不消耗、存档没确认不卖、超时后才付成、静音和暂停、按月榜单、配置和编号表一致。用的是真的 `Till`。
- Playgama 打包通过，包里的配置有 18 个商品和 3 个榜。
- 打好的包在浏览器里跑：
  - 接正式的 Bridge 2.5.3：能启动，没有报错。它在本地是 `mock` 平台，不支持支付。
  - 接我写的假 Bridge，`?meta=3`：付款 → 存档 → 消耗的顺序正确；取消没有发货；消耗失败后重开没有重复发；付完就关页面，重开后补发一次。
  - 接假 Bridge，不带 `?meta`（`META_LEVEL` 0）：一次支付接口都没调用。
- 在新基线（`meta` 1572367）上重新打包后，用无头 Chrome 空存档打开：正式 Bridge 和假 Bridge 下都直接进教学局，画面正常；`META_LEVEL` 0 时支付接口没有被调用。没有在这个包里走到主菜单。
- 全套 229 个测试文件、2238 个测试通过，两份 `tsc`、文件长度、一文件一类都通过。
- 0.12.5 的单号改动只在假 Bridge 和开发服务器的 `?pay=fake` 上验证过，见 [0.12.5 的交付说明](fix/0.12.5/pay.md)。

### 上线前要在平台上手工走一遍

需要先由你批准：在后台填商品表、建榜、上传。每一步都看存档和单子，不只看界面。

1. **先核对单号。** 买一次 `gems_1`，看 `purchase()` 和 `getPurchases()` 给的 `orderId`、`externalId`：两边都有的那个要相同，至少有一个两边都有。再买一次，两笔至少有一个不同。对不上的话，付完款没消耗成的单重开后可能发两次，两个标签页的判断（第 14 步）也不成立，后面的步骤先不用走。再看存档的 `pay.done`：每笔消耗以后，记录前面都有一个 `=`；没有就是消耗没成。`orderId` 每笔都一样、单子上又没有 `externalId` 时，正常买没有问题，但“已知的限度”第一条里的几种情况要当真。
2. QA 工具里打开包，确认商店出现、价格和后台一致。QA 工具的支付是否和正式环境一样，文档没写。
3. 买 `gems_1`：宝石到账，游戏在窗口期间暂停并静音，关掉后恢复。马上再买一次能买。
4. 打开付款窗口后取消：没有发货，能再买。
5. 付完款马上关页面，重新打开：补发一次，只有一次；主页弹一次“你买的东西送到了”，再进商店不再弹。
6. 付款时断网，恢复后看：没付成就没有货；付成了就补发一次。
7. 付款窗口放 6 分钟再付：货当场到，并且弹一次提示。
8. 买 `no_ads`，换一台设备用同一个账号登录：仍然没有插屏，后台没有被消耗。
9. 买月卡、战令，换设备登录：状态跟着云存档来。
10. 未登录的玩家能不能买，买了以后登录会怎样。
11. 竞技场榜：提交分数后当月榜能读到自己；跨月以后榜是空的。对手里不出现自己的名字。
12. 月卡剩余超过 30 天时，按钮按不动。剩余不超过 30 天时买一张，付完款马上关页面，重开后天数加上。能造出超过 60 天的情况时，超出的每天变成 100 宝石。
13. 读单子失败：付完款、消耗之前断网，再重开。网没恢复时买不了东西，也没有重复发；恢复后重开，单子补完，货一共只有一份。
14. 两个标签页：都打开商店，A 付款买 `gems_1`，到账后让 B 重读单子（断网再恢复）。B 不再发一次。随后在 B 打一局，再重开，看 A 买的宝石还在不在（见“已知的限度”）。
15. 首充入口：后台有 `first_pack` 的价格时，主页出现入口；去掉价格后不出现。
16. 升一个竞技场大段位，晋级礼包出现；价格还没读到时升段的，读到以后补出现。商店里它和段位基金各是一张卡，点开各是各的。

### 已知的限度

- 单号有几种情况认不准（D622、D638、D639）。都只在单子上缺 `externalId`、或者读不到单子时才会发生，正式环境是不是这样，要靠上面第 1 步确认：
  - 可能多发一次：单子上两个单号都不给，付完款没消耗成就重开；回执只给 `orderId`、当时又读不到单子，重开后单子只给 `externalId`；宿主确认消耗以后还列着这一笔，又只给 `orderId`；两个标签页前后差几毫秒读同一张单子，单子只给 `orderId`。
  - 可能先不到账：每笔的 `orderId` 都一样、单子又不给 `externalId`，上一笔还没消耗成时付的下一笔（换一个商品也算）会被当成上一笔。开窗口之前会先把上一笔消耗掉，只有那次消耗也失败才会碰到。
- 读单子报错或超时，游戏知道是没读到：不忘掉记着的单，也不卖被它挡住的商品，下次再看。但 Bridge 自己读失败时可能不报错，而是给出内存里的旧单子，这种情况游戏仍分不出来。
- 付款窗口如果永远不回话，在重新打开页面之前买不了别的商品。消耗永远不回话时，后面的消耗先等着；重读单子发现这个商品已经不在上面，就当消耗成了（0.12.5 起），否则要等重开。
- 两个标签页同时买：发货前先看宿主那边的存档，已经发过的那一笔不再发，也不替它消耗。没解决的是存档本身：每个标签页写的都是整份存档，后写的盖掉先写的，另一页刚买到的东西可能被盖掉。`storage.get` 能不能读到另一个标签页刚写的内容，没有在平台上验证。
- 两台设备同时买，只能看宿主的云存档同步得有多快，没有另外处理。
- “存档确认”指 Bridge 说存下了。看 2.5.3 的源码，这时数据在本机，云端随后才发（最多隔 5 秒，页面隐藏时立刻发，失败会重试）。

### 官方文档没写清的

右边一列来自 Bridge 2.5.3 的源码，不是文档承诺，升级后可能会变。

| 问题 | 源码里看到的 |
|---|---|
| 每一笔的单号叫什么 | 有两个：宿主的 `orderId`，和 Bridge 每次付款新生成的 `externalId`。Playgama 正式平台的那段代码消耗时两个都用，单子的字段原样交给游戏。QA 工具里每一笔的 `orderId` 都是同一个写死的值，每笔不同的是 `externalId`；`getPurchases()` 只给 `id` 和 `purchaseToken`。0.12.3 只看 `orderId`，所以在 QA 工具里买第二样付了钱不到账；0.12.4 起两个都看（D622），0.12.5 起回执和单子各给一半也拼得起来（D639）。正式环境的 `orderId` 是不是每笔不同，没有验证 |
| `purchase()` 和 `getPurchases()` 的字段是否相同 | 没有保证 |
| 取消和失败怎么区分 | 都是拒绝，没有统一的错误码 |
| 付款窗口期间有没有暂停、静音事件 | 没看到，所以游戏自己做 |
| 有没有超时 | 没有，QA 工具里可能永远不回话 |
| 同一个商品能不能有两笔未消耗的 | 文档只说没消耗时再买会失败；消耗时取第一笔 |
| 价格文字是否总带货币 | 后台没填价时是 `undefined Gam` |
| `storage.set` 完成是否等于云端已存 | 不等于，见上 |
| 未登录玩家能不能付款 | 不清楚 |

查文档时用过后台连接器的三个只读查询：Bridge 文档、游戏指南、检查清单。

## 7. 后台商品表

**2026-12-24 已填进后台**（应用 `cmwq4eogl1fwnjx0itl9z8wfb`，18 个，英文，读回来逐项核对过；“游戏内购买”已打开）。`arena_rating` 榜同日也建好了。以后再改：`replace_in_app_products` 会删掉没列出的商品，先读后台现有的，再由你批准整张表。月卡、`pass_king`、`pass_up` 的说明填表时补了几句，下面只改了英文，其他语言没补。

- 编号和类型来自 `src/app/meta/core/products.ts`，价格来自 `src/app/meta/core/economy/shop.ts` 和战令的定价。**以代码为准**，填表前按 `meta` 上的最新值再核对一次。
- 后台每个商品只有一个名称和一个说明，没有分语言的栏位。建议填英文；其他语言是备用，游戏里的名称由游戏自己翻译。
- 名称和游戏内一致，取自 `shop`、`pass` 两个分支当前的文案，那边再改，这里要跟着改。除中文、英文外没有母语者看过。

| 编号 | 后台类型 | 美元价 | 买到的状态存在哪里 |
|---|---|---|---|
| `gems_1` | consumable | 0.99 | 存档 |
| `gems_2` | consumable | 2.99 | 存档 |
| `gems_3` | consumable | 4.99 | 存档 |
| `gems_4` | consumable | 9.99 | 存档 |
| `gems_5` | consumable | 19.99 | 存档 |
| `gems_6` | consumable | 49.99 | 存档 |
| `first_pack` | non_consumable | 0.99 | 平台留着购买记录；东西在存档里 |
| `no_ads` | non_consumable | 2.99 | 平台留着购买记录，存档丢了能恢复 |
| `month_card` | consumable | 4.99 | **只在存档里**：到期日、每天领没领 |
| `pass_gold` | consumable | 4.99 | **只在存档里**：本季档位、领过的等级 |
| `pass_king` | consumable | 9.99 | **只在存档里**：同上 |
| `pass_up` | consumable | 5.00 | **只在存档里**：同上 |
| `fund_growth` | non_consumable | 4.99 | 平台留着购买记录；**领到哪一档只在存档里** |
| `fund_tier` | non_consumable | 4.99 | 平台留着购买记录；**领到哪一档只在存档里** |
| `offer_week` | consumable | 4.99 | 存档 |
| `offer_tier` | consumable | 2.99 | 存档 |
| `offer_supply` | consumable | 0.99 | 存档 |
| `offer_cards` | consumable | 2.99 | 存档 |

月卡和战令发货后就消耗，平台不再有记录，存档丢了平台恢复不了。所以它们和基金的说明里都写了“保存在你的存档里”。

竞技场榜在后台的设置：编号 `arena_rating`，记最高分（Best），从高到低。2026-12-24 已照此建好。记分方式在有了第一个分数以后不能改，榜也不能删。

### 各语言的名称和说明

#### English（en）

| 编号 | 名称 | 说明 |
|---|---|---|
| `gems_1 … gems_6` | 100 gems / 320 gems / 550 gems / 1200 gems / 2600 gems / 7000 gems | The first purchase of each pack gives double gems. |
| `first_pack` | First purchase pack | A legendary troop card, 300 gems and a frame of its own. Can be bought once. |
| `month_card` | Month card | 300 gems at once. 100 gems to claim each day, for 30 days. The mine cart holds 4 more hours. Reward cards and Quick haul without ads. A day you do not claim is gone. The card is kept in your save: on this device and in the platform's cloud save, if it has one. |
| `no_ads` | No ads | No more ads between battles. Bought once, it lasts. Ads you choose to watch for extra rewards stay. |
| `offer_week` | Offer of the week | One each week, new on Monday. The game shows what is in it before you buy. |
| `offer_tier` | Promotion pack | You reached a new tier. Well fought! The game shows what is in it before you buy. |
| `offer_supply` | Supply pack | Lost a few in a row? Restock and try again. The game shows what is in it before you buy. |
| `offer_cards` | Troop card pack | One of your troops is close to its next level. The missing cards are here. The game shows what is in it before you buy. |
| `pass_gold` | Advanced pass | A second reward at each of the 30 levels. For this season only. Passes and funds are kept in your save: on this device and in the platform's cloud save, if it has one. |
| `pass_king` | Supreme pass | A second reward at each of the 30 levels. 10 levels up at once. Ten more levels, 31–40. An avatar frame. For this season only. Passes and funds are kept in your save: on this device and in the platform's cloud save, if it has one. |
| `pass_up` | Upgrade to the supreme pass | 10 levels up at once. Ten more levels, 31–40. An avatar frame. For this season only. Passes and funds are kept in your save: on this device and in the platform's cloud save, if it has one. |
| `fund_growth` | Growth fund | Pay once and take gems as your commander levels up. Levels you have reached already count. 5500 gems in all. Passes and funds are kept in your save: on this device and in the platform's cloud save, if it has one. |
| `fund_tier` | Tier fund | Pay once and take gems for each of these arena tiers. Tiers you have reached already count. 5500 gems in all. Passes and funds are kept in your save: on this device and in the platform's cloud save, if it has one. |

#### 中文（zh）

| 编号 | 名称 | 说明 |
|---|---|---|
| `gems_1 … gems_6` | 100 宝石 / 320 宝石 / 550 宝石 / 1200 宝石 / 2600 宝石 / 7000 宝石 | 每一档第一次买都给双倍宝石。 |
| `first_pack` | 首充礼包 | 一张传说兵种卡、300 宝石和专属头像框。只能买一次。 |
| `month_card` | 月卡 | 立刻得到 300 宝石。每天来领 100 宝石，共 30 天。矿车多装 4 小时。月卡保存在你的存档里：在这台设备上，以及平台的云存档里（如果平台提供）。 |
| `no_ads` | 去广告 | 战斗之间不再弹出广告。一次购买，一直有效。想多拿奖励时自己点开的广告还在。 |
| `offer_week` | 本周特惠 | 每周只有一份，周一换新。购买前可在游戏里看到内容。 |
| `offer_tier` | 晋级礼包 | 恭喜升上新段位！购买前可在游戏里看到内容。 |
| `offer_supply` | 补给包 | 连输几场没关系，补充一下再来。购买前可在游戏里看到内容。 |
| `offer_cards` | 兵种卡包 | 你有兵种快能升级了，差的卡在这里。购买前可在游戏里看到内容。 |
| `pass_gold` | 进阶战令 | 30 级每级多领一份奖励。仅限本赛季。战令和基金保存在你的存档里：在这台设备上，以及平台的云存档里（如果平台提供）。 |
| `pass_king` | 至尊战令 | 30 级每级多领一份奖励。立刻提升 10 级。专属头像框。仅限本赛季。战令和基金保存在你的存档里：在这台设备上，以及平台的云存档里（如果平台提供）。 |
| `pass_up` | 升级为至尊战令 | 立刻提升 10 级。专属头像框。仅限本赛季。战令和基金保存在你的存档里：在这台设备上，以及平台的云存档里（如果平台提供）。 |
| `fund_growth` | 成长基金 | 付费一次，指挥官升级就能领宝石。已经达到的等级也算。共 5500 宝石。战令和基金保存在你的存档里：在这台设备上，以及平台的云存档里（如果平台提供）。 |
| `fund_tier` | 段位基金 | 付费一次，竞技场每到一个大段位就能领宝石。已经达到的段位也算。共 5500 宝石。战令和基金保存在你的存档里：在这台设备上，以及平台的云存档里（如果平台提供）。 |

#### Deutsch（de）

| 编号 | 名称 | 说明 |
|---|---|---|
| `gems_1 … gems_6` | 100 Edelsteine / 320 Edelsteine / 550 Edelsteine / 1200 Edelsteine / 2600 Edelsteine / 7000 Edelsteine | Beim ersten Kauf jedes Pakets gibt es doppelt so viele Edelsteine. |
| `first_pack` | Erstkauf-Paket | Eine legendäre Truppenkarte, 300 Edelsteine und ein eigener Porträtrahmen. Nur einmal zu kaufen. |
| `month_card` | Monatskarte | Sofort 300 Edelsteine. Täglich 100 Edelsteine abholen, 30 Tage lang. Die Lore fasst 4 Stunden mehr. Die Karte liegt in deinem Spielstand: auf diesem Gerät und im Cloud-Speicher der Plattform, falls es einen gibt. |
| `no_ads` | Werbefrei | Keine Werbung mehr zwischen Schlachten. Einmal gekauft, gilt es für immer. Werbung, die du selbst für Extras startest, bleibt. |
| `offer_week` | Angebot der Woche | Eins pro Woche, montags neu. Den Inhalt zeigt das Spiel vor dem Kauf. |
| `offer_tier` | Aufstiegspaket | Du hast einen neuen Rang erreicht! Den Inhalt zeigt das Spiel vor dem Kauf. |
| `offer_supply` | Nachschubpaket | Ein paar Niederlagen am Stück? Füll auf und versuch es noch einmal. Den Inhalt zeigt das Spiel vor dem Kauf. |
| `offer_cards` | Truppenkarten-Paket | Einer Truppe fehlt nicht mehr viel zum nächsten Level. Die Karten sind hier. Den Inhalt zeigt das Spiel vor dem Kauf. |
| `pass_gold` | Profi-Pass | Eine zweite Belohnung auf jeder der 30 Stufen. Nur für diese Saison. Pässe und Fonds liegen in deinem Spielstand: auf diesem Gerät und im Cloud-Speicher der Plattform, falls es einen gibt. |
| `pass_king` | Königspass | Eine zweite Belohnung auf jeder der 30 Stufen. Sofort 10 Stufen weiter. Ein Avatarrahmen. Nur für diese Saison. Pässe und Fonds liegen in deinem Spielstand: auf diesem Gerät und im Cloud-Speicher der Plattform, falls es einen gibt. |
| `pass_up` | Auf den Königspass aufwerten | Sofort 10 Stufen weiter. Ein Avatarrahmen. Nur für diese Saison. Pässe und Fonds liegen in deinem Spielstand: auf diesem Gerät und im Cloud-Speicher der Plattform, falls es einen gibt. |
| `fund_growth` | Wachstumsfonds | Einmal zahlen und Edelsteine abholen, wenn dein Feldherr aufsteigt. Bereits erreichte Stufen zählen mit. 5500 Edelsteine insgesamt. Pässe und Fonds liegen in deinem Spielstand: auf diesem Gerät und im Cloud-Speicher der Plattform, falls es einen gibt. |
| `fund_tier` | Rangfonds | Einmal zahlen und Edelsteine für jeden dieser Arena-Ränge abholen. Bereits erreichte Ränge zählen mit. 5500 Edelsteine insgesamt. Pässe und Fonds liegen in deinem Spielstand: auf diesem Gerät und im Cloud-Speicher der Plattform, falls es einen gibt. |

#### Español（es）

| 编号 | 名称 | 说明 |
|---|---|---|
| `gems_1 … gems_6` | 100 gemas / 320 gemas / 550 gemas / 1200 gemas / 2600 gemas / 7000 gemas | La primera compra de cada pack da el doble de gemas. |
| `first_pack` | Pack de primera compra | Una carta de tropa legendaria, 300 gemas y un marco propio. Solo se puede comprar una vez. |
| `month_card` | Tarjeta mensual | 300 gemas al momento. 100 gemas cada día durante 30 días. La vagoneta carga 4 horas más. La tarjeta se guarda en tu partida: en este dispositivo y en la nube de la plataforma, si la tiene. |
| `no_ads` | Sin anuncios | Sin anuncios entre batallas. Se compra una vez y dura siempre. Los anuncios que eliges ver por premios extra siguen. |
| `offer_week` | Oferta de la semana | Una por semana, nueva cada lunes. El juego muestra el contenido antes de comprar. |
| `offer_tier` | Pack de ascenso | ¡Has alcanzado un nuevo rango! El juego muestra el contenido antes de comprar. |
| `offer_supply` | Pack de suministros | ¿Varias derrotas seguidas? Repón fuerzas y vuelve. El juego muestra el contenido antes de comprar. |
| `offer_cards` | Pack de cartas de tropa | A una de tus tropas le falta poco para subir. Aquí están sus cartas. El juego muestra el contenido antes de comprar. |
| `pass_gold` | Pase avanzado | Un segundo premio en cada uno de los 30 niveles. Solo para esta temporada. Los pases y fondos se guardan en tu partida: en este dispositivo y en la nube de la plataforma, si la tiene. |
| `pass_king` | Pase supremo | Un segundo premio en cada uno de los 30 niveles. 10 niveles más al instante. Un marco de avatar. Solo para esta temporada. Los pases y fondos se guardan en tu partida: en este dispositivo y en la nube de la plataforma, si la tiene. |
| `pass_up` | Mejorar al pase supremo | 10 niveles más al instante. Un marco de avatar. Solo para esta temporada. Los pases y fondos se guardan en tu partida: en este dispositivo y en la nube de la plataforma, si la tiene. |
| `fund_growth` | Fondo de crecimiento | Paga una vez y recoge gemas al subir de nivel tu comandante. Los niveles ya alcanzados cuentan. 5500 gemas en total. Los pases y fondos se guardan en tu partida: en este dispositivo y en la nube de la plataforma, si la tiene. |
| `fund_tier` | Fondo de rangos | Paga una vez y recoge gemas por cada uno de estos rangos de la arena. Los rangos ya alcanzados cuentan. 5500 gemas en total. Los pases y fondos se guardan en tu partida: en este dispositivo y en la nube de la plataforma, si la tiene. |

#### Français（fr）

| 编号 | 名称 | 说明 |
|---|---|---|
| `gems_1 … gems_6` | 100 gemmes / 320 gemmes / 550 gemmes / 1200 gemmes / 2600 gemmes / 7000 gemmes | Le premier achat de chaque pack donne deux fois plus de gemmes. |
| `first_pack` | Pack premier achat | Une carte de troupe légendaire, 300 gemmes et un cadre d’avatar exclusif. Un seul achat possible. |
| `month_card` | Carte mensuelle | 300 gemmes tout de suite. 100 gemmes à récupérer chaque jour, pendant 30 jours. Le wagonnet contient 4 heures de plus. La carte est dans votre sauvegarde : sur cet appareil et dans le cloud de la plateforme, si elle en a un. |
| `no_ads` | Sans publicité | Plus de publicité entre les batailles. Un seul achat, pour toujours. Les publicités que vous lancez vous-même pour un bonus restent. |
| `offer_week` | Offre de la semaine | Une par semaine, nouvelle le lundi. Le jeu montre le contenu avant l'achat. |
| `offer_tier` | Pack de promotion | Vous avez atteint un nouveau rang ! Le jeu montre le contenu avant l'achat. |
| `offer_supply` | Pack de ravitaillement | Plusieurs défaites de suite ? Refaites le plein et repartez. Le jeu montre le contenu avant l'achat. |
| `offer_cards` | Pack de cartes de troupe | Il manque peu de cartes à une de vos troupes pour progresser. Les voici. Le jeu montre le contenu avant l'achat. |
| `pass_gold` | Passe avancé | Une seconde récompense à chacun des 30 niveaux. Pour cette saison seulement. Les passes et les fonds sont dans votre sauvegarde : sur cet appareil et dans le cloud de la plateforme, si elle en a un. |
| `pass_king` | Passe suprême | Une seconde récompense à chacun des 30 niveaux. 10 niveaux de plus tout de suite. Un cadre d'avatar. Pour cette saison seulement. Les passes et les fonds sont dans votre sauvegarde : sur cet appareil et dans le cloud de la plateforme, si elle en a un. |
| `pass_up` | Passer au passe suprême | 10 niveaux de plus tout de suite. Un cadre d'avatar. Pour cette saison seulement. Les passes et les fonds sont dans votre sauvegarde : sur cet appareil et dans le cloud de la plateforme, si elle en a un. |
| `fund_growth` | Fonds de croissance | Payez une fois et prenez des gemmes quand votre commandant monte de niveau. Les niveaux déjà atteints comptent. 5500 gemmes au total. Les passes et les fonds sont dans votre sauvegarde : sur cet appareil et dans le cloud de la plateforme, si elle en a un. |
| `fund_tier` | Fonds de rang | Payez une fois et prenez des gemmes pour chacun de ces rangs d'arène. Les rangs déjà atteints comptent. 5500 gemmes au total. Les passes et les fonds sont dans votre sauvegarde : sur cet appareil et dans le cloud de la plateforme, si elle en a un. |

#### Bahasa Indonesia（id）

| 编号 | 名称 | 说明 |
|---|---|---|
| `gems_1 … gems_6` | 100 permata / 320 permata / 550 permata / 1200 permata / 2600 permata / 7000 permata | Pembelian pertama tiap paket memberi permata dua kali lipat. |
| `first_pack` | Paket pembelian pertama | Satu kartu pasukan legendaris, 300 permata, dan bingkai khusus. Hanya bisa dibeli sekali. |
| `month_card` | Kartu bulanan | Langsung 300 permata. 100 permata setiap hari selama 30 hari. Kereta tambang memuat 4 jam lebih. Kartu tersimpan di data gamemu: di perangkat ini dan di cloud platform, jika ada. |
| `no_ads` | Tanpa iklan | Tidak ada iklan di antara pertempuran. Beli sekali, berlaku selamanya. Iklan yang kamu pilih sendiri demi hadiah tetap ada. |
| `offer_week` | Penawaran minggu ini | Satu per minggu, baru setiap Senin. Isinya ditampilkan di game sebelum kamu membeli. |
| `offer_tier` | Paket promosi | Kamu mencapai tingkat baru! Isinya ditampilkan di game sebelum kamu membeli. |
| `offer_supply` | Paket perbekalan | Kalah beberapa kali? Isi perbekalan dan coba lagi. Isinya ditampilkan di game sebelum kamu membeli. |
| `offer_cards` | Paket kartu pasukan | Salah satu pasukanmu hampir naik level. Kartu yang kurang ada di sini. Isinya ditampilkan di game sebelum kamu membeli. |
| `pass_gold` | Tiket lanjutan | Hadiah kedua di setiap level dari 30 level. Hanya untuk musim ini. Tiket dan dana tersimpan di data gamemu: di perangkat ini dan di cloud platform, jika ada. |
| `pass_king` | Tiket agung | Hadiah kedua di setiap level dari 30 level. Langsung naik 10 level. Bingkai avatar. Hanya untuk musim ini. Tiket dan dana tersimpan di data gamemu: di perangkat ini dan di cloud platform, jika ada. |
| `pass_up` | Tingkatkan ke tiket agung | Langsung naik 10 level. Bingkai avatar. Hanya untuk musim ini. Tiket dan dana tersimpan di data gamemu: di perangkat ini dan di cloud platform, jika ada. |
| `fund_growth` | Dana pertumbuhan | Bayar sekali dan ambil permata saat komandanmu naik level. Level yang sudah dicapai ikut dihitung. Total 5500 permata. Tiket dan dana tersimpan di data gamemu: di perangkat ini dan di cloud platform, jika ada. |
| `fund_tier` | Dana peringkat | Bayar sekali dan ambil permata untuk tiap peringkat arena ini. Peringkat yang sudah dicapai ikut dihitung. Total 5500 permata. Tiket dan dana tersimpan di data gamemu: di perangkat ini dan di cloud platform, jika ada. |

#### Italiano（it）

| 编号 | 名称 | 说明 |
|---|---|---|
| `gems_1 … gems_6` | 100 gemme / 320 gemme / 550 gemme / 1200 gemme / 2600 gemme / 7000 gemme | Il primo acquisto di ogni pacchetto dà il doppio delle gemme. |
| `first_pack` | Pacchetto primo acquisto | Una carta truppa leggendaria, 300 gemme e una cornice speciale. Si compra una volta sola. |
| `month_card` | Carta mensile | 300 gemme subito. 100 gemme al giorno, per 30 giorni. Il carrello tiene 4 ore in più. La carta resta nel tuo salvataggio: su questo dispositivo e nel cloud della piattaforma, se c'è. |
| `no_ads` | Senza pubblicità | Niente pubblicità tra le battaglie. Un solo acquisto, per sempre. Restano le pubblicità che scegli tu per i premi extra. |
| `offer_week` | Offerta della settimana | Una a settimana, nuova ogni lunedì. Il gioco mostra il contenuto prima dell'acquisto. |
| `offer_tier` | Pacchetto promozione | Hai raggiunto un nuovo grado! Il gioco mostra il contenuto prima dell'acquisto. |
| `offer_supply` | Pacchetto rifornimenti | Qualche sconfitta di fila? Fai scorta e riprova. Il gioco mostra il contenuto prima dell'acquisto. |
| `offer_cards` | Pacchetto carte truppa | A una tua truppa manca poco per salire. Le carte sono qui. Il gioco mostra il contenuto prima dell'acquisto. |
| `pass_gold` | Pass avanzato | Un secondo premio a ognuno dei 30 livelli. Solo per questa stagione. Pass e fondi restano nel tuo salvataggio: su questo dispositivo e nel cloud della piattaforma, se c'è. |
| `pass_king` | Pass supremo | Un secondo premio a ognuno dei 30 livelli. Subito 10 livelli in più. Una cornice per l'avatar. Solo per questa stagione. Pass e fondi restano nel tuo salvataggio: su questo dispositivo e nel cloud della piattaforma, se c'è. |
| `pass_up` | Passa al pass supremo | Subito 10 livelli in più. Una cornice per l'avatar. Solo per questa stagione. Pass e fondi restano nel tuo salvataggio: su questo dispositivo e nel cloud della piattaforma, se c'è. |
| `fund_growth` | Fondo crescita | Paghi una volta e ritiri gemme quando il tuo comandante sale di livello. I livelli già raggiunti contano. 5500 gemme in tutto. Pass e fondi restano nel tuo salvataggio: su questo dispositivo e nel cloud della piattaforma, se c'è. |
| `fund_tier` | Fondo ranghi | Paghi una volta e ritiri gemme per ognuno di questi ranghi dell'arena. I ranghi già raggiunti contano. 5500 gemme in tutto. Pass e fondi restano nel tuo salvataggio: su questo dispositivo e nel cloud della piattaforma, se c'è. |

#### 日本語（ja）

| 编号 | 名称 | 说明 |
|---|---|---|
| `gems_1 … gems_6` | ジェム100個 / ジェム320個 / ジェム550個 / ジェム1200個 / ジェム2600個 / ジェム7000個 | 各パックの初回購入はジェム2倍。 |
| `first_pack` | 初回購入パック | レジェンド兵種カード1枚、ジェム300個、専用アイコン枠。購入は1回だけです。 |
| `month_card` | 月間カード | すぐにジェム300個。毎日ジェム100個を30日間。トロッコの積載が4時間分増える。カードはセーブデータに保存されます。この端末と、あればプラットフォームのクラウドです。 |
| `no_ads` | 広告なし | バトルの合間の広告がなくなる。一度買えばずっと有効。追加報酬のために自分で見る広告は残ります。 |
| `offer_week` | 今週のセール | 週に1つ、月曜日に更新。中身は購入前にゲーム内で確認できます。 |
| `offer_tier` | 昇格パック | 新しいランクに到達！中身は購入前にゲーム内で確認できます。 |
| `offer_supply` | 補給パック | 連敗しても大丈夫。補給してもう一度。中身は購入前にゲーム内で確認できます。 |
| `offer_cards` | 兵種カードパック | もう少しでレベルアップできる兵種がいます。足りないカードはこちら。中身は購入前にゲーム内で確認できます。 |
| `pass_gold` | 上級パス | 30レベルそれぞれで報酬がもう1つ。今シーズン限定。パスと基金はセーブデータに保存されます。この端末と、あればプラットフォームのクラウドです。 |
| `pass_king` | 最上級パス | 30レベルそれぞれで報酬がもう1つ。すぐに10レベルアップ。アバターフレーム。今シーズン限定。パスと基金はセーブデータに保存されます。この端末と、あればプラットフォームのクラウドです。 |
| `pass_up` | 最上級パスにアップグレード | すぐに10レベルアップ。アバターフレーム。今シーズン限定。パスと基金はセーブデータに保存されます。この端末と、あればプラットフォームのクラウドです。 |
| `fund_growth` | 成長基金 | 一度の購入で、指揮官のレベルに応じてジェムを受け取れます。到達済みのレベルも対象です。合計5500ジェム。パスと基金はセーブデータに保存されます。この端末と、あればプラットフォームのクラウドです。 |
| `fund_tier` | ランク基金 | 一度の購入で、アリーナの大ランクごとにジェムを受け取れます。到達済みのランクも対象です。合計5500ジェム。パスと基金はセーブデータに保存されます。この端末と、あればプラットフォームのクラウドです。 |

#### 한국어（ko）

| 编号 | 名称 | 说明 |
|---|---|---|
| `gems_1 … gems_6` | 보석 100개 / 보석 320개 / 보석 550개 / 보석 1200개 / 보석 2600개 / 보석 7000개 | 각 묶음의 첫 구매는 보석을 두 배로 드립니다. |
| `first_pack` | 첫 구매 패키지 | 전설 병종 카드 1장, 보석 300개, 전용 프로필 테두리. 한 번만 살 수 있습니다. |
| `month_card` | 월간 카드 | 즉시 보석 300개. 30일 동안 매일 보석 100개. 광차에 4시간 더 쌓임. 카드는 저장 데이터에 보관됩니다. 이 기기와, 있다면 플랫폼 클라우드에 저장됩니다. |
| `no_ads` | 광고 제거 | 전투 사이에 광고가 없습니다. 한 번 사면 계속 유지됩니다. 추가 보상을 위해 직접 보는 광고는 남습니다. |
| `offer_week` | 이번 주 특가 | 한 주에 하나, 월요일에 바뀝니다. 구매 전에 게임에서 내용물을 확인할 수 있습니다. |
| `offer_tier` | 승급 패키지 | 새로운 등급에 올랐습니다! 구매 전에 게임에서 내용물을 확인할 수 있습니다. |
| `offer_supply` | 보급 패키지 | 연달아 졌나요? 보급하고 다시 도전하세요. 구매 전에 게임에서 내용물을 확인할 수 있습니다. |
| `offer_cards` | 병종 카드 패키지 | 곧 레벨을 올릴 수 있는 병종이 있습니다. 모자란 카드가 여기 있어요. 구매 전에 게임에서 내용물을 확인할 수 있습니다. |
| `pass_gold` | 고급 패스 | 30개 레벨마다 보상 하나 더. 이번 시즌에만 적용. 패스와 기금은 저장 데이터에 보관됩니다. 이 기기와, 있다면 플랫폼 클라우드에 저장됩니다. |
| `pass_king` | 최고급 패스 | 30개 레벨마다 보상 하나 더. 즉시 10레벨 상승. 아바타 테두리. 이번 시즌에만 적용. 패스와 기금은 저장 데이터에 보관됩니다. 이 기기와, 있다면 플랫폼 클라우드에 저장됩니다. |
| `pass_up` | 최고급 패스로 업그레이드 | 즉시 10레벨 상승. 아바타 테두리. 이번 시즌에만 적용. 패스와 기금은 저장 데이터에 보관됩니다. 이 기기와, 있다면 플랫폼 클라우드에 저장됩니다. |
| `fund_growth` | 성장 기금 | 한 번 구매하면 지휘관 레벨이 오를 때마다 보석을 받습니다. 이미 도달한 레벨도 포함됩니다. 총 보석 5500개. 패스와 기금은 저장 데이터에 보관됩니다. 이 기기와, 있다면 플랫폼 클라우드에 저장됩니다. |
| `fund_tier` | 티어 기금 | 한 번 구매하면 아레나의 큰 티어마다 보석을 받습니다. 이미 도달한 티어도 포함됩니다. 총 보석 5500개. 패스와 기금은 저장 데이터에 보관됩니다. 이 기기와, 있다면 플랫폼 클라우드에 저장됩니다. |

#### Polski（pl）

| 编号 | 名称 | 说明 |
|---|---|---|
| `gems_1 … gems_6` | Klejnoty: 100 / Klejnoty: 320 / Klejnoty: 550 / Klejnoty: 1200 / Klejnoty: 2600 / Klejnoty: 7000 | Pierwszy zakup każdego pakietu daje dwa razy więcej klejnotów. |
| `first_pack` | Pakiet pierwszego zakupu | Karta legendarnej jednostki, klejnoty (300) i własna ramka. Można kupić tylko raz. |
| `month_card` | Karta miesięczna | Od razu klejnoty: 300. Codziennie klejnoty: 100, przez 30 dni. Wagonik mieści o 4 godz. więcej. Karta jest w twoim zapisie: na tym urządzeniu i w chmurze platformy, jeśli ją ma. |
| `no_ads` | Bez reklam | Koniec reklam między bitwami. Jeden zakup, na zawsze. Reklamy, które sam włączasz dla nagród, zostają. |
| `offer_week` | Oferta tygodnia | Jedna na tydzień, nowa w poniedziałek. Gra pokazuje zawartość przed zakupem. |
| `offer_tier` | Pakiet za awans | Nowa ranga zdobyta! Gra pokazuje zawartość przed zakupem. |
| `offer_supply` | Pakiet zaopatrzenia | Kilka porażek z rzędu? Uzupełnij zapasy i spróbuj znowu. Gra pokazuje zawartość przed zakupem. |
| `offer_cards` | Pakiet kart jednostki | Jednej z jednostek niewiele brakuje do poziomu. Karty są tutaj. Gra pokazuje zawartość przed zakupem. |
| `pass_gold` | Ulepszona przepustka | Druga nagroda na każdym z 30 poziomów. Tylko na ten sezon. Przepustki i fundusze są w twoim zapisie: na tym urządzeniu i w chmurze platformy, jeśli ją ma. |
| `pass_king` | Najwyższa przepustka | Druga nagroda na każdym z 30 poziomów. Od razu 10 poziomów więcej. Ramka awatara. Tylko na ten sezon. Przepustki i fundusze są w twoim zapisie: na tym urządzeniu i w chmurze platformy, jeśli ją ma. |
| `pass_up` | Ulepsz do najwyższej przepustki | Od razu 10 poziomów więcej. Ramka awatara. Tylko na ten sezon. Przepustki i fundusze są w twoim zapisie: na tym urządzeniu i w chmurze platformy, jeśli ją ma. |
| `fund_growth` | Fundusz rozwoju | Zapłać raz i odbieraj klejnoty za poziomy dowódcy. Osiągnięte już poziomy też się liczą. Razem klejnotów: 5500. Przepustki i fundusze są w twoim zapisie: na tym urządzeniu i w chmurze platformy, jeśli ją ma. |
| `fund_tier` | Fundusz rang | Zapłać raz i odbieraj klejnoty za każdą z tych rang areny. Osiągnięte już rangi też się liczą. Razem klejnotów: 5500. Przepustki i fundusze są w twoim zapisie: na tym urządzeniu i w chmurze platformy, jeśli ją ma. |

#### Português (BR)（pt）

| 编号 | 名称 | 说明 |
|---|---|---|
| `gems_1 … gems_6` | 100 gemas / 320 gemas / 550 gemas / 1200 gemas / 2600 gemas / 7000 gemas | A primeira compra de cada pacote dá o dobro de gemas. |
| `first_pack` | Pacote da primeira compra | Uma carta de tropa lendária, 300 gemas e uma moldura própria. Só pode ser comprado uma vez. |
| `month_card` | Cartão mensal | 300 gemas na hora. 100 gemas por dia, durante 30 dias. O vagonete leva mais 4 horas. O cartão fica no seu jogo salvo: neste aparelho e na nuvem da plataforma, se houver. |
| `no_ads` | Sem anúncios | Nada de anúncios entre batalhas. Compre uma vez e vale para sempre. Os anúncios que você escolhe ver por prêmios extras continuam. |
| `offer_week` | Oferta da semana | Uma por semana, nova na segunda-feira. O jogo mostra o conteúdo antes da compra. |
| `offer_tier` | Pacote de promoção | Você alcançou um novo ranque! O jogo mostra o conteúdo antes da compra. |
| `offer_supply` | Pacote de suprimentos | Várias derrotas seguidas? Reabasteça e tente de novo. O jogo mostra o conteúdo antes da compra. |
| `offer_cards` | Pacote de cartas de tropa | Falta pouco para uma de suas tropas subir de nível. As cartas estão aqui. O jogo mostra o conteúdo antes da compra. |
| `pass_gold` | Passe avançado | Um segundo prêmio em cada um dos 30 níveis. Só nesta temporada. Passes e fundos ficam no seu jogo salvo: neste aparelho e na nuvem da plataforma, se houver. |
| `pass_king` | Passe supremo | Um segundo prêmio em cada um dos 30 níveis. 10 níveis a mais na hora. Uma moldura de avatar. Só nesta temporada. Passes e fundos ficam no seu jogo salvo: neste aparelho e na nuvem da plataforma, se houver. |
| `pass_up` | Melhorar para o passe supremo | 10 níveis a mais na hora. Uma moldura de avatar. Só nesta temporada. Passes e fundos ficam no seu jogo salvo: neste aparelho e na nuvem da plataforma, se houver. |
| `fund_growth` | Fundo de crescimento | Pague uma vez e receba gemas conforme seu comandante sobe de nível. Níveis já alcançados contam. 5500 gemas no total. Passes e fundos ficam no seu jogo salvo: neste aparelho e na nuvem da plataforma, se houver. |
| `fund_tier` | Fundo de ranques | Pague uma vez e receba gemas por cada um destes ranques da arena. Ranques já alcançados contam. 5500 gemas no total. Passes e fundos ficam no seu jogo salvo: neste aparelho e na nuvem da plataforma, se houver. |

#### Русский（ru）

| 编号 | 名称 | 说明 |
|---|---|---|
| `gems_1 … gems_6` | Самоцветы: 100 / Самоцветы: 320 / Самоцветы: 550 / Самоцветы: 1200 / Самоцветы: 2600 / Самоцветы: 7000 | Первая покупка каждого набора даёт вдвое больше самоцветов. |
| `first_pack` | Набор первой покупки | Карта легендарного отряда, самоцветы (300) и особая рамка. Можно купить один раз. |
| `month_card` | Месячная карта | Сразу самоцветов: 300. Каждый день самоцветов: 100, всего 30 дн. Вагонетка вмещает ещё 4 ч. Карта хранится в вашем сохранении: на этом устройстве и в облаке платформы, если оно есть. |
| `no_ads` | Без рекламы | Никакой рекламы между боями. Покупается один раз и навсегда. Реклама, которую вы сами включаете ради наград, останется. |
| `offer_week` | Предложение недели | Одно в неделю, новое в понедельник. Содержимое видно в игре до покупки. |
| `offer_tier` | Набор за повышение | Вы достигли нового ранга! Содержимое видно в игре до покупки. |
| `offer_supply` | Набор снабжения | Несколько поражений подряд? Пополните запасы и вперёд. Содержимое видно в игре до покупки. |
| `offer_cards` | Набор карт отряда | Одному из отрядов немного не хватает до уровня. Недостающие карты здесь. Содержимое видно в игре до покупки. |
| `pass_gold` | Улучшенный пропуск | Вторая награда на каждом из 30 уровней. Только на этот сезон. Пропуска и фонды хранятся в вашем сохранении: на этом устройстве и в облаке платформы, если оно есть. |
| `pass_king` | Высший пропуск | Вторая награда на каждом из 30 уровней. Сразу +10 уровней. Рамка для аватара. Только на этот сезон. Пропуска и фонды хранятся в вашем сохранении: на этом устройстве и в облаке платформы, если оно есть. |
| `pass_up` | Улучшить до высшего пропуска | Сразу +10 уровней. Рамка для аватара. Только на этот сезон. Пропуска и фонды хранятся в вашем сохранении: на этом устройстве и в облаке платформы, если оно есть. |
| `fund_growth` | Фонд роста | Заплатите один раз и получайте самоцветы за уровни командира. Уже достигнутые уровни считаются. Всего самоцветов: 5500. Пропуска и фонды хранятся в вашем сохранении: на этом устройстве и в облаке платформы, если оно есть. |
| `fund_tier` | Фонд рангов | Заплатите один раз и получайте самоцветы за эти ранги арены. Уже достигнутые ранги считаются. Всего самоцветов: 5500. Пропуска и фонды хранятся в вашем сохранении: на этом устройстве и в облаке платформы, если оно есть. |

#### Türkçe（tr）

| 编号 | 名称 | 说明 |
|---|---|---|
| `gems_1 … gems_6` | 100 mücevher / 320 mücevher / 550 mücevher / 1200 mücevher / 2600 mücevher / 7000 mücevher | Her paketin ilk alımı iki kat mücevher verir. |
| `first_pack` | İlk alım paketi | Bir efsanevi birlik kartı, 300 mücevher ve özel bir çerçeve. Yalnızca bir kez alınabilir. |
| `month_card` | Aylık kart | Hemen 300 mücevher. 30 gün boyunca her gün 100 mücevher. Maden vagonu 4 saat fazla taşır. Kart kaydında tutulur: bu cihazda ve varsa platformun bulut kaydında. |
| `no_ads` | Reklamsız | Savaşlar arasında reklam yok. Bir kez alınır, hep geçerlidir. Ek ödül için kendin açtığın reklamlar kalır. |
| `offer_week` | Haftanın teklifi | Haftada bir, her pazartesi yenilenir. İçeriği satın almadan önce oyunda görürsün. |
| `offer_tier` | Terfi paketi | Yeni bir kademeye ulaştın! İçeriği satın almadan önce oyunda görürsün. |
| `offer_supply` | İkmal paketi | Üst üste birkaç yenilgi mi? Eksikleri tamamla, yeniden dene. İçeriği satın almadan önce oyunda görürsün. |
| `offer_cards` | Birlik kartı paketi | Bir birliğinin seviye atlamasına az kaldı. Eksik kartlar burada. İçeriği satın almadan önce oyunda görürsün. |
| `pass_gold` | Gelişmiş bilet | 30 seviyenin her birinde ikinci bir ödül. Yalnızca bu sezon için. Biletler ve fonlar kaydında tutulur: bu cihazda ve varsa platformun bulut kaydında. |
| `pass_king` | Yüce bilet | 30 seviyenin her birinde ikinci bir ödül. Hemen 10 seviye atla. Bir avatar çerçevesi. Yalnızca bu sezon için. Biletler ve fonlar kaydında tutulur: bu cihazda ve varsa platformun bulut kaydında. |
| `pass_up` | Yüce bilete yükselt | Hemen 10 seviye atla. Bir avatar çerçevesi. Yalnızca bu sezon için. Biletler ve fonlar kaydında tutulur: bu cihazda ve varsa platformun bulut kaydında. |
| `fund_growth` | Gelişim fonu | Bir kez öde, komutanın seviye atladıkça mücevher al. Ulaştığın seviyeler de sayılır. Toplam 5500 mücevher. Biletler ve fonlar kaydında tutulur: bu cihazda ve varsa platformun bulut kaydında. |
| `fund_tier` | Rütbe fonu | Bir kez öde, bu arena rütbelerinin her biri için mücevher al. Ulaştığın rütbeler de sayılır. Toplam 5500 mücevher. Biletler ve fonlar kaydında tutulur: bu cihazda ve varsa platformun bulut kaydında. |
