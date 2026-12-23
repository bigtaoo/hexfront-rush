// The breakthrough's and the class bonuses' own words (AscendBlock.ts, AscendPanel.ts, ClassStrip.ts).

export default {
  // what each troop's trait is called
  'ascend.n.militia': "Вдвоём",
  'ascend.n.slinger': "Прыгучий камень",
  'ascend.n.shield': "Стена щитов",
  'ascend.n.bowman': "Двойной выстрел",
  'ascend.n.healer': "Лекарства на всех",
  'ascend.n.ogre': "Широкий взмах",
  'ascend.n.adept': "Большая гроза",
  'ascend.n.breaker': "Запасной выход",
  'ascend.n.colossus': "Обвал",
  'ascend.n.drake': "Возрождение",
  // what each trait does; {n} is the number of the breakthrough shown
  'ascend.s.militia': "Каждый {n}-й ополченец из казармы приводит товарища.",
  'ascend.s.slinger': "Камень отскакивает в другого врага рядом: {n} урона.",
  'ascend.s.shield': "Сколько первых ударов блокируется полностью: {n}.",
  'ascend.s.bowman': "Каждый {n}-й выстрел выпускает две стрелы.",
  'ascend.s.healer': "Сколько ещё раненых союзников рядом лечит за раз: {n}.",
  'ascend.s.ogre': "Враги рядом с целью получают {n} урона от удара.",
  'ascend.s.adept': "Радиус взрыва шара больше на {n}.",
  'ascend.s.breaker': "Когда таран ломается, из него выходит ополченец, здоровье: {n}.",
  'ascend.s.colossus': "Падая, наносит врагам вокруг урон: {n}.",
  'ascend.s.drake': "Упав в первый раз, встаёт снова (здоровье: {n}) и обжигает врагов вокруг.",
  // a troop without a trait: what its breakthroughs add
  'ascend.plain': "Каждый прорыв добавляет здоровье и урон, сейчас {p}.",
  // the button was tapped before the troop has the level
  'ascend.need': "Сначала доведите отряд до уровня {n}",
  // ... without the cards for it
  'ascend.short': "Не хватает карт прорыва: {n}",
  // where the breakthrough cards come from
  'ascend.source': "Впервые пройдите этап элитной кампании или переигрывайте один этап в день.",
  // under a troop that has made all three: what a card of its is worth from then on
  'ascend.spare': "Все три прорыва сделаны. Каждая новая карта превращается в короны: {n}.",
  // the class bonuses on the troops' page: heading, then the rule ({lv}: "5 / 10 / 15", {p}: "+4% / +8% / +12%")
  'ascend.classes': "Бонус класса",
  'ascend.classHint': "Когда все войска класса достигают уровня {lv}, весь класс получает {p} к здоровью и урону.",
  // the four classes
  'ascend.c.melee': "Ближний бой",
  'ascend.c.ranged': "Дальний бой",
  'ascend.c.heavy': "Тяжёлые",
  'ascend.c.support': "Поддержка",
  // a class tapped: {who} its troops, {have} of {of} are at level {lv} already; then the top step reached
  'ascend.classNext': "{who}. Уровень {lv} есть у {have} из {of}. Когда будет у всех, класс получит {p} к здоровью и урону.",
  'ascend.classFull': "{who}. Высший бонус: {p} к здоровью и урону.",
};
