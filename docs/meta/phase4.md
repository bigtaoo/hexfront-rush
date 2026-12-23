# 批 4 三个会话的共用简报

给 `gear`（装备）、`mounts`（坐骑）、`skins`（带属性的皮肤和藏品），第 5 期，0.12.0。每个会话自己的任务在开场消息里，这里是都一样的部分和互相之间的约定。集成会话是 `local_442b7a23-ec6e-487d-819b-2142fe6d03fa`，契约问题用 SendMessage 发给它。

`meta` 现在 `META_LEVEL = 4`（0.11.0，D542，未推送未发布），引擎 44。批 3 的 `engine-2`、`relics`、`talent`、`ascend`、`elite` 都已合进来，各自的说明在 `docs/meta/<id>.md`。

## 1. 先读

1. `META-PLAN.md` 第 5.7 节（只定了位置和循环，数值由你们定）、第 3、6、7、8、9 节。`META-DEV-PLAN.md` 第 3、8、9、10 节。
2. **`docs/meta/phase2.md` 第 2 节里“其他一律只读”那段、第 3 节（规矩）、第 5 节（做完的标准）、第 6 节里除端口以外的部分、第 7 节（交付）**：全部照用，这里不重抄。把里面的期数换成第 5 期，本地看效果用 `?meta=5`（付费加 `&pay=fake`）。`META_LEVEL` 低于 5 时，玩家看到的和现在一样，一处不变。
3. `docs/meta/core.md` 第 2–5、7、9–13 节，`docs/meta/kit.md` 第 1–6、8 节，`docs/meta/home.md` 里给别的系统的接口。
4. `docs/meta/calib.md` 第 1、4、5、6、10 节：每个字段值多少、验收线、对第 5 期的提醒。
5. `docs/meta/econ.md` 4.13、5.1 节和 `scripts/lab/econTables5.ts`：粗表，只够算节奏。填表时 `core/economy/<id>.ts` 的导出名是 `GEAR_ECONOMY`、`MOUNTS_ECONOMY`、`SKINS_ECONOMY`，粗表里有的字段名照抄，缺的自己加；整张表一次填完。econ 模拟读哪些字段看 `scripts/lab/` 里对应的步骤，表的形状变了就把模拟里自己那一段一起改对。
6. 图和用法：`docs/meta/art-2.md`；图标名在 `src/app/meta/ui/iconList.ts`，第 5 期的都画好了。
7. 照着做的样子：`units`（升级面板）、`city`（几张卡和效果预览）、`exped`（计数和掉落）、`shop`（兑换）。

自己系统的空类在 `src/app/meta/<id>/<id>.ts`，已登记。存档字段都有了（`metaState.ts` 的 `gear`、`mounts`、`skins`、`pieces`、`forge`、`eggs`），**不加新字段**；不够用就问。总线事件也已列全（`gearWorn`、`forged`、`rerolled`、`salvaged`、`mountMerged`、`hatched`、`skinUp`、`setDone`）。面板名在 `panelList.ts`：`gear`、`gear.forge`、`gear.reroll`、`mounts`、`mounts.eggs`、`skins`、`skins.page`、`skins.sets`。解锁：皮肤 10 级、装备 15 级、坐骑 18 级。

## 2. 文件归属

自己的：`src/app/meta/<id>/**`、`src/app/meta/core/economy/<id>.ts`、`scripts/lab/` 里模拟自己那个系统的部分，加上：

| 会话 | 另外归它 |
|---|---|
| `mounts` | `src/app/meta/core/economy/pass.ts` 里“战令给蛋”的那几格 |
| `skins` | `src/app/meta/pass/PassBook.ts` 的 `real`（30 级皮肤，D466）；`src/view/art.ts` 的 `buildingTex('base', …)` 和新文件 `src/view/castle*.ts`；`src/app/meta/core/economy/arena.ts` 里段位奖励给皮肤的那几格；`src/assets/castles/` 只读 |

其他一律只读。要改别人的文件：写清楚发给集成会话，先按“会改”往下做，不停下来等。

## 3. 约定

**编号**（存进存档后不能改含义）

