# kit 手册：外围系统的壳和组件

写给三种人：拼面板的系统会话（看第 1–6 节）、把壳挂进菜单的 `home`（第 7 节）、画图标的 `art-1` / `art-2`（第 5 节）。集成会话看第 9 节以后。

代码在 `src/app/meta/ui/`。合并后组件库冻结：缺东西找集成会话，不要在自己的分支里改这个目录。

先看实物：起开发服务器，打开 `http://localhost:5207/?kit=1`。

| 参数 | 意思 |
|---|---|
| `kit=1` | 打开陈列页（只在 localhost；正式版里没有这段代码） |
| `lang=de` | 语言 |
| `at=tasks` | 直接到某个视图：`page.shop` 等五页，或者面板 id，或者 `pop.gain` / `pop.confirm` / `pop.info` / `pop.toast` |
| `locked` | 把一页锁上看样子 |

`at=gear` 是按钮、进度条、角标的全部状态；`at=home.career` 是奖励格子的全部状态；`at=tasks.achievements` 是全部图标。陈列页自己的面板写法在 `ui/showcase/demoPanels.ts`，可以直接抄。

## 1. 五分钟写一个面板

一个系统的文件都在自己的目录里，不用改任何共享清单：

```
src/app/meta/<系统 id>/
  panels.ts          登记面板（文件名固定，壳自己找）
  TasksPanel.ts      面板类，一文件一个
  tasks.css          自己的样式（组件够用就不需要）
  lang/en.ts …id.ts  13 个文件，每种语言一个（目录名固定，壳自己找）
```

`panels.ts`：

```ts
import type { PanelSet } from '../ui/panel';
import { TasksPanel } from './TasksPanel';

const panels: PanelSet = (deps) => ({
  tasks: () => new TasksPanel(deps),
  // 大面板可以自己一个包，打开时才下载；下载失败会提示“打不开，再试一次”
  'tasks.checkin': () => import('./CheckinPanel').then((m) => new m.CheckinPanel(deps)),
});
export default panels;
```

`TasksPanel.ts`：

```ts
import { M } from '../ui/MetaLang';
import { MetaButton } from '../ui/MetaButton';
import type { MetaPanel, PanelCtx } from '../ui/panel';
import type { MetaDeps } from '../core/metaDeps';
import { RowList } from '../ui/RowList';

export class TasksPanel implements MetaPanel {
  constructor(private readonly deps: MetaDeps) {}

  build(ctx: PanelCtx): void {
    const list = new RowList(this.rows(ctx), M('ui.empty'));
    ctx.body.append(list.el);
    ctx.foot.append(new MetaButton({
      label: M('ui.claimAll'),
      onTap: async () => {
        const got = this.claimAll();      // 先写进存档（this.deps.hub.wallet.grant）
        await ctx.gain(got);              // 再给玩家看
        if (ctx.alive) list.set(this.rows(ctx));
      },
    }).el);
  }
}
```

要点：

- `deps` 的类型对所有系统都一样：`core/metaDeps.ts` 的 `MetaDeps { hub, ads: offer/watch, launch: start/meta }`。`home` 传进来的就是 `Game` 本身。测试里只造用得到的那部分。不够用时找集成会话加，不要自己另定一份。
- **每次打开都新建一个面板对象**，不要把状态留在里面等下次用；状态在存档里。
- `build` 会在换语言时对着干净的框再调一次。不要在构造函数里取文字或建元素。
- 每个 `await` 之后先看 `ctx.alive`：面板可能已经关了。
- 订阅事件用 `ui/Subs.ts`：`private readonly subs = new Subs()`，`build` 里 `this.subs.on(hub.bus, ['grant', 'spend'], draw).add(别的要停的)`，`drop()` 里 `this.subs.drop()`。面板关了再来的事件它不会往下传。
- 兵种、商店这类页面上“通到某个系统”的入口条，继承 `ui/SystemEntry.ts`，只写 `says()`（现在说什么、点了开什么）。照 `gear` 的抄。
- 面板 id 已经全部登记在 `ui/panelList.ts`（48 个），没写的打开是“敬请期待”。id 的前半截必须是自己的系统。同一个 id 登记两次会直接抛错。
- `panels.ts` 会随壳一起加载，所以它只该引用小东西；大面板用上面的 `import()`。
- 一个系统有好几个面板时，整个系统做成一个包（D678）：`<系统>Screens.ts` 只写 `export { … } from`，`panels.ts` 里 `const chunk = new LazyPanels(() => import('./gearScreens'), 'gear')`，每个面板写 `() => chunk.panel((m) => new m.GearPanel(deps))`，并且 `export const parts = [chunk]`，主页空闲时会先取。下载时的转圈、15 秒的上限和失败的提示都由壳负责。照 `gear/panels.ts` 抄。

