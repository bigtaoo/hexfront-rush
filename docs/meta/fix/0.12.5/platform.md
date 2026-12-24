# fix-platform 交付说明（0.12.5）

分支 `claude/fix-platform`，基于 `fix-0.12.5`（1dd21fbe）。方案 2.5 的九条都做了。引擎、`golden.json`、`META_V`、存档形状、经济表都没动。

**合并时改掉的一条：** 第 5 条的插屏自限（两局或 180 秒）没有合进来。2026-12-25 查了 Playgama 文档，Required steps 7 仍然不许游戏自己加冷却。只留下看回放不请求，见 D658。

| 方案 2.5 | 状态 |
|---|---|
| 1 全时段榜读取 8 秒超时，`topScores` 补 catch | 做完（D656） |
| 2 昵称先截到 64 字符再过滤 | 做完（D656） |
| 3 拆 `bridge.test.ts` | 做完，存储那部分在新的 `bridgeStore.test.ts` |
| 4 广告失败有提示，等待时按钮显示进行中 | 做完（D657） |
| 5 插屏自限，看回放不请求 | 只做后一半（D658），自限违反平台规则，合并时去掉 |
| 6 开局 +60 金每天 6 次 | 做完（D659） |
| 7 没有广告的平台每天免费 1 次，翻牌不亮出拿不到的牌 | 做完（D660） |
| 8 榜单钳制 | 本线的做完（D661），`boot.ts`、`game.ts` 两处要集成会话接 |
| 9 `MetaButton` 抛错时提示 | 做完（D657） |

## 1. 要集成会话接的

### `src/app/boot.ts`（第 125–127 行）

原文：

```ts
  // stars won before the leaderboard existed count too (the platform keeps the best score)
  platform.submitScore('stars', allStars(save));
  if (save.dailyWins) platform.submitScore('daily', save.dailyWins);
```

换成：

```ts
  // stars won before the leaderboard existed count too (the platform keeps the best score)
  const scores = new BoardScores(save);
  platform.submitScore('stars', scores.stars);
  if (scores.daily) platform.submitScore('daily', scores.daily);
```

第 29 行 `import { allStars } from './campaignUi';` 换成 `import { BoardScores } from './boardScores';`，这个文件里没有别处用 `allStars`。

### `src/app/game.ts` 的 `readSave()`（第 278–279 行）

原文：

```ts
    this.platform.submitScore('stars', allStars(this.save));
    if (this.save.dailyWins) this.platform.submitScore('daily', this.save.dailyWins);
```

换成：

```ts
    const scores = new BoardScores(this.save);
    this.platform.submitScore('stars', scores.stars);
    if (scores.daily) this.platform.submitScore('daily', scores.daily);
```

第 36 行的 import 去掉 `allStars`，加 `import { BoardScores } from './boardScores';`。

不接的话，改过存档的人每次打开游戏仍会把原数报上去；结算时报的那次（`result.ts`）已经钳住了。

### 不归本线的文档

| 文件 | 要改的 |
|---|---|
| `GAMEPLAY.md` 第 10 行 Results screen | `"Play again" leads to an interstitial ad.` 改成 `"Play again" may lead to an interstitial ad; "Watch replay" never does.` |
| `GAMEPLAY.md` Reward cards | `and the other two then turn over` 后面加 `(not where the platform has no ads and the day's free turn is used: they stay face down, D660)` |
| `GAMEPLAY.md` Interstitial `match_end` | 括号里去掉 `Watch replay`，加一句看回放的进出都不请求（D658） |
| `GAMEPLAY.md` Rewarded ad `head_start` | 加一句 `Six a day, brief and retry together (D659).` |
| `GAMEPLAY.md` Rewarded ad `flip_all` | `Not offered where the platform has no rewarded ads.` 换成 `Where the platform has no ads at all, once a day for nothing (D660); idle_rush the same.` |
| `GAMEPLAY.md` Meta game's rewarded ads | 加一句 `An ad that did not play is said in a line over the page, and the button shows a ring while it is on its way (D657).` |
| `docs/meta/core.md` 第 7 节 | 示例注释 `'free' 月卡免广告` 改成 `'free' 月卡，或平台没有广告`；表下加 `没有广告的平台：flip_all、idle_rush 每天免费 1 次（D660）` |
| `docs/meta/idle.md` 第 82 行 | “没有广告可放的平台不显示快速收取”改成“没有广告的平台每天免费一次，用完后不显示；装了拦截器的不显示” |
| `docs/meta/rewards.md` 第 42 行 | 同 `GAMEPLAY.md` 的 `flip_all` 那句 |