- 装备：`id = 部位 + 6 × 品质`，用 `core/reward.ts` 的 `gearId`、`gearSlot`、`gearGrade`。部位 0–5 是头盔、护甲、手套、靴子、武器、戒指，品质 0–3 是普通到传说。奖励格的图按部位、边框按品质，已经接好。`worn` 里存 `uid`，0 是空。
- 皮肤：0–5 城堡（秋叶、冰雪、丰收、巨龙、废墟、王家），6–9 旗帜（橡树、狼、太阳、王冠），和 `rw_skin_*` 一致。`skins.castle`、`skins.flag` 默认是 0，而 0 号是秋叶，所以这两个字段存“编号 + 1”，0 是默认城堡 / 没有旗帜。
- 藏品：0–11，每三件一组（石匠、厨房、马厩、礼拜堂），和 `rw_piece_*` 一致。粗表写了 6 组，图只有 4 组，按 4 组做。
- 坐骑：0–7，和 `mount_*` 一致。格子里的打包办法由 `mounts` 定，0 是空。

**掉落**

- 自己订阅总线发，不改 `arena`、`exped`、`rewards`：装备听 `match`（看 `mode`），蛋听 `expedStep` 或 `expedClear`，藏品听 `match` 等。
- `grant` 的来源名：`gear_drop`、`egg_drop`、`piece_drop`。这三个会自动出现在结算奖励条里（`rewards.ts` 的 `SHOWN` 已加）。
- 别的来源名：`gear_salvage`、`gear_forge`（退料）、`mount_hatch`、`skin_trade`、`set_done`。
- 系统没解锁时不掉，也不攒；掉落的随机走 `Prng(seedOf(salt, 用途, 计数))`，计数要存在已有字段里（比如 `gear.next`、`mounts.n`、`stats`）。

**战力**

- 四样都是“全队加成”：走 `contribute`，用 `d.all`、`d.unit`、`d.more`、`d.gold` 等现有方法，百分比相加不相乘。**不动引擎、不要新字段。**
- 每项加成的胜率用现有对局工具量（`scripts/lab/calib`），总的验收线不变：战力 +5% 胜率最多 +8 点，+20% 最多 +25 点；D543 之后实测 +5% 是 +7.2 点、+20% 是 +23.8 点，只剩约 1 点余量。
- calib 量过：城堡生命、守卫、攻城对胜负几乎没有作用。装备词条、套装可以给它们，但主要收益要落在看得见、真有用的地方，写明量到多少。
- **开局金币和兵营要用 `d.gold`、`d.barracks` 给**：`LoadoutDraft.side()` 会按它们自动给 `lead`，不然落后补偿会把好处还给对手（D543）。给完在 `scripts/lab/calib` 的 `gifts` 套件里加一组量一下。
- **第 90 天的段位目标是钻石**。第 4 期填实之后模拟已经到王者，偏快；集成会话会在第 5 期合完后统一调，你们别再加快。三个系统的加成合起来，满配大约不超过粗表的量；自己的 `npm run econ` 要对得上 META-PLAN 7.2。
- 界面上“换上 / 升级后战力变多少”一律用 `hub.trial`。

**外观不影响公平**：皮肤只换表现层的贴图，不进出战配置的外观字段，不影响回放和联机的确定性。对手穿什么由表现层自己从种子推，或者就不穿，由 `skins` 定。

**付费**：不加新商品（商品表 D535 已定，后台还没填）。皮肤、蛋、锻造石要花钱的地方只用宝石。

**现有靠星星和精通解锁的棋盘、旗帜、称号保持原样**，不加属性，不改成花钱；新的“旗帜”和旧的旗帜在界面上要分得清。

**入口**由集成会话放，交付说明里写清放哪儿、什么条件显示、图标、红点。打算：兵种页或王城页放装备和坐骑，指挥官或商店页放皮肤，由你们建议。

## 4. 端口和电脑

`gear` 5261、`mounts` 5262、`skins` 5263，写在自己 worktree 的 `.claude/launch.json`，不提交。5207、5241–5246、5251–5256 有人在用。

同时有四个会话用这台电脑。整套测试加 `--maxWorkers=4`，平时只跑自己目录的，交付前跑一次全套。对局量测最多开 4 个进程。

## 5. D 号

`gear` D510–514，`mounts` D515–519，`skins` D520–529。