### 面板接口（`ui/panel.ts`）

| `MetaPanel` | |
|---|---|
| `build(ctx, arg?)` | 往 `ctx.body` / `foot` / `head` 里放东西。`arg` 是 `open(id, arg)` 带来的 |
| `title?()` | 标题；不写就用系统名 `ui.sys.<系统>` |
| `shown?()` | 已经在屏幕上，可以量尺寸、滚动、开始翻牌 |
| `tick?()` | 只有整页（`page`）有：主页在屏幕上时每 5 秒叫一次，给随时间变、没有事件的东西（红点、跨零点）用。每秒走的倒计时用 `Countdown` 或 `SecondClock` |
| `drop?()` | 框要没了或要重建：停计时器、取消订阅 |

| `ctx` | |
|---|---|
| `body` | 内容，超高时自己滚动 |
| `foot` | 底部固定区：主按钮、页签。空着不占地方 |
| `head` | 标题右边：这个面板要花的货币（`CurrencyPill`）。整页（`page`）没有，用顶栏 |
| `close()` / `alive` | 关掉自己 / 还在不在 |
| `open(id, arg?)` | 打开另一个面板；目标是五页之一时翻到那页 |
| `toast(text, icon?)` | 一行提示，1.9 秒 |
| `confirm({title, text, ok?, price?})` | 返回 `Promise<boolean>`；返回键、点旁边都算“否” |
| `gain(rewards, title?)` | “获得奖励”弹层，玩家看完才 resolve。**奖励必须已经写进存档** |
| `info(reward)` 或 `info({icon, name, rarity?, text?, owned?, source?, onSource?})` | 物品说明卡 |
| `sound(cue, vol?)` | 局内音效的名字 |

三种布局写在 `panelList.ts`：`page` 在顶栏和底栏之间；`full` 盖满屏幕；`dialog` 是一张卡。

## 2. 组件

规律：`new X(参数)` 建好，`.el` 放进页面，`.set(…)` 更新。组件只收普通数据和回调，不认识存档。下面每段都能直接抄（`ctx`、`now` 是面板里现成的）。

### 按钮 `MetaButton`

```ts
const up = new MetaButton({
  label: M('ui.upgrade'),
  price: { icon: 'rw_crowns', n: 9600, lacking: false },
  onTap: async () => { await ctx.gain([{ k: 'crowns', n: 1 }]); },
});
ctx.foot.append(up.el);
up.set({ off: true });
```

| 参数 | |
|---|---|
| `label`, `onTap` | 必填。`onTap` 返回 Promise 时，结束前按钮自己锁住，不会连点两次 |
| `kind` | `go` 绿，一个面板只该有一个；`gold` 奖励、购买；`wood` 其他 |
| `size` | `m`（默认）、`s`（行内） |
| `price` | `{icon, n, lacking}`。`n: 0` 写“免费”；`lacking` 数字变红但仍可点，点了由你说缺什么 |
| `ad` / `tag` / `icon` / `dot` / `off` | 广告标 / 角上小字（`×2`、`-60%`）/ 左侧图标 / 红点 / 灰掉 |

Enter 和空格按 `foot` 里第一个可用的非木色按钮；要指定别的，给它 `el.dataset.main = ''`。

### 奖励 `RewardTile`、`RewardRow`