### 动了别的线或没人认领的文件（都很小）

- `fix-clock` 的 `core/adQuota.ts`（次数、免费）、`arena/Ladder.ts`（`ratingOf` 一行）、`idle/idle.ts`（第几次快速收取改看 `quota.used`）。
- `fix-save` 的 `platform/types.ts`：可选的 `adless?()` 和一段注释。`storeRetry.test.ts` 没动。
- `fix-telemetry` 的 `adTelemetry.ts`：`ad_inter_skip` 的 `why` 多一个值 `replay`；`telemetry.md` 第二张表加了两行。
- 没人认领的 `pageWiring.ts`、`result.ts`、`index.html`、`web.ts`、`PlaygamaPlatform.ts`、`ui/FlipBoard.ts`、`test/fakes/fakeEl.ts`、`meta/home/inGame.test.ts`。
- `src/app/lang/` 13 种语言各加一条 `adFailed`，在文件末尾；没改已有的字。

## 2. D 条目草稿

### D656 全时段榜 8 秒读不到就算没有；昵称先截再过滤

**问题。** 全时段榜没有时限，宿主不回应时面板一直转圈；读取抛错没人接。昵称过滤对整串跑，宿主给一个很长的名字会拖住页面。

**改法。** `bridge.ts` 的读榜和 8 秒赛跑，超时当作没读到；`screens.ts` 的 `topScores(...).then` 补上 catch，显示和空榜一样的话。昵称先截到 64 字符再过滤，最后显示多长没变。

**没选的。** 超时后自动再读一次：重开面板就会再读，不值得多一条路。

**验证。** 假 Bridge 的测试：永远不回应、抛错、十万字符的昵称。

### D657 广告没播成要说一声，等的时候按钮转圈；按钮出错也说一声

**问题。** 点了看广告，宿主最多 15 秒才有动静，这期间页面没有反应；没播成时按钮只是变回原样，玩家不知道发生了什么。外围按钮的动作抛错时同样什么都不说。

**改法。**

- 新的 `pageToast.ts`：盖在所有界面上的一行字，2.6 秒，新的顶掉旧的。外围自己的提示队列在外围的代码块里，简报和结算页用不到，所以另做一个。
- 没上屏就结束、或者超时，说“广告没能播放，请稍后再试。”。上了屏、玩家自己提前关掉的，不说。
- 新的 `adWait.ts`：点过的按钮在等广告时图标换成转圈，带 `aria-busy`，再点没有反应。广告有了结果或到了时限（D600）一定熄掉。开了“减少动画”时圈不转。
- `MetaButton` 的动作抛错：弹 `ui.failed`，并报 `faultReport('button', …)`，只带错误的类别，不带存档内容。

**没选的。** 等待时把按钮变灰：灰的意思是“拿不到”。

**验证。** 单元测试；360×640 和 640×360、中文和德文的截图。

### D658 看回放不放插屏

**问题。** 看回放之前和看完出来都会请求插屏。看回放是玩家自己要看的，不是两局之间的停顿。

**改法。** 进回放直接进，不请求；从回放出来也不请求，`ad_inter_skip` 的 `why` 记 `replay`。别的断点照 D158：每个合适的都请求，多久放一次由 Bridge 定。

**没选的。** 自己限频（两局或 180 秒才再请求）。0.12.5 方案列了这一条，也做出来过，合并时去掉：Playgama 的 Required steps 7 写明频率由 Bridge 决定，不许游戏自己加冷却或“离上次多少秒”，审核会查（2026-12-25 查过）。想让插屏少一些，能动的只有“哪些断点合适”。

