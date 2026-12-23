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
