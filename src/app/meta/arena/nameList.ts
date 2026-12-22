// The names a rival may go by, written by hand the way players write theirs: a first name, a word and
// a year, two words run together, a few in other alphabets. Nobody's real handle, no brand, nothing
// that insults anybody in one of the thirteen languages. At most 14 letters: the versus screen shows
// two of them side by side on a phone. RivalNames.ts picks.

export const NAMES: readonly string[] = (
  // plain first names, as most people leave them
  'Marta,Jonas,Lukas,Emre,Paulo,Nadia,Viktor,Ines,Tomek,Giulia,Andrei,Leila,Mateus,Sofie,Henrik,Daria,Pavel,Camila,Oscar,Yusuf,' +
  'Klara,Bruno,Elif,Hugo,Anouk,Dmitri,Rosa,Felipe,Milan,Greta,Adil,Zofia,Marco,Ayla,Stefan,Lucia,Kerem,Noemi,Igor,Tessa,' +
  // and with something to tell them apart
  'marta_88,jonas.k,Lukas2009,emre34,paulo_sp,nadia_v,Viktor777,ines.r,tomek_pl,giulia99,andrei_07,leila2k,mateusbr10,sofie_dk,henrik71,dasha_05,' +
  'pavel1986,cami_x,oscar.mz,yusuf_06,klara_m,bruno_rj,elif_su,hugo2011,annak,dimon4ik,rosa_lp,felipe_x9,milan_cz,greta.w,adil_kz,zosia_12,' +
  'marco_v46,ayla_34,stefan_h,luciaaa,kerem1907,noemi_it,igor_spb,tess_nl,maxim_k,olya_98,timur_16,kasia_w,leo_1412,nina.b,sanya_z,vova2010,' +
  // two words run together
  'IronFalcon,SilentWolf,StormRider,NightOwl,RedBaron21,LuckyClover,FrostBite,ThunderPaw,GoldenFox,SilverArrow,BraveHeart7,DuskKnight_x,StoneGuard,SwiftHawk,' +
  'BlackPebble9,WildBoar,MoonRunner,SunChaser,GreyWarden,OldCaptain,SleepyBear,AngryGoose,TinyDragon,CrazyCarrot,HappyTurtle,GrumpyCat,FlyingPotato,LazyPanda,' +
  'SneakyFox,SirWaffle,CaptainToast,MrPickle,LordNoodle,QueenBee,KingOfHill,DukeSilver,BaronVonOink,LadyRook,PawnStorm,CastleCrush,HexHunter,HexMaster,' +
  'TileTaker,CardShark,LuckyFlip,AceOfHex,WallBreaker,TowerTom,GateCrasher,GoldDigger1,CoinTosser,MineKeeper,BarrackBob,ArrowRain,ShieldWall,SpearHead,' +
  // short ones
  'Kiro,Zed4,Nox,Vex_,Juno,Rook,Pixel,Ember,Onyx,Mika,Taro,Lynx,Odin,Loki_7,Freya,Thorin,Atlas,Nova,Orion,Echo,' +
  'Fizz,Bolt,Dash,Koda,Zuzu,Momo,Kiki,Bibi,Toto,Gogo,Pippo,Lolo,Riko,Yuki,Haru,Sora,Akira,Ren_,Kaito,Hana,' +
  // words, years, underscores
  'panzer_ente,der_ritter,kleinerbaer,SchnitzelMax,wurstkoenig,le_renard,PetitPrince,baguette75,chevalier_b,poulet_roti,el_toro,ElJefe_22,tio_pepe,torero_88,abuelo_juan,' +
  'capivara_x,onca_pintada,pao_de_queijo,ze_do_norte,guerreiro10,aslan_kral,kara_murat,cay_simit,yildirim06,kartal_1903,zubr_74,husaria,pierogi_boss,wilk_stepowy,krolik99,' +
  'lupo_grigio,nonno_gino,il_cavaliere,pizzaiolo,garuda_id,budi_santoso,si_kancil,nasi_goreng,harimau_7,bang_jago,medved_ru,kot_begemot,babushka_gg,ded_moroz,zayats22,' +
  // typed in a hurry
  'asdf123,qwerty_x,aaaron,xXrookXx,noname404,justme_,whoami_1,test_player,idk_lol,brb5min,no_mercy,ez_win_,gg_wp,notabot,try_hard,one_more_game,last_try,lagging_,mom_said_no,afk_mostly,' +
  'dad_of_3,grandma_ann,teacher_joe,bus_rider,night_shift,lunch_break,coffee_1st,tea_time,sunday_king,rainy_day,catperson,dog_dad,fishing_ed,bikerbill,gardener_g,chess_nut,' +
  // names with a number, the plainest kind
  'Alex2012,Sam_41,Chris.P,Danny_B,Kate1995,Mike_T,Laura.S,Robin77,Jamie_L,Nick2003,Becky_J,Tom_Tom,BenBen,Ellie_x,Harry_08,Lucy.W,Matt_G,Olivia_P,Peter_N,Simon_R,' +
  'Aniela,Borys,Cem,Dario,Eske,Fabio,Goran,Hilde,Ivo,Jelena,Kemal,Lotte,Mirko,Nils,Oleg,Petra,Quentin,Ruben,Selin,Tibor,Ulla,Vera,Wanda,Xavi,Yara,Zoltan,' +
  // other alphabets
  'Андрей,Катя_К,Витёк,Снежинка,小明,夜猫子,老王,风一样,さくら,ねこまる,たろう,민수,하늘이,달빛'
).split(',');

/** What a game calls somebody who never chose a name, each with a number or six hex digits to it. */
export const UNNAMED: readonly { word: string; hex: boolean }[] = [
  { word: 'Adventurer#', hex: true }, { word: 'Guest_', hex: false }, { word: '冒险者#', hex: true }, { word: 'Commander#', hex: true }, { word: 'user', hex: false },
];
