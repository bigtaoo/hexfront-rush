// The arena's own words: the tiers and their grounds, the search, the match, the results' strip,
// the tier road, the season and the board.

export default {
  // the big tiers, alone or with a numeral after them ("Silver II")
  'arena.bronze': "Bronze",
  'arena.silver': "Silver",
  'arena.gold': "Gold",
  'arena.platinum': "Platinum",
  'arena.diamond': "Diamond",
  'arena.king': "King",
  // the grounds, one for each big tier: a meadow in spring
  'arena.ground0': "Spring Meadow",
  // a desert with an oasis
  'arena.ground1': "Desert Oasis",
  // a snowfield by a glacier
  'arena.ground2': "Glacier",
  // fields at harvest time
  'arena.ground3': "Harvest Fields",
  // the board at dawn
  'arena.ground4': "Dawn",
  // the board at dusk
  'arena.ground5': "Dusk",
  // {n}: points; for the king, who has no next tier, and on the board
  'arena.points': "{n} points",
  // {w} matches won, {l} lost
  'arena.record': "{w} won · {l} lost",
  // {n} wins one after another
  'arena.streak': "Win streak ×{n}",
  // after it: what they add to each win ("+5")
  'arena.streakMore': "{n} per win",
  // the whole rule in one line, always on the arena's page
  'arena.rule': "Wins give points, win streaks give more, and a full bar takes you up. Once you reach a new metal (Silver, Gold…), no loss takes it away.",
  // the match that leads into the next big tier: a title
  'arena.promo': "Promotion match",
  // under it. {s}: the tier it leads to; {n}: per cent of the points kept after a loss
  'arena.promoHint': "Win to reach {s}. Lose and you keep {n}% of your points.",
  // on the results and before the match: the next one is it. {s}: the tier
  'arena.due': "Next: promotion match for {s}",
  // a tier reached. {s}: "Silver II"
  'arena.promoted': "Promoted to {s}!",
  // the promotion match lost: {n} per cent of the points are kept
  'arena.promoLost': "You keep {n}% of your points. Fill the bar to try again.",
  // a new big tier brings its ground. {s}: the ground
  'arena.newGround': "New ground: {s}",
  // the next ground. {t}: the tier that opens it; {s}: the ground
  'arena.groundNext': "{t} opens {s}",
  // while an opponent is looked for
  'arena.search': "Searching for an opponent…",
  // one has been found
  'arena.found': "Opponent found!",
  // the button that starts the match
  'arena.start': "Fight",
  // before the match, by the two powers: mine is clearly the higher, they are near, the other is higher
  'arena.oddsUp': "You have the edge",
  'arena.oddsEven': "An even match",
  'arena.oddsDown': "Your opponent is stronger",
  // before the match: leaving it is losing it
  'arena.leaveLoses': "Leaving a match counts as a loss.",
  // a match was left. {n}: the points ("−6")
  'arena.leftLost': "You left a match: {n} points",
  // the rewards for each small tier: a title
  'arena.road': "Tier road",
  // {n} rewards of it wait
  'arena.roadWait': "{n} to claim",
  // all of them are taken
  'arena.roadDone': "All claimed",
  // the season: a row with the time left
  'arena.season': "Season",
  // the season that ended: a title
  'arena.seasonEnd': "Season over",
  // its highest tier
  'arena.seasonBest': "Best: {s}",
  // where the new season begins
  'arena.seasonNow': "You start the new season in {s}.",
  // instead of it, where the reward was given while the player was away
  'arena.seasonPaid': "Your reward was added automatically.",
  // the leaderboard: a title
  'arena.board': "Leaderboard",
  // under it, on the button to it
  'arena.boardSub': "This month's best",
  // nobody is on it yet
  'arena.boardEmpty': "No one is on it yet.",
  // while it is read
  'arena.reading': "Loading…",
};
