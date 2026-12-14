import type { Problem } from '../content/types';
import { SCHEMA } from '../db/schemaInfo';
import { stripLiteralsAndComments } from '../db/runner';

const TABLE_NAMES = new Set(SCHEMA.map((t) => t.name));

/**
 * Tabele, których dotyczy zadanie: jawnie podane w `problem.tables`
 * albo wyczytane z rozwiązania wzorcowego (w kolejności pojawienia się).
 */
export function problemTables(p: Problem): string[] {
  if (p.tables?.length) return p.tables;
  return sqlTables(p.solution + '\n' + (p.check ?? ''));
}

/** Tabele bazy użyte w zapytaniu (w kolejności pojawienia się), bez nazw CTE i aliasów. */
export function sqlTables(sqlText: string): string[] {
  const sql = stripLiteralsAndComments(sqlText).toLowerCase();
  const found: string[] = [];
  // nazwa tuż po FROM / JOIN oraz kolejne po przecinku (FROM a x, b y)
  for (const m of sql.matchAll(/\b(?:from|join|into|update|references|table|on)\s+([a-z_][a-z0-9_]*(?:\s+(?:as\s+)?[a-z_][a-z0-9_]*)?(?:\s*,\s*[a-z_][a-z0-9_]*(?:\s+(?:as\s+)?[a-z_][a-z0-9_]*)?)*)/g)) {
    for (const part of m[1].split(',')) {
      const name = part.trim().split(/\s+/)[0];
      if (TABLE_NAMES.has(name)) found.push(name);
    }
  }
  return [...new Set(found)];
}
