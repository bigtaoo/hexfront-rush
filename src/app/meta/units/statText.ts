// A number of the codex's (codex.ts) as it reads: bare, or in its unit's words.

import type { CodexStat } from '../../codex';
import { T } from '../../../shared/i18n';

export function statText(s: CodexStat): string {
  if (!s.unit) return String(s.value);
  const vars: Record<string, string | number> = { n: s.value, ...s.vars };
  if (typeof vars.r === 'string') vars.r = T(vars.r);
  return T(s.unit, vars);
}
