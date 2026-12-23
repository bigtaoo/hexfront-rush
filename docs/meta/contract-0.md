# 第 0 波接缝约定

`engine-1`、`core`、`kit` 同时开工，互相看不到对方没合并的代码。凡是两边都要用的东西在这里定死；和 META-DEV-PLAN.md 不一致时以这份为准。要改，先问集成会话。

## 已经写好的契约代码（三个会话都从 `meta` 分支拿到，都不改）

| 文件 | 内容 |
|---|---|
| `src/app/meta/core/systems.ts` | 19 个系统的 id，和各自在哪个 `META_LEVEL` 出现 |
| `src/app/meta/core/reward.ts` | `Reward`、`Cost`、全部奖励种类 |
| `src/app/meta/core/loadoutSide.ts` | 出战配置字段（应用层写法） |

合并后这三个文件归 `core` 目录，和别的 `meta/core` 一样冻结。

## 第 0 波的文件归属（补全方案第 3 节）

| 会话 | 可以改 |
|---|---|
| `engine-1` | `src/sim/**`、`src/net/**`、`server/**`；读 `SideSetup` 的 `src/view/**`；`src/app/` 里的 `recorder.ts`、`replay*.ts`、`online.ts`、`watchMode.ts`、`recordList.ts`（后两个只改版本判断）及其测试；`scripts/**` 里因类型变化必须改的地方 |
| `core` | `src/app/meta/core/**`；`save.ts`、`metaSave.ts`、`matchLaunch.ts`、`game.ts`、`campaignUi.ts`、`headStart.ts`、`telemetry.ts`、`ads.ts`、`adTelemetry.ts`、`dev.ts`；`src/platform/**`；`vite.playgama.config.js`；因 `MatchKind` 加新种类而编译不过的其他 `src/app/*.ts`（只补分支，不改行为） |
| `kit` | `src/app/meta/ui/**`；`i18n.ts`；`index.html`；`boot.ts`、`main.ts`、`main.playgama.ts`；相关测试 |

## 出战配置（engine-1 ↔ core）

- `makeConfig` 接受 `blue` / `red` 里带 `LoadoutSide` 的字段，缺的取标准值，越界的夹住，数组长度不是 10 或含非数字时整个取标准值。`parseConfig` 则严格拒绝，但缺字段合法（旧回放）。
- `core` 不等引擎：`Loadout.compile(存档, 模式)` 返回 `Partial<SideSetup> & LoadoutSide`，直接展开进 `ConfigInput`。引擎合并前这些字段会被 `sideSetup` 丢掉，相关断言写到 `Loadout` 的输出为止。"进了 `EngineConfig`"的测试等 rebase 到引擎之后加，这是 `core` 交付前的最后一步。
- `relic`、`relicLv` 在 v43 只占位（存进配置、参与哈希），模拟不读。

## 模式

- `MatchKind` 由 `core` 在第 0 波加三种：`{ kind: 'arena' }`、`{ kind: 'exped'; step: number }`、`{ kind: 'elite'; id: number }`。所有按 `kind` 分支的地方补齐，行为先和 `quick` 一样。之后各会话不用再动这个类型。
- `MatchLaunch.meta(kind, rival: MetaRival, mine?: Partial<SideSetup> & LoadoutSide)`；`MetaRival` 是对手的 `Partial<SideSetup> & LoadoutSide` 加名字、头像框、指挥官等级、战力、段位。类型放在 `meta/core`。
- 每日挑战、联机、教程：`Loadout.compile` 返回空对象，任何存档都一样。

## 开关

- `META_LEVEL` 取 0–5，开发期默认 **0**：全部外围系统不可见，不发奖，不进出战配置，游戏和 0.7.4 完全一样。发 0.8.0 时才改成 1。
- 本机可用 `?meta=N` 覆盖（只在 localhost，走 `dev.ts` 的规矩）。
- `MetaGate.open(id, save)`：`META_LEVEL >= SYSTEM_LEVEL[id]` 并且过了该系统的解锁条件。

## 界面（kit ↔ core）

- 底栏五页的 id：`shop`、`units`、`battle`、`city`、`adventure`。
- 面板 id 默认等于系统 id；一个系统有多个面板时用 `系统.面板`（如 `units.page`）。清单由 `kit` 定。
- 面板接口由 `kit` 定义并导出；要用的存档、钱包、时钟由面板的构造函数传入。`kit` 的组件只收普通数据（`Reward[]`、数字、字符串、回调），不 import `core` 里除上面三个文件以外的东西。
- 奖励图标名：不分编号的是 `rw_<k>`，分编号的是 `rw_<k>_<id>`。其他图标名由 `kit` 一次列完。
- `kit` 的陈列页是 `?kit=1`，自己在自己的文件里判断 localhost，不改 `dev.ts`；陈列页的代码动态加载，不进正式首屏包。
- 新样式放各自的 `.css`，不进 `index.html`；`index.html` 只加挂载点。

## 开发端口

`core` 用 5211，`kit` 用 5212。各自在自己 worktree 的 `.claude/launch.json` 加一条，不提交。5207 留给集成会话。
