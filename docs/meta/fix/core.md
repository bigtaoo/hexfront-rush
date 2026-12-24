# fix-core 交付

分支 `claude/fix-core-6569e1`，从 `fix` 9242c251 拉。

## 1. 给别人用的导出（先提交，照着写）

```ts
// src/app/meta/core/wallet.ts
class Wallet {
  /** 背包还能放几件装备，0 到 GEAR_MAX（200）。只数合法的装备项；为 0 时下一件变成锻造石。 */
  gearRoom(): number;
}

// src/app/meta/core/tierTable.ts
/** 每个大段位有几个小段；王者没有小段。 */
export const SMALL_TIERS = 3;
```

用法：`hub.wallet.gearRoom()`；`import { SMALL_TIERS } from '../core/tierTable'`。

## 2. 改了什么

| 条目 | 改动 | 先红后绿的测试 |
|---|---|---|
| 满包折算 | `wallet.ts` 的 `gear()`：装不下的装备给 `GEAR_ECONOMY.salvage[品质]` 个锻造石（2 / 5 / 14 / 50），和刚掉的这件拿去分解一样多，不再一律 5。计数只数合法的装备项；包里有非法项、位置不够时先清掉非法项，不然存档只留前 200 条，新掉的会被截掉 | `wallet.test.ts`：四个品质逐个和 `GearSalvage.value` 对；`gearRoom` 只数合法项 |
| 存档值夹边界 | `fields.ts` 的 `int`：整数超过上限取上限（`unitLv` 16 → 15）。低于下限、小数、非数字仍是默认值 | `fields.test.ts`：`int` 单测，加整份 `META_STATE` 的清洗 |
| 时间戳、`bits` 不夹 | 见第 3 节。`bits` 多一个可选参数：`bits(3)` 是 3 个是非位，不写还是 30 个 | `fields.test.ts` 各一条。时间戳那条是守住现状的，改前就是绿的 |
| 时钟回拨 | `fields.ts` 里装着别的字段的几种（`shape`、`row`、`list`、`table`）回拨时改原对象，不再返回新的；`metaClock.ts` 去掉 `Object.assign`。先取 `meta.tasks` 再读日期、最后写进去的代码，现在写的还是存档里那份 | `metaClock.test.ts`：先拿对象（含数组里的、表里的），再读回拨 40 天的钟，再写，存档里看得到 |
| 神器 id | `wallet.ts` 的 `take`：只收 1 到 `RELICS_ECONOMY.n`（5），别的丢掉，不进存档也不折碎片 | `wallet.test.ts` |
| `SMALL_TIERS`、`gearRoom()` | 见第 1 节 | `tierTable.test.ts`、`wallet.test.ts` |

一次给多件、又装不下全部时，全部变成锻造石，和以前一样（奖励条只显示一样东西）。现在的掉落每次只给一件，遇不到。

## 3. 哪些字段越界夹到上限，哪些不夹

**夹**（上限只表示"很多"）：`unitLv`、`build`、`arena.rank/peak/best`、`arena.owed/told`（高于 15 → 15，低于 −1 → −1）、`exped.step`、`exped.castle`（高于 1000 → 1000，低于 0 → 默认 100）、`pass.tier`、`talent`、`talentDay.at`。

**不夹**（上限有别的意思，越界一律当"没有"）：

- **时间戳**（`msStamp`、`dayStamp`、`weekStamp`、`seasonStamp`、`untilDay`、`untilMs`）：夹到上限的 `untilDay` 是一张几万年的月卡，夹到上限的"上次领取日"是一个还没到的日子。
- **`bits`**：最大的数是"全部为是"，等于宝箱全开过、基金全买过。
- **`ids`**：编号没有"最接近的一个"，坏的丢掉。
- **`int(0, 7)` 的五处其实也是是非位**：`paid.normal/hard/elite`、`ascend`、`elite.goals`。它们写成了 `int`，**集成会话不改的话，越界值会从"都没有"变成"三项全有"**（奖励全领过、突破全开）。见第 4 节第 1 条。

## 4. 要别人接的

**集成会话**

