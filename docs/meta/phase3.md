# 批 3 六个会话的共用简报

给 `engine-2`、`relics`、`talent`、`ascend`、`elite`、`art-2`（第 4 期，0.11.0；`art-2` 还包第 5 期的图）。每个会话自己的任务在开场消息里，这里是都一样的部分和互相之间的约定。集成会话是 `local_442b7a23-ec6e-487d-819b-2142fe6d03fa`，契约问题用 SendMessage 发给它。

批 2 六个会话（`arena`、`exped`、`tasks`、`pay`、`shop`、`pass`）还在做，陆续合进 `meta`。

## 1. 先读

1. `META-PLAN.md` 第 5.4–5.6 节、第 3、6、7、8 节。`META-DEV-PLAN.md` 第 3、8、9、10 节。
2. **`docs/meta/phase2.md` 第 3 节（规矩）、第 5 节（做完的标准）、第 6 节里除端口以外的部分、第 7 节（交付）**：全部照用，这里不重抄。把里面的“第 2 期 / 第 3 期”换成第 4 期，`?meta=4`。
3. `docs/meta/core.md` 第 2–5、7、9–13 节，`docs/meta/kit.md` 第 1–6、8 节，`docs/meta/home.md` 里给别的系统的接口。
4. `docs/meta/calib.md` 第 1、4、5、6、10 节：每个字段值多少、验收线、对第 4 期的提醒。
5. `docs/meta/econ.md` 4.12 节和 `scripts/lab/econTables4.ts`：建议数值。搬进 `core/economy/<id>.ts` 时**导出名和字段名照抄**（`RELICS_ECONOMY`、`TALENT_ECONOMY`、`ASCEND_ECONOMY`、`ELITE_ECONOMY`），整张表一次填完，填一半 `econGuard.test.ts` 会红。数可以改，改完跑 `npm run econ -- tables`，原因写进交付说明。
6. 照着做的样子：`units`（升级面板）、`city`（四张卡和效果预览）、`recruit`（池子）、`commander`（等级之路、对手）。

自己系统的空类已经在 `src/app/meta/<id>/<id>.ts`，登记好了。存档字段也都有了（`metaState.ts`：`relicPull`、`relics {lv, worn[2]}`、`shards`、`talent[30]`、`ascend[10]` 按位 1/2/4、`breakcards[10]`、`elite {goals, best}`、`paid.elite`），**不加新字段**；不够用就问。总线事件也已列全（`relicUp`、`relicWorn`、`talentUp`、`talentReset`、`ascended`、`eliteClear`、`pull`）。

## 2. 文件归属

自己的：`src/app/meta/<id>/**`、`src/app/meta/core/economy/<id>.ts`，加上：

| 会话 | 另外归它 |
|---|---|
| `engine-2` | `src/sim/**`、`golden.json`、`ENGINE_VERSION`、`scripts/` 里的对局量测工具；`src/app/meta/core/loadoutSide.ts`、`loadoutDraft.ts`、`core/economy/power.ts`、`core/power.ts` 和它们的测试（只为接新字段和写入量到的权重） |
| `elite` | `src/app/campaign.ts`、`src/app/campaignUi.ts` 和测试、`campaigntune` 工具 |
| `ascend` | `src/app/meta/units/UnitPanel.ts` 和 `units/lang/**`（只加突破那一块） |
| `art-2` | `art/**`、`public/ui/**`、`tools/art3d/**`、`pack.py`、`STYLE.md` |

其他一律只读，名单和要改别人文件时的办法见 `phase2.md` 第 2 节（写清楚发给集成会话，先按“会改”往下做，不停下来等）。

## 3. 互相之间的约定

**引擎字段（`engine-2` → `ascend`、`relics`）**

- `engine-2` 开工第一件事：写 `docs/meta/engine-2.md` 的字段清单（名字、范围、标准值、含义、不合法时怎样），单独提交，然后把清单全文用 SendMessage 发给 `ascend`、`relics` 和集成会话。两边照清单写，不等合并。清单发出后只加不改；非改不可就再发一次。
- 新字段走 `SIDE_LATER` 的办法：标准值不写进配置，旧配置、旧录像照样有效。
- **上一版的录像和联机**：字段全取标准值时逐 tick 与 v43 相同。版本号升到 44，`OLDEST_PLAYED` 保持 42。
- 出战配置草稿上的方法由 `engine-2` 加：`d.trait(兵种序号, 档, 开/关)` 之类，确切签名写进清单。

