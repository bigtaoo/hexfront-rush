import { describe, expect, it } from 'vitest';
import { BoardScores } from './boardScores';
import { BEFORE_COUNT } from './playerFacts';
import { freshSave, type Save } from './save';

const DAY = 86400000, TODAY = 20_000;
const daily = (o: Partial<Save>): number => new BoardScores({ ...freshSave(), ...o }, TODAY * DAY + 5).daily;

describe('what the boards are told', () => {
  it('the stars as they are', () => {
    expect(new BoardScores({ ...freshSave(), stages: [7, 3] }).stars).toBe(5);
  });

  it('no more daily wins than matches won, nor than days since the first one', () => {
    expect(daily({ dailyWins: 3, wins: 40, firstDay: TODAY - 9 })).toBe(3);
    expect(daily({ dailyWins: 900, wins: 40, firstDay: TODAY - 100 })).toBe(40);
    expect(daily({ dailyWins: 900, wins: 40, firstDay: TODAY - 9 })).toBe(10); // the first day has one too
    expect(daily({ dailyWins: 1, wins: 1, firstDay: TODAY })).toBe(1);
  });

  it('a player whose first day nobody noted is held to the matches won', () => {
    for (const firstDay of [BEFORE_COUNT, -1]) expect(daily({ dailyWins: 60, wins: 50, firstDay })).toBe(50);
  });

  it('a clock put back before the first day leaves one', () => {
    expect(daily({ dailyWins: 5, wins: 9, firstDay: TODAY + 30 })).toBe(1);
  });
});
