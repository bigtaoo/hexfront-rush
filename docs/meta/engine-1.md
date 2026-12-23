# engine-1 交付：出战配置通道，引擎 v43

分支 `claude/meta-engine-1-8b892d`，已 rebase 到 `meta` 的 `6452ab5`。未推送、未合并。

## 做了什么

- **字段**（`src/sim/setup.ts`）：`SideLoadout` = `unitHp[10]`、`unitAtk[10]`、`tower`、`guard`、`raze`、`relic`、`relicLv`，名字、单位和 `LoadoutSide` 一致，可以直接展开进 `ConfigInput.blue / red`。

  | 字段 | 标准 | 范围 |
  |---|---|---|
  | `unitHp`、`unitAtk`（每项，`UNIT_KEYS` 顺序） | 100 | 100–400 |
  | `tower`、`guard` | 100 | 100–400 |
  | `raze` | 100 | 100–200 |
  | `relic` | 0 | 0–999 |
  | `relicLv` | 0 | 0–100 |

  标准值**不写进配置**（和 `hold` 同一个办法），所以标准对局的配置和 v42 一个字段都不差。
- **两种入口**：`makeConfig` 夹到范围内，小数截断，列表长度不对或含非数字时整个取标准值；`parseConfig` 遇到这些一律拒绝，但缺字段合法。标着 v42 却带出战配置的回放也拒绝。
- **生效的地方**都走一个类 `SidePower`（`src/sim/sidePower.ts`，`Engine.power`）：出兵生命、近战 / 投射 / 溅射伤害、治疗量、瞭望塔、守卫的生命和伤害、对建筑伤害、AI 估威胁。
- **回放**：引擎 43 仍能放 v42 的录像（`rules.ts` 的 `OLDEST_PLAYED = 42`、`playable(v)`），更旧的照旧拒绝。所有放录像的地方用同一个判断：`replayBar.ts`、`watchMode.ts`、`recordList.ts`、`scripts/replay.ts`、`replayRun.ts`、`replayStats.ts`、`replayDesync.ts`；拒绝时的提示写明能放哪些版本。
- **联机**：双方和服务器都用 `onlineConfig(seed)`，只由种子生成；`match_start` 和房间记录里夹带的出战配置不读。上传的联机录像也不能带出战配置。
  建房和加入时发的 `ev` 没有放宽，仍须两边严格相同。
- **界面**：`src/view/**` 的血条本来就按 `maxhp` 画，没有改。

## D 编号草稿（请并入 DECISIONS.md）

**D370 出战配置进引擎，标准值不落盘。** 出战配置是单独的 `SideLoadout`，`SideConfig = SideSetup + SideLoadout`；没有直接加进 `SideSetup`，因为 `campaignUi.ts` 等处按 `keyof SideSetup` 列让分项，加进去会逼它们逐个处理。字段取标准值时不出现在配置和状态里，所以标准对局与 v42 逐 tick 相同，区别只有状态里的版本号。`relic`、`relicLv` 只占位：存、参与哈希，模拟不读。它们的范围是我定的，engine-2 可以收窄。

**D371 百分比伤害的取整：零头留到下一击。** 伤害数字小（投石兵一击 8），每一击都截断的话 +6% 等于没加。做法是把不足 1 的百分之几记在出手者身上（`part`），下一击加回去，长期伤害等于精确百分比，每一击仍是整数。生命只算一次，四舍五入。打建筑时的次序固定：出手者的百分比（带零头）→ 兵种对建筑倍率 × 攻城加成（照旧截断）→ `raze`（零头记在被打的建筑上，因为投射物落地时出手者可能已经死了）。

**D372 每个字段管什么。**
- 治疗量跟着治疗兵自己的 `unitAtk` 走，否则这个兵种升攻击没有用。
- `guard` 同时放大守卫的生命和伤害，回血速度不变。
- `tower` 只管伤害，不管塔的生命、射程和射速。
- `raze` 只管兵打建筑，不管塔和守卫。

**D373 AI 按实际强度估威胁。** 逼近城堡的一个兵，按 √(生命 × 攻击 × 对建筑) 折成标准兵的百分之几；标准兵正好是 100，所以标准对局里 AI 的决定不变。"大块头"之类的分类仍按表上的原值判断，不因升级改变。AI 选卡时各兵种的价值没有跟着配置变：对着一支升过级的部队，它会更早造塔，但不会换兵种。

**D374 引擎可以放旧版录像。** 以前版本不同就不放。v43 对没有出战配置的对局什么都没改，所以放行 v42，并用那一版的写法核对哈希（`Engine.hash(v)`）。下一次真正改玩法时，把 `OLDEST_PLAYED` 设成新版本即可。快照（`Engine.restore`）和联机仍要求版本完全相同。

