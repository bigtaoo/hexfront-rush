// The arena's own words: the tiers and their grounds, the search, the match, the results' strip,
// the tier road, the season and the board.

export default {
  // the big tiers, alone or with a numeral after them ("Silver II")
  'arena.bronze': "青铜",
  'arena.silver': "白银",
  'arena.gold': "黄金",
  'arena.platinum': "铂金",
  'arena.diamond': "钻石",
  'arena.king': "王者",
  // the grounds, one for each big tier: a meadow in spring
  'arena.ground0': "春日草原",
  // a desert with an oasis
  'arena.ground1': "沙漠绿洲",
  // a snowfield by a glacier
  'arena.ground2': "冰川雪原",
  // fields at harvest time
  'arena.ground3': "丰收田野",
  // the board at dawn
  'arena.ground4': "黎明",
  // the board at dusk
  'arena.ground5': "黄昏",
  // {n}: points; for the king, who has no next tier, and on the board
  'arena.points': "{n} 分",
  // {w} matches won, {l} lost
  'arena.record': "{w} 胜 · {l} 负",
  // {n} wins one after another
  'arena.streak': "连胜 ×{n}",
  // after it: what they add to each win ("+5")
  'arena.streakMore': "每胜 {n}",
  'arena.rule': "赢了加分，连胜加得更多，分满就升段。升到的大段位（白银、黄金…）输了也不会掉。",
  // the match that leads into the next big tier: a title
  'arena.promo': "晋级赛",
  // under it. {s}: the tier it leads to; {n}: per cent of the points kept after a loss
  'arena.promoHint': "赢了升入{s}，输了保留 {n}% 的分数。",
  // on the results and before the match: the next one is it. {s}: the tier
  'arena.due': "下一局：晋级赛（{s}）",
  // a tier reached. {s}: "Silver II"
  'arena.promoted': "晋升{s}！",
  // the promotion match lost: {n} per cent of the points are kept
  'arena.promoLost': "保留 {n}% 的分数，攒满后可以再打晋级赛。",
  // a new big tier brings its ground. {s}: the ground
  'arena.newGround': "解锁新场地：{s}",
  // the next ground. {t}: the tier that opens it; {s}: the ground
  'arena.groundNext': "升到{t}，解锁{s}",
  // while an opponent is looked for
  'arena.search': "正在搜寻对手…",
  // one has been found
  'arena.found': "找到对手！",
  // the button that starts the match
  'arena.start': "开战",
  'arena.oddsUp': "你占优",
  'arena.oddsEven': "势均力敌",
  'arena.oddsDown': "对手更强",
  // before the match: leaving it is losing it
  'arena.leaveLoses': "中途离开算输。",
  // a match was left. {n}: the points ("−6")
  'arena.leftLost': "你中途离开了一局：{n} 分",
  // the rewards for each small tier: a title
  'arena.road': "段位之路",
  // {n} rewards of it wait
  'arena.roadWait': "{n} 份可领",
  // all of them are taken
  'arena.roadDone': "已全部领取",
  // the season: a row with the time left
  'arena.season': "赛季",
  // the season that ended: a title
  'arena.seasonEnd': "赛季结束",
  // its highest tier
  'arena.seasonBest': "最高段位：{s}",
  // where the new season begins
  'arena.seasonNow': "新赛季起点：{s}。",
  // instead of it, where the reward was given while the player was away
  'arena.seasonPaid': "奖励已自动发放到账。",
  // the leaderboard: a title
  'arena.board': "排行榜",
  // under it, on the button to it
  'arena.boardSub': "本月排名",
  // nobody is on it yet
  'arena.boardEmpty': "还没有人上榜。",
  // while it is read
  'arena.reading': "加载中…",
};
