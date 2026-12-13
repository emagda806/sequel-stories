import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { PGlite } from '@electric-sql/pglite';
import { createSeededDb } from './helpers/db';
import { runQuery } from '../src/db/runner';
import { compareResults } from '../src/engine/compare';
import { PATHS } from '../src/content/paths';
import type { QueryResult } from '../src/engine/types';

const problems = PATHS.flatMap((p) => [...p.lessons.flatMap((l) => l.problems), ...(p.boss ? [p.boss] : [])]);
const examples = PATHS.flatMap((p) => p.lessons.flatMap((l) => l.card.blocks.flatMap((b) => (b.kind === 'example' ? [[l.id, b.sql] as const] : []))));

let db: PGlite;
beforeAll(async () => {
  db = await createSeededDb();
});
afterAll(async () => {
  await db.close();
});

async function run(sql: string): Promise<QueryResult> {
  const r = await runQuery(db, sql, 'readonly');
  if (!r.ok) throw new Error(`${r.error.message}\n${sql}`);
  if (!r.result) throw new Error('brak wyniku');
  return r.result;
}

describe('rozwiązania wzorcowe na bazie seed', () => {
  it.each(problems.map((p) => [p.id, p] as const))('%s: niepusty, deterministyczny wynik', async (_, p) => {
    const a = await run(p.solution);
    expect(a.columns.length).toBeGreaterThan(0);
    expect(a.rows.length).toBeGreaterThan(0);
    const b = await run(p.solution);
    // deterministyczność: identyczny wynik także co do kolejności, gdy jest wymagana
    expect(compareResults(a, b, { ordered: p.ordered }).ok).toBe(true);
    expect(b.rows).toEqual(a.rows);
  });

  it.each(problems.filter((p) => p.wrongSolutions?.length).map((p) => [p.id, p] as const))('%s: typowe błędy są odrzucane', async (_, p) => {
    const expected = await run(p.solution);
    for (const wrong of p.wrongSolutions ?? []) {
      const r = await runQuery(db, wrong, 'readonly');
      if (!r.ok) continue; // błąd wykonania też jest „odrzuceniem”
      const out = compareResults(expected, r.result, { ordered: p.ordered });
      expect(out.ok, `błędne zapytanie przeszło sprawdzenie:\n${wrong}`).toBe(false);
    }
  });

  it.each(examples.map(([lid, sql], i) => [`${lid} #${i}`, sql] as const))('przykład z karty %s wykonuje się', async (_, sql) => {
    const r = await runQuery(db, sql, 'readonly');
    expect(r.ok, r.ok ? '' : r.error.message).toBe(true);
  });
});

describe('tryb tylko do odczytu', () => {
  it('nie pozwala zmienić danych i niczego nie zostawia', async () => {
    const r = await runQuery(db, 'DELETE FROM stores', 'readonly');
    expect(r.ok).toBe(false);
    const count = await run('SELECT COUNT(*) FROM stores');
    expect(count.rows[0][0]).toBe('8');
  });
  it('blokuje polecenia transakcji, ale nie słowa w tekstach i komentarzach', async () => {
    expect((await runQuery(db, 'COMMIT; DELETE FROM stores', 'readonly')).ok).toBe(false);
    const ok = await runQuery(db, "SELECT 'begin' AS x -- commit", 'readonly');
    expect(ok.ok).toBe(true);
    // END zamykające CASE to nie polecenie transakcji
    const withCase = await runQuery(db, "SELECT CASE WHEN 1 = 1 THEN 'a' END AS x", 'readonly');
    expect(withCase.ok).toBe(true);
    expect((await runQuery(db, 'SELECT 1;\n  end', 'readonly')).ok).toBe(false);
    expect((await runQuery(db, 'start transaction', 'readonly')).ok).toBe(false);
  });
  it('zwraca wynik ostatniej instrukcji z kolumnami', async () => {
    const r = await run('SELECT 1 AS a; SELECT 2 AS b');
    expect(r.columns[0].name).toBe('b');
  });
  it('błąd ma polskie wyjaśnienie', async () => {
    const r = await runQuery(db, 'SELECT nme FROM products', 'readonly');
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error.explanation).toMatch(/nie istnieje/);
  });
});