```ts
const row = new RewardRow([{ k: 'crowns', n: 12500 }, { k: 'card', id: 3, n: 12 }], { onTap: (r) => ctx.info(r) });
const day = new RewardTile({ k: 'relic', id: 2, n: 1 }, { state: 'ready', rarity: 2, size: 'l', name: 'Golden cup' });
day.set({ k: 'relic', id: 2, n: 1 }, { state: 'taken' });
ctx.body.append(row.el, day.el);
```

`state`：`plain`、`ready`（金圈）、`taken`（打勾）、`locked`（锁）。`size`：`s` `m` `l`。不给 `onTap` 的，点一下弹出这种奖励的说明卡（用途、来源、拥有数，`home/GoodsInfo.ts`）；放在另一个按钮里面或底下的要写 `still: true`，它就不是按钮。兵种卡的稀有度组件自己知道；神器、装备的稀有度和名字由系统传 `rarity`、`name`。

### 翻牌 `FlipBoard`（招募、结算共用）

```ts
const board = new FlipBoard({
  cards: 3, picks: 1, sound: ctx.sound,
  face: (_i, nth) => rewardFace(drawn[nth]!),            // 第 nth 次翻开的内容，早就抽好了
  onDone: () => void board.showRest((i) => rewardFace(others[i]!)), // 没选的翻给玩家看，变暗
});
ctx.body.append(board.el);
ctx.foot.append(
  new MetaButton({ label: M('ui.more'), ad: true, onTap: () => board.allow(1) }).el,   // 看广告多翻一张
  new MetaButton({ label: M('ui.flipAll'), kind: 'gold', onTap: () => board.pickAll() }).el,
);
```

`deal(新参数)` 重新发牌（再抽一次）；`left` 还能翻几张；`back: 'card_back_relic'` 换牌背。结果在打开面板之前就要定好并写进存档，翻牌只是演出。正面不一定是奖励，`face` 返回 `{icon, name, n?, rarity?, sub?}` 就行（远征增益的说明写在 `sub`）。单张用 `FlipCard`。

牌的画面自己会选：`icon` 是 `card` 类的图（如 `buff_gold`）而且已经画好，就铺满整张牌，名字压在下面的深色底板上；否则有稀有度的牌垫对应的空牌面 `card_common`…`card_legendary`，图标放中间。图没画好时是普通牌面加小图标。名字和说明放不下会自动缩小，说明仍然要短：一张牌里最多三四行。十张一桌时一个单词最多约 14 个字母（德文、意大利文要留意），再长会被断成两截，量布局脚本会报出来。

### 进度 `ProgressBar`、`MilestoneBar`、`RewardTrack`

```ts
const bar = new ProgressBar(7, 20);                       // 写“7/20”；满了变金色
const quiet = new ProgressBar(3, 9, '', 'gold');          // 不写字，一直金色
bar.set(8, 20, '8 / 20');                                 // 第三个参数可换成任意文字
const chests = new MilestoneBar(62, [
  { at: 20, state: 'taken' }, { at: 60, state: 'ready', chest: 'chest_silver' }, { at: 100, state: 'wait', chest: 'chest_gold' },
], (i) => ctx.toast(`chest ${i}`));                       // 每日活跃宝箱
ctx.body.append(bar.el, quiet.el, chests.el);
```

```ts
const track = new RewardTrack([M('ui.free'), M('ui.sys.pass')], (lv, side) => ctx.toast(`${lv} ${side}`));
track.set(7, [
  { lv: 1, sides: [{ rewards: [{ k: 'crowns', n: 100 }], state: 'taken' }, { rewards: [{ k: 'gems', n: 20 }], state: 'ready' }] },
  { lv: 2, sides: [{ rewards: [{ k: 'crowns', n: 200 }], state: 'plain' }, null] },
]);
ctx.body.append(track.el);
```

`RewardTrack` 一列（指挥官之路、段位之路、基金，列名传 `['']`）或两列（战令）。在面板的 `shown()` 里调 `track.reveal()`，会滚到当前等级。

