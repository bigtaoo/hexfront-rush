# copy 交付说明

外围系统 20 组文案，13 种语言，每种逐条读完并改好。起点 84205023，分支 `claude/copy`。没有加键、删键。

选词的规矩：旧文案里已上线的词优先；外围各系统之间有两种说法的，留用得多、说得准的那个；两样东西撞一个词的，改后来的那个（多数语言里竞技场段位和坐骑品阶同词，战令和招募券同词）。

自动检查加在 `src/app/meta/ui/metaCopy.test.ts`（5 项 × 13 种语言）：与英文一字不差的条目只许是白名单里的词；没有别的语言的字母；法、德的不换行空格，撇号，全角标点，土耳其语 `%{n}`；法、俄不许出现尊称，韩语陈述句不许用 해요 体；英文与旧文案一字不差的条目，译文也要与旧文案相同（同字不同义的列在 `APART`）。

## 1. 术语表

### 货币与奖励

| 中文 | en | zh | ru | es | pt | de | fr | tr | ja | ko | it | pl | id |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 王冠 | Crowns | 王冠 | Короны | Coronas | Coroas | Kronen | Couronnes | Taçlar | クラウン | 왕관 | Corone | Korony | Mahkota |
| 宝石 | Gems | 宝石 | Самоцветы | Gemas | Gemas | Edelsteine | Gemmes | Mücevherler | ジェム | 보석 | Gemme | Klejnoty | Permata |
| 招募券 | Recruit ticket | 招募券 | Свиток вербовки | Vale de reclutamiento | Vale de recrutamento | Anwerbeschein | Bon de recrutement | Toplama kuponu | 募兵券 | 모집권 | Buono reclutamento | Bilet werbunku | Kupon rekrut |
| 神器碎片 | Relic shard | 神器碎片 | Осколок реликвии | Fragmento de reliquia | Fragmento de relíquia | Reliktsplitter | Éclat de relique | Kutsal eşya parçası | 神器のかけら | 신기 조각 | Frammento di reliquia | Odłamek reliktu | Pecahan relik |
| 锻造石 | Forge stone | 锻造石 | Кузнечный камень | Piedra de forja | Pedra de forja | Schmiedestein | Pierre de forge | Demirci taşı | 鍛造石 | 단조석 | Pietra da forgia | Kamień kuźniczy | Batu tempa |
| 远征勋章 | Expedition medal | 远征勋章 | Медаль экспедиции | Medalla de expedición | Medalha de expedição | Feldzugsmedaille | Médaille d’expédition | Akın madalyası | 遠征勲章 | 원정 훈장 | Medaglia di spedizione | Medal wyprawy | Medali ekspedisi |
| 坐骑蛋 | Mount egg | 坐骑蛋 | Яйцо скакуна | Huevo de montura | Ovo de montaria | Reittier-Ei | Œuf de monture | Binek yumurtası | 騎獣の卵 | 탈것 알 | Uovo di cavalcatura | Jajo wierzchowca | Telur tunggangan |
| 指挥官经验 | Commander XP | 指挥官经验 | Опыт командира | XP de comandante | XP de comandante | Feldherrn-EP | XP de commandant | Komutan deneyimi | 指揮官経験値 | 지휘관 경험치 | EXP comandante | PD dowódcy | XP komandan |
| 兵种卡 | Troop card | 兵种卡 | Карта войск | Carta de tropa | Carta de tropa | Truppenkarte | Carte de troupe | Birlik kartı | 兵種カード | 병종 카드 | Carta truppa | Karta oddziału | Kartu pasukan |
| 头像框 | Avatar frame | 头像框 | Рамка портрета | Marco de avatar | Moldura de avatar | Porträtrahmen | Cadre d’avatar | Avatar çerçevesi | アイコン枠 | 프로필 테두리 | Cornice avatar | Ramka awatara | Bingkai avatar |
| 藏品 | Collectible | 藏品 | Экспонат | Pieza de colección | Item de coleção | Sammelstück | Objet de collection | Koleksiyon parçası | 収集品 | 수집품 | Pezzo da collezione | Eksponat | Barang koleksi |
| 皮肤 | Skin | 皮肤 | Облик | Aspecto | Visual | Skin | Apparence | Görünüm | スキン | 스킨 | Aspetto | Skórka | Tampilan |
| 神器 | Relic | 神器 | Реликвия | Reliquia | Relíquia | Relikt | Relique | Kutsal eşya | 神器 | 신기 | Reliquia | Relikt | Relik |
| 装备 | Gear | 装备 | Снаряжение | Equipo | Equipamento | Ausrüstung | Équipement | Teçhizat | 装備 | 장비 | Equipaggiamento | Ekwipunek | Perlengkapan |

### 系统名

| 中文 | en | zh | ru | es | pt | de | fr | tr | ja | ko | it | pl | id |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 兵种 | Troops | 兵种 | Войска | Tropas | Tropas | Truppen | Troupes | Birlikler | 兵種 | 병종 | Truppe | Wojska | Pasukan |
| 王城 | Castle | 王城 | Замок | Castillo | Castelo | Burg | Château | Kale | 王城 | 왕성 | Castello | Zamek | Kastel |
| 招募 | Recruit | 招募 | Вербовка | Reclutar | Recrutar | Anwerben | Recruter | Topla | 募兵 | 모집 | Recluta | Werbunek | Rekrut |
| 矿车 | Mine cart | 矿车 | Вагонетка | Vagoneta | Vagonete | Minenlore | Wagonnet | Maden vagonu | トロッコ | 광차 | Carrello | Wagonik | Kereta tambang |
| 奖励 | Rewards | 奖励 | Награды | Recompensas | Recompensas | Belohnungen | Récompenses | Ödüller | 報酬 | 보상 | Ricompense | Nagrody | Hadiah |
| 指挥官之路 | Commander road | 指挥官之路 | Путь командира | Ruta del comandante | Rota do comandante | Pfad des Feldherrn | Route du commandant | Komutan yolu | 指揮官の道 | 지휘관의 길 | Via del comandante | Droga dowódcy | Jalan komandan |
| 战斗 | Battle | 战斗 | Бой | Batalla | Batalha | Kampf | Combat | Savaş | バトル | 전투 | Battaglia | Bitwa | Tempur |
| 竞技场 | Arena | 竞技场 | Арена | Arena | Arena | Arena | Arène | Arena | アリーナ | 투기장 | Arena | Arena | Arena |
| 远征 | Expedition | 远征 | Экспедиция | Expedición | Expedição | Feldzug | Expédition | Akın | 遠征 | 원정 | Spedizione | Wyprawa | Ekspedisi |
| 任务 | Tasks | 任务 | Задания | Misiones | Missões | Aufgaben | Missions | Görevler | 任務 | 임무 | Missioni | Zadania | Misi |
| 商店 | Shop | 商店 | Магазин | Tienda | Loja | Laden | Boutique | Dükkân | ショップ | 상점 | Negozio | Sklep | Toko |
| 战令 | Season pass | 战令 | Сезонный пропуск | Pase de temporada | Passe de temporada | Saisonpass | Passe de saison | Sezon bileti | バトルパス | 시즌 패스 | Pass stagionale | Przepustka sezonu | Tiket musim |
| 神器 | Relics | 神器 | Реликвии | Reliquias | Relíquias | Relikte | Reliques | Kutsal eşyalar | 神器 | 신기 | Reliquie | Relikty | Relik |
| 天赋 | Talents | 天赋 | Таланты | Talentos | Talentos | Talente | Talents | Yetenekler | 才能 | 재능 | Talenti | Talenty | Bakat |
| 突破 | Breakthrough | 突破 | Прорыв | Despertar | Ascensão | Durchbruch | Éveil | Atılım | 突破 | 돌파 | Ascesa | Przełom | Terobosan |
| 精英战役 | Elite campaign | 精英战役 | Элитная кампания | Campaña élite | Campanha de elite | Elite-Kampagne | Campagne d’élite | Seçkin sefer | 精鋭キャンペーン | 정예 캠페인 | Campagna d’élite | Elitarna kampania | Kampanye elite |
| 装备 | Gear | 装备 | Снаряжение | Equipo | Equipamento | Ausrüstung | Équipement | Teçhizat | 装備 | 장비 | Equipaggiamento | Ekwipunek | Perlengkapan |
| 坐骑 | Mounts | 坐骑 | Скакуны | Monturas | Montarias | Reittiere | Montures | Binekler | 騎獣 | 탈것 | Cavalcature | Wierzchowce | Tunggangan |
| 皮肤 | Skins | 皮肤 | Облики | Aspectos | Visuais | Skins | Apparences | Görünümler | スキン | 스킨 | Aspetti | Skórki | Tampilan |

### 段位

| 中文 | en | zh | ru | es | pt | de | fr | tr | ja | ko | it | pl | id |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 青铜 | Bronze | 青铜 | Бронза | Bronce | Bronze | Bronze | Bronze | Bronz | ブロンズ | 브론즈 | Bronzo | Brąz | Perunggu |
| 白银 | Silver | 白银 | Серебро | Plata | Prata | Silber | Argent | Gümüş | シルバー | 실버 | Argento | Srebro | Perak |
| 黄金 | Gold | 黄金 | Золото | Oro | Ouro | Gold | Or | Altın | ゴールド | 골드 | Oro | Złoto | Emas |
| 铂金 | Platinum | 铂金 | Платина | Platino | Platina | Platin | Platine | Platin | プラチナ | 플래티넘 | Platino | Platyna | Platinum |
| 钻石 | Diamond | 钻石 | Алмаз | Diamante | Diamante | Diamant | Diamant | Elmas | ダイヤ | 다이아 | Diamante | Diament | Berlian |
| 王者 | King | 王者 | Король | Rey | Rei | König | Roi | Kral | キング | 킹 | Re | Król | Raja |

### 坐骑品阶、战力、战令三档、月卡

| 中文 | en | zh | ru | es | pt | de | fr | tr | ja | ko | it | pl | id |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 坐骑品阶 | {name}, grade {n} | {name}，{n} 品 | {name}, ступень {n} | {name}, grado {n} | {name}, grau {n} | {name}, Grad {n} | {name}, grade {n} | {name}, {n}. kademe | {name}　等級{n} | {name}, {n}단계 | {name}, grado {n} | {name}, stopień {n} | {name}, tingkat {n} |
| 战力 | Power | 战力 | Сила | Poder | Poder | Stärke | Puissance | Güç | 戦力 | 전투력 | Potenza | Siła | Kekuatan |
| 免费战令 | Free pass | 免费战令 | Бесплатный пропуск | Pase gratuito | Passe grátis | Gratis-Pass | Passe gratuit | Ücretsiz bilet | 無料パス | 무료 패스 | Pass gratuito | Darmowa przepustka | Tiket gratis |
| 进阶战令 | Advanced pass | 进阶战令 | Улучшенный пропуск | Pase avanzado | Passe avançado | Profi-Pass | Passe avancé | Gelişmiş bilet | 上級パス | 고급 패스 | Pass avanzato | Ulepszona przepustka | Tiket lanjutan |
| 至尊战令 | Supreme pass | 至尊战令 | Высший пропуск | Pase supremo | Passe supremo | Königspass | Passe suprême | Yüce bilet | 最上級パス | 최고급 패스 | Pass supremo | Najwyższa przepustka | Tiket agung |
| 月卡 | Month card | 月卡 | Месячная карта | Tarjeta mensual | Cartão mensal | Monatskarte | Carte mensuelle | Aylık kart | 月間カード | 월간 카드 | Carta mensile | Karta miesięczna | Kartu bulanan |
| 快速收取 | Quick haul | 快速收取 | Быстрый сбор | Carga rápida | Carga rápida | Schnellfuhre | Livraison express | Hızlı sevkiyat | 特急便 | 빠른 운반 | Carico rapido | Szybki kurs | Kiriman kilat |

### 品质（旧文案）

| 中文 | en | zh | ru | es | pt | de | fr | tr | ja | ko | it | pl | id |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 普通 | Common | 普通 | Обычная | Común | Comum | Gewöhnlich | Commune | Sıradan | コモン | 일반 | Comune | Zwykłe | Biasa |
| 稀有 | Rare | 稀有 | Редкая | Rara | Rara | Selten | Rare | Nadir | レア | 희귀 | Rara | Rzadkie | Langka |
| 史诗 | Epic | 史诗 | Эпическая | Épica | Épica | Episch | Épique | Destansı | エピック | 영웅 | Epica | Epickie | Epik |
| 传说 | Legendary | 传说 | Легендарная | Legendaria | Lendária | Legendär | Légendaire | Efsanevi | レジェンド | 전설 | Leggendaria | Legendarne | Legendaris |

### 兵种（旧文案）

| 中文 | en | zh | ru | es | pt | de | fr | tr | ja | ko | it | pl | id |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 民兵 | Militia | 民兵 | Ополченец | Miliciano | Miliciano | Milizionär | Milicien | Milis | 民兵 | 민병 | Miliziano | Ochotnik | Milisi |
| 投石手 | Slinger | 投石手 | Пращник | Hondero | Fundeiro | Schleuderer | Frondeur | Sapancı | 投石兵 | 투석병 | Fromboliere | Procarz | Pengumban |
| 盾卫 | Shieldbearer | 盾卫 | Щитоносец | Escudero | Escudeiro | Schildträger | Porte-bouclier | Kalkancı | 盾兵 | 방패병 | Scudiero | Tarczownik | Pembawa Perisai |
| 弓手 | Bowman | 弓手 | Лучник | Arquero | Arqueiro | Bogenschütze | Archer | Okçu | 弓兵 | 궁수 | Arciere | Łucznik | Pemanah |
| 食人魔 | Ogre Brute | 食人魔 | Огр-громила | Ogro Bruto | Ogro Brutamontes | Ogerschläger | Brute ogre | Zorba Ogre | オーガ | 오우거 장사 | Bruto ogre | Ogr Osiłek | Ogre Brutal |
| 雷法师 | Storm Adept | 雷法师 | Маг бури | Mago de Tormenta | Mago da Tempestade | Sturmmagier | Adepte de l'orage | Fırtına Büyücüsü | 嵐の術師 | 폭풍 술사 | Adepto della tempesta | Adept Burzy | Penyihir Badai |
| 岩石巨像 | Stone Colossus | 岩石巨像 | Каменный колосс | Coloso de Piedra | Colosso de Pedra | Steinkoloss | Colosse de pierre | Taş Kolos | 石の巨像 | 바위 거인 | Colosso di pietra | Kamienny Kolos | Raksasa Batu |
| 烈焰幼龙 | Flame Drake | 烈焰幼龙 | Огненный дракон | Draco Ígneo | Draco Flamejante | Flammendrache | Drake de feu | Alev Ejderi | 炎の竜 | 화염 드레이크 | Draco di fuoco | Ognisty Smok | Naga Api |
| 治疗兵 | Healer | 治疗兵 | Целитель | Sanador | Curandeiro | Heiler | Soigneur | Şifacı | 治癒師 | 치유사 | Guaritore | Uzdrowiciel | Penyembuh |
| 攻城槌 | Siege Ram | 攻城槌 | Таран | Ariete | Aríete | Rammbock | Bélier | Koçbaşı | 破城槌 | 공성추 | Ariete | Taran | Pendobrak |

### 建筑与战场（旧文案）

