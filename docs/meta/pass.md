# pass：战令、成长基金、段位基金、赛季页（第 3 期）

写给集成会话，以及第 5 期的 `skins`。`META_LEVEL` 低于 3 时什么都不出现。本地看：`?meta=3&pay=fake`。

## 1. 做了什么

- **战令** `pass`：30 级，每级 80 活跃度，只从总线 `activity` 涨。免费、进阶两轨并排，至尊多一段 31–40 级。平台不收付款时没有付费栏，当季皮肤改放在免费轨 30 级（D695）。打开时停在当前级，逐个领或一键全领。
- **三种商品**：进阶 `pass_gold`（$4.99）、至尊 `pass_king`（$9.99）、补差价 `pass_up`（$5.00）。放在第二个标签页，卡上写明里面有什么、买下马上能领几份、只在本赛季有效。
- **两个基金** `pass.fund`、`pass.rankfund`：一次付费，按指挥官等级或首次到达的段位领宝石。买之前到过的档位，买完就能领。
- **换季**：已到级数里没领的自动补发，再清空。新赛季第一次回主界面弹 `pass.season`，写上赛季的战令、级数和补发了什么。平时从战令右上角的倒计时进。
- **不能付款时**（`till.open` 为假）：只剩免费轨，没有第二个标签页。已经买到的仍然显示、仍然能领。

| 文件（`src/app/meta/pass/`） | 内容 |
|---|---|
| `pass.ts` | 系统：涨级、领取、换季、红点、`greets` |
| `PassBook.ts` | 读存档：几级、哪一格是什么状态、给什么 |
| `PassDeal.ts` | 三种商品，迟到和重复的购买怎么算 |
| `Funds.ts` | 两个基金 |
| `LastSeason.ts` | 上赛季的记录，放在存档的 `seen` 里，没有新字段 |
| `PassPage.ts`、`PassOffers.ts`、`PassBuy.ts`、`FundPage.ts`、`SeasonPage.ts` | 面板 |
| `lang/`、`pass.css` | 13 种语言，每种 41 条；样式前缀 `m-pass` |

数在 `src/app/meta/core/economy/pass.ts`（已填全）；基金的数读 `SHOP_ECONOMY.growth`、`.tier`，没有改。

总线：发 `passUp {lv}`、`passClaim {track, lv}`；收 `open`、`day`、`activity`、`purchase`。不收也不发 `season`，那是 `arena` 的。遥测没有新事件：购买由 Till 记 `purchase`，领取由钱包记 `reward_grant`（来源 `pass`、`fund`）。

## 2. 要集成会话改的

**代码一处**：`src/app/meta/home/BattlePage.ts` 的 `RIGHT` 加一项：

```ts
{ sys: 'pass', panel: 'pass', icon: () => 'in_pass', label: () => M('ui.sys.pass') },
```

`HomeBars.ts` 的 `ON_PAGE.battle` 已经有 `pass`，红点不用改。

**文档**：

- `DECISIONS.md`：并入第 4 节。
- `STATUS.md` 的 Documents 表加一行：
  > | [docs/meta/pass.md](docs/meta/pass.md) | The season pass, the two funds and the season's page: levels, tracks, what each purchase opens, the turn of the season. | current |
- `GAMEPLAY.md`：第 5 节，等 `META_LEVEL` 升到 3 再加。

**商品表**：上面三种加 `fund_growth`、`fund_tier`，价格以 `pay` 会话的表为准。我没有碰 Playgama 后台。

## 3. 入口清单

| 入口 | 放哪儿 | 什么时候显示 | 图标 | 红点 | 倒计时 |
|---|---|---|---|---|---|
| 战令 → `pass` | 战斗页右侧，`tasks` 旁边 | `gate.open('pass')`（指挥官 7 级） | `in_pass` | `hub.dots('pass')`，已包含两个基金 | `clock.left('season')`，可不放 |
| 成长基金 → `pass.fund` | 可选，商店页的横幅卡 | `PassOffers.funds(hub)` 里有 `growth` | `in_fund` | `registry.get('pass').funds.waits('growth').length > 0` | 无 |
| 段位基金 → `pass.rankfund` | 可选，商店页或竞技场 | 同上，有 `tier`（要 `gate.open('arena')`） | `in_rankfund` | 同上，`'tier'` | 无 |
| 赛季页 → `pass.season` | 可选，竞技场页的赛季倒计时 | `gate.open('pass')` | `in_season` | 无 | `clock.left('season')` |

战令面板自己已经能走到后三个，所以只有第一行必须放。商店页想直接打开战令的购买页，用 `open('pass', 'offers')`，条件加上 `till.open`。

## 4. D 条目草稿

### D465 直升的 10 级不会浪费（2026-12-22）

至尊战令立刻加 10 级。玩家月底本来就能到 30 级的话，这 10 级等于没给。所以至尊的上限是 40 级，31–40 级是它自己的一段奖励，每级给的东西和免费轨 1–10 级相同。免费和进阶到 30 级封顶，多出来的活跃度不保留，因此任何时候买至尊，都完整多出 10 级。

### D466 30 级的皮肤先换成 300 宝石（2026-12-22）

皮肤系统是第 5 期的，现在给一个皮肤，玩家看不到也穿不上。进阶轨 30 级照实显示并发放 300 宝石，界面上不提皮肤。表里仍写着 `skin`，换算在 `PassBook.real` 一处；`skins` 会话接手时在那里换成当季皮肤。

