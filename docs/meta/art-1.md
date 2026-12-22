# art-1 交付说明：第 1–3 期的界面图标

第 1–3 期要用的图标全部画完，共 126 张成品，1227 KB，文件在 `src/app/meta/ui/icons/`。界面代码一行没改，放进去就生效。

第 4、5 期才用到的留给 `art-2`。期数照 `core/systems.ts` 的 `SYSTEM_LEVEL`（神器、天赋、突破、精英是第 4 期，装备、坐骑、皮肤、藏品是第 5 期）；一个图标由哪个系统先用到，就算哪一期。

## 1. 这一批画什么

| 期 | 图标 |
|---|---|
| 1 | 底栏 `nav_shop` `nav_units` `nav_battle` `nav_city` `nav_adventure` |
| 1 | 奖励 `rw_crowns` `rw_gems` `rw_ticket` `rw_plans` `rw_xp` `rw_card_0`…`rw_card_9` |
| 1 | 招募和兵种 `card_back` `card_common` `card_rare` `card_epic` `card_legendary` `card_any` `in_recruit` |
| 1 | 王城 `bld_castle` `bld_mine` `bld_tower` `bld_barracks`；矿车 `cart_empty` `cart_half` `cart_full` `in_idle` |
| 1 | 数值 `st_power` `st_hp` `st_dmg` `st_speed` `st_range` `st_wreck` `st_heal` `st_castle` `st_guard` `st_tower` `st_barracks` `st_train` `st_gold` `st_income` `st_store` |
| 1 | 主界面和生涯 `avatar` `in_road` `in_codex` `in_achievements` `in_board` `in_record` `in_settings` `slot_empty` `slot_locked`（没开放的页面和提示在用）、指挥官之路的箱子 `chest_*` 六张、30 级头像框 `rw_frame_8` |
| 1 | 横幅 `bn_campaign` `bn_daily` `bn_quick` `bn_online` |
| 2 | 竞技场 `in_arena` `bn_arena` `tier_*` 十六张、段位头像框 `rw_frame_1`…`rw_frame_5` |
| 2 | 远征 `rw_medal` `bn_exped` `buff_*` 六张；任务 `in_tasks` `in_checkin` |
| 3 | 入口 `in_season` `in_first` `in_month` `in_offer` `in_noads` `in_pass` `in_fund` `in_rankfund`；头像框 `rw_frame_6` `rw_frame_7` |
| 3 | 商品 `pack_gems_1`…`6` `pack_crowns_1`…`3` `pack_first` `pack_month` `pack_pass` `pack_offer` |

不画、留给 `art-2`：`rw_shard` `rw_forge` `rw_egg` `card_back_relic` `in_relics` `in_talent` `in_elite` `in_gear` `in_mounts` `in_skins` `in_sets` `bn_elite` `cls_*` `tl_*` `egg_*` `rw_breakcard_*` `rw_relic_*` `rw_gear_*` `rw_skin_*` `rw_piece_*` `mount_*`。

## 2. 还有没有借用和占位

- 第 1–3 期的名字没有借用、没有占位，全是新画的成品。
- 陈列页上还显示木块加首字母的，都是上面留给 `art-2` 的名字。
- 兵种图 `rw_card_0`…`rw_card_9` 用的是对局里的同一套模型，布料换成中性的绿色。原来借的是蓝方的图，现在兵种页、奖励格子里不再有蓝衣服。对局里的图没动。

## 3. 大小

| 项 | KB |
|---|---|
| 奖励、兵种、头像框 `rw_*`（24） | 148 |
| 入口 `in_*`（19） | 88 |
| 数值 `st_*`（15） | 66 |
| 底栏 `nav_*`（5） | 26 |
| 段位徽章 `tier_*`（16） | 172 |
| 箱子 `chest_*`（6） | 69 |
| 商品 `pack_*`（13） | 214 |
| 建筑 `bld_*`（4） | 112 |
| 矿车 `cart_*`（3） | 90 |
| 横幅 `bn_*`（6） | 154 |
| 增益牌 `buff_*`（6） | 47 |
| 卡背、空卡面、任选卡 `card_*`（6） | 22 |
| 指挥官头像、空位（3） | 21 |
| 合计 | 1227 |

首屏（主界面，竖屏）会取的 17 张合计 **99 KB**：底栏五张、`rw_crowns` `rw_gems` `st_power` `avatar`、段位徽章（按 `tier_king` 算，17 KB）、两侧入口 `in_first` `in_pass` `in_offer` `in_tasks` `in_checkin` `in_idle` `in_recruit`。