| 中文 | en | zh | ru | es | pt | de | fr | tr | ja | ko | it | pl | id |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 城堡 | Castle | 城堡 | Замок | Castillo | Castelo | Burg | Château | Kale | 城 | 성 | Castello | Zamek | Kastel |
| 金矿 | Gold mine | 金矿 | Золотой рудник | Mina de oro | Mina de ouro | Goldmine | Mine d'or | Altın madeni | 金鉱 | 금광 | Miniera d'oro | Kopalnia złota | Tambang emas |
| 兵营 | Barracks | 兵营 | Казарма | Cuartel | Quartel | Kaserne | Caserne | Kışla | 兵舎 | 병영 | Caserma | Koszary | Barak |
| 哨塔 | Watchtower | 哨塔 | Дозорная башня | Atalaya | Torre de vigia | Wachturm | Tour de guet | Gözcü kulesi | 物見塔 | 망루 | Torre di guardia | Wieża strażnicza | Menara pengawas |
| 守卫 | Guard | 守卫 | Страж | Guardia | Guarda | Wache | Garde | Muhafız | 衛兵 | 경비병 | Guardia | Strażnik | Penjaga |
| 宝箱 | Chest | 宝箱 | Сундук | Cofre | Baú | Truhe | Coffre | Sandık | 宝箱 | 상자 | Forziere | Skrzynia | Peti |
| 营地 | Camp | 营地 | Лагерь | Campamento | Acampamento | Lager | Camp | Kamp | 野営地 | 야영지 | Accampamento | Obóz | Perkemahan |
| 生命 | Health | 生命 | Здоровье | Vida | Vida | Leben | Vie | Can | 体力 | 체력 | Vita | Zdrowie | Nyawa |
| 伤害 | Damage | 伤害 | Урон | Daño | Dano | Schaden | Dégâts | Hasar | ダメージ | 피해 | Danno | Obrażenia | Serangan |
| 收入 | Income | 收入 | Доход | Ingresos | Renda | Einkommen | Revenu | Gelir | 収入 | 수입 | Rendita | Dochód | Pemasukan |
| 金币 | Gold | 金币 | Золото | Oro | Ouro | Gold | Or | Altın | ゴールド | 골드 | Oro | Złoto | Emas |
| 第 {s} 关 | Stage {s} | 第 {s} 关 | Этап {s} | Fase {s} | Fase {s} | Stufe {s} | Étape {s} | Aşama {s} | ステージ {s} | 스테이지 {s} | Livello {s} | Etap {s} | Tahap {s} |

### 装备部位

| 中文 | en | zh | ru | es | pt | de | fr | tr | ja | ko | it | pl | id |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 头盔 | Helmet | 头盔 | Шлем | Casco | Elmo | Helm | Casque | Miğfer | 兜 | 투구 | Elmo | Hełm | Helm |
| 护甲 | Armour | 护甲 | Доспех | Armadura | Armadura | Rüstung | Armure | Zırh | 鎧 | 갑옷 | Armatura | Zbroja | Zirah |
| 手套 | Gloves | 手套 | Перчатки | Guantes | Luvas | Handschuhe | Gants | Eldiven | 籠手 | 장갑 | Guanti | Rękawice | Sarung tangan |
| 靴子 | Boots | 靴子 | Сапоги | Botas | Botas | Stiefel | Bottes | Çizme | ブーツ | 장화 | Stivali | Buty | Sepatu bot |
| 武器 | Weapon | 武器 | Оружие | Arma | Arma | Waffe | Arme | Silah | 武器 | 무기 | Arma | Broń | Senjata |
| 戒指 | Ring | 戒指 | Кольцо | Anillo | Anel | Ring | Anneau | Yüzük | 指輪 | 반지 | Anello | Pierścień | Cincin |

## 2. 改了什么

“旧文案”指 `src/app/lang/`。只有法语和俄语动了旧文案，因为它们自己就混用两种称呼。

### 英语 en（6 条）

另有 2 条弯撇号改直撇号（`exped.until`、`relics.squadHp`），与旧文案一致。

| 键 | 原来 | 改成 | 为什么 |
|---|---|---|---|
| `mounts.source` | Eggs come from winning an expedition’s third match and from the season pass. | Eggs come from winning an expedition's third fight and from the season pass. | 远征里都叫 fight；撇号统一 |
| `rewards.flipHint` | One card is yours. All three are the same chance. | One card is yours. All three have the same chance. | are the same chance 不通 |
| `gear.slot.1` | Armor | Armour | 全游戏用英式拼写（colours、Defence） |
| `skins.from.passNow` | Last step of this season’s advanced pass. | Last level of this season's advanced pass. | 战令里叫 level，不叫 step |
| `skins.from.passNext` | Last step of next season’s advanced pass. | Last level of next season's advanced pass. | 战令里叫 level，不叫 step |
| `skins.from.passLater` | Last step of the advanced pass in a later season. | Last level of the advanced pass in a later season. | 战令里叫 level，不叫 step |

### 中文 zh（8 条）

| 键 | 原来 | 改成 | 为什么 |
|---|---|---|---|
| `home.expedSub` | 每天一次，连打 {n} 场 | 每天一次，连打 {n} 局 | 远征一场一律叫“局” |
| `mounts.source` | 赢下远征第三场和战令都会送蛋。 | 赢下远征第三局和战令都会送蛋。 | 远征一场一律叫“局” |
| `tasks.do.exped` | 打一场远征战斗 | 打一局远征 | 远征一场一律叫“局” |
| `exped.buff.wreck` | 攻城锤 | 攻城槌 | 旧文案兵种名是“攻城槌” |
| `relics.name.4` | 攻城锤 | 攻城槌 | 旧文案兵种名是“攻城槌” |
| `home.guideAdventure` | 每日挑战和快速对局在这里。 | 每日挑战和快速对战在这里。 | 旧文案入口名是“快速对战” |
| `units.source` | 出战时放过的兵种会带回自己的卡，招募也能得到。 | 对局里派出过的兵种会带回自己的卡，招募也能得到。 | “放过”会读成“饶过” |
| `arena.reading` | 读取中… | 加载中… | 与旧文案 boardLoading 同一句 |

### 俄语 ru（67 + 旧文案 20 条）

| 键 | 原来 | 改成 | 为什么 |
|---|---|---|---|
| `ascend.need` | Сначала доведите отряд до уровня {n} | Сначала подними отряд до уровня {n} | 称呼统一成 ты（旧文案主体用 ты，外围多数用 вы） |
| `ascend.source` | Впервые пройдите этап элитной кампании или переигрывайте один этап в день. | Впервые пройди этап элитной кампании или переигрывай один этап в день. | 称呼统一成 ты（旧文案主体用 ты，外围多数用 вы） |
| `city.away` | А пока вас нет, рудник приносит больше корон. | А пока тебя нет, рудник приносит больше корон. | 称呼统一成 ты（旧文案主体用 ты，外围多数用 вы） |
| `commander.grow` | Улучшайте войска и постройки, чтобы стать сильнее. | Улучшай войска и постройки, чтобы стать сильнее. | 称呼统一成 ты（旧文案主体用 ты，外围多数用 вы） |
| `commander.mine` | Ваша сила {n} | Твоя сила {n} | 称呼统一成 ты（旧文案主体用 ты，外围多数用 вы） |
| `commander.thanks` | Ваши звёзды принесли эти награды. Они уже у вас. | Твои звёзды принесли эти награды. Они уже у тебя. | 称呼统一成 ты（旧文案主体用 ты，外围多数用 вы） |
| `commander.frameArena` | Достигните ранга «{s}» на арене | Достигни ранга «{s}» на арене | 称呼统一成 ты（旧文案主体用 ты，外围多数用 вы） |
| `commander.frameLv` | Достигните {n}-го уровня командира | Достигни {n}-го уровня командира | 称呼统一成 ты（旧文案主体用 ты，外围多数用 вы） |
| `elite.side` | Войска, здания и замок соперника прокачаны, как и ваши | Войска, здания и замок соперника улучшены, как и твои | 称呼统一成 ты（旧文案主体用 ты，外围多数用 вы）；прокачаны 是俚语 |
| `elite.again` | Выиграйте этап ещё раз сегодня: карта и осколки | Выиграй этап ещё раз сегодня: карта и осколки | 称呼统一成 ты（旧文案主体用 ты，外围多数用 вы） |
| `elite.locked` | Выиграйте этап на «Сложно», чтобы открыть его здесь | Выиграй этап на «Сложно», чтобы открыть его здесь | 称呼统一成 ты（旧文案主体用 ты，外围多数用 вы） |
| `elite.short` | Рекомендуемая сила {n}, у вас {m} | Рекомендуемая сила {n}, у тебя {m} | 称呼统一成 ты（旧文案主体用 ты，外围多数用 вы） |
| `exped.mine` | Ваша сила | Твоя сила | 称呼统一成 ты（旧文案主体用 ты，外围多数用 вы） |
| `exped.buffs` | Выберите усиление | Выбери усиление | 称呼统一成 ты（旧文案主体用 ты，外围多数用 вы） |
| `mounts.of` | {name}, ранг {n} | {name}, ступень {n} | 坐骑品阶与竞技场段位都叫 ранг，坐骑改 ступень |
| `mounts.hint` | Перетащите скакуна на другого того же ранга, чтобы объединить их. | Перетащи скакуна на другого той же ступени, чтобы объединить их. | 称呼统一成 ты（旧文案主体用 ты，外围多数用 вы）；ранг→ступень |
| `mounts.none` | Скакунов пока нет. Положите яйцо в гнездо. | Скакунов пока нет. Положи яйцо в гнездо. | 称呼统一成 ты（旧文案主体用 ты，外围多数用 вы） |
| `mounts.full` | Места нет. Объедините двух скакунов одного ранга. | Места нет. Объедини двух скакунов одной ступени. | 称呼统一成 ты（旧文案主体用 ты，外围多数用 вы）；ранг→ступень |
| `mounts.top` | Ранг {n} — самый высокий. | Ступень {n} — самая высокая. | ранг→ступень |
| `mounts.swap` | Ранги разные: они поменяются местами. | Ступени разные: они поменяются местами. | ранг→ступень |
| `mounts.out` | Ждёт вас в загоне. | Ждёт тебя в загоне. | 称呼统一成 ты（旧文案主体用 ты，外围多数用 вы） |
| `mounts.eggRow` | {h} ч · ранг {n} · {p}% | {h} ч · ступень {n} · {p}% | ранг→ступень |
| `pass.full` | Вы дошли до последнего уровня. | Ты на последнем уровне. | 称呼统一成 ты（旧文案主体用 ты，外围多数用 вы）；过去时会带出性别，换成现在时 |
| `pass.hasKing` | У вас высший пропуск. | У тебя высший пропуск. | 称呼统一成 ты（旧文案主体用 ты，外围多数用 вы） |
| `pass.thanks` | {name}: теперь ваш! | {name}: теперь твой! | 称呼统一成 ты（旧文案主体用 ты，外围多数用 вы） |
| `pass.kept` | Пропуска и фонды хранятся в вашем сохранении: на этом устройстве и в облаке платформы, если оно есть. | Пропуска и фонды хранятся в твоём сохранении: на этом устройстве и в облаке платформы, если оно есть. | 称呼统一成 ты（旧文案主体用 ты，外围多数用 вы） |
| `pass.fund.growthHow` | Заплатите один раз и получайте самоцветы за уровни командира. Уже достигнутые уровни считаются. | Заплати один раз и получай самоцветы за уровни командира. Уже достигнутые уровни считаются. | 称呼统一成 ты（旧文案主体用 ты，外围多数用 вы） |
| `pass.fund.tierHow` | Заплатите один раз и получайте самоцветы за эти ранги арены. Уже достигнутые ранги считаются. | Заплати один раз и получай самоцветы за эти ранги арены. Уже достигнутые ранги считаются. | 称呼统一成 ты（旧文案主体用 ты，外围多数用 вы） |
| `pass.turn` | В конце месяца вы получите все достигнутые, но не забранные награды. Затем новый пропуск начнётся с уровня 0. | В конце месяца ты получишь все достигнутые, но не полученные награды. Затем новый пропуск начнётся с уровня 0. | 称呼统一成 ты（旧文案主体用 ты，外围多数用 вы） |
| `pass.paidOut` | Вы не забрали эти награды. Они уже ваши: | Эти награды остались незабранными. Они уже твои: | 称呼统一成 ты（旧文案主体用 ты，外围多数用 вы），避开带性别的过去时 |
| `pass.allTaken` | Вы забрали все достигнутые награды. | Все достигнутые награды получены. | 称呼统一成 ты（旧文案主体用 ты，外围多数用 вы），避开带性别的过去时 |
| `relics.what.4` | Ваши войска бьют сильнее, особенно по зданиям. | Твои войска бьют сильнее, особенно по зданиям. | 称呼统一成 ты（旧文案主体用 ты，外围多数用 вы） |
| `rewards.flipHint` | Одна карта ваша. Шансы у всех трёх равны. | Одна карта твоя. Шансы у всех трёх равны. | 称呼统一成 ты（旧文案主体用 ты，外围多数用 вы） |
| `rewards.lessStage` | Повтор лёгкого этапа (сила {need}, ваша {mine}): короны {pct}%, карты: {cards} | Повтор лёгкого этапа (сила {need}, твоя {mine}): короны {pct}%, карты: {cards} | 称呼统一成 ты（旧文案主体用 ты，外围多数用 вы） |
| `shop.monthRule` | Пропущенный день не вернуть. Купите заранее, и дни добавятся. | Пропущенный день не вернуть. Купи заранее, и дни добавятся. | 称呼统一成 ты（旧文案主体用 ты，外围多数用 вы） |
| `shop.monthFull` | У вас уже есть дни двух карт. | У тебя уже есть дни двух карт. | 称呼统一成 ты（旧文案主体用 ты，外围多数用 вы） |
| `shop.noadsText` | Покупается один раз и навсегда. Реклама, которую вы сами включаете ради наград, останется. | Покупается один раз и навсегда. Реклама, которую ты включаешь ради наград, останется. | 称呼统一成 ты（旧文案主体用 ты，外围多数用 вы） |
| `shop.why_tier` | Вы достигли нового ранга! | Достигнут новый ранг! | 称呼统一成 ты（旧文案主体用 ты，外围多数用 вы），避开带性别的过去时 |
| `shop.why_supply` | Несколько поражений подряд? Пополните запасы и вперёд. | Несколько поражений подряд? Пополни запасы и вперёд. | 称呼统一成 ты（旧文案主体用 ты，外围多数用 вы） |
| `shop.pick` | Выберите отряд | Выбери отряд | 称呼统一成 ты（旧文案主体用 ты，外围多数用 вы） |
| `shop.notBought` | Покупка не завершена. Если деньги списаны, вы получите товар при следующем запуске игры. | Покупка не завершена. Если деньги списаны, ты получишь товар при следующем запуске игры. | 称呼统一成 ты（旧文案主体用 ты，外围多数用 вы） |
| `shop.late` | Ваша покупка доставлена | Твоя покупка доставлена | 称呼统一成 ты（旧文案主体用 ты，外围多数用 вы） |
| `skins.own` | Каждый ваш облик даёт бонус, даже если не надет. | Каждый твой облик даёт бонус, даже если не надет. | 称呼统一成 ты（旧文案主体用 ты，外围多数用 вы） |
| `skins.flagNote` | Каждый ваш флаг даёт бонус, даже если не поднят. Флаги видны только в меню. Это не те знамёна, что открываются за звёзды. | Каждый твой флаг даёт бонус, даже если не поднят. Флаги видны только в меню. Это не те знамёна, что открываются за звёзды. | 称呼统一成 ты（旧文案主体用 ты，外围多数用 вы） |
| `skins.none` | Новый облик для вашего замка | Новый облик для твоего замка | 称呼统一成 ты（旧文案主体用 ты，外围多数用 вы） |
| `skins.from.passNow` | Последняя ступень улучшенного пропуска этого сезона. | Последний уровень улучшенного пропуска этого сезона. | 战令里叫 уровень，不叫 ступень（ступень 给坐骑） |
| `skins.from.passNext` | Последняя ступень улучшенного пропуска следующего сезона. | Последний уровень улучшенного пропуска следующего сезона. | 战令里叫 уровень，不叫 ступень（ступень 给坐骑） |
| `skins.from.passLater` | Последняя ступень улучшенного пропуска в одном из будущих сезонов. | Последний уровень улучшенного пропуска в одном из будущих сезонов. | 战令里叫 уровень，不叫 ступень（ступень 给坐骑） |
| `tasks.late` | Полные сундуки, которые вы не открыли, открыты за вас: | Полные сундуки, которые остались закрытыми, открыты за тебя: | 称呼统一成 ты（旧文案主体用 ты，外围多数用 вы），避开过去时 |
| `tasks.checkinHint` | Пропустили день? Продолжите с того же места. | День пропущен? Продолжай с того же места. | 称呼统一成 ты（旧文案主体用 ты，外围多数用 вы），避开过去时 |
| `tasks.ach.troopTop_d` | Поднимите войско до уровня {n} | Подними войско до уровня {n} | 称呼统一成 ты（旧文案主体用 ты，外围多数用 вы） |
| `tasks.ach.idle_d` | Опустошите вагонетку раз: {n} | Опустоши вагонетку раз: {n} | 称呼统一成 ты（旧文案主体用 ты，外围多数用 вы） |
| `tasks.ach.tier_d` | Достигните ранга «{name}» на арене | Достигни ранга «{name}» на арене | 称呼统一成 ты（旧文案主体用 ты，外围多数用 вы） |
| `tasks.ach.commander_d` | Достигните {n}-го уровня командира | Достигни {n}-го уровня командира | 称呼统一成 ты（旧文案主体用 ты，外围多数用 вы） |
| `ui.tapOn` | Нажмите, чтобы продолжить | Нажми, чтобы продолжить | 称呼统一成 ты（旧文案主体用 ты，外围多数用 вы） |
| `ui.flipOne` | Выберите карту | Выбери карту | 称呼统一成 ты（旧文案主体用 ты，外围多数用 вы） |
| `ui.career` | Ваш профиль | Твой профиль | 称呼统一成 ты（旧文案主体用 ты，外围多数用 вы） |
| `units.source` | Войска, которые вы выводите в бой, приносят свои карты. Ещё карты даёт вербовка. | Войска, которые ты выводишь в бой, приносят свои карты. Ещё карты даёт вербовка. | 称呼统一成 ты（旧文案主体用 ты，外围多数用 вы） |
| `home.lockStage` | Откроется после победы на уровне {s} | Откроется после победы на этапе {s} | 关卡旧文案叫 этап，уровень 是等级 |
| `home.freePull` | Бесплатный набор на сегодня готов | Бесплатная вербовка на сегодня готова | 招募统一叫 вербовка，набор 是礼包 |
| `home.tickets` | Билеты: {n} | Свитки: {n} | 与 ui.good.ticket「Свиток вербовки」同词 |
| `home.checkin` | Отметка | Подарок | 与 tasks.checkin「Подарок дня」同词；отметка 看不出是签到礼 |
| `home.dailyWins` | Побед в испытаниях дня | Побед в вызове дня | 每日挑战别处叫 вызов дня |
| `home.first` | Первый набор | Первая покупка | 与 shop.first 同名 |
| `idle.plus` | +{n} % | +{n}% | 百分号前不留空格，与别处一致 |
| `pass.has.frame` | Рамка для аватара | Рамка портрета | 头像框与 ui.good.frame 同名 |
| `ui.unlockAt` | Откроется на {n} уровне командира | Откроется на {n}-м уровне командира | 序数要带 -м |
| `boardEmpty`（旧文案） | Пока нет результатов: заработайте звёзды в кампании! | Пока нет результатов: заработай звёзды в кампании! | 旧文案里自己混用 вы，统一成 ты |
| `tapResume`（旧文案） | Нажмите, чтобы продолжить | Нажми, чтобы продолжить | 旧文案里自己混用 вы，统一成 ты |
| `ach_firstWin_d`（旧文案） | Победите ИИ | Победи ИИ | 旧文案里自己混用 вы，统一成 ты |
| `ach_sweep_d`（旧文案） | Победите, забрав все сундуки и лагеря | Победи, забрав все сундуки и лагеря | 旧文案里自己混用 вы，统一成 ты |
| `ach_legend_d`（旧文案） | Получите легендарную казарму | Получи легендарную казарму | 旧文案里自己混用 вы，统一成 ты |
| `ach_blitz_d`（旧文案） | Победите за 2:30 | Победи за 2:30 | 旧文案里自己混用 вы，统一成 ты |
| `ach_chapter_d`（旧文案） | Соберите все звёзды главы | Собери все звёзды главы | 旧文案里自己混用 вы，统一成 ты |
| `ach_streak_d`（旧文案） | Выиграйте вызов дня 3 дня подряд | Выиграй вызов дня 3 дня подряд | 旧文案里自己混用 вы，统一成 ты |
| `ach_brutal_d`（旧文案） | Выиграйте быстрый бой на уровне «Жестоко» | Выиграй быстрый бой на уровне «Жестоко» | 旧文案里自己混用 вы，统一成 ты |
| `ach_horde_d`（旧文案） | Держите 50 бойцов на поле одновременно | Держи 50 бойцов на поле одновременно | 旧文案里自己混用 вы，统一成 ты |
| `ach_campaign_d`（旧文案） | Пройдите все 42 этапа | Пройди все 42 этапа | 旧文案里自己混用 вы，统一成 ты |
| `ach_hardChapter_d`（旧文案） | Выиграйте все 7 этапов главы на «Сложно» | Выиграй все 7 этапов главы на «Сложно» | 旧文案里自己混用 вы，统一成 ты |
| `sureTap`（旧文案） | Нажмите ещё раз для подтверждения | Нажми ещё раз для подтверждения | 旧文案里自己混用 вы，统一成 ты |
| `how1h`（旧文案） | Открывайте карты | Открывай карты | 旧文案里自己混用 вы，统一成 ты |
| `how2h`（旧文案） | Стройте | Строй | 旧文案里自己混用 вы，统一成 ты |
| `how3h`（旧文案） | Осмотритесь | Осмотрись | 旧文案里自己混用 вы，统一成 ты |
| `cxr_bowman`（旧文案） | Дальний лучник; держите за щитом. | Дальний лучник; держи за щитом. | 旧文案里自己混用 вы，统一成 ты |
| `cxr_base`（旧文案） | Ваш замок: чеканит золото и держит стража; матч проигран, когда падут все здания. | Твой замок: чеканит золото и держит стража; матч проигран, когда падут все здания. | 旧文案里自己混用 вы，统一成 ты |
| `cx_figure`（旧文案） | Рядом с логотипом: {u}, ваш самый опытный отряд | Рядом с логотипом: {u}, твой самый опытный отряд | 旧文案里自己混用 вы，统一成 ты |
| `cx_figureNone`（旧文案） | Доведите отряд до мастерства 2, и он встанет рядом с логотипом | Доведи отряд до мастерства 2, и он встанет рядом с логотипом | 旧文案里自己混用 вы，统一成 ты |

