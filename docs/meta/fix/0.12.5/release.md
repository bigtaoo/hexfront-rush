# 0.12.5 `fix-release` 交付说明：发布护栏和文档

对应 `FIX-PLAN-0.12.5.md` 2.8 的八条。分支 `claude/fix-release-8941a4`，基于 `b718517b`。`src/sim/` 的行为没动，`ENGINE_VERSION` 仍是 44，`golden.json` 一个字节没动。没有推送，没有发布。

| 条目 | 结果 |
|---|---|
| 1 部署后验版本，`dist` 由 `check` 交给 `deploy-web` | 做完，CI 上没跑过 |
| 2 包体预算 | 做完，`package.json` 的两行要集成会话接 |
| 3 CI 构建 Playgama 包，zip 可复现 | 做完，CI 上没跑过 |
| 4 版本一致性测试 | 做完 |
| 5 带出战配置的 golden | 做完 |
| 6 `ENGINE.md` 对齐，删死条件 | 做完 |
| 7 项目级 `CLAUDE.md` | 做完 |
| 8 计划文档归档 | 文件已挪，`STATUS.md` 的表要集成会话改 |

## 要集成会话接的行

### `package.json`

`scripts` 里加一项，并把它接到 `check` 末尾：

```json
"check:bundle": "vite build --logLevel warn && node scripts/checkBundle.mjs",
"check": "npm run typecheck && npm test && npm run check:filelength && npm run check:classes && npm run check:bundle",
```

预算脚本称的是 `dist` 里的成品，所以 `check:bundle` 自己先构建一次（本机约 35 秒）。已有构建产物时可以只跑 `node scripts/checkBundle.mjs`。接上以后，`ci.yml` 里单独的那步 `node scripts/checkBundle.mjs` 是重复的，留着也没有坏处。

### 版本号

`src/test/version.test.ts` 要求三处一致：`package.json`、`package-lock.json`（两个字段）、`STATUS.md` 表里 Version 行的第一个版本号。升到 0.12.5 时三处一起改，否则测试失败。

### `STATUS.md`

- 文档表里五个链接现在是断的，改路径，状态写 archived：
  - `META-PLAN.md`、`META-DEV-PLAN.md` → `docs/meta/`
  - `COUNTERPLAY.md`、`UI-AUDIT.md`、`UI-FIX-PLAN.md` → `docs/archive/`
- 文档表加一行 `CLAUDE.md`：改代码的规矩，每个会话开头都会读到。
- “`npm run check` passes before every commit” 那条：加上包体预算。
- “Releasing a version” 第 2、3 步：CI 还会核对包体、构建 Playgama 包；发布的就是 `check` 验过的那份 `dist`；发布后会核对线上的提交号。打 Playgama 的 zip 时会打印 sha256，可以记进版本行。

### 包体上限

`scripts/bundleBudget.mjs` 的 `BUDGET`。`fix-perf` 合完后把 boot 的上限按新值 +2% 下调。其余各条线如果撑破上限，在那次合并里手工调，并写明原因。

| 文件 | 现在 | 上限 |
|---|---|---|
| `boot-*.js` | 1097.7 kB | 1119.6 kB |
| `HomeScreen-*.js` | 159.9 kB | 176.0 kB |
| `meta-*.css` | 77.8 kB | 85.5 kB |
| `atlas-0-*.webp` | 501.8 kB | 512.0 kB |
| `atlas-1-*.webp` | 1253.8 kB | 1279.0 kB |
| `atlas-2-*.webp` | 1909.0 kB | 1947.0 kB |

## D 条目草稿

### D684 玩家要等的文件各有体积上限（2026-12-24）

**问题。** boot 有 1.1 MB，涨了没人知道。唯一的提示是 Vite 的警告：门槛 800 kB 早就超了，而它只打印，不会让构建失败。

**改法。** `scripts/bundleBudget.mjs` 给六个文件各定一个上限：boot、主界面、局外样式、三页图集。`scripts/checkBundle.mjs` 称 `dist`，超了或找不到文件就失败，接进 `npm run check`。上限只能手工改。boot 和图集按当时的值 +2%，主界面和局外样式 +10%，因为它们还在正常长。Vite 的警告门槛改为取自同一个数。

**验证。** `bundleBudget.test.ts` 5 项。把上限调低，或者没有 `dist`，脚本都会失败。