图片不进代码包，哪个界面显示哪张才取哪张（`MetaIcon.ts` 用的是 `?url&no-inline`）；首屏以外的要等翻到那一页、打开那个面板才下载。最重的是横幅（四张在冒险页的首屏）和 512 像素的建筑、礼包。

## 4. 怎么重出

需要 Blender 5.2 和带 Pillow、numpy、scipy、opencv 的 Python。都在仓库根目录运行；名字可以写成 `st_*` 这样的前缀。

```bash
"C:/Program Files/Blender Foundation/Blender 5.2/blender.exe" -b -P tools/art3d/icons.py -- --draft st_hp   # 草稿，几秒一张；去掉 --draft 是成品，5–30 秒一张
python tools/art3d/iconpost.py st_hp                    # 调色、描边、裁切，写进 src/app/meta/ui/icons/
python tools/art3d/iconsheet.py --big=300 看图.png st_hp st_dmg   # 大图加 40 px，浅底深底各一份
```

- 每次只开一个 Blender。全部成品连续出一遍约 25 分钟。
- 中间图在 `art/ui/render/`，不进 git，删了可以重出。
- 每张图写在哪个脚本里：`icon_base`（货币、券、图纸、战力、矿车）、`icon_nav`（底栏）、`icon_cards`（卡框、卡背）、`icon_entries`（入口、经验、勋章、空位）、`icon_stats`（数值）、`icon_rank`（段位、头像框）、`icon_troops`（兵种）、`icon_packs`（箱子、礼包）、`icon_town`（建筑、头像）、`icon_scenes`（横幅、增益牌）。公用的形状和颜色在 `iconkit` `iconparts` `iconplaces` `iconfolk` `iconstage`。
- 画法规则写在 `art/STYLE.md` 的 “Icons of the interface” 一节。
- `icon_troops` 只读兵种模型，不写它们的渲染目录。**不要用 `sprite.py` 出这批图**，它会重写所有兵。

## 5. 总览图

`art/ui/sheets/art-1-small.jpg`（小图标、徽章、建筑，每张带浅底和深底的 40 px）、`art/ui/sheets/art-1-wide.jpg`（横幅和牌）。

## 6. 检查过什么

- 每张都看过大图和 40 px，浅底深底各一份（总览图就是这么排的）；矿车三态另外比过 28 px。
- 陈列页 `?kit=1` 在 360×640 和 640×360 看过：图标清单、主界面、底栏、商店、兵种、王城、冒险、招募（翻开后）、三选一翻牌、远征增益牌。
- `measure.mjs` 跑过德、俄、意的 `recruit` 和 `rewards.flip`，中文的主界面、王城、冒险、增益牌，两种尺寸，0 条问题。它不查“名字压在卡框上”，这一项另外量了 13 种语言的全部兵种名，结果见第 7 节。
- 变基到 `meta` 的 `779d542` 之后，`npm run check` 全绿（201 个测试文件，1760 条）。

## 7. 给 art-2 和拼面板的会话

- **空卡面收窄了**：1/3 高处羊皮纸从第 10 像素开始（192 宽的 5 %，规定是 8 %），凹槽那圈暗线去掉了，四种稀有度一样。德语最长的 `Flammendrache` 正好整个落在纸面上。
- **还差界面一处小改动**（`parts.css`，不归这个会话）：`.m-side` 左右内边距只有 2 px，意大利语 `Colosso di pietra` 和西班牙语 `Coloso de Piedra` 会排成一行、两头各压住框约 2 px。加一条 `.m-root .m-flip.up:not(.whole) .m-side { padding-inline: 3.5px; }` 就会在词间换行；在陈列页里临时注入试过，13 种语言都不再压框。不要加到 6 px，那样 `Flammendrache` 会断成 `Flammendrach-e`。
- **`cart_half` 的金子抬到了车沿**，是平的一层；空、半满、满在 28 px 也一眼分得开。
- `iconList.ts` 的名字和描述没有发现问题，不用改。
- `art-2` 直接用同一套脚本：新建一个 `icon_*.py` 就会被自动读到。同类图用 `like=` 沿用同一个取景。神器碎片、紫宝石可以拿钻石段位的紫色材质。
- 横幅横屏时只露出中间一半高，`bn_quick` 两座城堡的塔尖和 `bn_daily` 的日历顶端在横屏会被裁掉一点，主体不受影响。