### 西班牙语 es（26 条）

| 键 | 原来 | 改成 | 为什么 |
|---|---|---|---|
| `arena.promoHint` | Gana para llegar a {s}. Si pierdes, conservas el {n} % de tus puntos. | Gana para llegar a {s}. Si pierdes, conservas el {n}% de tus puntos. | 百分号写法统一（旧文案和其余各处不空格） |
| `arena.promoLost` | Conservas el {n} % de tus puntos. Llena la barra para volver a intentarlo. | Conservas el {n}% de tus puntos. Llena la barra para volver a intentarlo. | 百分号写法统一 |
| `idle.plus` | +{n} % | +{n}% | 百分号写法统一 |
| `mounts.helper` | Apoyo, {n} % | Apoyo, {n}% | 百分号写法统一 |
| `mounts.eggRow` | {h} h · grado {n} · {p} % | {h} h · grado {n} · {p}% | 百分号写法统一 |
| `rewards.lessStage` | Fase fácil repetida (poder {need}, el tuyo {mine}): {pct} % de coronas, {cards} cartas | Fase fácil repetida (poder {need}, el tuyo {mine}): {pct}% de coronas, {cards} cartas | 百分号写法统一 |
| `ui.sys.ascend` | Ascenso | Despertar | “突破”原来也叫 ascenso，和竞技场晋级同词 |
| `ui.good.breakcard` | Carta de ascenso | Carta de despertar | “突破”原来也叫 ascenso，和竞技场晋级同词：和“晋级礼包 Pack de ascenso”分不开 |
| `ascend.plain` | Cada ascenso suma vida y daño: {p} por ahora. | Cada despertar suma vida y daño: {p} por ahora. | 突破改叫 despertar |
| `ascend.short` | Cartas de ascenso que faltan: {n} | Cartas de despertar que faltan: {n} | 突破改叫 despertar |
| `ascend.spare` | Los tres ascensos están hechos. Cada carta de más se convierte en {n} coronas. | Los tres despertares están hechos. Cada carta de más se convierte en {n} coronas. | 突破改叫 despertar |
| `ascend.source` | Gana una etapa de la campaña élite por primera vez o repite una cada día. | Gana una fase de la campaña élite por primera vez o repite una cada día. | 关卡统一叫 fase（旧文案 stageN） |
| `gear.holdHint` | Toca una para conservarla. Gemas por cada una: {n}. | Toca uno para conservarlo. Gemas por cada uno: {n}. | 词条 bono 是阳性，原来写成阴性 |
| `gear.keepOld` | Las de antes | Los de antes | 词条 bono 是阳性，原来写成阴性 |
| `gear.takeNew` | Las nuevas | Los nuevos | 词条 bono 是阳性，原来写成阴性 |
| `home.lockStage` | Gana el nivel {s} para abrirlo | Gana la fase {s} para abrirlo | 关卡统一叫 fase |
| `home.freePull` | Tu recluta gratis de hoy está lista | Tu reclutamiento gratis de hoy está listo | recluta 是“新兵” |
| `home.tickets` | Boletos: {n} | Vales: {n} | 和物品名 Vale 统一 |
| `ui.good.ticket` | Vale de recluta | Vale de reclutamiento | recluta 是“新兵” |
| `home.checkin` | Registro | Regalo | Registro 是“注册”；签到统一叫 regalo diario |
| `idle.bonus` | Bonificación | Bono | 加成统一叫 bono |
| `mounts.hatch` | Sacar | Eclosionar | Sacar 是“拿出来” |
| `pass.grow` | La actividad de tus tareas sube el pase. | La actividad de tus misiones sube el pase. | 任务统一叫 misiones |
| `home.dailyWins` | Desafíos diarios ganados | Retos diarios ganados | 每日挑战旧文案叫 reto diario |
| `home.guideAdventure` | Aquí están el desafío diario y las partidas rápidas. | Aquí están el reto diario y las partidas rápidas. | 每日挑战旧文案叫 reto diario |
| `rewards.xp` | +{n} de experiencia | +{n} XP | 与 ui.good.xp 的 XP 同词，结算条上也短一截 |

### 葡萄牙语 pt（11 条）

| 键 | 原来 | 改成 | 为什么 |
|---|---|---|---|
| `home.arenaSub` | Vença para subir de nível | Vença para subir de ranque | 段位统一叫 ranque，nível 是等级 |
| `arena.roadWait` | {n} para coletar | {n} para resgatar | 领取统一叫 resgatar（和按钮一致） |
| `arena.roadDone` | Tudo coletado | Tudo resgatado | 领取统一叫 resgatar |
| `mounts.source` | Os ovos vêm da vitória na terceira partida da expedição e do passe de temporada. | Os ovos vêm da vitória na terceira luta da expedição e do passe de temporada. | 远征一场统一叫 luta |
| `tasks.do.exped` | Lutar uma batalha de expedição | Travar uma luta de expedição | 远征一场统一叫 luta；“lutar uma batalha”不通 |
| `home.tickets` | Bilhetes: {n} | Vales: {n} | 和物品名 Vale 统一 |
| `ui.good.ticket` | Vale de recruta | Vale de recrutamento | recruta 是“新兵” |
| `home.checkin` | Presença | Presente | 和签到面板 Presente diário 统一 |
| `mounts.hatch` | Tirar | Chocar | Tirar 是“拿掉”，和“卸下”按钮同词 |
| `pass.grow` | A atividade das tarefas aumenta o nível do passe. | A atividade das missões aumenta o nível do passe. | 任务统一叫 missões |
| `rewards.xp` | +{n} de experiência | +{n} XP | 与 ui.good.xp 的 XP 同词，结算条上也短一截 |

### 德语 de（28 条）

另有 14 条只把 `{n} %` 中间的普通空格改成不换行空格。

| 键 | 原来 | 改成 | 为什么 |
|---|---|---|---|
| `arena.leaveLoses` | Wer das Spiel verlässt, verliert. | Wer das Match verlässt, verliert. | “Spiel verlassen”会读成退出游戏；单局统一叫 Match |
| `arena.leftLost` | Du hast ein Spiel verlassen: {n} Punkte | Du hast ein Match verlassen: {n} Punkte | 单局统一叫 Match |
| `ascend.source` | Gewinne eine Etappe der Elite-Kampagne zum ersten Mal oder spiele täglich eine noch einmal. | Gewinne eine Stufe der Elite-Kampagne zum ersten Mal oder spiele täglich eine noch einmal. | 关卡统一叫 Stufe（旧文案 stageN） |
| `ascend.c.support` | Hilfe | Support | Hilfe 会读成“帮助” |
| `home.lockStage` | Öffnet nach einem Sieg in Level {s} | Öffnet nach einem Sieg in Stufe {s} | 关卡统一叫 Stufe |
| `home.freePull` | Die Gratis-Rekrutierung für heute ist bereit | Heute kannst du noch einmal gratis anwerben | 招募统一叫 Anwerben |
| `home.tickets` | Tickets: {n} | Scheine: {n} | 商店入口的小字，原词太长；别的语言也只说"券" |
| `ui.good.ticket` | Werbeschein | Anwerbeschein | Werbeschein 会读成“广告券” |
| `home.checkin` | Tagesgabe | Tagesbonus | 签到一个词，入口和面板一致 |
| `tasks.checkin` | Tägliche Anmeldung | Tagesbonus | Anmeldung 会读成登录或注册 |
| `tasks.ach.checkins_d` | Melde dich an {n} Tagen an | Hol dir an {n} Tagen den Tagesbonus | 跟签到改名 |
| `pass.has.frame` | Ein Avatarrahmen | Ein Porträtrahmen | 头像框统一叫 Porträtrahmen |
| `relics.one` | Ein Relikt kommt in jedes Spiel mit. | Ein Relikt kommt in jedes Match mit. | 单局统一叫 Match |
| `rewards.levelUp` | Kommandant Stufe {n}! | Feldherrnstufe {n}! | 指挥官统一叫 Feldherr |
| `rewards.lessOnline` | {n} Online-Spiele am Tag zahlen voll. Danach gibt es nur Erfahrung. | {n} Online-Matches am Tag zahlen voll. Danach gibt es nur Erfahrung. | 单局统一叫 Match |
| `shop.why_cards` | Einer Truppe fehlt nicht mehr viel zum nächsten Level. Die Karten sind hier. | Einer Truppe fehlt nicht mehr viel zur nächsten Stufe. Die Karten sind hier. | 等级统一叫 Stufe |
| `shop.times` | {x}-mal so viel wie Edelsteine zu diesem Preis | {x}-mal so viel wert wie Edelsteine zu diesem Preis | 原句缺 wert，读不出在比什么 |
| `skins.from.piece` | Ein Sammelstück für je {n} gewonnene Spiele. | Ein Sammelstück für je {n} gewonnene Matches. | 单局统一叫 Match |
| `talent.crowns` | Kronen pro Partie | Kronen pro Match | 单局统一叫 Match |
| `mounts.of` | {name}, Rang {n} | {name}, Grad {n} | 坐骑品阶与竞技场段位都叫 Rang，坐骑改 Grad |
| `mounts.hint` | Zieh ein Reittier auf ein anderes vom selben Rang, um sie zu verschmelzen. | Zieh ein Reittier auf ein anderes vom selben Grad, um sie zu verschmelzen. | 坐骑品阶与竞技场段位都叫 Rang，坐骑改 Grad |
| `mounts.full` | Alles voll. Verschmilz zwei Reittiere vom selben Rang. | Alles voll. Verschmilz zwei Reittiere vom selben Grad. | 坐骑品阶与竞技场段位都叫 Rang，坐骑改 Grad |
| `mounts.top` | Rang {n} ist der höchste. | Grad {n} ist der höchste. | 坐骑品阶与竞技场段位都叫 Rang，坐骑改 Grad |
| `mounts.swap` | Verschiedene Ränge: Sie tauschen die Plätze. | Verschiedene Grade: Sie tauschen die Plätze. | 坐骑品阶与竞技场段位都叫 Rang，坐骑改 Grad |
| `mounts.eggRow` | {h} Std. · Rang {n} · {p} % | {h} Std. · Grad {n} · {p} % | 坐骑品阶与竞技场段位都叫 Rang，坐骑改 Grad |
| `rewards.xp` | +{n} Erfahrung | +{n} EP | 与 ui.good.xp 的 EP 同词 |
| `arena.search` | Gegner wird gesucht… | Gegner wird gesucht … | 德语省略号前空一格，旧文案如此 |
| `arena.reading` | Wird geladen… | Wird geladen … | 德语省略号前空一格，旧文案如此 |