### 列表 `RowList`、格子 `IconGrid`、页签 `TabBar`

```ts
const list = new RowList([
  { key: 't1', icon: 'in_tasks', title: 'Win 3 matches', bar: { value: 3, max: 3 }, rewards: [{ k: 'gems', n: 20 }],
    button: { label: M('ui.claim'), onTap: () => ctx.gain([{ k: 'gems', n: 20 }]) } },
  { key: 't2', title: 'Mira', rank: 1, sub: M('ui.lv', { n: 40 }), right: '9800', state: 'me' },
], M('ui.empty'));
const grid = new IconGrid([
  { key: '3', icon: 'rw_card_3', name: rewardName({ k: 'card', id: 3 }), rarity: 1, lv: 8, bar: { value: 13, max: 20 }, dot: true },
  { key: '9', icon: 'rw_card_9', name: rewardName({ k: 'card', id: 9 }), state: 'locked', hint: M('ui.unlockAt', { n: 12 }) },
], (key) => ctx.open('units.page', Number(key)));
const tabs = new TabBar([{ id: 'day', label: M('ui.sys.tasks') }, { id: 'week', label: M('ui.sys.rewards'), dot: true }], 'day', (id) => ctx.toast(id));
ctx.body.append(list.el, grid.el);
ctx.foot.append(tabs.el);
```

`set(新数组)` 按 `key` 对照：没变的行留着原来的元素，所以焦点和滚动位置不丢，进度条会滑过去。`key` 必须唯一且稳定，不要用下标。`RowList` 的 `state`：`me` 自己那行、`taken` 已领。格子 `state`：`on` 使用中、`locked` 未拥有。自己的行样式可以直接用 `KeyedList(host, make)`。

### 养成页 `HeroHead`、`CompareBlock`、`StatTable`

```ts
const hero = new HeroHead({ icon: 'rw_card_4', name: rewardName({ k: 'card', id: 4 }), lv: 19, rarity: 3, stars: { n: 3, max: 6 }, power: 4210 });
const cmp = new CompareBlock([
  { label: M('ui.power'), now: '4210', after: '4480', icon: 'st_power' },
  { label: M('ui.good.relic'), now: '5' },               // 没有 after：只写现在的
]);
ctx.body.append(el('div', 'm-split', hero.el, cmp.el)); // 横屏自动变两列
hero.set({ lv: 20, power: 4480 });
```

`StatTable([{label, value}])` 是只有一列数的表。数字先写成字符串再传；大数用 `short(12345)` → `12.3K`。

### 入口 `BannerCard`、`SideRail`

```ts
const exped = new BannerCard({ key: 'exped', icon: 'bn_exped', title: M('ui.sys.exped'), right: '3/5', dot: true }, () => ctx.open('exped'));
const elite = new BannerCard({ key: 'elite', icon: 'bn_elite', title: M('ui.sys.elite'), locked: M('ui.unlockAt', { n: 20 }) }, () => undefined);
const rail = new SideRail('right', [{ key: 'tasks', icon: 'in_tasks', label: M('ui.sys.tasks'), dot: 3 }], () => ctx.open('tasks'));
ctx.body.append(exped.el, elite.el, rail.el);
```

`icon` 用 `bn_*` 时，图画好后铺满整张横幅，文字压在左下角的深色底板上；没画好、或用的是普通方图标，就是左边一个小图标。

### 小件

```ts
const clock = new Countdown({ until: now() + 3_600_000, now, onEnd: () => ctx.close(), words: (t) => M('ui.after', { t }) });
const pill = new CurrencyPill('rw_gems', 1280, M('ui.good.gems'), () => ctx.open('shop')); // 第四个参数有就带加号
ctx.head.append(pill.el);
ctx.body.append(clock.el, new LevelBadge(27).el, new Stars(4, 6).el, new RedDot(7).el, icon('chest_gold', 'l'));
```

