# art-2 交付说明：第 4、5 期的图标、城堡皮肤、竞技场场地色调

`iconList.ts` 里的图标全部有图了，缺图清单为空。第 4 期 28 张、第 5 期 45 张，另有六套城堡皮肤的棋盘图。界面代码一行没改：图标放进去就生效；城堡皮肤要由 `skins` 会话接上（第 4 节）。

## 1. 画了什么

| 期 | 图标 |
|---|---|
| 4 | 神器 `rw_relic_1…5` `rw_shard` `card_back_relic` `in_relics` |
| 4 | 天赋 `in_talent` `tl_attack` `tl_defense` `tl_economy`；职业 `cls_melee` `cls_ranged` `cls_heavy` `cls_support` |
| 4 | 突破卡 `rw_breakcard_0…9`；精英关 `in_elite` `bn_elite` |
| 5 | 装备 `rw_gear_0…5` `rw_forge` `in_gear` |
| 5 | 坐骑 `mount_0…7` `egg_common` `egg_rare` `egg_epic` `rw_egg` `in_mounts` |
| 5 | 皮肤 `rw_skin_0…9`（0–5 是城堡，6–9 是旗帜）`in_skins`；藏品 `rw_piece_0…11` `in_sets` |

城堡皮肤：`autumn` 秋叶、`winter` 冰雪、`harvest` 丰收、`dragon` 巨龙、`ruins` 废墟、`royal` 王家，顺序就是 `rw_skin_0…5` 的编号。

总览图：`art/ui/sheets/art-2-phase4.jpg`、`art-2-phase5.jpg`、`art-2-castles.jpg`。

## 2. 大小

| 内容 | 张数 | 大小 | 何时下载 |
|---|---|---|---|
| 第 4 期图标 | 28 | 182 KB | 用到那张图的界面打开时 |
| 第 5 期图标 | 45 | 312 KB | 同上 |
| 城堡皮肤（两方一张） | 6 套 | 188 KB，每套 28–35 KB | 对局里有人穿时，只下那一套 |

- 首屏：图片一张不多。图标的网址表在主界面用的 `rewards` 块里，73 张图让它多约 1.4 KB（gzip）。
- 包体：图标多 494 KB。皮肤接上代码后再多 188 KB，现在没有代码引用，还没打进包。
- 显存：一套皮肤约 0.7 MB（424×303，带 mipmap），双方穿不同的就是两套。

## 3. 怎么重出

都在仓库根目录运行，每次只开一个 Blender。

```bash
python tools/art3d/iconmissing.py                       # 缺哪些图、多了哪些图；有就返回 1
"C:/Program Files/Blender Foundation/Blender 5.2/blender.exe" -b -P tools/art3d/icons.py -- --draft "mount_*"   # 去掉 --draft 是成品
python tools/art3d/iconpost.py "mount_*"                # 调色、描边、裁切，写进 icons/
python tools/art3d/iconsheet.py --big=300 看图.png "mount_*"

"C:/Program Files/Blender Foundation/Blender 5.2/blender.exe" -b -P tools/art3d/skins.py -- art/ui/render/castles          # 城堡皮肤，末尾可以写皮肤名只出一套
python tools/art3d/skinpost.py art/ui/render/castles    # 裁成和默认城堡同一块画布，写进 src/assets/castles/
```

名字多的时候写在同一条命令里：每次启动 Blender 都要先读完整个工具箱，电脑忙时光启动就要半分钟。

| 脚本 | 画什么 |
|---|---|
| `icon_relics` | 神器、碎片、神器卡背、神器入口 |
| `icon_talent` | 天赋树、三支、四个职业 |
| `icon_break` | 突破卡；人物用兵种模型，姿势在 `LOOK` |
| `icon_elite` | 精英关旗和横幅 |
| `icon_gear` `icon_eggs` `icon_mounts` `icon_pieces` `icon_skins` | 装备、蛋和鞍、坐骑、藏品、皮肤和旗帜 |
| `iconprops` | 这两期公用的形状 |
| `skins` `skinpost` | 城堡皮肤的模型、出图和裁切 |

`sprite.py` 只多了一行 `if __name__ == '__main__':`，好让 `skinpost.py` 用它的裁切和描边；出图结果不变。

## 4. 城堡皮肤怎么接（给 `skins` 会话）

现状：默认城堡 `base_blue`、`base_red` 各一张静止图，210×303，在首屏那一页图集 `atlas-0` 里。

**放哪里**：每套皮肤一个小文件 `src/assets/castles/<名字>.webp`，左边蓝方、右边红方。不进图集，理由有两条：

- `atlasPages.ts` 会把所有 `atlas-*` 文件都装进来，放进任何一页都等于人人都下载。
- 一局最多用到两套皮肤，进图集却要六套一起占显存。

