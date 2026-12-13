import type { PGliteInterface } from '@electric-sql/pglite';
import type { QueryError, QueryResult, RunMode, RunResponse } from '../engine/types';
import { explainError } from '../engine/errorHints';

/** Każdy typ zwracamy jako surowy tekst Postgresa — normalizacja dzieje się w engine/compare. */
const rawParsers = new Proxy({} as Record<number, (v: string) => string>, {
  get: () => (v: string) => v,
});

export async function loadDatabase(db: PGliteInterface, schemaSql: string, seedSql: string): Promise<void> {
  await db.exec(schemaSql);
  await db.exec(seedSql);
}

/** Usuwa komentarze i literały tekstowe, żeby szukać słów kluczowych tylko w „kodzie”. */
export function stripLiteralsAndComments(sql: string): string {
  return sql
    .replace(/--[^\n]*/g, ' ')
    .replace(/\/\*[\s\S]*?\*\//g, ' ')
    .replace(/'(?:[^']|'')*'/g, "''")
    .replace(/"(?:[^"]|"")*"/g, '""');
}

/** Polecenie transakcji = instrukcja ZACZYNAJĄCA SIĘ od tych słów (END w CASE … END jest w porządku). */
const TX_CONTROL = /^\s*(BEGIN|COMMIT|ROLLBACK|END|START\s+TRANSACTION|SAVEPOINT|RELEASE|ABORT|PREPARE\s+TRANSACTION)\b/i;

export function hasTransactionControl(sql: string): boolean {
  return stripLiteralsAndComments(sql).split(';').some((stmt) => TX_CONTROL.test(stmt));
}

/** W trybie scratch wolno używać punktów zapisu — nie kończą otaczającej transakcji. */
const SAVEPOINT_CMD = /^\s*(SAVEPOINT|RELEASE|ROLLBACK\s+TO)\b/i;

/** Polecenie, które zakończyłoby transakcję aplikacji (BEGIN/COMMIT/ROLLBACK…), z pominięciem punktów zapisu. */
export function endsTransaction(sql: string): boolean {
  return stripLiteralsAndComments(sql).split(';').some((stmt) => TX_CONTROL.test(stmt) && !SAVEPOINT_CMD.test(stmt));
}

/** Czy SQL zmienia dane lub strukturę (wtedy uruchamiamy go w trybie scratch). */
export function isWriteSql(sql: string): boolean {
  return /\b(insert|update|delete|merge|create|alter|drop|truncate|savepoint)\b/i.test(stripLiteralsAndComments(sql));
}

function toQueryError(e: unknown): QueryError {
  const err = e as { message?: string; position?: string | number; hint?: string; detail?: string };
  const message = err?.message ?? String(e);
  const position = err?.position !== undefined ? Number(err.position) : undefined;
  return { message, position: Number.isFinite(position) ? position : undefined, hint: err?.hint, detail: err?.detail, explanation: explainError(message) };
}

/**
 * Wykonuje zapytanie użytkownika.
 *  - readonly: w transakcji READ ONLY, zawsze wycofywanej (baza zostaje nietknięta),
 *  - scratch: w zwykłej transakcji, zawsze wycofywanej — można pisać, nic nie zostaje,
 *  - sandbox: bez opakowania — zmiany zostają (piaskownica DDL/DML).
 * `check` (tylko scratch) to zapytanie sprawdzające stan bazy po skrypcie, w tej samej transakcji;
 * wtedy zwracany jest jego wynik. Bez `check` — wynik ostatniej instrukcji, która zwróciła kolumny
 * (albo ostatniej w ogóle).
 */
export async function runQuery(db: PGliteInterface, sql: string, mode: RunMode = 'readonly', check?: string): Promise<RunResponse> {
  const t0 = performance.now();
  const ms = () => Math.round(performance.now() - t0);
  if (!sql.trim()) return { ok: false, error: { message: 'Puste zapytanie.', explanation: 'Wpisz zapytanie SQL w edytorze.' }, ms: 0 };
  if (mode === 'readonly' && hasTransactionControl(sql)) {
    return {
      ok: false,
      ms: 0,
      error: {
        message: 'Polecenia transakcji (BEGIN/COMMIT/ROLLBACK) są tu niedostępne.',
        explanation: 'W lekcjach i zadaniach każde zapytanie i tak wykonuje się w transakcji tylko do odczytu, która jest wycofywana. Zapisy (INSERT, UPDATE, CREATE…) ćwiczysz w ścieżce 9 — tam też każdy skrypt jest na końcu cofany.',
      },
    };
  }
  if (mode === 'scratch' && endsTransaction(sql)) {
    return {
      ok: false,
      ms: 0,
      error: {
        message: 'BEGIN, COMMIT i ROLLBACK są tu niedostępne.',
        explanation: 'Twój skrypt i tak działa w transakcji, którą aplikacja na końcu wycofuje — dzięki temu baza zostaje nietknięta. Punkty zapisu (SAVEPOINT, ROLLBACK TO SAVEPOINT, RELEASE) działają normalnie.',
      },
    };
  }
  const wrapped = mode === 'readonly' || mode === 'scratch';
  try {
    await (mode === 'readonly' ? db.exec('BEGIN TRANSACTION READ ONLY') : mode === 'scratch' ? db.exec('BEGIN') : Promise.resolve());
    let results;
    try {
      results = await db.exec(sql, { rowMode: 'array', parsers: rawParsers });
      if (mode === 'scratch' && check) results = await db.exec(check, { rowMode: 'array', parsers: rawParsers });
    } finally {
      if (wrapped) await db.exec('ROLLBACK');
    }
    const withCols = [...results].reverse().find((r) => r.fields.length > 0);
    const last = results[results.length - 1];
    if (!withCols) return { ok: true, result: last ? { columns: [], rows: [], affectedRows: last.affectedRows } : null, ms: ms() };
    const result: QueryResult = {
      columns: withCols.fields.map((f) => ({ name: f.name, typeId: f.dataTypeID })),
      rows: withCols.rows as unknown as (string | null)[][],
      affectedRows: withCols.affectedRows,
    };
    return { ok: true, result, ms: ms() };
  } catch (e) {
    return { ok: false, error: toQueryError(e), ms: ms() };
  }
}