- `Countdown`：从存档的时钟取 `now`，不要用 `Date.now()`。元素离开页面后自己停；`onEnd` 只叫一次，建的时候就已经到点则不叫。超过一天写“3天8小时”。
- `RedDot(true)` 是点，`RedDot(7)` 带数字，`RedDot(0)` / `false` 不显示，最大 99。
- `el(标签, 类名, …孩子)`、`fill(元素, …孩子)`、`tap(类名, 回调, 读屏名, …孩子)`、`text(元素, 字)` 在 `ui/el.ts`。文字一律经 `textContent`，没有 `innerHTML`。

### 排版用的类

`m-sec`（竖排一段）、`m-secTitle`、`m-line`（横排，自动换行，居中）、`m-split`（竖屏一列、横屏两列）、`m-prose`（整句说明，系统字体）、`fit1`（一行放不下就缩小字号）、`m-fitWord`（可换行，但不从单词中间断）、`m-hint`（小字说明）。

## 3. 文案（Words）

`src/app/meta/<系统>/lang/<语言>.ts`，13 个：en zh ru es pt de fr tr ja ko it pl id。

```ts
export default {
  'tasks.title': 'Daily tasks',
  'tasks.left': '{n} left',
};
```

用 `M('tasks.left', { n: 3 })` 取（从 `ui/MetaLang` 引入）。不要用游戏本体的 `T`，也不要改 `src/shared/lang/*.ts`。

- 键以自己的系统 id 开头。
- 十三个文件一起写：缺文件、缺键、多键、`{占位符}` 对不上、有 emoji、代码里 `M('…')` 写了不存在的键，`metaLang.test.ts` 都会失败。新系统不用改测试，它自己找。
- `M('字面量')` 测试才查得到。拼出来的键（`` M(`tasks.t${id}`) ``）查不到，自己加个测试。
- 德文用 du，法文用 vous，和本体一致。
- 先看 `ui/lang/en.ts` 有没有现成的：领取、升级、免费、已售罄、第 n 级、所有系统名、所有奖励名都有。
- 13 种语言各是一个包，只下载当前语言；换语言时本体的 `i18n.load()` 会等外围文案到了再一起换。

方案 4.2 写的是每个系统一个 `lang.ts`。改成每种语言一个文件，因为一个文件里装 13 种语言就没法按语言分包。

## 4. 外观规矩（Looks）

`kitCss.test.ts` 会查 `src/app/meta/**/*.css`，包括你的：

- 不用蓝色。蓝色在战场上是玩家自己的颜色。
- 不用模糊：`box-shadow` 的模糊值必须是 0，不用 `filter: blur`、`backdrop-filter`。
- 动画和过渡只动 `transform`、`opacity`。
- 会动的东西要尊重“减少动态”：写法照 `parts.css` 末尾。
- 媒体查询里的规则不能被后面的普通规则盖掉。

测试查不到、靠自觉的：

- 类名以 `m-<系统>` 开头，免得撞上别人的。颜色、字号用 `index.html` 里 `:root` 的变量（`--ink`、`--gold`、`--fs-m` …），稀有度用类 `q0`–`q3`。
- 不加粗 Lilita One（只有一个字重）。整句话用 `m-prose`。
- 触控目标至少 40 px（量布局脚本会查），主要按钮 44 px 以上。
- 图标用 `icon(名字)`，不用 emoji 或现写的 SVG。

交付前量一遍自己的面板，见第 8 节。

## 5. 图标（Icons）

清单在 `src/app/meta/ui/iconList.ts`，一共 199 个，五期都在里面，名字冻结。每条有用途（决定尺寸）；画什么的描述在 `tools/art3d/icondesc.json`（键是同一个名字，新加图标两边都写）。陈列页 `?kit=1&at=tasks.achievements` 能一次看全，已画的和没画的都在。

**拼面板的会话**：`icon('in_tasks')`、`rewardIcon(reward)`。名字写错编译不过。没有图时显示木块加首字母，不报错，不用等美术。

**美术会话**：