### D685 另钉两局带出战配置的对局（2026-12-24）

**问题。** `golden.json` 的六局都是标准数值。只影响出战配置的改动，六局全都照样通过。

**改法。** `goldenLoadout.json` 钉两局：一局双方养到一半，一局每个字段都在上限。`golden.json` 不动。规矩相同：只有升 `ENGINE_VERSION` 时才重做。

**验证。** 故意改掉百分比的取整方式，`golden.test.ts` 照样通过，新的测试失败（改动已还原）。逐个去掉配置里的字段，哈希都会变。

### D686 发布的就是验过的那一份，发布后核对线上版本（2026-12-24）

**问题。** `deploy-web` 自己重新构建一次，发出去的不是 `check` 验过的那份。wrangler 报成功以后，也没有人看线上到底是哪一版。

**改法。** `check` 用 artifact 交出 `dist`，`deploy-web` 下载后直接发。`scripts/checkLive.mjs` 从 boot 里读构建号，和当前检出的版本加提交号比对：交出前、发布前各查一次 `dist`，发布后查线上，最多等约一分半。

**验证。** `liveBuild.test.ts` 4 项。对着当时的线上站跑，它还是 `0.12.2+70b37aa`，脚本按预期失败；对着本地的 `dist` 和本地服务器跑，通过。

### D687 版本号三处一致由测试守着（2026-12-24）

`STATUS.md` 的 Version 行、`package.json`、`package-lock.json` 的两个字段必须是同一个版本。`version.test.ts` 核对。

### D688 CI 也构建 Playgama 包，zip 可以复现（2026-12-24）

**问题。** Playgama 的构建配置只在打包那天才跑，坏了要到那时才知道。同样的文件打两次 zip，内容相同，校验值却不同，没法拿它核对传上去的是不是手里这份。

**改法。** `check` 多构建一次 Playgama 包，不打 zip。`pack_playgama.py` 把每个文件的时间和权限写死，打完印出 sha256。

**验证。** 同样的文件改了修改时间再打：旧脚本两次的 sha256 不同，新脚本相同。文件名单和内容与旧脚本打的一致。

**已知的边界。** 换一台机器，zlib 版本不同时压缩结果可能不同，sha256 也就不同。

### D689 改代码的规矩写进 `CLAUDE.md`，做完的计划归档（2026-12-24）

- 根目录加 `CLAUDE.md`：一类一文件、500 行、不跑格式化、提交前的检查、多个会话同时干活时哪些文件归集成会话。`checkFileLength.mjs` 和 `sticker_pass.py` 早就在引用这个文件，但它一直不存在。
- `ENGINE.md` 补上 `muster`、`remnants`、`fortune`、完整的 tick 顺序、目录表，以及第一帧要等哪些文件。
- 做完的计划挪走：`META-PLAN.md`、`META-DEV-PLAN.md` 进 `docs/meta/`，`UI-FIX-PLAN.md`、`UI-AUDIT.md`、`COUNTERPLAY.md` 进 `docs/archive/`，开头标明已归档。
- `matchLaunch.engine.test.ts` 去掉 `ENGINE_VERSION < 43` 时跳过的条件，引擎早就过了 43。

## 验证

- `npm run typecheck`、`npx vitest run`（291 个文件，3382 项）、`npm run check:filelength`、`npm run check:classes` 都通过。
- `npm run build` 通过。`package.json` 临时加上上面两行后，`npm run check:bundle` 通过，随后已还原。
- `npx vite build --config vite.playgama.config.js` 通过。
- `ci.yml` 能按 YAML 解析。

## 没验证的

- **CI 本身没跑过。** artifact 的上传下载、`deploy-web` 在没有 `npm ci` 的情况下发布、用到 GitHub 变量的条件，都要等第一次推送才知道。第一次推送后要看着它跑完。
- 线上核对的“通过”一侧只对着本地服务器试过，没有对着刚发布的线上站试过。
- `pack_playgama.py` 没有自动测试，只手工比过。
- D687 和 D686 的测试是和代码一起写的，不是先红后绿。D687 事后把版本号改错，确认会失败；D686 的失败一侧用真实的线上站确认过。

## 留给以后的

- 根目录的 `META-FIX-PLAN.md` 也做完了，但不在这次的归档名单里，没动。
- 约一百处正文只写了 `META-PLAN.md` 这类文件名，没有带路径，不是链接，没改。
