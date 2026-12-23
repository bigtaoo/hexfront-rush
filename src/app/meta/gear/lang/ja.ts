// The gear: its two pages and its card in the city.
export default {
  // The six places on the commander, 0 to 5: names of the pieces of gear.
  'gear.slot.0': "兜",
  'gear.slot.1': "鎧",
  'gear.slot.2': "籠手",
  'gear.slot.3': "ブーツ",
  'gear.slot.4': "武器",
  'gear.slot.5': "指輪",
  // A bonus for one troop, a row beside its amount: "Archer: health  +4%".
  'gear.unitHp': "{name}の体力",
  // The same for its damage.
  'gear.unitAtk': "{name}のダメージ",
  // Heading over the extra bonuses that a piece of gear carries.
  'gear.affixes': "追加効果",
  // In place of those bonuses, on an ordinary piece that has none.
  'gear.plain': "追加効果なし",
  // Under the word "Gear" on its card in the city.
  'gear.entry': "全軍を強くする",
  // Title of the page about one piece of gear.
  'gear.piece': "装備の詳細",
  // Heading over the pieces not worn; a count such as 12/200 follows.
  'gear.bag': "バッグ",
  // On the card in the city when the bag holds no more.
  'gear.bagFull': "バッグがいっぱいです",
  // Above the bag when it is nearly full.
  'gear.near': "バッグの空き: {n}",
  // Above the bag when it is full. {n}: from the fewest to the most forge stones a piece comes to, "2–50".
  'gear.full': "バッグがいっぱいです。新しい装備はすぐに分解され、品質に応じて鍛造石{n}個になります。",
  // Where gear comes from: under an empty bag, and on a tap on an empty place.
  'gear.source': "アリーナか遠征で勝つと装備が手に入ることがあります。",
  // How the bag is ordered, three tabs: the best first, the newest first, by place on the body. Short.
  'gear.sort.best': "強い順",
  'gear.sort.fresh': "新しい順",
  'gear.sort.slot': "部位別",
  // Read out by a screen reader for a piece that would make the player stronger.
  'gear.better': "装着中より強い",
  // Button: puts on the best piece in all six places at once.
  'gear.wearBest': "最強装備にする",
  // Button: puts this piece on.
  'gear.wear': "装着する",
  // Small button: takes this piece off.
  'gear.off': "外す",
  // Heading over the bonuses of the piece worn now, beside those of another.
  'gear.worn': "装着中",
  // Heading over the bonuses of the piece looked at, beside those of the one worn.
  'gear.this': "この装備",
  // Under the comparison: the level forged into the worn piece goes over to the new one.
  'gear.moves': "鍛造レベルは引き継がれます: レベル{n}",
  // Button: raises the level of a piece at the anvil.
  'gear.forge': "鍛造する",
  // Small button: keeps a piece from being taken apart; the next one undoes it.
  'gear.lock': "ロック",
  'gear.unlock': "ロック解除",
  // Read out for a locked piece.
  'gear.locked': "ロック中",
  // Button and title: takes pieces apart for forge stones.
  'gear.salvage': "分解",
  // Question before it. {name}: the piece, such as "Boots, epic"; {n}: forge stones.
  'gear.salvageOne': "「{name}」を分解して鍛造石を{n}個入手します。装備は元に戻せません。",
  // The same for a piece that has been forged.
  'gear.salvageForged': "「{name}」を分解して鍛造石を{n}個入手し、鍛造に使ったクラウンもすべて戻ります。装備は元に戻せません。",
  // Question before many go at once. {n}: how many pieces.
  'gear.salvageMany': "{n}個の装備を分解します。元には戻せません。",
  // Under the choice of what to take apart: what it never touches.
  'gear.spared': "ロック中の装備と、装着中より強い装備は分解されません。",
  // Button and title: draws the bonuses of a piece anew.
  'gear.reroll': "効果を再抽選",
  // On that page: the player sees the new ones before giving up the old.
  'gear.safe': "新しい効果を見てから選べます。元の効果はなくなりません。",
  // After it, where a tap on a bonus keeps it as it is. {n}: gems for each one kept.
  'gear.holdHint': "タップした効果は残せます。1つにつきジェム{n}個。",
  // Read out after a bonus that can be kept that way.
  'gear.hold': "残す",
  // Headings over the old and the new bonuses, beside each other.
  'gear.old': "前",
  'gear.new': "新",
  // Under the two: one of them is to be taken.
  'gear.choose': "どちらにしますか？",
  // The two buttons for that.
  'gear.keepOld': "元のまま",
  'gear.takeNew': "新しくする",
};