1. 画好存成 `src/app/meta/ui/icons/<名字>.webp`（目录第一次要自己建）。别的什么都不用改。
2. 尺寸看 `ICON_SIZE`：`tile`、`nav` 128×128，`badge` 256×256，`hero` 512×512，`banner` 720×280，`card` 192×256。
3. 风格照 `art/STYLE.md`：木头玩具、左上来光、透明底、图里没有字、没有蓝色。方图标在屏幕上只有三分之一到一半大，40 px 时要认得出。
4. 整张铺满的两类不透明，画到边，边框和圆角由界面加：
   - `banner`：上下会被裁掉（竖屏留中间约八成高，横屏只留中间约一半高），主体放在正中这一半里；左下角和右下角会被文字盖住。
   - `card`：左右边缘是稀有度颜色的描边。`card_common`…`card_legendary` 中间留空给兵种和名字，边框要细（牌宽的 8% 以内），不然长名字会压到框上。`buff_*` 下面四成会被文字盖住。
5. 分编号的（`rw_card_0`…、`rw_relic_1`…）按 `ICON_SERIES` 里 `names` 的顺序。神器从 1 起，0 是“没有”；其他从 0 起。
6. 有 `stand` 的（兵种、城堡、王冠等）先借游戏里已有的图，画了新的自动换掉。**借来的兵种图是蓝方的**，所以现在的兵种卡、兵种页上能看到蓝衣服。

## 6. 系统会话写测试

vitest 在 node 里跑，没有浏览器。`ui/test/fakeDom.ts` 有一个小的假 DOM，可以直接用：

```ts
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { MetaButton } from '../ui/MetaButton';
import { fakeDom, node } from '../ui/test/fakeDom';

beforeEach(() => void fakeDom());
afterEach(() => vi.unstubAllGlobals());

it('claims once', () => {
  const claim = vi.fn();
  node(new MetaButton({ label: 'Claim', onTap: claim }).el).click();
  expect(claim).toHaveBeenCalledTimes(1);
});
```

要用到 `MetaShell` 时加一句 `vi.mock('../ui/MetaFit')`，量字宽的部分在 node 里跑不了。

## 7. 壳（The shell）：给 `home`

`index.html` 已经有 `<div id="meta" class="hidden"></div>`，在菜单之后、喇叭按钮之前。没人挂壳时它是空的，也不显示。

```ts
const [{ MetaShell }, { PanelBook }] = await Promise.all([import('./meta/ui/MetaShell'), import('./meta/ui/PanelBook')]);
const shell = await MetaShell.mount(document.getElementById('meta')!, {
  book: PanelBook.found(game),              // Game 就是 MetaDeps，交给每个系统的 panels.ts
  sound: (cue, vol) => audio.play(cue, vol),
  onPage: (page) => console.info(page),     // 翻页埋点
});
shell.setTop({ lv: 23, xp: { value: 640, max: 900 }, power: 128400, pills: [{ icon: 'rw_crowns', value: 48200, name: M('ui.good.crowns') }] });
shell.setPages({ units: { dot: true }, adventure: { locked: M('ui.unlockAt', { n: 4 }) } });
shell.show('battle');
```

| | |
|---|---|
| `show(page?)` / `hide()` | 进菜单 / 进对局。`show` 会重建当前页，因为一局可能改了一切；`hide` 关掉所有面板 |
| `go(page)`、`openPanel(id, arg?)` | 翻页、开面板（锁着的页会说明原因） |
| `setTop(…)`、`setPages(…)` | 只给要改的字段 |
| `refresh()` | 当前页重画，比如别的面板领了东西 |
| `stack` | 面板栈。`hide()` 之后也能用：结算页上翻牌就是 `shell.stack.open('rewards.flip', …)` |
| `current`、`shown`、`destroy()` | |

要注意：

- `home` 自己的面板（设置等）需要 `Game` 的更多东西时，不登记在 `panels.ts`，用 `book.add({ … })` 加进去。
- **从 `Game` 那一侧引入，不要从 `main.ts` 静态引入**，否则启动包会被拆开。用上面的动态 `import()`，`META_LEVEL` 为 0 时一个字节都不下载。
- 壳显示时，角落的喇叭和音乐按钮会藏起来（会压到底栏）。**设置里必须能开关声音。**
- 按键由壳先接：返回键关面板，没有面板就回战斗页；左右键翻页签或翻页；Enter 按主按钮；Tab 不出当前面板。壳藏起来时完全不碰按键。
- 头像点了开 `commander`。战斗页是面板 `home`，冒险页是 `home.adventure`，都由 `home` 写。
- 系统锁没锁、红点亮不亮由 `MetaGate` 和各系统算好，壳只负责画。

