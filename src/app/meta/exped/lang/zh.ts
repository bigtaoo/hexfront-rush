// The expedition's own words (ExpedPanel.ts, BuffPanel.ts, ShopPanel.ts). Its name is the kit's: 'ui.sys.exped'.

export default {
  // the panel: the castle's hp as the last fight left it
  'exped.castle': "城堡生命",
  // the rules, in short
  'exped.rules': "连打五局，城堡受的伤会带进下一局。输一局远征就结束，中途离开也算输。",
  // how far the run is: under way, lost, all five won
  'exped.won': "已胜 {n}/{max} 局",
  'exped.over': "本次远征结束，胜 {n}/{max} 局",
  'exped.clear': "五个对手全部击败！",
  // how long today's run can still be played; then how long until the next ({t}: 3:12:05)
  'exped.until': "今天的远征还剩 {t}",
  'exped.next': "{t} 后开始新的远征",
  // the button: the next fight, nothing left today, a card to turn first
  'exped.fight': "第 {n} 局",
  'exped.fightNone': "今天已结束",
  'exped.draw': "翻一张增益牌",
  // the player's power with the buffs and the castle as they are
  'exped.mine': "我的战力",
  // percent as the language writes it, and a bonus
  'exped.share': "{n}%",
  'exped.plus': "+{n}%",
  // the three cards: the panel's title and the line under them
  'exped.buffs': "选一张增益牌",
  'exped.buffsHint': "效果持续到本次远征结束。",
  // the six buffs
  'exped.buff.gold': "军费",
  'exped.buff.army': "利刃",
  'exped.buff.heal': "修缮",
  'exped.buff.guard': "精锐守卫",
  'exped.buff.wreck': "拆楼好手",
  'exped.buff.income': "税官",
  // what each does
  'exped.what.gold': "开局金币 +{n}",
  'exped.what.army': "部队伤害 +{n}%",
  'exped.what.heal': "立刻恢复城堡 {n}% 生命",
  'exped.what.guard': "守卫和哨塔强度 +{n}%",
  'exped.what.wreck': "对建筑伤害 +{n}%",
  'exped.what.income': "金币收入 +{n}%",
  // the shop
  'exped.shop': "远征商店",
  'exped.left': "今天还剩 {n} 次",
  'exped.restock': "{t} 后补货",
};