1. `metaState.ts:77`、`:171`、`:172`：五处 `int(0, 7)` 改成 `bits(3)`（`bits` 已经在引入里）。正常值 0–7 不受影响，存档不用迁移。
2. `metaState.test.ts:50`：`(i === 1 ? 99 : v)` 改成 `(i === 1 ? 'x' : v)`。这条测试拿 99 级当坏值，现在 99 会夹到 15。**本分支上它是红的**，因为文件不归我，没有动。
3. `idle/idle.ts:49` 也有一份 `SMALL_TIERS = 3`，方案里没有会话管它，改成从 `core/tierTable` 引入。
4. `CITY_STAGE` 的重复定义没有动（方案里归集成）。
5. `GEAR_FULL_FORGE` 在 `fix-growth` 合进来之后删掉：`economy/gear.ts:8-10`，以及 `docs/meta/core.md:510` 和 `scripts/lab/econTables5.ts:7` 注释里提到的那处。
6. 文档：
   - `docs/meta/core.md:177` "装备背包满 200 → 每件 5 锻造石" → "→ 按品质折成锻造石（2 / 5 / 14 / 50，等于分解值）"。
   - `docs/meta/core.md:314` "越界或类型不对的取默认值，不影响别的字段" → "类型不对的取默认值；等级、段位这类超过上限的取上限；时间戳和是非位越界当作没有。都不影响别的字段"。
   - `docs/meta/core.md:200` 可补一句："降的时候改的是原对象，先取出来的 `meta.tasks` 之后照样能写。"
   - `GAMEPLAY.md:154` "beyond that a drop becomes 5 stones" → "beyond that a drop becomes the stones it would be taken apart for (2, 5, 14 or 50 by grade)"。

**`fix-growth`**

1. `gear/GearPanel.ts:4`、`:68` 不再用 `GEAR_FULL_FORGE`。
2. `gear.full` 的 13 种语言现在写"变成 {n} 个"，要改成按品质给、和分解一样多（2–50），`gear/panels.test.ts:121` 的 `{ n: 5 }` 跟着改。**合并前这句红字写的 5 是错的。**
3. `GearBag.used` 数的是 `items.length`，改用 `GEAR_MAX - hub.wallet.gearRoom()`，`full` 和 `near` 从它推，面板和钱包才不会各说各的。
4. `docs/meta/gear.md:14`、`:150` 的"5 锻造石"。

**`fix-rewards`**：`rewards/MatchPay.ts:14` 的 `SMALL_TIERS` 改成从 `core/tierTable` 引入。

## 5. D 条目草稿

D567、D568 这里没用上，由集成会话用掉，见 `integration.md`。

### D564 背包满了，掉的装备按品质折锻造石（2026-12-23）

**问题。** 背包满 200 件时，掉什么都变成 5 个锻造石。传说装备分解值 50，等于白丢 45；普通装备分解只有 2，反而是满着包更划算。

**改法。** 给的数就是这件的分解值：2 / 5 / 14 / 50。数只写在一处（`GEAR_ECONOMY.salvage`），以后调分解值，满包跟着变。"还剩几格"由钱包回答（`Wallet.gearRoom()`），只数合法的装备项，坏存档里的空项不占格子。

改写 D514 里"变成 5 锻造石"那句。

### D565 存档里超过上限的等级取上限，时间和是非位不取（2026-12-23）

**问题。** 读存档时越界一律回默认值，一个 16 级的兵会变回 1 级。以后上限调低，或者玩家从新版本退回旧版本，练出来的等级就没了。

**改法。** 等级、段位、进度这类数，超过上限取上限。低于下限、小数、不是数字的，看不出原意，仍取默认值。

**不能一刀切。** 时间戳夹到上限会变成几万年的月卡；是非位夹到上限等于全部领过、全部买过。这两种越界都当作没有。

### D566 钟回拨时改原来的对象，不换新的（2026-12-23）

**问题。** 钟回拨超过两天时，存档各部分整体换成新对象。代码如果先取了 `meta.tasks`，再读今天是几号，之后写进去的就是一份已经丢掉的旧对象：奖励给了，"领过"没记上，可以再领一次。

**改法。** 回拨直接改原对象里的时间戳，对象还是那一个。这样不用要求每个系统都"先读日期、后取对象"。D354 的规则（两天内停住，更久整体降）不变。

## 6. 检查

- `npx tsc --noEmit`、`check:filelength`、`check:classes`：过。
- `npm test`：3066 条过 3065 条，红的只有第 4 节集成第 2 条那条。所以**本分支单独跑 `npm run check` 不是全绿**，要等那一个字改掉。
- 集成第 1、2 条的改法用临时副本试过：`metaState.test.ts` 全过，类型检查过。副本已删。
- 没做、没验证：没有在浏览器里看过；没有跑 `npm run econ`（满包折算的数变了，经济模拟里有没有满包的情况没查）。引擎没动，仍是 44。
