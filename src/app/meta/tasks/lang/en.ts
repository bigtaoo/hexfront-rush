// The tasks', the check-in's and the achievements' own words (TasksPanel.ts, CheckinPanel.ts,
// AchievementsPanel.ts). The panel's name is the kit's: 'ui.sys.tasks'.

export default {
  // the two bars: whose they are, how long they last ({t}: 3:12:05, or 2d 5h)
  'tasks.today': "Today",
  'tasks.week': "This week",
  'tasks.left': "New tasks in {t}",
  'tasks.weekLeft': "Ends in {t}",
  // a task's row, and what a chest along a bar asks for
  'tasks.worth': "+{n} activity",
  'tasks.at': "At {n} activity:",
  // the arrows beside a task (read out), the line under the list, and the word once it is done
  'tasks.swap': "Swap this task for another",
  'tasks.swapHint': "You can swap one task a day.",
  'tasks.swapNone': "There is no other task to swap for today.",
  'tasks.swapped': "New task: {name}",
  // above everything, with what was in them: chests that were full when their day or week ended
  'tasks.late': "Full chests you had not opened were opened for you:",
  // what there is to do; {n} is always the same number for a task (economy/tasks.ts)
  'tasks.do.login': "Open the game",
  'tasks.do.match': "Finish a match",
  'tasks.do.win': "Win {n} matches",
  'tasks.do.flip': "Flip {n} cards",
  'tasks.do.mine': "Build {n} gold mines",
  'tasks.do.event': "Claim {n} chests or camps",
  'tasks.do.epic': "Field {n} epic or legendary troops",
  'tasks.do.arena': "Play an arena match",
  'tasks.do.exped': "Fight an expedition battle",
  'tasks.do.unitUp': "Upgrade a troop",
  'tasks.do.buildUp': "Upgrade a building",
  'tasks.do.pull': "Recruit once",
  'tasks.do.idle': "Empty the mine cart",
  'tasks.do.ad': "Watch a reward ad",
  // the seven days
  'tasks.checkin': "Daily check-in",
  'tasks.day': "Day {n}",
  'tasks.checkinHint': "Miss a day and you carry on where you left off.",
  'tasks.next': "Next reward in {t}",
  // the achievements: how many are earned, then each one's name and what it asks. The first twelve
  // have theirs in the game's own table (ach_*). Where {n} can be 1 the line counts
  'tasks.earned': "Earned: {n}/{all}",
  'tasks.ach.troopSum': "Drill Master",
  'tasks.ach.troopSum_d': "Reach {n} troop levels in total",
  'tasks.ach.troopTop': "Elite",
  'tasks.ach.troopTop_d': "Raise a troop to level {n}",
  'tasks.ach.pulls': "Recruiter",
  'tasks.ach.pulls_d': "Recruit {n} times",
  'tasks.ach.buildSum': "Master Builder",
  'tasks.ach.buildSum_d': "Reach {n} building levels in total",
  'tasks.ach.idle': "Mine Boss",
  'tasks.ach.idle_d': "Empty the mine cart {n} times",
  'tasks.ach.arenaWins': "Gladiator",
  'tasks.ach.arenaWins_d': "Arena matches won: {n}",
  'tasks.ach.tier': "Climber",
  // {name}: the arena's own word for the tier (arena/tierFace.ts bigName)
  'tasks.ach.tier_d': "Reach the {name} tier in the arena",
  'tasks.ach.streak': "Unbeaten",
  'tasks.ach.streak_d': "Win {n} arena matches in a row",
  'tasks.ach.expedRuns': "Explorer",
  'tasks.ach.expedRuns_d': "Expeditions started: {n}",
  'tasks.ach.expedClears': "Trailblazer",
  'tasks.ach.expedClears_d': "Expeditions cleared: {n}",
  'tasks.ach.commander': "High Command",
  'tasks.ach.commander_d': "Reach commander level {n}",
  'tasks.ach.checkins': "Regular",
  'tasks.ach.checkins_d': "Check in on {n} days",
};
