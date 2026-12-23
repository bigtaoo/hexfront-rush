// What systems make better for one another outside the matches: the talents' economy line, the month
// card. The system that pays reads the sum (hub.perks()) and never asks who added to it.

export interface Perks {
  /** Percent more crowns from a match, and from the mine cart. */
  crowns: number;
  idle: number;
  /** Hours the mine cart holds beyond its own. */
  idleHours: number;
}

export const freshPerks = (): Perks => ({ crowns: 0, idle: 0, idleHours: 0 });