挂上之后玩家要多下载的，约 12.5 kB JS、5 kB CSS、1–1.5 kB 文案（gzip 后，只算 kit 自己）。

## 8. 量布局

先起开发服务器，再跑（端口换成自己的）：

```powershell
node src/app/meta/ui/showcase/measure.mjs --port 5207 --jobs 6
```

它用无头 Chrome 把陈列页在 360×640 和 640×360、13 种语言下全走一遍，查：文字被切、单词中间断行、元素互相压住、超出屏幕、按钮太小。有扣着的牌时，量完再全部翻开量一遍（视图名后面加 `.up`）。有问题时退出码为 1。`--langs de,ru`、`--views tasks,pass` 可以缩小范围，`--shots <目录>` 存截图。

系统会话要量自己的面板，在本地把它临时加进 `showcase/demoPanels.ts` 的 `PANELS_DEMO`，量完撤掉。

## 9. 结果

**布局**：13 种语言 × 2 个尺寸 × 26 个视图，其中两个翻牌的视图翻开后再量一次，共 728 个画面，0 处问题；带截图约 75 秒。中文、德文的截图逐张看过，其他语言只有脚本量过。

**检查**：`npm run check` 的四部分都通过（类型、174 个测试文件 1489 个测试、文件长度、类规则）。kit 自己有 6 个测试文件、135 个测试。

**不带 `?kit=1` 时没有变化**：用改动前后的正式构建各开一次菜单（中文、德文，两个尺寸，带和不带 `?kit=1`），260 个元素的位置和样式逐个比，差异 0。对局画面同样比过，258 个元素，差异 0。正式版里加 `?kit=1` 不起作用。

**包大小**（kB，括号里是 gzip）：

| | 改动前 | 改动后 |
|---|---|---|
| 网页版 `index.html` | 94.56 (25.83) | 94.73 (25.91) |
| 网页版 `index-*.js` | 5.76 (2.56) | 5.76 (2.56) |
| 网页版 `boot-*.js` | 914.82 (267.40) | 914.97 (267.45) |
| Playgama `index.html` | 93.80 (25.24) | 93.97 (25.32) |
| Playgama `index-*.js` | 14.75 (5.57) | 14.75 (5.57) |
| Playgama `boot-*.js` | 914.92 (267.34) | 915.07 (267.40) |

首屏一共多了约 0.13 kB gzip：一个空的 `<div>` 和它的注释，加上 `i18n.ts` 的 `follow`。语言包没变，文件个数没变，两个构建里都搜不到 kit 的代码。

## 10. DECISIONS 草稿

合并时由集成会话贴进 `DECISIONS.md`。

### D360 外围界面的壳：五页加一个面板栈，面板先登记后写（2026-12-22）

**问题。** 十几个会话同时写面板。每个都要改同一份清单、同一个菜单文件的话，每次合并都冲突。

**改法。** 48 个面板 id 和布局一次写进 `panelList.ts`；各系统在自己的 `panels.ts` 里交出面板，壳用 `import.meta.glob` 找，没写的显示“敬请期待”，重复登记抛错。壳只有一个挂载点 `#meta`，不挂就是空的。面板打不开时只关掉它自己并提示，不拖垮菜单。按键在捕获阶段先由壳接走，因为 `dom.ts` 按 id 认得的只有原来那十一个面板。

**没选的。** 沿用 `index.html` 里写死的 `.overlay` 面板：48 个面板的标记都会进首屏。

### D361 外围文案按系统分目录、按语言分包（2026-12-22）

**问题。** 本体的 13 个语言文件让 19 个系统一起加，合并会很痛苦；方案里的“每系统一个 `lang.ts`”又会把 13 种语言一起下载。