### 法语 fr（106 + 旧文案 16 条）

另有 71 条只把 `: ; ! ? » %` 前、`«` 后的普通空格改成不换行空格，6 条把直撇号改成 ’（其中有的同时改了空格）。旧文案仍用直撇号，没动。

| 键 | 原来 | 改成 | 为什么 |
|---|---|---|---|
| `home.tickets` | Tickets : {n} | Bons : {n} | 和物品名 Bon 统一 |
| `ui.good.ticket` | Bon de recrue | Bon de recrutement | Bon de recrue 不成词 |
| `home.checkin` | Présence | Cadeau | 和签到面板 Cadeau du jour 统一 |
| `home.lockStage` | S'ouvre après une victoire au niveau {s} | S’ouvre après une victoire à l’étape {s} | 关卡统一叫 étape（旧文案 stageN） |
| `gear.worn` | Porté | Portée | 和 Celle-ci、pièce 一致，阴性 |
| `arena.promoHint` | Gagnez pour atteindre {s}. En cas de défaite, vous gardez {n} % de vos points. | Gagne pour atteindre {s}. En cas de défaite, tu gardes {n} % de tes points. | 称呼统一成 tu（旧文案主体用 tu，外围用 vous） |
| `arena.promoLost` | Vous gardez {n} % de vos points. Remplissez la barre pour réessayer. | Tu gardes {n} % de tes points. Remplis la barre pour réessayer. | 称呼统一成 tu（旧文案主体用 tu，外围用 vous） |
| `arena.leftLost` | Vous avez quitté une partie : {n} points | Tu as quitté une partie : {n} points | 称呼统一成 tu（旧文案主体用 tu，外围用 vous） |
| `arena.seasonNow` | Vous commencez la nouvelle saison en {s}. | Tu commences la nouvelle saison en {s}. | 称呼统一成 tu（旧文案主体用 tu，外围用 vous） |
| `arena.seasonPaid` | Votre récompense a été ajoutée automatiquement. | Ta récompense a été ajoutée automatiquement. | 称呼统一成 tu（旧文案主体用 tu，外围用 vous） |
| `ascend.source` | Remportez une étape de la campagne d’élite pour la première fois, ou rejouez-en une chaque jour. | Remporte une étape de la campagne d’élite pour la première fois, ou rejoues-en une chaque jour. | 称呼统一成 tu（旧文案主体用 tu，外围用 vous） |
| `city.away` | Elle rapporte aussi plus de couronnes en votre absence. | Elle rapporte aussi plus de couronnes en ton absence. | 称呼统一成 tu（旧文案主体用 tu，外围用 vous） |
| `commander.grow` | Améliorez troupes et bâtiments pour gagner en puissance. | Améliore troupes et bâtiments pour gagner en puissance. | 称呼统一成 tu（旧文案主体用 tu，外围用 vous） |
| `commander.mine` | Votre puissance {n} | Ta puissance {n} | 称呼统一成 tu（旧文案主体用 tu，外围用 vous） |
| `commander.thanks` | Vos étoiles vous ont valu ces récompenses. Elles sont déjà à vous. | Tes étoiles t’ont valu ces récompenses. Elles sont déjà à toi. | 称呼统一成 tu（旧文案主体用 tu，外围用 vous） |
| `commander.star` | Toutes vos étoiles : {n} | Toutes tes étoiles : {n} | 称呼统一成 tu（旧文案主体用 tu，外围用 vous） |
| `commander.frameArena` | Atteignez le rang {s} dans l’arène | Atteins le rang {s} dans l’arène | 称呼统一成 tu（旧文案主体用 tu，外围用 vous） |
| `commander.frameLv` | Atteignez le niveau {n} de commandant | Atteins le niveau {n} de commandant | 称呼统一成 tu（旧文案主体用 tu，外围用 vous） |
| `elite.side` | L’armée, les bâtiments et le château adverses sont améliorés, comme les vôtres | L’armée, les bâtiments et le château adverses sont améliorés, comme les tiens | 称呼统一成 tu（旧文案主体用 tu，外围用 vous） |
| `elite.again` | Regagnez une étape aujourd’hui : une carte et des éclats | Regagne une étape aujourd’hui : une carte et des éclats | 称呼统一成 tu（旧文案主体用 tu，外围用 vous） |
| `elite.locked` | Gagnez une étape en Difficile pour l’ouvrir ici | Gagne une étape en Difficile pour l’ouvrir ici | 称呼统一成 tu（旧文案主体用 tu，外围用 vous） |
| `elite.short` | Puissance conseillée {n}, la vôtre {m} | Puissance conseillée {n}, la tienne {m} | 称呼统一成 tu（旧文案主体用 tu，外围用 vous） |
| `exped.mine` | Votre puissance | Ta puissance | 称呼统一成 tu（旧文案主体用 tu，外围用 vous） |
| `exped.buffs` | Choisissez un bonus | Choisis un bonus | 称呼统一成 tu（旧文案主体用 tu，外围用 vous） |
| `gear.entry` | Renforce toute votre armée | Renforce toute ton armée | 称呼统一成 tu（旧文案主体用 tu，外围用 vous） |
| `gear.source` | Gagnez dans l’arène ou en expédition pour trouver de l’équipement. | Gagne dans l’arène ou en expédition pour trouver de l’équipement. | 称呼统一成 tu（旧文案主体用 tu，外围用 vous） |
| `gear.better` | Mieux que ce que vous portez | Mieux que ce que tu portes | 称呼统一成 tu（旧文案主体用 tu，外围用 vous） |
| `gear.salvageOne` | {name} : vous recevez des pierres de forge, {n}. La pièce disparaît pour toujours. | {name} : tu reçois des pierres de forge, {n}. La pièce disparaît pour toujours. | 称呼统一成 tu（旧文案主体用 tu，外围用 vous） |
| `gear.salvageForged` | {name} : vous recevez des pierres de forge, {n}, et toutes les couronnes dépensées pour la forge. La pièce disparaît pour toujours. | {name} : tu reçois des pierres de forge, {n}, et toutes les couronnes dépensées pour la forge. La pièce disparaît pour toujours. | 称呼统一成 tu（旧文案主体用 tu，外围用 vous） |
| `gear.spared` | Les pièces verrouillées et celles meilleures que les vôtres sont gardées. | Les pièces verrouillées et celles meilleures que les tiennes sont gardées. | 称呼统一成 tu（旧文案主体用 tu，外围用 vous） |
| `gear.safe` | Vous voyez les nouveaux bonus, puis vous choisissez. Les anciens ne sont pas perdus. | Tu vois les nouveaux bonus, puis tu choisis. Les anciens ne sont pas perdus. | 称呼统一成 tu（旧文案主体用 tu，外围用 vous） |
| `gear.holdHint` | Touchez un bonus pour le garder. Gemmes par bonus : {n}. | Touche un bonus pour le garder. Gemmes par bonus : {n}. | 称呼统一成 tu（旧文案主体用 tu，外围用 vous） |
| `gear.choose` | Lesquels voulez-vous ? | Lesquels veux-tu ? | 称呼统一成 tu（旧文案主体用 tu，外围用 vous） |
| `home.lockTutorial` | Terminez d'abord le tutoriel | Termine d’abord le tutoriel | 称呼统一成 tu（旧文案主体用 tu，外围用 vous） |
| `home.quickSub` | Une partie, vous choisissez le rival | Une partie, tu choisis le rival | 称呼统一成 tu（旧文案主体用 tu，外围用 vous） |
| `home.guideUnits` | Nouveau : vos troupes. Les cartes les renforcent. | Nouveau : tes troupes. Les cartes les renforcent. | 称呼统一成 tu（旧文案主体用 tu，外围用 vous） |
| `home.guideRaise` | Cette troupe peut monter de niveau. Touchez-la. | Cette troupe peut monter de niveau. Touche-la. | 称呼统一成 tu（旧文案主体用 tu，外围用 vous） |
| `home.guideRaiseNow` | Améliorez-la ici. Elle sera plus forte à chaque partie. | Améliore-la ici. Elle sera plus forte à chaque partie. | 称呼统一成 tu（旧文案主体用 tu，外围用 vous） |
| `home.guideCity` | Nouveau : votre château. Ses bâtiments vous renforcent. | Nouveau : ton château. Ses bâtiments te renforcent. | 称呼统一成 tu（旧文案主体用 tu，外围用 vous） |
| `home.guideIdle` | Nouveau : le wagonnet. Il se remplit en votre absence. | Nouveau : le wagonnet. Il se remplit en ton absence. | 称呼统一成 tu（旧文案主体用 tu，外围用 vous） |
| `home.arenaSub` | Gagnez pour monter de rang | Gagne pour monter de rang | 称呼统一成 tu（旧文案主体用 tu，外围用 vous） |
| `mounts.hint` | Faites glisser une monture sur une autre du même rang pour les fusionner. | Fais glisser une monture sur une autre du même grade pour les fusionner. | 坐骑品阶与竞技场段位都叫 rang，坐骑改 grade；称呼统一成 tu |
| `mounts.none` | Pas encore de monture. Placez un œuf dans un nid. | Pas encore de monture. Place un œuf dans un nid. | 称呼统一成 tu（旧文案主体用 tu，外围用 vous） |
| `mounts.full` | Plus de place. Fusionnez deux montures du même rang. | Plus de place. Fusionne deux montures du même grade. | 坐骑品阶与竞技场段位都叫 rang，坐骑改 grade；称呼统一成 tu |
| `mounts.out` | Elle vous attend à l’écurie. | Elle t’attend à l’écurie. | 称呼统一成 tu（旧文案主体用 tu，外围用 vous） |
| `pass.grow` | L'activité de vos missions fait monter le passe. | L’activité de tes missions fait monter le passe. | 称呼统一成 tu（旧文案主体用 tu，外围用 vous） |
| `pass.full` | Vous avez atteint le dernier niveau. | Tu as atteint le dernier niveau. | 称呼统一成 tu（旧文案主体用 tu，外围用 vous） |
| `pass.hasKing` | Vous avez le passe suprême. | Tu as le passe suprême. | 称呼统一成 tu（旧文案主体用 tu，外围用 vous） |
| `pass.thanks` | {name} : il est à vous ! | {name} : il est à toi ! | 称呼统一成 tu（旧文案主体用 tu，外围用 vous） |
| `pass.kept` | Les passes et les fonds sont dans votre sauvegarde : sur cet appareil et dans le cloud de la plateforme, si elle en a un. | Les passes et les fonds sont dans ta sauvegarde : sur cet appareil et dans le cloud de la plateforme, si elle en a un. | 称呼统一成 tu（旧文案主体用 tu，外围用 vous） |
| `pass.fund.growthHow` | Payez une fois et prenez des gemmes quand votre commandant monte de niveau. Les niveaux déjà atteints comptent. | Paie une fois et prends des gemmes quand ton commandant monte de niveau. Les niveaux déjà atteints comptent. | 称呼统一成 tu（旧文案主体用 tu，外围用 vous） |
| `pass.fund.tierHow` | Payez une fois et prenez des gemmes pour chacun de ces rangs d'arène. Les rangs déjà atteints comptent. | Paie une fois et prends des gemmes pour chacun de ces rangs d’arène. Les rangs déjà atteints comptent. | 称呼统一成 tu（旧文案主体用 tu，外围用 vous） |
| `pass.turn` | À la fin du mois, vous recevez toutes les récompenses atteintes et non prises. Puis un nouveau passe commence au niveau 0. | À la fin du mois, tu reçois toutes les récompenses atteintes et non prises. Puis un nouveau passe commence au niveau 0. | 称呼统一成 tu（旧文案主体用 tu，外围用 vous） |
| `pass.paidOut` | Vous n'aviez pas pris ces récompenses. Elles sont déjà à vous : | Tu n’avais pas pris ces récompenses. Elles sont déjà à toi : | 称呼统一成 tu（旧文案主体用 tu，外围用 vous） |
| `pass.allTaken` | Vous aviez pris toutes les récompenses atteintes. | Tu avais pris toutes les récompenses atteintes. | 称呼统一成 tu（旧文案主体用 tu，外围用 vous） |
| `relics.what.1` | Chaque minute, une escouade part de votre château. | Chaque minute, une escouade part de ton château. | 称呼统一成 tu（旧文案主体用 tu，外围用 vous） |
| `relics.what.4` | Vos troupes frappent plus fort, surtout les bâtiments. | Tes troupes frappent plus fort, surtout les bâtiments. | 称呼统一成 tu（旧文案主体用 tu，外围用 vous） |
| `relics.one` | Une relique vous accompagne à chaque partie. | Une relique t’accompagne à chaque partie. | 称呼统一成 tu（旧文案主体用 tu，外围用 vous） |
| `relics.along` | Si vous prenez celle-ci | Si tu prends celle-ci | 称呼统一成 tu（旧文案主体用 tu，外围用 vous） |
| `rewards.flipHint` | Une carte est à vous. Les trois ont les mêmes chances. | Une carte est à toi. Les trois ont les mêmes chances. | 称呼统一成 tu（旧文案主体用 tu，外围用 vous） |
| `rewards.lessStage` | Étape facile rejouée (puissance {need}, la vôtre {mine}) : {pct} % des couronnes, {cards} cartes | Étape facile rejouée (puissance {need}, la tienne {mine}) : {pct} % des couronnes, {cards} cartes | 称呼统一成 tu（旧文案主体用 tu，外围用 vous） |
| `shop.monthRule` | Un jour non récupéré est perdu. Achetez en avance, les jours s’ajoutent. | Un jour non récupéré est perdu. Achète en avance, les jours s’ajoutent. | 称呼统一成 tu（旧文案主体用 tu，外围用 vous） |
| `shop.monthFull` | Vous avez déjà les jours de deux cartes. | Tu as déjà les jours de deux cartes. | 称呼统一成 tu（旧文案主体用 tu，外围用 vous） |
| `shop.noadsText` | Un seul achat, pour toujours. Les publicités que vous lancez vous-même pour un bonus restent. | Un seul achat, pour toujours. Les publicités que tu lances toi-même pour un bonus restent. | 称呼统一成 tu（旧文案主体用 tu，外围用 vous） |
| `shop.why_tier` | Vous avez atteint un nouveau rang ! | Tu as atteint un nouveau rang ! | 称呼统一成 tu（旧文案主体用 tu，外围用 vous） |
| `shop.why_supply` | Plusieurs défaites de suite ? Refaites le plein et repartez. | Plusieurs défaites de suite ? Refais le plein et repars. | 称呼统一成 tu（旧文案主体用 tu，外围用 vous） |
| `shop.why_cards` | Il manque peu de cartes à une de vos troupes pour progresser. Les voici. | Il manque peu de cartes à une de tes troupes pour progresser. Les voici. | 称呼统一成 tu（旧文案主体用 tu，外围用 vous） |
| `shop.pick` | Choisissez une troupe | Choisis une troupe | 称呼统一成 tu（旧文案主体用 tu，外围用 vous） |
| `shop.busy` | Votre dernier achat est encore en cours de traitement. | Ton dernier achat est encore en cours de traitement. | 称呼统一成 tu（旧文案主体用 tu，外围用 vous） |
| `shop.notBought` | L’achat n’a pas abouti. Si vous avez été débité, tout arrivera au prochain lancement du jeu. | L’achat n’a pas abouti. Si tu as été débité, tout arrivera au prochain lancement du jeu. | 称呼统一成 tu（旧文案主体用 tu，外围用 vous） |
| `shop.late` | Votre achat est arrivé | Ton achat est arrivé | 称呼统一成 tu（旧文案主体用 tu，外围用 vous） |
| `skins.own` | Chaque apparence que vous avez compte, portée ou non. | Chaque apparence que tu as compte, portée ou non. | 称呼统一成 tu（旧文案主体用 tu，外围用 vous） |
| `skins.flagNote` | Chaque drapeau que vous avez compte, hissé ou non. Les drapeaux ne se voient que dans les menus, et ce ne sont pas les bannières débloquées avec les étoiles. | Chaque drapeau que tu as compte, hissé ou non. Les drapeaux ne se voient que dans les menus, et ce ne sont pas les bannières débloquées avec les étoiles. | 称呼统一成 tu（旧文案主体用 tu，外围用 vous） |
| `skins.owning` | Compte dès que vous l’avez, en place ou non. | Compte dès que tu l’as, en place ou non. | 称呼统一成 tu（旧文案主体用 tu，外围用 vous） |
| `skins.sparesTrade` | Échangez-en {n} contre un objet manquant. | Échange-en {n} contre un objet manquant. | 称呼统一成 tu（旧文案主体用 tu，外围用 vous） |
| `skins.none` | Un nouveau visage pour votre château | Un nouveau visage pour ton château | 称呼统一成 tu（旧文案主体用 tu，外围用 vous） |
| `talent.askText` | Points récupérés : {n}. Répartissez-les à nouveau. C’est gratuit, autant de fois que vous voulez. | Points récupérés : {n}. Répartis-les à nouveau. C’est gratuit, autant de fois que tu veux. | 称呼统一成 tu（旧文案主体用 tu，外围用 vous） |
| `tasks.swapHint` | Vous pouvez échanger une mission par jour. | Tu peux échanger une mission par jour. | 称呼统一成 tu（旧文案主体用 tu，外围用 vous） |
| `tasks.late` | Vos coffres pleins non ouverts ont été ouverts pour vous : | Tes coffres pleins non ouverts ont été ouverts pour toi : | 称呼统一成 tu（旧文案主体用 tu，外围用 vous） |
| `tasks.checkinHint` | Un jour manqué ? Vous reprenez là où vous en étiez. | Un jour manqué ? Tu reprends là où tu en étais. | 称呼统一成 tu（旧文案主体用 tu，外围用 vous） |
| `tasks.ach.troopSum_d` | Atteignez {n} niveaux de troupes au total | Atteins {n} niveaux de troupes au total | 称呼统一成 tu（旧文案主体用 tu，外围用 vous） |
| `tasks.ach.troopTop_d` | Amenez une troupe au niveau {n} | Amène une troupe au niveau {n} | 称呼统一成 tu（旧文案主体用 tu，外围用 vous） |
| `tasks.ach.pulls_d` | Recrutez {n} fois | Recrute {n} fois | 称呼统一成 tu（旧文案主体用 tu，外围用 vous） |
| `tasks.ach.buildSum_d` | Atteignez {n} niveaux de bâtiments au total | Atteins {n} niveaux de bâtiments au total | 称呼统一成 tu（旧文案主体用 tu，外围用 vous） |
| `tasks.ach.idle_d` | Videz le wagonnet {n} fois | Vide le wagonnet {n} fois | 称呼统一成 tu（旧文案主体用 tu，外围用 vous） |
| `tasks.ach.tier_d` | Atteignez le rang {name} dans l’arène | Atteins le rang {name} dans l’arène | 称呼统一成 tu（旧文案主体用 tu，外围用 vous） |
| `tasks.ach.streak_d` | Gagnez {n} parties d’arène de suite | Gagne {n} parties d’arène de suite | 称呼统一成 tu（旧文案主体用 tu，外围用 vous） |
| `tasks.ach.commander_d` | Atteignez le niveau {n} de commandant | Atteins le niveau {n} de commandant | 称呼统一成 tu（旧文案主体用 tu，外围用 vous） |
| `tasks.ach.checkins_d` | Prenez le cadeau du jour {n} fois | Prends le cadeau du jour {n} fois | 称呼统一成 tu（旧文案主体用 tu，外围用 vous） |
| `ui.failed` | Ouverture impossible. Réessayez. | Ouverture impossible. Réessaie. | 称呼统一成 tu（旧文案主体用 tu，外围用 vous） |
| `ui.tapOn` | Touchez pour continuer | Touche pour continuer | 称呼统一成 tu（旧文案主体用 tu，外围用 vous） |
| `ui.flipOne` | Touchez une carte | Touche une carte | 称呼统一成 tu（旧文案主体用 tu，外围用 vous） |
| `ui.career` | Votre profil | Ton profil | 称呼统一成 tu（旧文案主体用 tu，外围用 vous） |
| `units.source` | Les troupes que vous envoyez au combat rapportent leurs propres cartes. Recruter en donne d’autres. | Les troupes que tu envoies au combat rapportent leurs propres cartes. Recruter en donne d’autres. | 称呼统一成 tu（旧文案主体用 tu，外围用 vous） |
| `mounts.of` | {name}, rang {n} | {name}, grade {n} | 坐骑品阶与竞技场段位都叫 rang，坐骑改 grade |
| `mounts.top` | Le rang {n} est le plus haut. | Le grade {n} est le plus haut. | 坐骑品阶与竞技场段位都叫 rang，坐骑改 grade |
| `mounts.swap` | Rangs différents : elles échangent leurs places. | Grades différents : elles échangent leurs places. | 坐骑品阶与竞技场段位都叫 rang，坐骑改 grade |
| `mounts.eggRow` | {h} h · rang {n} · {p} % | {h} h · grade {n} · {p} % | 坐骑品阶与竞技场段位都叫 rang，坐骑改 grade |
| `skins.from.passNow` | Dernier palier du passe avancé de cette saison. | Dernier niveau du passe avancé de cette saison. | 战令里叫 niveau |
| `skins.from.passNext` | Dernier palier du passe avancé de la saison prochaine. | Dernier niveau du passe avancé de la saison prochaine. | 战令里叫 niveau |
| `skins.from.passLater` | Dernier palier du passe avancé d’une saison à venir. | Dernier niveau du passe avancé d’une saison à venir. | 战令里叫 niveau |
| `rewards.xp` | +{n} d’expérience | +{n} XP | 与 ui.good.xp 的 XP 同词，结算条上也短一截 |
| `gear.keepOld` | Garder | Les anciens | 与旁边的按钮成对；单说 Garder 不知道留哪边 |
| `gear.takeNew` | Prendre les nouveaux | Les nouveaux | 按钮过长（Prendre les nouveaux） |
| `shop.tradeLeft` | Restant aujourd’hui : {n} | Reste aujourd’hui : {n} | 与 exped.left 同一句 |
| `shop.ends` | Se termine dans {t} | Fin dans {t} | 与 pass.ends、tasks.weekLeft 同一句，也短 |
| `boardEmpty`（旧文案） | Pas encore de score : gagnez des étoiles dans la campagne ! | Pas encore de score : gagne des étoiles dans la campagne ! | 旧文案里自己混用 vous，统一成 tu |
| `tapResume`（旧文案） | Touchez pour continuer | Touche pour continuer | 旧文案里自己混用 vous，统一成 tu |
| `ach_firstWin_d`（旧文案） | Gagnez une partie contre l'IA | Gagne une partie contre l'IA | 旧文案里自己混用 vous，统一成 tu |
| `ach_sweep_d`（旧文案） | Gagnez après avoir pris tous les coffres et camps | Gagne après avoir pris tous les coffres et camps | 旧文案里自己混用 vous，统一成 tu |
| `ach_legend_d`（旧文案） | Obtenez une caserne légendaire | Obtiens une caserne légendaire | 旧文案里自己混用 vous，统一成 tu |
| `ach_blitz_d`（旧文案） | Gagnez en 2:30 maximum | Gagne en 2:30 maximum | 旧文案里自己混用 vous，统一成 tu |
| `ach_chapter_d`（旧文案） | Gagnez toutes les étoiles d'un chapitre | Gagne toutes les étoiles d'un chapitre | 旧文案里自己混用 vous，统一成 tu |
| `ach_streak_d`（旧文案） | Gagnez le défi du jour 3 jours de suite | Gagne le défi du jour 3 jours de suite | 旧文案里自己混用 vous，统一成 tu |
| `ach_brutal_d`（旧文案） | Gagnez une partie rapide en Brutal | Gagne une partie rapide en Brutal | 旧文案里自己混用 vous，统一成 tu |
| `ach_horde_d`（旧文案） | Ayez 50 troupes sur le terrain à la fois | Aie 50 troupes sur le terrain à la fois | 旧文案里自己混用 vous，统一成 tu |
| `ach_campaign_d`（旧文案） | Gagnez les 42 niveaux | Gagne les 42 niveaux | 旧文案里自己混用 vous，统一成 tu |
| `ach_hardChapter_d`（旧文案） | Gagnez les 7 étapes d'un chapitre en Difficile | Gagne les 7 étapes d'un chapitre en Difficile | 旧文案里自己混用 vous，统一成 tu |
| `sureTap`（旧文案） | Touchez encore pour confirmer | Touche encore pour confirmer | 旧文案里自己混用 vous，统一成 tu |
| `how1h`（旧文案） | Retournez des cartes | Retourne des cartes | 旧文案里自己混用 vous，统一成 tu |
| `how2h`（旧文案） | Construisez | Construis | 旧文案里自己混用 vous，统一成 tu |
| `how3h`（旧文案） | Explorez la carte | Explore la carte | 旧文案里自己混用 vous，统一成 tu |

