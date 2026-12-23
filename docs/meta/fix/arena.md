# fix-arena：竞技场修复（0.12.2）

分支 `claude/fix-arena-a8bd25`，从 `fix` 的 9242c251 拉出。只改 `src/app/meta/arena/` 和本文件。

## 1. 段位名：给 `fix-pay` 和 `fix-tasks`

段位怎么叫、戴哪枚徽章，只在 `src/app/meta/arena/tierFace.ts` 说。引用：

```ts
import { bigName, tierIcon, tierName } from '../arena/tierFace';

/** 小段徽章。rank 0–15，越界取最近的。 */
export function tierIcon(rank: number): IconName;
/** 当前语言的小段名："Silver II"，王者没有级数。 */
export function tierName(rank: number): string;
/** 只要大段名："Silver"（3、4、5 都是它）。 */
export const bigName: (rank: number) => string;
```

这个文件不引用 `arena.ts` 和面板，不会带进多余的代码，也没有循环引用。13 种语言里三份文案逐字比过，词完全一样，换过来玩家看不出变化。

| 谁改 | 改哪里 |
|---|---|
| `fix-pay` | `pass/passWords.ts` 删 `STEP`、`tierName`、`tierIcon` 和随之没用的导入；`pass/FundPage.ts:16`、`pass/SeasonPage.ts:17`、`pass/panels.test.ts:18` 改从 `'../arena/tierFace'` 引入；`pass/lang/` 13 个文件删 `pass.tier.*` 六条 |
| `fix-tasks` | `tasks/AchievementsPanel.ts:22` 的 `` M(`tasks.tier.${a.n}`) `` 改成 `bigName(a.n)`；`tasks/lang/` 13 个文件删 `tasks.tier.3`、`tasks.tier.6`、`tasks.tier.15` |
