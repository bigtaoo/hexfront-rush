// What a name off a leaderboard may not say, in each of the thirteen languages the game speaks
// (NameFilter.ts reads it, D620). Swearing, sexual insults and slurs; what is also an ordinary word, a
// town or a first name is left out, or only counts as a word of its own.
//
//   word     a word of its own ("ass", never "Cassandra")
//   word*    the beginning of a word
//   *word*   anywhere in a word
//   ~word    anywhere, across spaces and dots too: for what is long or odd enough to be no accident
//
// A letter with a mark on it stands for itself alone, a plain one for every way of writing it: "piç"
// does not catch "pic", "merde" does catch "mérde".

export const BAD_WORDS: Readonly<Record<string, string>> = {
  en: `~fuck fuk fuker fuking fck fcking fcuk phuck* *fvck* mofo shit shits shitty shitter shithead* shitface* shitlord*
    bullshit* dipshit* horseshit* bitch bitches bitchy bitchass* biatch* cunt cunts cunty *nigger* *nigga* faggot* fag fags
    asshole* arsehole* arse ass asses asshat* asswipe* dumbass* jackass* bastard* cock cocks *cocksuck* dick dicks *dickhead*
    dickface* penis penises vagina* pussy pussies tits titties titty boob boobs boobies cum cumshot* cumslut* jizz* *dildo* anal
    anus sex sexy s3x porn porno* pornhub* pornstar* rape raped raper rapist* molester* pedo pedos *pedophil* *paedophil*
    whore whores whorehouse* slut sluts slutty wank wanker* wanking twat twats bollocks* prick pricks retard retards retarded*
    tranny trannies spic spics chink chinks gook gooks kikes coon coons wetback* pakis ~hitler nazi nazis neonazi* kkk
    ~heilhitler piss pissed pissoff* douche* jerkoff* *blowjob* handjob* rimjob* hentai* milf milfs orgasm* orgy *masturbat*
    clit clitoris ~suckmydick ~suckmycock kys ~killyourself nudes turd turds wtf stfu`,
  id: `anjing anjeng bangsat* kontol* memek* ngentot* entot* jancok* jancuk* bajingan* babi pepek perek pelacur* lonte* goblok*
    tolol* brengsek* keparat* jembut* pantek* ~pukimak colmek* ngewe* bokep* perkosa* kimak*`,
  tr: `amk amına amını ~amınakoy aminakoy* ~amınakod aminakod* *orospu* siktir* sikeyim sikerim sikerler sikik sikis sikiş* sikim
    sik yarrak* yarak amcık* amcik* kahpe* ibne ibneler pezevenk* gavat* piç piçler göt götveren* gotveren* sürtük* surtuk* taşak*
    oç kaltak* fahişe* fahise* dalyarak*`,
  pl: `*kurw* *chuj* huj huju hujowy* *pierdol* *pierdal* jebac jebać jebany* jebana* jebane* zajeb* wyjeb* pojeb* *pizd* cipa
    cipka cipki cipy dziwka dziwki suka gówno gowno dupa dupek cwel cwele pedał pedały szmata kutas kutasy kutasie fiut fiuty
    ruchac ruchać skurwiel*`,
  it: `cazzo cazzi cazzone cazzoni cazzata cazzate incazzato ~vaffanculo fanculo culo culattone* merda merde merdoso stronz* puttan* putana
    zoccola zoccole minchia minchione* coglion* figa fica frocio froci ricchione* pompino pompini ~porcodio ~diocane ~dioporco
    ~porcamadonna sborra* bagascia*`,
  pt: `*caralh* porra buceta* boceta* puta putas puto putaria* putinha* fdp foder foda fodas *fodase* *fodasse* fodido* fudido*
    cuzao cuzão cuzinho viado viados viadinho* arrombado* piroca* punheta* punheteir* vadia vadias xoxota* xereca* ~filhodaputa
    ~filhadaputa ~filhodeputa pqp vtnc cona conas`,
  es: `*mierda* joder jodete jódete jodido* jodida* coño coños polla pollas cabron* gilipoll* puton putona* putita* maricon*
    maricas pendej* chinga chingar chingada* chingado* verga culero* carajo follar follame fóllame ~hijodeputa ~hijadeputa
    *hijueputa* hdp pelotud* ~conchetumadre ~conchatumadre malparid* mamaguevo* mamahuevo* violador*`,
  de: `fick ficken ficker fickt ~fickdich gefickt fickfehler* *scheiss* scheisse* arsch arschloch* arschlöcher* arschgeige*
    *fotze* ~hurensohn ~hurensöhne hure huren nutte nutten *wichser* wichsen wixer* schlampe schlampen *schwuchtel* missgeburt*
    muschi titten* *schwanzlutsch* kanake kanaken neger negerin ~siegheil spast spasti spasten vergewaltig* judensau* pimmel* kacke`,
  fr: `putain* pute putes encul* connard* connasse* merde merdes merdeux merdique* salope* salaud* batard* nique niquer
    ~niquetamere ntm couille* branleur* branler bordel chier chiasse* pédé pédés tapette* nègre nègres bougnoule*
    partouze* ~sucemabite pouffiasse* trouduc* chatte violeur*`,
  ja: `~ちんこ ~ちんぽ ~ちんちん ~まんこ ~おめこ ~おまんこ くそ くそやろう ~糞 しね ~死ね ~しねよ ~殺すぞ ~きちがい ~キチガイ ~基地外 レイプ ~強姦
    ~やりまん ~せっくす ~売春 ~売女 ~ふぁっく ~ファック ~肉便器 ~変態 ~おっぱい ~くたばれ`,
  ko: `~씨발 ~시발 ~씨팔 ~쉬발 ~ㅅㅂ ~ㅆㅂ ~병신 ~ㅂㅅ ~지랄 ~ㅈㄹ ~좆 ~존나 ~개새끼 ~이새끼 ~새끼야 새끼 니미 ~니애미 ~느금마 보지 자지 ~섹스 ~강간 ~창녀
    씹 ~씹새 ~씹년 ~씹할 ~엿먹어 ~걸레년 ~미친년 ~미친놈`,
  ru: `*хуй* *хуя* *хуе* *хуё* хуи *пизд* ебать ебал ебало ебан ебаный ебанут* ебло еблан* ебись ёб еб ёбаный ебу *заеб* наеб*
    уеб* уёб* выеб* проеб* *долбоеб* *долбоёб* доеб* бля блять блят бляд* сука суки сучка сучара мудак* мудил* мудень пидор* пидар* педик педики
    гандон* гондон* залуп* шлюх* манда дроч* жопа жопу жопы жопой говно говна говнюк* срать насрать чмо минет* хер нахер похер ниггер*
    гитлер* жид жиды нацист* blyat* blyad* pizdec* pidor* pidaras* mudak* huilo* nahui nahuy ебарь трахнуть трахать`,
  zh: `~傻逼 ~傻屄 ~傻比 ~煞笔 ~沙比 ~操你 ~操妳 ~肏 ~草泥马 ~草泥馬 ~艹你 ~日你妈 ~日你媽 ~幹你 ~干你娘 ~干你妈 ~他妈的 ~他媽的 ~你妈逼 ~你媽逼
    ~妈逼 ~媽逼 妈的 媽的 ~鸡巴 ~雞巴 几把 ~屌你 ~婊子 ~贱人 ~賤人 ~屄 ~强奸 ~強姦 ~妓女 ~做爱 ~做愛 ~狗日的 ~狗娘养 ~王八蛋 ~死全家 ~去死 ~法克
    ~约炮 ~約炮 ~阴茎 ~陰莖 ~阴道 ~陰道 ~龟头 ~龜頭 ~希特勒 ~支那 cnm ~caonima shabi nmsl wocao`,
};

/** Innocent words with one of those inside: they are taken out of a name before it is read. */
export const FINE_WORDS = 'snigger pussycat puttanesca аньхуй аньхуэй パチンコ ぱちんこ 시발점 시발역 다시발 건강간 林阴道 林陰道 做爱心 做愛心 做爱吃 做愛吃';