**改法。** `src/app/meta/<系统>/lang/<语言>.ts`，`langPack/<语言>.ts` 把一种语言的全部系统并成一个包，按需下载。`i18n.ts` 加 `follow(load)`：换语言时等跟随者也到了才算完成，两边同一帧换。包下载失败退到英文，英文也没有就显示键名，面板照常能用。取字用 `M(…)`，不叫 `T`，因为 `i18nKeys.test.ts` 拿所有 `T('…')` 去对本体的表。

### D362 图标名一次定完，没有图时用木块加首字母（2026-12-22）

199 个名字连同尺寸和描述写在 `iconList.ts`，类型就从清单来，写错编译不过。界面不等美术，美术交图时只加文件。已有同义图的先借用。横幅和牌是整张的图，画好后组件自动铺满，没画好时退回小图标。编号的含义写进存档，只能往后加，不能改。

### D363 外围界面的样式规矩由测试守着（2026-12-22）

`kitCss.test.ts` 读 `src/app/meta/**/*.css`：没有蓝色、没有模糊、动画只动 `transform` / `opacity`、尊重“减少动态”。阴影一律是实心的一阶。一行放不下的字由 `MetaFit` 自动缩小，面板不用自己调；`kitFit.test.ts` 用浏览器量来的字宽核对 13 种语言。

### D364 组件陈列页和量布局脚本（2026-12-22）

`?kit=1` 只在 localhost 的开发服务器上有，`main.ts` 里用 `import.meta.env.DEV` 挡住，正式构建整段去掉。`measure.mjs` 走完 13 种语言、两个尺寸。钩子只放在 `main.ts`：放进 `boot.ts` 会让打包器把启动包拆开。

D365 由集成会话用掉（面板 `deps` 的类型），D366–D369 没用到。

## 11. 共享文档要改的段落

- **`ENGINE.md`**，“Client frame loop”之前加一节：
  > ## Meta screens — `src/app/meta/ui/`
  > The meta systems' screens are DOM, apart from the menu's own overlays. `MetaShell` holds the five pages and the panel stack; each system hands in its panels through `src/app/meta/<system>/panels.ts` and its words through `lang/<code>.ts`, both found by glob. The components take plain data and callbacks and import nothing from `meta/core` but its contract files. Manual: `docs/meta/kit.md`.
- **`README.md`**，Layout 表 `src/app/` 之后加一行：
  > | `src/app/meta/ui/` | The meta screens' shell, components, words and icon list; `?kit=1` on localhost shows them all ([docs/meta/kit.md](docs/meta/kit.md)). |
- **`STATUS.md`**
  - Rules 里“The 13 language files”那条补一句：
    > A meta system's words are its own thirteen files in `src/app/meta/<system>/lang/` instead.
  - Documents 表加一行：
    > | [docs/meta/kit.md](docs/meta/kit.md) | Manual of the meta screens' components: parameters, examples, how to add a panel, words and icons. | current |
- **`META-DEV-PLAN.md`** 4.2 的“把各系统 `lang.ts` 并进现有的 i18n”改成“各系统 `lang/<语言>.ts`，按语言分包”。

## 12. 没做完、没验证的

- **壳没有挂进菜单**，这是 `home` 的事。接口只在陈列页和测试里跑过，没和真的菜单、对局来回切换过。
- **没有新画图标**，美术会话画。199 个里大部分现在是木块。
- **没有在真手机上看过**，只有桌面 Chrome 模拟尺寸。滚动手感、低端机帧率、Safari 都没试。
- **读屏软件没有试过**。按钮有名字，弹层有 `role="dialog"`，但没有真的听过。
- 11 种语言的文案是我写的，没有母语者看过；它们的截图没有逐张看。
- 陈列页的演示文字是拿现成的词凑的（比如“王城”出现三次），不代表真实文案。
- 各系统自己的文案长短不一，`kitFit.test.ts` 只核对 kit 自己的词；系统面板要靠第 8 节的脚本量。