### 土耳其语 tr（33 条）

| 键 | 原来 | 改成 | 为什么 |
|---|---|---|---|
| `arena.promoHint` | Kazanırsan yeni kademen: {s}. Kaybedersen puanlarının %{n} kadarı sende kalır. | Kazanırsan yeni rütben: {s}. Kaybedersen puanlarının %{n} kadarı sende kalır. | 段位与坐骑品阶都叫 kademe，段位改 rütbe |
| `arena.promoted` | Yeni kademe: {s}! | Yeni rütbe: {s}! | 段位与坐骑品阶都叫 kademe，段位改 rütbe |
| `arena.road` | Kademe yolu | Rütbe yolu | 段位与坐骑品阶都叫 kademe，段位改 rütbe |
| `arena.seasonBest` | En iyi kademe: {s} | En iyi rütbe: {s} | 段位与坐骑品阶都叫 kademe，段位改 rütbe |
| `arena.seasonNow` | Yeni sezona başladığın kademe: {s}. | Yeni sezona başladığın rütbe: {s}. | 段位与坐骑品阶都叫 kademe，段位改 rütbe |
| `commander.frameArena` | Arenada {s} kademesine ulaş | Arenada {s} rütbesine ulaş | 段位与坐骑品阶都叫 kademe，段位改 rütbe |
| `home.arenaSub` | Kazan, kademe atla | Kazan, rütbe atla | 段位与坐骑品阶都叫 kademe，段位改 rütbe |
| `shop.why_tier` | Yeni bir kademeye ulaştın! | Yeni bir rütbeye ulaştın! | 段位与坐骑品阶都叫 kademe，段位改 rütbe |
| `skins.from.arena` | Arenada {tier} kademesine ulaşma ödülü. | Arenada {tier} rütbesine ulaşma ödülü. | 段位与坐骑品阶都叫 kademe，段位改 rütbe |
| `tasks.ach.tier_d` | Arenada {name} kademesine ulaş | Arenada {name} rütbesine ulaş | 段位与坐骑品阶都叫 kademe，段位改 rütbe |
| `ascend.source` | Seçkin seferin bir bölümünü ilk kez kazan ya da her gün birini yeniden oyna. | Seçkin seferin bir aşamasını ilk kez kazan ya da her gün birini yeniden oyna. | 关卡叫 aşama，bölüm 是章 |
| `home.lockStage` | {s}. bölümü kazanınca açılır | {s} aşamasını kazanınca açılır | 关卡叫 aşama，bölüm 是章 |
| `mounts.source` | Yumurtalar akının üçüncü maçını kazanınca ve sezon biletinden gelir. | Yumurtalar akının üçüncü savaşını kazanınca ve sezon biletinden gelir. | 远征的一场叫 savaş |
| `home.freePull` | Bugünkü ücretsiz çağrı hazır | Bugünkü ücretsiz asker toplama hazır | 招募叫 asker toplama，çağrı 别处没有 |
| `ui.good.ticket` | Toplama bileti | Toplama kuponu | 战令也叫 bilet，招募券改 kupon |
| `home.tickets` | Bilet: {n} | Kupon: {n} | 战令也叫 bilet，招募券改 kupon |
| `home.checkin` | Yoklama | Hediye | 与 tasks.checkin「Günlük hediye」同词；Yoklama 是点名 |
| `commander.grow` | Birlikleri ve binaları geliştirdikçe gücün artar. | Birlikleri ve binaları yükselttikçe gücün artar. | 升级统一 yükselt（按钮词） |
| `elite.grow` | Birlikleri geliştir | Birlikleri yükselt | 升级统一 yükselt（按钮词） |
| `elite.side` | Rakibin ordusu, binaları ve kalesi seninkiler gibi geliştirilmiş | Rakibin ordusu, binaları ve kalesi seninkiler gibi yükseltilmiş | 升级统一 yükselt（按钮词） |
| `tasks.do.unitUp` | Bir birliği geliştir | Bir birliği yükselt | 升级统一 yükselt（按钮词） |
| `tasks.do.buildUp` | Bir binayı geliştir | Bir binayı yükselt | 升级统一 yükselt（按钮词） |
| `ui.free` | Bedava | Ücretsiz | 免费统一 ücretsiz，bedava 太口语 |
| `ui.page.shop` | Dükkan | Dükkân | 拼写与 exped.shop 一致 |
| `ui.sys.shop` | Dükkan | Dükkân | 拼写与 exped.shop 一致 |
| `ui.good.xp` | Komutan TP’si | Komutan deneyimi | 经验统一 deneyim，TP 别处没有 |
| `elite.locked` | Bir aşamayı burada açmak için Zor’da kazan | Bir aşamayı burada açmak için Zor'da kazan | 撇号与别处一致 |
| `skins.from.passNow` | Bu sezonun gelişmiş biletinin son basamağı. | Bu sezonun gelişmiş biletinin son seviyesi. | 战令里叫 seviye |
| `skins.from.passNext` | Gelecek sezonun gelişmiş biletinin son basamağı. | Gelecek sezonun gelişmiş biletinin son seviyesi. | 战令里叫 seviye |
| `skins.from.passLater` | Sonraki sezonlardan birinde gelişmiş biletin son basamağı. | Sonraki sezonlardan birinde gelişmiş biletin son seviyesi. | 战令里叫 seviye |
| `exped.what.wreck` | +%{n} binalara hasar | Binalara hasar +%{n} | 原句词序倒了 |
| `gear.salvageOne` | {name}: karşılığında demirci taşı alırsın, {n}. Parça temelli yok olur. | {name}: {n} demirci taşı alırsın. Parça temelli yok olur. | 数字挂在句尾读不通 |
| `gear.salvageForged` | {name}: karşılığında demirci taşı, {n}, ve dövmeye harcanan tüm taçları alırsın. Parça temelli yok olur. | {name}: {n} demirci taşı ve dövmeye harcanan tüm taçları alırsın. Parça temelli yok olur. | 数字挂在句尾读不通 |

