import { NUMERIC_TYPES, PG, type QueryResult } from './types';

/**
 * Normalizuje wartość do porównania:
 *  - liczby (int, numeric, float) → zaokrąglone do 2 miejsc, np. 5 i 5.00 są równe,
 *  - boolean → 'true' / 'false',
 *  - NULL → null,
 *  - reszta (tekst, daty, znaczniki czasu) → tekst w formacie Postgresa (daty ISO).
 */
export function normalizeValue(value: string | null, typeId: number): string | null {
  if (value === null) return null;
  if (NUMERIC_TYPES.has(typeId)) {
    const n = Number(value);
    if (!Number.isFinite(n)) return value; // NaN, Infinity
    const s = (Math.round(n * 100) / 100).toFixed(2);
    return s === '-0.00' ? '0.00' : s;
  }
  if (typeId === PG.BOOL) return value === 't' || value === 'true' ? 'true' : 'false';
  return value;
}

export function normalizeRows(result: QueryResult): (string | null)[][] {
  return result.rows.map((row) => row.map((v, i) => normalizeValue(v, result.columns[i]?.typeId ?? 25)));
}

const rowKey = (row: (string | null)[]) => JSON.stringify(row);

export type CompareFailure =
  | { kind: 'no-result' }
  | { kind: 'columns'; expected: number; actual: number; expectedNames: string[] }
  | { kind: 'rows'; missing: (string | null)[][]; extra: (string | null)[][]; missingCount: number; extraCount: number }
  | { kind: 'order'; firstMismatch: number };

export type CompareOutcome = { ok: true } | ({ ok: false } & CompareFailure);

export interface CompareOptions {
  /** Czy kolejność wierszy ma znaczenie (zadanie wymaga ORDER BY). */
  ordered: boolean;
  /** Ile przykładowych wierszy różnicy zwracać. */
  diffLimit?: number;
}

/**
 * Porównuje wynik użytkownika z wynikiem wzorcowym.
 * Wiersze to multizbiór (duplikaty się liczą). Nazwy kolumn nie mają znaczenia,
 * liczba i kolejność kolumn — tak.
 */
export function compareResults(expected: QueryResult, actual: QueryResult | null, opts: CompareOptions): CompareOutcome {
  const limit = opts.diffLimit ?? 20;
  if (!actual || actual.columns.length === 0) return { ok: false, kind: 'no-result' };
  if (expected.columns.length !== actual.columns.length) {
    return {
      ok: false,
      kind: 'columns',
      expected: expected.columns.length,
      actual: actual.columns.length,
      expectedNames: expected.columns.map((c) => c.name),
    };
  }

  const exp = normalizeRows(expected);
  const act = normalizeRows(actual);

  const counts = new Map<string, number>();
  for (const r of exp) counts.set(rowKey(r), (counts.get(rowKey(r)) ?? 0) + 1);

  const extra: (string | null)[][] = [];
  for (const r of act) {
    const k = rowKey(r);
    const c = counts.get(k) ?? 0;
    if (c > 0) counts.set(k, c - 1);
    else extra.push(r);
  }
  const missing: (string | null)[][] = [];
  // zachowujemy kolejność z wyniku wzorcowego
  const remaining = new Map(counts);
  for (const r of exp) {
    const k = rowKey(r);
    const c = remaining.get(k) ?? 0;
    if (c > 0) {
      missing.push(r);
      remaining.set(k, c - 1);
    }
  }

  if (missing.length || extra.length) {
    return {
      ok: false,
      kind: 'rows',
      missing: missing.slice(0, limit),
      extra: extra.slice(0, limit),
      missingCount: missing.length,
      extraCount: extra.length,
    };
  }

  if (opts.ordered) {
    for (let i = 0; i < exp.length; i++) {
      if (rowKey(exp[i]) !== rowKey(act[i])) return { ok: false, kind: 'order', firstMismatch: i };
    }
  }
  return { ok: true };
}