**神器五件**（编号从 1 起，和图标 `rw_relic_1…5` 一致）

| 编号 | 神器 | 效果 | 谁来生效 |
|---|---|---|---|
| 1 | 战旗 | 开局送一队 3 个普通兵 | 引擎读 `relic === 1`（盲盒小队的机制） |
| 2 | 金杯 | 开局金币 +40 | `relics` 走 `contribute` → `d.gold` |
| 3 | 守护石 | 守卫 ×1.5 | `d.more('guard', …)` |
| 4 | 攻城锤 | 对建筑伤害 +15% | `d.more('raze', …)` |
| 5 | 号角 | 开局自带兵营升一档 | `d.barracks`，与王城给的先合起来再升档，不受系统先后次序影响 |

- 出战的那件，编号和等级始终写进 `relic`、`relicLv`；引擎只对 1 号有反应，其余四件在引擎里**什么都不做**，否则会生效两次。
- calib 量到：开局金币、守卫、攻城、自带兵营对胜负几乎没有作用，自带普通兵营还略微有害。效果要让玩家看得见，也要真有用：`relics` 定每级效果前先量，没用的加大数值或换成有用的效果，写明量到多少。换效果如果要引擎出力，和 `engine-2` 商量。
- 首发只开第 1 个出战格；第 2 格留着字段，不显示。

**突破特性（`engine-2` 写模拟，`ascend` 写养成）**

- 十个兵种，每个兵种一个特性，三次突破依次加强；**只上量过的**。一次做不完十个，就先做量得过的那几个，其余的突破只给类别那一类的数值，面板上不写“敬请期待”。做哪几个、各档数值由 `engine-2` 定，写进清单。
- 特性的权重由 `engine-2` 量，写进 `power.ts`。总的验收线不变：战力 +5% 胜率最多 +8 点，+20% 最多 +25 点。`calib` 说 +20% 只剩约 2 点余量。
- 类别加成归 `ascend`，走 `contribute`，和其他百分比相加。

**天赋**：calib 说每个节点至少 +3% 才看得见，防守线的城堡、守卫几乎不影响胜负。30 个节点的内容由 `talent` 定，经济线里局外的部分走 `perks()`。洗点随时、免费。能洗点，所以三条线要各有各的用处：每条线点满后各打一批对局，战力公式和实际胜率不能差出验收线。

**精英战役**

- 解锁看 `gate`（过第二章）；同一关要先通过困难难度。42 关的对手战力用 `campaigntune` 定，`RivalLoadout.forPower` 生成，和玩家用同一个公式。普通和困难两档的行为一个字不变。
- 首通、星星奖励各发一次，记在 `paid.elite`；每天重打一次给突破卡和碎片，这是突破卡唯一能反复拿的来源。
- `matchLabel`、`matchDims` 里的 `elite` 由批 2 的 `arena` 补，`elite` 不改那两个文件。

**奖励名**：`grant` 的来源名用 `core.md` 里登记的；没有登记的发给集成会话加。

**入口**由集成会话放，交付说明里写清要放哪儿、什么条件显示、图标、红点。打算：兵种页顶上放神器，王城页放天赋，冒险页放精英横幅卡（或在战役面板里加难度页签，由 `elite` 建议）。

**图**：`art-2` 的图没到之前，部件自动显示带首字的占位块，照冻结的图标名引用就行。布局以真图为准的地方，交付时写明还没用真图看过。

## 4. 端口和电脑

`engine-2` 5251、`relics` 5252、`talent` 5253、`ascend` 5254、`elite` 5255、`art-2` 5256，写在自己 worktree 的 `.claude/launch.json`，不提交。5207、5241–5246 有人在用。

同时有十二个会话用这台电脑。整套测试加 `--maxWorkers=4`，平时只跑自己目录的，交付前跑一次全套。对局量测最多开 6 个进程；`art-2` 渲染时同时只开一个 Blender。

## 5. D 号

`engine-2` D480–489，`relics` D490–494，`talent` D495–499，`ascend` D500–504，`elite` D505–509，`art-2` 不占号（写进 `STYLE.md`）。
