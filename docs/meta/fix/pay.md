# fix-pay 交付说明

## 1. 给 `fix-home` 的两个接口

先定下来的，`fix-home` 照这一节写。

### `Till.priced(id: string): boolean`

- `hub.till.priced('first_pack')`：现在能买，而且宿主给了这个商品的价格。同步，画界面时直接问。
- 商店不开（`till.open` 为假）、价格还没读到、读失败、宿主没给这个商品价格，都是 `false`。
- 价格由商店系统在 `open`、`day`、`match` 三个事件上读，读到之前是 `false`。没有“价格到了”的事件；战斗页每 5 秒重画一次（`BattlePage.ts` 的 `LOOK_MS`），入口最多晚 5 秒出现。想立刻出现就 `void hub.till.prices().then(draw)`：读到以后有缓存，不会多问宿主。

首充入口要改的一行，`src/app/meta/home/homeEntries.ts:37`：

```ts
// 原来
when: (hub) => hub.till.open && !hub.save.meta.pay.first, dot: () => false,
// 改成
when: (hub) => hub.till.priced('first_pack') && !hub.save.meta.pay.first, dot: () => false,
```

### 总线事件 `late`

`late: { id: string; items: readonly Reward[] }`，类型在 `metaBus.ts`，由 `till.ts` 发。

- **什么时候发**：`Till.restore()` 补发了一笔以前付过款的东西。货已经给了、存档已经写了，才发；排在同一笔的 `grant`、`purchase` 之后。一笔发一次。
- **不发**：玩家当面按按钮买到的（`Till.buy`）；以前发过、这次只是补一次消耗的。
- `items` 可能是空的：免广告、基金、战令这类不直接给东西的商品。提示要能只说一句“送到了”。
- 时机可能在页面刚打开、主页还没画出来的时候，也可能在对局里。只听事件会漏掉，所以没人看过的由商店系统先存着：`hub.registry.get('shop').late`（`waits` 有没有，`take()` 全部取走）。

主页怎么接，三行，放在 `BattlePage.build(ctx)` 里：

```ts
const desk = new Checkout(this.hub.registry.get('shop'), ctx); // ../shop/Checkout
void desk.late();                                              // 打开主页时，把没看过的显示一次
bus.on('late', () => void desk.late()),                        // 加进 this.off：主页开着时到的
```

`Checkout.late()` 取走一笔就显示一笔（有东西用 `ctx.gain`，没东西用 `ctx.toast`），标题是现成的 `shop.late`。商店页用的是同一个队列，所以主页和商店页加起来只提示一次。