## 测试

- 改引擎之前，先由 v42 自己打完九局（AI 对战 3、脚本玩家 3、战役参数 1、开局等待 1、联机 1），逐 tick 的状态哈希轨迹存成 `src/test/fixtures/v42.json`。`v42*.test.ts` 用 v43 重打，逐 tick 相同。这个夹具只能由 v42 生成，不要重出；生成脚本是一次性的，没有进仓库。
- `golden.json` 重出了：哈希全变，只因为版本号在状态里；玩法没变由上一条保证。
- 新增：每个字段只对该生效的一方和对象起作用（`sidePower.test.ts`）、夹取与拒绝、带配置的录像往返、联机与服务器强制标准值、联机发出的 `ev` 严格等于 `ENGINE_VERSION`。
- `watchMode.test.ts`：v42 自己录的三局（单人、战役、联机）从 `Recordings.watchJson` 进，放到结尾，结果、终局哈希和每个中途核对点都与录像一致；v41 被拒绝。列表、拖放、`?replay=` 和控制台都走这个入口。

## 结果

- `npm run check` 的各部分分开并行跑，全部通过：类型检查，173 个测试文件 1409 个测试，文件长度，类检查。
- **arena**：`npm run arena`（10×10，每格 18 局）在 v43 和 v42 上各跑一遍，输出逐字相同。各兵种平均胜率：

  | 民兵 | 投石 | 盾 | 弓 | 治疗 | 食人魔 | 法师 | 破城 | 巨像 | 飞龙 |
  |---|---|---|---|---|---|---|---|---|---|
  | 59 | 48 | 37 | 46 | 37 | 66 | 62 | 32 | 49 | 63 |

- 本机 `data/local-replays` 里有 4 份 v42 录像，都能放；但都很短（最长 122 tick），不含中途核对点，只对了终局哈希。
- 浏览器里看过两局：v42 引擎录的一局完整 AI 对局（4219 tick，14 个核对点全对），和一局蓝方带出战配置的 v43 对局。画面、血条正常，控制台没有报错。

## 要集成会话改的共享文档

- **ENGINE.md「Simulation」**，`setup.ts` 条目后加：
  > A side may also carry a loadout (`SideLoadout`, D370): hp and damage per troop, the towers', the guard's and the damage to buildings, whole percent of standard. Standard values are left out of the config, so a match without one is hashed as if loadouts did not exist. `SidePower` (`sidePower.ts`, `Engine.power`) is the only place that applies them, and holds the rounding (D371): a blow's hundredths are carried to the striker's next. `relic` and `relicLv` are kept and hashed, not read yet.
- **ENGINE.md 第 66 行**："(no for another `ENGINE_VERSION`)" → "(no for a version `playable()` in rules.ts does not name)"。
- **ENGINE.md 第 85 行**，末尾加：
  > A bump that changes how a match without a loadout plays also sets `OLDEST_PLAYED` to the new version; `v42*.test.ts` and its fixture then go.
- **ENGINE.md 第 142 行**："Replays from another version are counted apart, never played." → "Replays from a version `playable()` does not name are counted apart, never played; 43 plays 42's (D374)." 联机那半句不变。
- **ENGINE.md 第 176 行**："A replay of another `ENGINE_VERSION` is never played" → "A replay of a version `playable()` does not name is never played"。
- **STATUS.md 第 10 行**：`ENGINE_VERSION` 改 43，写明"出战配置通道（D370–D374）；没有出战配置时与 42 逐 tick 相同，战役标定继续有效；能放 42 的录像；线上仍是 42"。
- **STATUS.md 第 53 行**：最后一句改成"A replay from a version `playable()` does not name is skipped"。

## 交给别的会话

- **core**：引擎已接受 `Loadout.compile` 的结果，"进了 `EngineConfig`"的断言可以加了。注意标准值不会出现在配置里，要断言非标准值。
- **calib**：`scripts/lab/ladder.ts`、`levers.ts` 的类型是 `Partial<SideSetup>`，要量出战配置得换成 `Partial<SideConfig>`。
- **图鉴**：`src/app/codex.ts` 显示表上的标准数值，不含升级。
- **发布顺序**：旧服务器不认识这些字段，存带出战配置的录像时会丢掉它们，录像就对不上。`META_LEVEL` 升到 1 之前，先更新中继和收集服务器。

## 没做、没验证

- 没有"分享串"：代码里找不到这个功能，所以没有可改的地方。录像 JSON 已带新字段。
- 没有两台真实客户端连中继打一局；联机只由自动测试覆盖。
- 没有量不同出战配置下的胜率和对局时长，这属于 calib。
- 没有在 v43 上重跑战役标定；标准对局逐 tick 相同，按理不需要。