### 日语 ja（20 条）

另有 2 条半角冒号改全角（`gear.near`、`gear.moves`）。

| 键 | 原来 | 改成 | 为什么 |
|---|---|---|---|
| `home.freePull` | 今日の無料募集が残っています | 今日の無料募兵が残っています | 招募统一叫 募兵 |
| `home.tickets` | チケット {n} | 募兵券 {n} | 与 ui.good.ticket 同词 |
| `home.checkin` | ログイン | ギフト | 与 tasks.checkin「デイリーギフト」同词；ログイン 看着像登录 |
| `home.lockStage` | ステージ {s} に勝つと開放 | ステージ {s} に勝つと解放 | 解锁统一写 解放（ui.unlockAt、旧文案） |
| `pass.grow` | タスクの活躍度でパスのレベルが上がります。 | 任務の活躍度でパスのレベルが上がります。 | 任务统一 任務（ui.sys.tasks） |
| `pass.has.frame` | アバターフレーム | アイコン枠 | 与 ui.good.frame 同名 |
| `rewards.lessStage` | やさしいステージの再挑戦（推奨戦力 {need}、自分 {mine}）：王冠 {pct}%、カード {cards}枚 | やさしいステージの再挑戦（推奨戦力 {need}、自分 {mine}）：クラウン {pct}%、カード {cards}枚 | 王冠统一 クラウン |
| `elite.tab` | エリート | 精鋭 | 与 ui.sys.elite「精鋭キャンペーン」同词 |
| `skins.name.6` | オークの旗 | 樫の旗 | 误译：オーク 在游戏里读成兽人，图上是橡树 |
| `skins.from.passNow` | 今シーズンの上級パスの最終段階。 | 今シーズンの上級パスの最後のレベル。 | 战令里叫 レベル |
| `skins.from.passNext` | 次のシーズンの上級パスの最終段階。 | 次のシーズンの上級パスの最後のレベル。 | 战令里叫 レベル |
| `skins.from.passLater` | この先のシーズンの上級パスの最終段階。 | この先のシーズンの上級パスの最後のレベル。 | 战令里叫 レベル |
| `mounts.of` | {name}　ランク{n} | {name}　等級{n} | 坐骑品阶与竞技场段位都叫 ランク，坐骑改 等級 |
| `mounts.hint` | 同じランクの騎獣に重ねると、1つ上のランクに合成できます。 | 同じ等級の騎獣に重ねると、1つ上の等級に合成できます。 | 坐骑品阶与竞技场段位都叫 ランク，坐骑改 等級 |
| `mounts.full` | 空きがありません。同じランクの2体を合成しましょう。 | 空きがありません。同じ等級の2体を合成しましょう。 | 坐骑品阶与竞技场段位都叫 ランク，坐骑改 等級 |
| `mounts.top` | ランク{n}が最高です。 | 等級{n}が最高です。 | 坐骑品阶与竞技场段位都叫 ランク，坐骑改 等級 |
| `mounts.swap` | ランクが違うので、場所を入れ替えます。 | 等級が違うので、場所を入れ替えます。 | 坐骑品阶与竞技场段位都叫 ランク，坐骑改 等級 |
| `mounts.eggRow` | {h}時間・ランク{n}・{p}% | {h}時間・等級{n}・{p}% | 坐骑品阶与竞技场段位都叫 ランク，坐骑改 等級 |
| `home.dailyWins` | デイリー挑戦の勝利 | デイリーチャレンジの勝利 | 每日挑战旧文案叫 デイリーチャレンジ |
| `home.guideAdventure` | デイリー挑戦とクイック対戦はここです。 | デイリーチャレンジとクイック対戦はここです。 | 每日挑战旧文案叫 デイリーチャレンジ |

### 韩语 ko（44 条）

| 键 | 原来 | 改成 | 为什么 |
|---|---|---|---|
| `gear.entry` | 모든 부대가 강해져요 | 모든 부대가 강해집니다 | 语体：旧文案主体是 합니다체，这几组混用 해요체 |
| `gear.bagFull` | 가방이 가득 찼어요 | 가방이 가득 찼습니다 | 语体 |
| `gear.full` | 가방이 가득 찼어요. 새 장비는 바로 분해되고, 등급에 따라 단조석 {n}개가 됩니다. | 가방이 가득 찼습니다. 새 장비는 바로 분해되고, 품질에 따라 단조석 {n}개가 됩니다. | 语体；등급 是段位，这里说品质 |
| `gear.source` | 투기장이나 원정에서 이기면 장비를 얻을 수 있어요. | 투기장이나 원정에서 이기면 장비를 얻을 수 있습니다. | 语体 |
| `gear.moves` | 단조 레벨이 그대로 옮겨져요: 레벨 {n} | 단조 레벨이 그대로 옮겨집니다: 레벨 {n} | 语体 |
| `gear.salvageOne` | {name}: 분해하면 단조석 {n}개를 받아요. 장비는 되돌릴 수 없어요. | {name}: 분해하면 단조석 {n}개를 받습니다. 장비는 되돌릴 수 없습니다. | 语体 |
| `gear.salvageForged` | {name}: 분해하면 단조석 {n}개와 단조에 쓴 왕관을 모두 돌려받아요. 장비는 되돌릴 수 없어요. | {name}: 분해하면 단조석 {n}개와 단조에 쓴 왕관을 모두 돌려받습니다. 장비는 되돌릴 수 없습니다. | 语体 |
| `gear.salvageMany` | 장비 {n}개를 분해해요. 되돌릴 수 없어요. | 장비 {n}개를 분해합니다. 되돌릴 수 없습니다. | 语体 |
| `gear.spared` | 잠긴 장비와 착용 중인 것보다 좋은 장비는 분해되지 않아요. | 잠긴 장비와 착용 중인 것보다 좋은 장비는 분해되지 않습니다. | 语体 |
| `gear.safe` | 새 효과를 보고 나서 고를 수 있어요. 기존 효과는 사라지지 않아요. | 새 효과를 보고 나서 고를 수 있습니다. 기존 효과는 사라지지 않습니다. | 语体 |
| `gear.holdHint` | 효과를 누르면 그대로 남겨요. 하나당 보석 {n}개. | 효과를 누르면 그대로 남습니다. 하나당 보석 {n}개. | 语体 |
| `home.lockStage` | {s} 스테이지에서 이기면 열려요 | {s} 스테이지에서 이기면 열립니다 | 语体 |
| `home.quickSub` | 한 판, 상대는 직접 골라요 | 한 판, 상대의 실력을 직접 고릅니다 | 语体；选的是难度 |
| `home.freePull` | 오늘의 무료 모집이 남아 있어요 | 오늘의 무료 모집이 남아 있습니다 | 语体 |
| `home.guideRaise` | 이 병종을 강화할 수 있어요. 눌러 보세요. | 이 병종을 강화할 수 있습니다. 눌러 보세요. | 语体 |
| `home.guideAdventure` | 일일 도전과 빠른 대전은 여기에 있어요. | 일일 도전과 빠른 대전은 여기에 있습니다. | 语体 |
| `home.arenaSub` | 이겨서 등급을 올려요 | 이겨서 등급을 올리세요 | 语体 |
| `home.checkin` | 출석 | 선물 | 与 tasks.checkin「일일 선물」同词 |
| `mounts.none` | 아직 탈것이 없어요. 둥지에 알을 놓으세요. | 아직 탈것이 없습니다. 둥지에 알을 놓으세요. | 语体 |
| `mounts.full` | 자리가 없어요. 같은 등급의 탈것 둘을 합치세요. | 자리가 없습니다. 같은 단계의 탈것 둘을 합치세요. | 语体；品阶改 단계 |
| `mounts.top` | {n}등급이 가장 높아요. | {n}단계가 가장 높습니다. | 语体；品阶改 단계 |
| `mounts.swap` | 등급이 달라 서로 자리를 바꿔요. | 단계가 달라 서로 자리를 바꿉니다. | 语体；品阶改 단계 |
| `mounts.move` | 여기로 옮겨요. | 여기로 옮깁니다. | 语体 |
| `mounts.ready` | 부화할 수 있어요 | 부화할 수 있습니다 | 语体 |
| `mounts.source` | 알은 원정 세 번째 전투에서 이기거나 시즌 패스에서 얻어요. | 알은 원정 세 번째 전투에서 이기거나 시즌 패스에서 얻습니다. | 语体 |
| `mounts.out` | 마구간에서 기다리고 있어요. | 마구간에서 기다리고 있습니다. | 语体 |
| `mounts.of` | {name}, {n}등급 | {name}, {n}단계 | 段位也叫 등급；而且韩语 1등급 读成最好的一等 |
| `mounts.hint` | 같은 등급의 탈것 위로 끌어다 놓으면 합쳐집니다. | 같은 단계의 탈것 위로 끌어다 놓으면 합쳐집니다. | 品阶改 단계 |
| `mounts.eggRow` | {h}시간 · {n}등급 · {p}% | {h}시간 · {n}단계 · {p}% | 品阶改 단계 |
| `mounts.best` | 최강 출전 | 최강 편성 | 出战 接在 최강 后面不成话 |
| `rewards.flipHint` | 한 장을 뒤집어 가지세요. 세 장 모두 확률이 같아요. | 한 장을 뒤집어 가지세요. 세 장 모두 확률이 같습니다. | 语体 |
| `shop.monthReady` | 오늘의 보석을 받을 수 있어요 | 오늘의 보석을 받을 수 있습니다 | 语体 |
| `shop.why_cards` | 곧 레벨을 올릴 수 있는 병종이 있습니다. 모자란 카드가 여기 있어요. | 곧 레벨을 올릴 수 있는 병종이 있습니다. 모자란 카드가 여기 있습니다. | 语体 |
| `ui.empty` | 아직 아무것도 없어요 | 아직 아무것도 없습니다 | 语体 |
| `pass.fund.tier` | 티어 기금 | 등급 기금 | 段位统一 등급 |
| `pass.fund.tierHow` | 한 번 구매하면 아래 아레나 티어마다 보석을 받습니다. 이미 도달한 티어도 포함됩니다. | 한 번 구매하면 아래 투기장 등급마다 보석을 받습니다. 이미 도달한 등급도 포함됩니다. | 竞技场统一 투기장，段位统一 등급 |
| `pass.has.frame` | 아바타 테두리 | 프로필 테두리 | 与 ui.good.frame 同名 |
| `elite.tab` | 엘리트 | 정예 | 与 ui.sys.elite「정예 캠페인」同词 |
| `elite.side` | 상대의 병력, 건물, 성도 강화되어 있습니다 | 상대의 병종, 건물, 성도 강화되어 있습니다 | 병력 是兵力，这里说兵种 |
| `elite.grow` | 병력 강화하기 | 병종 강화하기 | 병력 是兵力，这里说兵种 |
| `exped.what.wreck` | 건물 피해 +{n}% | 건물에 주는 피해 +{n}% | 原句读成"建筑的伤害"；与 talent.raze 同句 |
| `skins.from.passNow` | 이번 시즌 고급 패스의 마지막 단계입니다. | 이번 시즌 고급 패스의 마지막 레벨입니다. | 战令里叫 레벨 |
| `skins.from.passNext` | 다음 시즌 고급 패스의 마지막 단계입니다. | 다음 시즌 고급 패스의 마지막 레벨입니다. | 战令里叫 레벨 |
| `skins.from.passLater` | 이후 시즌 고급 패스의 마지막 단계입니다. | 이후 시즌 고급 패스의 마지막 레벨입니다. | 战令里叫 레벨 |

### 意大利语 it（24 条）

另有 5 条直撇号改成 ’（外围其余 30 条都是 ’）。旧文案用直撇号，没动。

| 键 | 原来 | 改成 | 为什么 |
|---|---|---|---|
| `home.arenaSub` | Vinci per salire di grado | Vinci per salire di rango | 段位统一叫 rango（grado 是坐骑品级） |
| `shop.why_tier` | Hai raggiunto un nuovo grado! | Hai raggiunto un nuovo rango! | 段位统一叫 rango |
| `skins.from.arena` | Ricompensa per il grado {tier} nell’arena. | Ricompensa per il rango {tier} nell’arena. | 段位统一叫 rango |
| `tasks.ach.tier_d` | Raggiungi il grado {name} nell’arena | Raggiungi il rango {name} nell’arena | 段位统一叫 rango |
| `ascend.source` | Vinci una tappa della campagna d’élite per la prima volta o rigiocane una ogni giorno. | Vinci un livello della campagna d’élite per la prima volta o rigiocane uno ogni giorno. | 关卡统一叫 livello（旧文案 stageN） |
| `mounts.source` | Le uova si ottengono vincendo la terza battaglia di una spedizione e con il pass stagionale. | Le uova si ottengono vincendo il terzo scontro di una spedizione e con il pass stagionale. | 远征一场统一叫 scontro |
| `tasks.do.exped` | Affronta una battaglia della spedizione | Affronta uno scontro della spedizione | 远征一场统一叫 scontro |
| `home.tickets` | Biglietti: {n} | Buoni: {n} | 和物品名 Buono 统一 |
| `ui.good.ticket` | Buono reclute | Buono reclutamento | reclute 是“新兵” |
| `home.checkin` | Presenza | Regalo | 和签到面板 Regalo del giorno 统一 |
| `home.first` | Primo pacco | 1º acquisto | pacco 有“骗局”的意思，别处都是 pacchetto |
| `commander.grow` | Potenzia truppe ed edifici per aumentare la tua potenza. | Migliora truppe ed edifici per aumentare la tua potenza. | 升级统一叫 migliorare（和按钮一致） |
| `elite.grow` | Potenzia le truppe | Migliora le truppe | 升级统一叫 migliorare |
| `tasks.do.unitUp` | Potenzia una truppa | Migliora una truppa | 升级统一叫 migliorare |
| `tasks.do.buildUp` | Potenzia un edificio | Migliora un edificio | 升级统一叫 migliorare |
| `arena.roadWait` | {n} da riscuotere | {n} da ritirare | 领取统一叫 ritirare（和按钮一致） |
| `arena.roadDone` | Tutto riscosso | Tutto ritirato | 领取统一叫 ritirare |
| `elite.againDone` | La ripetizione di oggi è già riscossa. La prossima è domani | La ripetizione di oggi è già ritirata. La prossima è domani | 领取统一叫 ritirare |
| `shop.monthRule` | Il giorno non riscosso è perso. Se compri prima, i giorni si sommano. | Le gemme di un giorno non ritirate sono perse. Se compri prima, i giorni si sommano. | 领取统一叫 ritirare |
| `skins.setFor` | Fa parte della serie “{set}”. La serie completa dà: {gift}. | Fa parte della serie «{set}». La serie completa dà: {gift}. | 旧文案引号用 «» |
| `home.dailyWins` | Sfide del giorno vinte | Sfide giornaliere vinte | 每日挑战旧文案叫 sfida giornaliera |
| `home.guideAdventure` | Qui trovi la sfida del giorno e le partite veloci. | Qui trovi la sfida giornaliera e le partite veloci. | 每日挑战旧文案叫 sfida giornaliera |
| `arena.promo` | Partita promozione | Partita di promozione | 原句缺介词，不成话 |
| `rewards.xp` | +{n} esperienza | +{n} EXP | 与 ui.good.xp 的 EXP 同词，结算条上也短一截 |