**何时加载**：对局双方里有人穿了，才下载那一套；在菜单背后、开局之前取。没到就先画默认城堡，到了再换。首屏一个字节不加。

**怎么画**：两帧都是 210×303，第一帧从 x = 0 开始，第二帧从 x = 214 开始。画布、比例、站位和默认城堡逐像素对齐，只换贴图，不用改 `bldScale`、血条高度和阴影。三点注意：

- 贴图的 `label` 要写成 `base_blue` 或 `base_red`，旗子才会照常飘（`bldIdle.ts` 的 `flagsOf` 按名字找旗子的位置）。
- 用 `new URL` 或 `?url&no-inline` 取文件地址，不要 `import.meta.glob(..., { eager: true })` 出图片内容。
- `ImageSource` 的参数照抄 `art.ts` 装图集页的那几个：`alphaMode: 'premultiply-alpha-on-upload'`、`autoGenerateMipmaps: true`、`style.mipmapFilter = 'nearest'`、`autoGarbageCollect = false`。少了 mipmap，缩小后边缘会闪。
- 换图的口子只有一处：`Atlas.buildingTex('base', team)`。身体、受击闪光、影子和旗子都从它拿贴图。
- 屋顶、城垛帽和旗子始终是阵营色，敌我不会认错；不要再给皮肤整张染色。

**旗帜**（`rw_skin_6…9`）没有棋盘图：城堡上的旗子在手机上只有约 10 像素宽，画上徽记也看不出来，还会盖掉阵营色。旗帜只在界面里显示。

试过：在本机对局里临时把 `buildingTex('base', …)` 换成皮肤贴图，草地和雪地各开一局，站位、影子、飘旗、徽标都和默认城堡一样（`art-2-castles.jpg` 下排）。


## 5. 竞技场六张场地的色调

看法：把 `arena` 的 `src/view/arenaGround.ts` 借来，在本机把六张场地各打到第 50 秒，手机竖屏逐张看。前三张（青铜草地、白银沙漠、黄金雪地）沿用旧场地，不用改。后三张建议换成下面的数值，`water` 都不变。对比图 `art/ui/sheets/art-2-arenas.jpg`：上排现在，下排建议。

| 场地 | 现在的问题 | 改成 |
|---|---|---|
| 铂金 `arena-harvest` | 偏暗偏浊，棕色小兵和木头建筑陷进地里，不像丰收 | 提亮成熟麦田的黄绿 |
| 钻石 `arena-dawn` | 灰粉，和雪地只差一点 | 偏桃色一点，看得出是朝霞 |
| 王者 `arena-dusk` | 偏红，红方领地的底色不明显 | 往紫挪一小步。挪多了蓝方领地会变淡，试过，所以取中间值 |

```ts
// arena-harvest
top: [['#a89a4c', '#a6984b'], ['#9d8f45', '#9b8d44'], ['#91833d', '#8f813c']],
grid: '#85773a', side: '#5f5429', bg: '#322c16',
// arena-dawn（bg 不变）
top: [['#f2d8cc', '#f0d6ca'], ['#e9cdc1', '#e7cbbf'], ['#dfc1b6', '#ddbfb4']],
grid: '#cfb0a6', side: '#9c8077',
// arena-dusk
top: [['#92697f', '#90677d'], ['#875f75', '#855d73'], ['#7b556a', '#795368']],
grid: '#714d61', side: '#4d3341', bg: '#281a24',
```

用这组数值跑过 `arena` 自己的 `arenaGround.test.ts`（两两色差、阵营色差、明暗方向），4 项全过。改文件的事归 `arena`；已经合进 `meta` 的数值和我看的时候一样，建议照旧有效。同一份改动也放在共享笔记夹的 `art-2-arena-tones.diff`。

## 6. 给拼面板的会话

- `bn_elite` 的城堡在正中，字放两侧或底部。横屏只露出中间一半高，塔尖会被裁掉一点，和 `bn_quick` 一样。
- 突破卡是徽章（256²），不是卡面，不要套进卡框。
- `rw_relic_*` 从 1 数起，0 表示没有。
- `cls_*` 和 `tl_*` 是小图标尺寸，28 px 下验过；三支天赋的底色固定：攻击红、防御绿、经济金。
- `rw_skin_*` 上的绿色屋顶是中性色，不代表阵营。

## 7. 检查过什么

- 每张都看过大图、64、40 和 28 px，浅底深底各一份。
- 有没有东西碰到画布边缘，用脚本量过一遍。
- 六套皮肤两方各看过：大图，加上棋盘尺寸在草绿、沙黄、雪白三种底色上。
- `npm run check` 的四项在 rebase 到 `meta` 7e1b36c 后分开跑，全绿：类型、测试（2567 项通过）、文件长度、类。

## 8. 没做的

- 皮肤的加载和切换代码（归 `skins`）。
- 旗帜在棋盘上的样子（理由见第 4 节）。