**验证。** `adRules.test.ts`、`ads.test.ts`。

### D659 开局 +60 金每天 6 次

**问题。** 简报和失败重试可以无限次看广告换金币，关卡的难度就失去意义。

**改法。** 两处合计每天 6 次，看完才算一次。用完后两处按钮都不出现。次数记在已有的 `meta.ads.used` 里，名字 `head_start`，没有加存档字段；外围关着时也算。

**没选的。** 用完后留一个灰按钮写“明天再来”：要新增文案，而且失败页已经很满。

**验证。** `adRules.test.ts`：6 次以后不再出现，换一天恢复，提前关掉不扣。

### D660 没有广告的平台，每天免费一次

**问题。** 平台没有广告时，翻牌的另外两张和快速收取永远拿不到，翻牌面板却照样把两张亮出来。

**改法。**

- `Platform.adless()`：平台明确说自己没有激励广告才是真。Playgama 看 `isRewardedSupported === false`，SDK 没到或没说都不算；广告拦截器不算。网页版没有广告，所以是真。
- 这时 `flip_all`、`idle_rush` 每天免费 1 次，按钮不带广告图标，记 `ad_rewarded_free`。有月卡的仍是 3 次。`free_pull` 和 `hatch_rush` 不给，它们本来就有不看广告的途径。
- 免费的一次用完后，翻牌面板只翻玩家选的那张，另外两张扣着。
- 快速收取“今天第几次”改看已用次数。原来用“上限减剩余”算，上限变成 1 以后会算错，同一天买了月卡会收到重复的一份。

**影响。** 网页版的玩家每天也多了这两次。

**验证。** `adQuota`、`idle`、翻牌面板、两个平台的测试；真浏览器里网页版翻了两轮，第一轮能免费拿，第二轮另外两张扣着。

### D661 上榜分数有个上限

**问题。** 改存档或者一天天往后拨时钟，可以把很大的数报上榜。

**改法。**

- 竞技场：王以下的段位，段内分数最多算到升段所需的数。王没有上限。
- 每日榜：`boardScores.ts` 把胜场数钳到“总胜场”和“首次游玩以来的天数”里小的那个。不知道首日的老存档只看总胜场。
- 每日挑战：只有比上次赢的那天更晚才算新的一天，时钟往回拨不再加胜场和连胜。原来是“不是同一天就算”。记下的那天比今天晚一天以上，是在走快的时钟上赢的：这次赢把连胜从今天重新算起，胜场不加；不然要等到那一天才能再算（合并时补的）。

**没选的。** 检查星星数：每关最多 3 星，存档读取时已经限过。

**没解决的。** 王的分数、慢慢拨时钟、直接改总胜场，客户端挡不住。

**验证。** `boardScores`、`arena`、`campaignUi` 的测试。

## 3. 测试

新文件：`adRules`、`adWait`、`pageToast`、`boardScores`、`screens`、`bridgeStore`（都是 `.test.ts`）。规则类的改动（D658–D661、昵称、失败提示）都先看到测试变红再改；榜单超时、`screens.ts` 的 catch、`MetaButton` 抛错是改完后临时去掉修复，确认测试会红。

`ads.test.ts` 有一条旧测试的预期反过来了：“看完回放也请求”那条改成不请求（D658）。

`npm run check` 的五项都过：类型检查、vitest（319 个文件，3558 条）、文件行数、一文件一类、包体（启动块 1111.4 / 1119.6 kB，只剩约 8 kB）。

看过的截图：简报、失败页、矿车的等待和失败提示，网页版的矿车和翻牌，360×640 和 640×360，中文和德文。德文的提示折成两行，放得下；提示会盖住页面上部 2.6 秒。

## 4. 没验证的

- 真 Playgama 里没试过：广告失败的提示、`isRewardedSupported` 在没有广告的平台上到底给不给 `false`。给的是别的值时，按“还没回答”处理，和以前一样什么都不出现。
- 截图里的广告失败是把假广告改成不上屏做出来的。
- 手机真机没看。