### 波兰语 pl（41 条）

| 键 | 原来 | 改成 | 为什么 |
|---|---|---|---|
| `ascend.s.breaker` | Gdy taran się rozpada, wychodzi z niego ochotnik z {n} życia. | Gdy taran się rozpada, wychodzi z niego ochotnik z {n} zdrowia. | 血量旧文案叫 zdrowie |
| `ascend.s.drake` | Gdy padnie pierwszy raz, wstaje z {n} życia i parzy pobliskich wrogów. | Gdy padnie pierwszy raz, wstaje z {n} zdrowia i parzy pobliskich wrogów. | 血量旧文案叫 zdrowie |
| `ascend.plain` | Każdy przełom dodaje życie i obrażenia, na razie {p}. | Każdy przełom dodaje zdrowie i obrażenia, na razie {p}. | 血量旧文案叫 zdrowie |
| `ascend.classHint` | Gdy wszystkie oddziały klasy mają poziom {lv}, cała klasa dostaje {p} życia i obrażeń. | Gdy wszystkie oddziały klasy mają poziom {lv}, cała klasa dostaje {p} zdrowia i obrażeń. | 血量旧文案叫 zdrowie |
| `ascend.classNext` | {who}. Na poziomie {lv}: {have} z {of}. Gdy będą wszystkie, klasa dostanie {p} życia i obrażeń. | {who}. Na poziomie {lv}: {have} z {of}. Gdy będą wszystkie, klasa dostanie {p} zdrowia i obrażeń. | 血量旧文案叫 zdrowie |
| `ascend.classFull` | {who}. Najwyższa premia: {p} życia i obrażeń. | {who}. Najwyższa premia: {p} zdrowia i obrażeń. | 血量旧文案叫 zdrowie |
| `units.hint` | Każdy poziom: życie +{hp}%, obrażenia +{atk}%. | Każdy poziom: zdrowie +{hp}%, obrażenia +{atk}%. | 血量旧文案叫 zdrowie |
| `mounts.source` | Jaja dostaniesz za wygranie trzeciej bitwy wyprawy i z przepustki sezonu. | Jaja dostaniesz za wygranie trzeciej walki wyprawy i z przepustki sezonu. | 远征的一场统一叫 walka |
| `tasks.do.exped` | Stocz bitwę na wyprawie | Stocz walkę na wyprawie | 远征的一场统一叫 walka |
| `exped.mine` | Twoja moc | Twoja siła | 战力统一 siła |
| `exped.what.wreck` | +{n}% obrażeń budynków | +{n}% obrażeń zadawanych budynkom | 原句读成"建筑造成的伤害" |
| `relics.raze` | Obrażenia budynków | Obrażenia przeciw budynkom | 原句读成"建筑造成的伤害"；与 talent.raze 同句 |
| `rewards.wreck` | Obrażenia budynków i zamku | Obrażenia zadane budynkom i zamkowi | 原句读成"建筑和城堡的伤害" |
| `home.lockStage` | Wygraj poziom {s}, aby otworzyć | Wygraj etap {s}, aby otworzyć | 关卡叫 etap，poziom 是等级 |
| `home.freePull` | Dzisiejsza darmowa rekrutacja czeka | Dzisiejszy darmowy werbunek czeka | 招募统一叫 werbunek |
| `home.checkin` | Obecność | Prezent | 与 tasks.checkin「Codzienny prezent」同词；Obecność 是点名 |
| `home.quickSub` | Jeden mecz, rywala wybierasz sam | Jeden mecz, siłę rywala wybierasz ty | sam 是阳性；选的是难度，不是某个对手 |
| `home.guideRaise` | Tę jednostkę można ulepszyć. Dotknij jej. | Ten oddział można ulepszyć. Dotknij go. | 兵种旧文案叫 oddział |
| `home.guideRaiseNow` | Ulepsz ją tutaj. Będzie silniejsza w każdym meczu. | Ulepsz go tutaj. Będzie silniejszy w każdym meczu. | 兵种旧文案叫 oddział |
| `home.guideRecruit` | Nowość: werbunek. Daje karty jednostek. | Nowość: werbunek. Daje karty oddziałów. | 单个兵种叫 oddział（旧文案与 shop.offer_cards） |
| `shop.firstSub` | Karta legendarnej jednostki, klejnoty ({n}) i własna ramka | Karta legendarnego oddziału, klejnoty ({n}) i własna ramka | 兵种叫 oddział |
| `shop.offer_cards` | Pakiet kart jednostki | Pakiet kart oddziału | 兵种叫 oddział |
| `shop.why_cards` | Jednej z jednostek niewiele brakuje do poziomu. Karty są tutaj. | Jednemu z oddziałów niewiele brakuje do poziomu. Karty są tutaj. | 兵种叫 oddział |
| `shop.pick` | Wybierz jednostkę | Wybierz oddział | 兵种叫 oddział |
| `rewards.xp` | +{n} dośw. | +{n} PD | 经验与 ui.good.xp 同写法，去掉自造缩写 |
| `ui.daysHours` | {d} d {h} g. | {d} d {h} h | g. 看着像克 |
| `elite.locked` | Wygraj etap na trudnym, aby otworzyć go tutaj | Wygraj etap na poziomie trudnym, aby otworzyć go tutaj | na trudnym 缺名词 |
| `skins.spares` | Powtórki: {n}. | Duplikaty: {n}. | powtórka 是回放、重打 |
| `skins.sparesSell` | Każda jest warta tyle koron: {n}. | Każdy jest wart tyle koron: {n}. | 随 duplikat 变格 |
| `skins.sell` | Sprzedaj powtórki: {n} | Sprzedaj duplikaty: {n} | 随 duplikat 变格 |
| `skins.trade` | Wymienić powtórki ({n}) na ten eksponat? | Wymienić duplikaty ({n}) na ten eksponat? | 随 duplikat 变格 |
| `mounts.of` | {name}, ranga {n} | {name}, stopień {n} | 坐骑品阶与竞技场段位都叫 ranga，坐骑改 stopień |
| `mounts.hint` | Przeciągnij wierzchowca na innego tej samej rangi, aby je połączyć. | Przeciągnij wierzchowca na innego tego samego stopnia, aby je połączyć. | 坐骑品阶与竞技场段位都叫 ranga，坐骑改 stopień |
| `mounts.full` | Brak miejsca. Połącz dwa wierzchowce tej samej rangi. | Brak miejsca. Połącz dwa wierzchowce tego samego stopnia. | 坐骑品阶与竞技场段位都叫 ranga，坐骑改 stopień |
| `mounts.top` | Ranga {n} jest najwyższa. | Stopień {n} jest najwyższy. | 坐骑品阶与竞技场段位都叫 ranga，坐骑改 stopień |
| `mounts.swap` | Różne rangi: zamienią się miejscami. | Różne stopnie: zamienią się miejscami. | 坐骑品阶与竞技场段位都叫 ranga，坐骑改 stopień |
| `mounts.eggRow` | {h} godz. · ranga {n} · {p}% | {h} godz. · stopień {n} · {p}% | 坐骑品阶与竞技场段位都叫 ranga，坐骑改 stopień |
| `ui.good.card` | Karta wojsk | Karta oddziału | 单个兵种叫 oddział（旧文案与 shop.offer_cards） |
| `idle.cardEvery` | Karta wojsk, co {h} godz. | Karta oddziału, co {h} godz. | 单个兵种叫 oddział（旧文案与 shop.offer_cards） |
| `recruit.full` | Każde losowanie daje karty jednego rodzaju wojsk. Gdy ma on maksymalny poziom, jego karty zamieniają się w korony. | Każde losowanie daje karty jednego oddziału. Gdy ma on maksymalny poziom, jego karty zamieniają się w korony. | 单个兵种叫 oddział（旧文案与 shop.offer_cards） |
| `shop.tradeLeft` | Dziś zostało: {n} | Zostało dziś: {n} | 与 exped.left 同一句 |

### 印尼语 id（32 条）

| 键 | 原来 | 改成 | 为什么 |
|---|---|---|---|
| `ui.page.city` | Kastil | Kastel | 城堡旧文案叫 kastel，kastil 只在外围出现 |
| `ui.sys.city` | Kastil | Kastel | 城堡旧文案叫 kastel，kastil 只在外围出现 |
| `home.guideCity` | Baru: kastilmu. Bangunannya membuatmu lebih kuat. | Baru: kastelmu. Bangunannya membuatmu lebih kuat. | 城堡旧文案叫 kastel，kastil 只在外围出现 |
| `pass.grow` | Keaktifan dari tugas menaikkan level tiket. | Keaktifan dari misi menaikkan level tiket. | 任务统一 misi |
| `home.arenaSub` | Menang untuk naik tingkat | Menang untuk naik peringkat | 段位统一 peringkat，tingkat 是坐骑品阶 |
| `shop.why_tier` | Kamu mencapai tingkat baru! | Kamu mencapai peringkat baru! | 段位统一 peringkat，tingkat 是坐骑品阶 |
| `skins.from.passNow` | Tingkat terakhir tiket lanjutan musim ini. | Level terakhir tiket lanjutan musim ini. | 战令里叫 level |
| `skins.from.passNext` | Tingkat terakhir tiket lanjutan musim depan. | Level terakhir tiket lanjutan musim depan. | 战令里叫 level |
| `skins.from.passLater` | Tingkat terakhir tiket lanjutan di musim berikutnya lagi. | Level terakhir tiket lanjutan di salah satu musim mendatang. | 战令里叫 level；原句尾巴重复 |
| `home.lockStage` | Menangkan level {s} untuk membuka | Menangkan tahap {s} untuk membuka | 关卡叫 tahap，level 是等级 |
| `home.expedSub` | Sekali sehari: {n} laga beruntun | Sekali sehari: {n} pertarungan beruntun | 远征的一场统一 pertarungan |
| `mounts.source` | Telur didapat dari memenangkan pertempuran ketiga ekspedisi dan dari tiket musim. | Telur didapat dari memenangkan pertarungan ketiga ekspedisi dan dari tiket musim. | 远征的一场统一 pertarungan |
| `tasks.do.exped` | Jalani satu pertempuran ekspedisi | Jalani satu pertarungan ekspedisi | 远征的一场统一 pertarungan |
| `tasks.do.match` | Selesaikan satu pertandingan | Selesaikan satu laga | 单局统一 laga（旧文案） |
| `tasks.do.win` | Menangkan {n} pertandingan | Menangkan {n} laga | 单局统一 laga（旧文案） |
| `tasks.do.arena` | Mainkan satu pertandingan arena | Mainkan satu laga arena | 单局统一 laga（旧文案） |
| `relics.one` | Satu relik bisa dibawa ke setiap pertandingan. | Satu relik bisa dibawa ke setiap laga. | 单局统一 laga（旧文案） |
| `shop.monthRule` | Hari yang tidak diklaim hangus. Beli lebih awal, harinya ditambahkan. | Hari yang tidak diambil hangus. Beli lebih awal, harinya ditambahkan. | 领取统一 ambil |
| `shop.monthReady` | Permata hari ini siap diklaim | Permata hari ini siap diambil | 领取统一 ambil |
| `ui.good.ticket` | Tiket rekrut | Kupon rekrut | 战令也叫 tiket，招募券改 kupon |
| `home.tickets` | Tiket: {n} | Kupon: {n} | 战令也叫 tiket，招募券改 kupon |
| `home.checkin` | Absen | Hadiah | 与 tasks.checkin「Hadiah harian」同词；absen 也有"缺勤"的意思 |
| `rewards.wreck` | Kerusakan ke bangunan dan kastel | Serangan ke bangunan dan kastel | 伤害统一 serangan（旧文案、relics.raze） |
| `rewards.xp` | +{n} pengalaman | +{n} XP | 与 ui.good.xp 同写法 |
| `rewards.lessOnline` | {n} laga online sehari berhadiah penuh. Selebihnya hanya pengalaman. | {n} laga online sehari berhadiah penuh. Selebihnya hanya XP. | 与 ui.good.xp 同写法 |
| `recruit.sure` | {n} kali lagi pasti Legendaris | {n} kali lagi pasti legendaris | 句中不大写，与商店、任务一致 |
| `recruit.sureNext` | Berikutnya pasti Legendaris | Berikutnya pasti legendaris | 句中不大写，与商店、任务一致 |
| `recruit.rule` | Kartu Legendaris keluar paling lambat pada kali ke-{n} setelah yang terakhir. | Kartu legendaris keluar paling lambat pada kali ke-{n} setelah yang terakhir. | 句中不大写，与商店、任务一致 |
| `recruit.real` | Dengan jaminan ini, {p} dari semua rekrut adalah Legendaris. | Dengan jaminan ini, {p} dari semua rekrut adalah legendaris. | 句中不大写，与商店、任务一致 |
| `gear.salvageOne` | {name}: kamu mendapat batu tempa, {n}. Barang ini hilang selamanya. | {name}: kamu mendapat {n} batu tempa. Barang ini hilang selamanya. | 数字夹在逗号里读不通 |
| `gear.salvageForged` | {name}: kamu mendapat batu tempa, {n}, dan semua mahkota yang dipakai menempa. Barang ini hilang selamanya. | {name}: kamu mendapat {n} batu tempa dan semua mahkota yang dipakai menempa. Barang ini hilang selamanya. | 数字夹在逗号里读不通 |
| `tasks.do.event` | Rebut {n} peti atau kamp | Rebut {n} peti atau kemah | 营地旧文案叫 kemah |

## 3. 没人用的键

源码里搜不到，也没有模板拼出来：

- `ui.fresh`、`ui.nav`、`ui.ready`：哪里都没有用。
- `ui.flipAll`：只有陈列页（`ui/showcase/demoPanels.ts`）和 `kitFit.test.ts` 用。

## 4. 交给 `ui-audit` 量的

按字符加权估宽，“基准”是英文和德文里长的那个；下面列的都比基准长四分之一以上，又放在窄地方。估宽不等于溢出，按钮会自动缩字，要看的是缩到多小、页签和标签折不折行。“位置”是大致归类，以界面为准。

