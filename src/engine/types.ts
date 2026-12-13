/** Wynik zapytania w formie niezależnej od PGlite: wartości jako tekst Postgresa. */
export interface ResultColumn {
  name: string;
  typeId: number;
}

export interface QueryResult {
  columns: ResultColumn[];
  rows: (string | null)[][];
  /** Liczba wierszy zmienionych przez INSERT/UPDATE/DELETE (jeśli dotyczy). */
  affectedRows?: number;
}

export interface QueryError {
  message: string;
  /** Pozycja (1-based) znaku w zapytaniu, w okolicy którego wystąpił błąd. */
  position?: number;
  hint?: string;
  detail?: string;
  /** Wyjaśnienie po polsku dla najczęstszych błędów. */
  explanation?: string;
}

/**
 * readonly — transakcja READ ONLY, zawsze wycofywana (lekcje i zadania ścieżek 1–8),
 * scratch — transakcja z prawem zapisu, zawsze wycofywana (DDL/DML w ścieżce 9),
 * sandbox — bez opakowania, zmiany zostają.
 */
export type RunMode = 'readonly' | 'scratch' | 'sandbox';

export type RunResponse =
  | { ok: true; result: QueryResult | null; ms: number }
  | { ok: false; error: QueryError; ms: number };

/** Identyfikatory typów Postgresa, których używamy przy normalizacji. */
export const PG = {
  BOOL: 16,
  INT8: 20,
  INT2: 21,
  INT4: 23,
  OID: 26,
  FLOAT4: 700,
  FLOAT8: 701,
  NUMERIC: 1700,
  MONEY: 790,
  DATE: 1082,
  TIMESTAMP: 1114,
  TIMESTAMPTZ: 1184,
} as const;

export const NUMERIC_TYPES: ReadonlySet<number> = new Set([PG.INT2, PG.INT4, PG.INT8, PG.FLOAT4, PG.FLOAT8, PG.NUMERIC, PG.OID]);
