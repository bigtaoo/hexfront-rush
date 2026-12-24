// Types for bundleBudget.mjs, for the tests.

export interface BudgetLine {
  name: string;
  ext: string;
  max: number;
}
export const BUDGET: BudgetLine[];
export function weigh(files: Iterable<[string, number]>, budget?: BudgetLine[]): { lines: string[]; errors: string[] };