| 位置 | 键 | 英文 | 明显长的语言（估宽，单位是字号） |
|---|---|---|---|
| 战令页签和三档标题 | `pass.tab.offers` | Passes & funds（基准 7.1） | pl Przepustki i fundusze 10.4 |
| 战令页签和三档标题 | `pass.free` | Free pass（基准 5.9） | pl Darmowa przepustka 10.1；ru Бесплатный пропуск 9.5 |
| 战令页签和三档标题 | `pass.gold` | Advanced pass（基准 6.8） | pl Ulepszona przepustka 10.3；ru Улучшенный пропуск 9.8 |
| 战令页签和三档标题 | `pass.king` | Supreme pass（基准 6.6） | pl Najwyższa przepustka 10.8 |
| 入口、侧栏、页签名 | `ui.sys.pass` | Season pass（基准 5.8） | pt Passe de temporada 9.5；es Pase de temporada 9.0；pl Przepustka sezonu 8.9；ru Сезонный пропуск 8.4；fr Passe de saison 7.4；it Pass stagionale 7.4 |
| 入口、侧栏、页签名 | `ui.sys.idle` | Mine cart（基准 4.6） | id Kereta tambang 7.7；tr Maden vagonu 6.5 |
| 入口、侧栏、页签名 | `ui.sys.relics` | Relics（基准 3.4） | tr Kutsal eşyalar 6.9 |
| 入口、侧栏、页签名 | `ui.sys.gear` | Gear（基准 5.5） | it Equipaggiamento 8.0 |
| 入口、侧栏、页签名 | `home.first` | First pack（基准 5.5） | pt Primeiro pacote 7.7；pl Pierwszy pakiet 7.7；ru Первая покупка 7.3 |
| 入口、侧栏、页签名 | `home.firstWin` | First win（基准 5.7） | pl Pierwsza wygrana 8.8；es Primera victoria 8.0；id Menang pertama 7.8；pt Primeira vitória 7.8 |
| 入口、侧栏、页签名 | `arena.board` | Leaderboard（基准 6.0） | ru Таблица лидеров 7.9；id Papan peringkat 7.6 |
| 入口、侧栏、页签名 | `tasks.week` | This week（基准 5.8） | it Questa settimana 8.5 |
| 按钮 | `ui.claimAll` | Claim all（基准 6.1） | pl Odbierz wszystko 8.5 |
| 按钮 | `ui.more` | Get more（基准 5.2） | pl Zdobądź więcej 7.4；fr En obtenir plus 7.2；es Conseguir más 6.9；ru Получить ещё 6.6 |
| 按钮 | `relics.find` | Find relics（基准 6.9） | fr Chercher des reliques 10.4 |
| 按钮 | `exped.draw` | Draw a buff（基准 6.1） | es Sacar una mejora 8.5；pt Tirar um reforço 8.3；pl Weź wzmocnienie 8.2；tr Güçlendirme çek 7.7 |
| 按钮 | `exped.fight` | Fight {n}（基准 4.5） | id Pertarungan {n} 7.3 |
| 按钮 | `exped.fightNone` | Done for today（基准 7.9） | id Selesai untuk hari ini 10.0 |
| 按钮 | `mounts.lay` | Lay egg（基准 3.7） | fr Placer un œuf 6.4；tr Yumurta koy 6.1；es Poner huevo 5.8；id Taruh telur 5.5；it Metti uovo 5.2 |
| 按钮 | `skins.star` | Add a star（基准 5.2） | fr Ajouter une étoile 8.8；pt Mais uma estrela 8.2；ru Добавить звезду 7.9；id Tambah bintang 7.4；pl Dodaj gwiazdkę 7.4；es Añadir estrella 7.2；it Aggiungi stella 7.0 |
| 按钮 | `skins.full` | All stars（基准 5.4） | es Todas las estrellas 9.1；pl Komplet gwiazdek 8.6；fr Toutes les étoiles 8.5；pt Todas as estrelas 8.5；it Tutte le stelle 7.0 |
| 按钮 | `skins.noFlag` | No flag（基准 6.0） | it Nessuna bandiera 8.2 |
| 按钮 | `idle.rush` | Quick haul（基准 6.1） | fr Livraison express 8.5 |
| 按钮 | `recruit.odds` | Odds（基准 3.9） | es Probabilidades 6.9；tr Olasılıklar 5.3；it Probabilità 5.3 |
| 按钮 | `shop.month` | Month card（基准 6.2） | pl Karta miesięczna 8.3；es Tarjeta mensual 8.0；fr Carte mensuelle 7.7 |
| 倒计时小字 | `recruit.again` | Free again in {t}（基准 9.0） | fr De nouveau gratuit dans {t} 12.8；ru Снова бесплатно через {t} 12.2 |
| 倒计时小字 | `shop.tradeNew` | New in {t}（基准 4.5） | ru Обновление через {t} 9.8；fr Renouvelé dans {t} 8.5；pl Odnowienie za {t} 8.0；it Si rinnova tra {t} 8.0；es Se renueva en {t} 7.9；id Baru dalam {t} 6.7；tr Yenilenme: {t} 6.4；pt Renova em {t} 6.4 |
| 倒计时小字 | `shop.ends` | Ends in {t}（基准 5.3） | id Berakhir dalam {t} 8.6；pt Termina em {t} 7.0 |
| 倒计时小字 | `shop.tradeLeft` | Left today: {n}（基准 6.9） | fr Reste aujourd’hui : {n} 10.4；ru Осталось сегодня: {n} 10.1 |
| 倒计时小字 | `exped.restock` | New goods in {t}（基准 7.5） | fr Nouveaux articles dans {t} 12.2；es Nuevos artículos en {t} 10.9；id Barang baru dalam {t} 10.2；ru Новый товар через {t} 10.1 |
| 倒计时小字 | `exped.left` | Left today: {n}（基准 6.9） | fr Reste aujourd’hui : {n} 10.4；ru Осталось сегодня: {n} 10.1 |
| 倒计时小字 | `tasks.left` | New tasks in {t}（基准 9.5） | fr Nouvelles missions dans {t} 12.6 |
| 倒计时小字 | `tasks.weekLeft` | Ends in {t}（基准 5.3） | id Berakhir dalam {t} 8.6；ru Конец через {t} 7.1；pt Termina em {t} 7.0 |
| 倒计时小字 | `tasks.next` | Next reward in {t}（基准 11.3） | fr Prochaine récompense dans {t} 14.4 |
| 倒计时小字 | `idle.fullIn` | Full in {t}（基准 4.3） | id Penuh dalam {t} 7.2；ru Полна через {t} 7.1；tr Dolmasına {t} 6.4；fr Plein dans {t} 6.1；ko {t} 후 가득 참 6.0；it Pieno tra {t} 5.8 |
| 倒计时小字 | `pass.ends` | Ends in {t}（基准 5.3） | id Berakhir dalam {t} 8.6；pt Termina em {t} 7.0 |
| 倒计时小字 | `arena.groundNext` | {t} opens {s}（基准 5.7） | ru {t} откроет поле «{s}» 9.9；tr {t} ile açılır: {s} 7.4；zh 升到{t}，解锁{s} 7.1 |
| 小标签和标题 | `arena.road` | Tier road（基准 4.5） | pt Caminho dos ranques 9.8；es Camino de rangos 8.3；it Strada dei ranghi 8.2；fr Route des rangs 7.6；id Jalur peringkat 7.4；ja ランクロード 6.0 |
| 小标签和标题 | `arena.roadWait` | {n} to claim（基准 5.9） | ru Можно забрать: {n} 9.0；ja 受け取り可能：{n} 8.1；pt {n} para resgatar 8.0；pl Do odebrania: {n} 7.7 |
| 小标签和标题 | `arena.roadDone` | All claimed（基准 6.7） | id Semua sudah diambil 9.7；pl Wszystko odebrane 9.1；ja すべて受け取り済み 9.0；fr Tout est récupéré 8.7 |
| 小标签和标题 | `arena.promo` | Promotion match（基准 8.3） | it Partita di promozione 10.4 |
| 小标签和标题 | `mounts.main` | Main mount（基准 6.6） | it Cavalcatura principale 10.7；pl Główny wierzchowiec 10.5；fr Monture principale 8.9；id Tunggangan utama 8.7；pt Montaria principal 8.7；es Montura principal 8.4 |
| 小标签和标题 | `mounts.helper` | Helper, {n}%（基准 5.6） | id Pendamping, {n}% 7.7；ru Помощник, {n}% 7.2 |
| 小标签和标题 | `city.miles` | Milestones（基准 6.0） | tr Dönüm noktaları 8.0；pl Kamienie milowe 7.9 |
| 小标签和标题 | `city.short` | {name} missing: {n}（基准 7.2） | ja {name}があと {n} 必要です 9.7；fr {name} : il en manque {n} 9.1 |
| 小标签和标题 | `units.short` | Cards missing: {n}（基准 9.5） | ja カードがあと {n} 枚必要です 12.7 |
| 小标签和标题 | `idle.full` | The cart is full（基准 7.7） | es La vagoneta está llena 10.7；id Kereta tambang penuh 10.6；fr Le wagonnet est plein 10.5；pt O vagonete está cheio 10.4 |
| 小标签和标题 | `idle.mine` | Gold mine, Lv. {n}（基准 8.0） | pl Kopalnia złota, poz. {n} 10.7；id Tambang emas, Lv. {n} 10.4 |
| 小标签和标题 | `ui.after` | Upgraded（基准 4.4） | pl Po ulepszeniu 6.4 |
| 小标签和标题 | `ui.empty` | Nothing here yet（基准 7.9） | ko 아직 아무것도 없습니다 10.6；pl Na razie nic tu nie ma 10.3 |
| 小标签和标题 | `shop.noadsOn` | Ads are off（基准 7.6） | fr Publicités désactivées 10.7；it Pubblicità disattivata 10.4；ko 광고가 제거되었습니다 10.3；pt Anúncios desativados 10.1；ru Реклама отключена 9.6 |
| 小标签和标题 | `shop.offer_supply` | Supply pack（基准 7.6） | it Pacchetto rifornimenti 11.2；pt Pacote de suprimentos 10.9；fr Pack de ravitaillement 10.7；es Pack de suministros 9.6；pl Pakiet zaopatrzenia 9.5 |
| 小标签和标题 | `shop.offer_tier` | Promotion pack（基准 7.4） | it Pacchetto promozione 10.6；ru Набор за повышение 9.5；pt Pacote de promoção 9.5 |
| 小标签和标题 | `commander.events` | Event stars: {n}（基准 8.8） | pl Gwiazdki za wydarzenia: {n} 13.0；fr Étoiles d’événements : {n} 12.1；es Estrellas de eventos: {n} 11.5；pt Estrelas de eventos: {n} 11.2 |
| 小标签和标题 | `commander.par` | Time stars: {n}（基准 7.0） | es Estrellas de tiempo: {n} 11.0；pt Estrelas de tempo: {n} 10.4；fr Étoiles de temps : {n} 10.0；pl Gwiazdki za czas: {n} 9.7；ru Звёзды за время: {n} 9.6；tr Süre yıldızları: {n} 9.1 |
| 小标签和标题 | `rewards.board` | Battle report（基准 6.6） | it Rapporto di battaglia 10.1；pt Relatório da batalha 9.6；fr Rapport de bataille 9.1；es Informe de batalla 8.7 |
| 小标签和标题 | `relics.raze` | Damage to buildings（基准 9.9） | pl Obrażenia przeciw budynkom 13.6 |
| 小标签和标题 | `talent.raze` | Damage to buildings（基准 9.9） | pl Obrażenia przeciw budynkom 13.6 |
| 小标签和标题 | `talent.all` | All troops（基准 6.0） | fr Toutes les troupes 9.0；pl Wszystkie wojska 8.7；es Todas las tropas 7.9；pt Todas as tropas 7.6 |
| 小标签和标题 | `tasks.ach.commander` | High Command（基准 6.8） | fr Haut commandement 9.9；pl Naczelne dowództwo 9.9；ru Верховный командир 9.8；id Panglima Tertinggi 9.0 |
| 小标签和标题 | `tasks.ach.idle` | Mine Boss（基准 4.9） | it Boss della miniera 8.6；fr Patron de la mine 8.3；ru Хозяин рудника 7.3；es Jefe de la mina 7.3；tr Maden patronu 7.0；pt Chefe da mina 6.7 |
| 任务行 | `tasks.do.mine` | Build {n} gold mines（基准 9.1） | ru Построить золотых рудников: {n} 15.1；pl Zbudowane kopalnie złota: {n} 13.9；it Costruisci {n} miniere d’oro 12.9；pt Construir {n} minas de ouro 12.9；es Construir {n} minas de oro 12.3；fr Construire {n} mines d’or 11.8；id Bangun {n} tambang emas 11.8 |
| 物品名 | `ui.good.ticket` | Recruit ticket（基准 7.1） | es Vale de reclutamiento 10.4；pt Vale de recrutamento 10.4；fr Bon de recrutement 9.6；it Buono reclutamento 9.5 |
| 物品名 | `ui.good.medal` | Expedition medal（基准 8.0） | it Medaglia di spedizione 10.4；es Medalla de expedición 10.1 |
| 物品名 | `ui.good.shard` | Relic shard（基准 6.7） | pt Fragmento de relíquia 10.7；it Frammento di reliquia 10.5；es Fragmento de reliquia 10.5；tr Kutsal eşya parçası 9.5；ru Осколок реликвии 8.4 |
| 物品名 | `ui.good.egg` | Mount egg（基准 5.4） | it Uovo di cavalcatura 9.3；pl Jajo wierzchowca 8.8；es Huevo de montura 8.5；id Telur tunggangan 8.2；tr Binek yumurtası 8.0；pt Ovo de montaria 7.7；fr Œuf de monture 7.4 |
| 物品名 | `ui.good.piece` | Collectible（基准 6.4） | fr Objet de collection 9.1；it Pezzo da collezione 9.1；tr Koleksiyon parçası 9.0；es Pieza de colección 8.5 |

另外两件：

- fr、de 的空格改成不换行以后，带冒号、百分号的长句换行位置会变。
- fr `gear.keepOld`、`gear.takeNew`（洗炼的两个按钮）改了词，看一眼。

## 5. 代码和文档的问题（没动手）

- `ui.fresh`、`ui.nav`、`ui.ready` 可以删（见第 3 节）。
- 没有发现文案与代码规则相反而要改代码的地方。
- `GAMEPLAY.md` 第 192 行写远征五局的对手是 90、100、110、120、130%，代码 `src/app/meta/core/economy/exped.ts` 的 `rivals` 是 86、97、108、119、130；基数也变了，是小段位的战力和玩家自己战力的 92% 取大（D555）。文案里没有写百分数，不受影响；`fix` 上的文档到 565e74fa 仍是旧数。

## 6. 要母语者看的

- 坐骑品阶换了词，看顺不顺：de Grad、fr grade、pl stopień、ja 等級、ko 단계。
- tr `ui.sys.recruit`“Topla”单独放在入口上可能被当成“收集”；整句里用的是 asker toplama。
- tr 旧文案写 `+{n}%`，外围写 `%{n}`（土耳其语的正式写法）；没有去改旧文案。
- tr 段位改成 rütbe（军衔），坐骑品阶留 kademe。
- pl 兵种页签叫 Wojska，单个兵种叫 oddział；旧图鉴的页签叫 Oddziały。
- ru 旧文案里金矿 рудник 与 шахта 混用（`tip_mine` 用 шахта），外围一律 рудник。
- id 旧文案叫对手 Rival，外围叫 lawan。
- de `boardSubDaily`（旧）的 Tagesaufgaben 指每日挑战，与外围的任务 Aufgaben 相近；tr 旧文案的 günlük görev 与任务 Görevler 同样相近。
- ko 确认框的问句保留“-까요?”，其余一律 합니다/하세요 体。
- ja 数字与量词之间有的空一格有的不空，没有统一。

## 7. 没做、没验证的

- 没开浏览器，宽度全是估算。
- 译文没有母语者读过。
- 旧文案只改了法语、俄语的称呼，其余问题只列在第 6 节。