### D467 至尊头像框买到就戴上（2026-12-22）（“没有选择界面”已由 D547 取代）

头像框（D538 起是 7 号）没有选择界面，不戴上玩家就看不到，所以买到时直接戴上，指挥官面板里能看见。下个赛季再买至尊时已经有这个框，改给 200 宝石，卡片在付款前就写 200 宝石。

### D468 花了的钱总会换到东西（2026-12-22）

付款可能在按下按钮很久之后才到账，那时可能已经换季，或者已经买了别的战令。每种商品按到账那一刻的存档算：能开的档位就开；没有可开的，给商店里同价宝石包的宝石。补差价落到还没有进阶的新赛季，算进阶。已有进阶又收到至尊，开至尊，另给进阶那份钱的宝石。

### D469 换季先补发再清空，时钟走错能还原（2026-12-22）

换季是懒的：谁先读战令，谁触发。补发和清空写在同一次存档里，不会只做一半。上赛季的级数和档位留在 `seen` 里，设备时钟误跳到下个月又调回来时，买过的战令能恢复；补发过的格子算已领，不会领第二次。没解锁战令的玩家和第一次打开的玩家不弹赛季页。

### D470 基金认的是到过，不是现在（2026-12-22）

段位基金看历史最高段位 `arena.best`，换季降段不会收回资格。成长基金看指挥官等级。每档一次，领完后入口消失。段位基金在竞技场解锁之后才出现，之前卖它，玩家不知道自己在买什么。

### D471 付费内容只在第二个标签页（2026-12-22）

第一个标签页是免费玩家每天要用的：看进度、领奖，进阶轨带锁并排给人看，没有购买按钮。第二个标签页才有价格。「买下就能领几份」只数这次购买新开出来的，不把免费轨上还没领的算进去。这一页写明购买只记在本机存档和平台的云存档里。宿主没给 `pass_gold` 价格、玩家也没买过时，没有第二个标签页，路线上也没有付费栏（D644）。

## 5. `GAMEPLAY.md` 要加的

> - **Season pass** (`src/app/meta/pass`, D465–D471): from commander level 7. A season is a calendar month. The activity won from tasks raises the pass, 80 to a level, 30 levels. Everyone takes the free side; the advanced pass adds a second reward at each level, also for the levels already reached; the supreme pass adds ten levels at once, levels 31–40 and an avatar frame. What was reached and not taken is given when the month ends, and the season's page says so at the next return to the home.
> - **Funds** (D470): the growth fund pays gems by commander level, the tier fund by the arena tiers ever reached. Bought once; steps already reached can be taken at once.
> - Where the host takes no payments, only the free side is there.

## 6. 验证过的

- 测试：自己目录 39 个，整套 2265 个全过；类型、文件长度、一文件一类通过；`npm run econ -- tables` 显示战令用的是游戏自己的表；`vite build` 通过。
- 真游戏，手机大小的窗口，`?meta=3&pay=fake`，老存档，从头走到尾，页面没有报错：
  - 活跃度 440 → 5 级 → 单领一格 → 全部领取；
  - 购买被拒绝：提示「没有完成购买」，什么都没变；
  - 购买卡住（平台不确认）：进阶照样开通，再恢复一次不会重复给，平台放行后清掉；
  - 补差价升至尊：5 级变 15 级，头像框戴上；活跃度灌满停在 40 级；
  - 两个基金：买完，已到的档位可以领；
  - 时钟拨后 32 天：60 份没领的全部补发，战令清空，赛季页弹出一次，再回主界面不再弹；
  - 刷新后时钟回到原来的月份：至尊战令恢复，补发过的都算已领。
- 空存档（`?meta=3`）：没有红点、没有弹窗，未解锁时活跃度不计。`?meta=2` 和不带 `meta`：看不到任何东西。不带 `pay=fake`：只有免费轨，没有购买按钮。
- 排版：13 种语言 × 两个方向 × 12 个状态 = 312 个画面。报出 26 条，是同一处：进阶轨的表头固定在顶上，滚动的格子从它下面过去（30 级的「300」）。表头不透明，看截图没有问题。中文、德文的截图看过，俄文看了几张。

## 7. 没做、没验证的

- **真实付款没有验证**，只用了假支付。平台上的价格文字、退款、换设备后的恢复都没试过。
- 活跃度是在控制台里发的，`tasks` 还没合并；`arena` 也没合并，段位是写进存档的。两边合并后要各走一遍。
- 没在真手机上看过。除中文、德文外，文案没有母语者看过。
- 30 级的皮肤等第 5 期（D466）。

## 8. 顺手看到的，不归我改

- `SHOP_ECONOMY.first` 的首充礼包写 `g('frame', 1)`，没有编号，钱包会丢掉它，玩家收不到头像框。归 `shop`。
- 头像框的编号已统一（D538）：0 是默认框，图从 `rw_frame_1` 起，名字和编号都在 `core/frames.ts`。
- 头像框 0.12.1 起能在指挥官页选（D547）；到手时戴不戴由 `core/frames.ts` 的 `wornAfter` 决定。
- 段位名只有一份，在 `arena/tierFace.ts`，战令引用它（D553）。
- `HexfrontMeta` 没有发活跃度的命令。加一个 `activity(n)` 会方便测试。
