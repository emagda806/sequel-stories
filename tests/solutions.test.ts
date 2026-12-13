import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { PGlite } from '@electric-sql/pglite';
import { createSeededDb } from './helpers/db';
import { runQuery } from '../src/db/runner';
import { compareResults } from '../src/engine/compare';
import { PATHS } from '../src/content/paths';
import type { QueryResult, RunMode } from '../src/engine/types';
import { problemMode, sqlMode } from '../src/engine/runPlan';

const problems = PATHS.flatMap((p) => [...p.lessons.flatMap((l) => l.problems), ...(p.boss ? [p.boss] : [])]);
const examples = PATHS.flatMap((p) => p.lessons.flatMap((l) => l.card.blocks.flatMap((b) => (b.kind === 'example' ? [[l.id, b.sql] as const] : []))));

let db: PGlite;
beforeAll(async () => {
  db = await createSeededDb();
});
afterAll(async () => {
  await db.close();
});

async function run(sql: string, mode: RunMode = 'readonly', check?: string): Promise<QueryResult> {
  const r = await runQuery(db, sql, mode, check);
  if (!r.ok) throw new Error(`${r.error.message}\n${sql}`);
  if (!r.result) throw new Error('brak wyniku');
  return r.result;
}

describe('rozwiązania wzorcowe na bazie seed', () => {
  it.each(problems.map((p) => [p.id, p] as const))('%s: niepusty, deterministyczny wynik', async (_, p) => {
    const a = await run(p.solution, problemMode(p), p.check);
    expect(a.columns.length).toBeGreaterThan(0);
    expect(a.rows.length).toBeGreaterThan(0);
    const b = await run(p.solution, problemMode(p), p.check);
    // deterministyczność: identyczny wynik także co do kolejności, gdy jest wymagana
    expect(compareResults(a, b, { ordered: p.ordered }).ok).toBe(true);
    expect(b.rows).toEqual(a.rows);
  });

  it.each(problems.filter((p) => p.wrongSolutions?.length).map((p) => [p.id, p] as const))('%s: typowe błędy są odrzucane', async (_, p) => {
    const expected = await run(p.solution, problemMode(p), p.check);
    for (const wrong of p.wrongSolutions ?? []) {
      const r = await runQuery(db, wrong, problemMode(p), p.check);
      if (!r.ok) continue; // błąd wykonania też jest „odrzuceniem”
      const out = compareResults(expected, r.result, { ordered: p.ordered });
      expect(out.ok, `błędne zapytanie przeszło sprawdzenie:\n${wrong}`).toBe(false);
    }
  });

  it.each(examples.map(([lid, sql], i) => [`${lid} #${i}`, sql] as const))('przykład z karty %s wykonuje się', async (_, sql) => {
    const r = await runQuery(db, sql, sqlMode(sql));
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
  it('scratch: zmiany są widoczne w sprawdzeniu, a potem wycofane', async () => {
    const r = await runQuery(db, "UPDATE stores SET name = 'X' WHERE store_id = 1", 'scratch', 'SELECT name FROM stores WHERE store_id = 1');
    expect(r.ok && r.result?.rows[0][0]).toBe('X');
    const after = await run('SELECT name FROM stores WHERE store_id = 1');
    expect(after.rows[0][0]).not.toBe('X');
  });
  it('scratch: DDL też jest wycofywane', async () => {
    const r = await runQuery(db, 'CREATE TABLE tmp_x (a int); INSERT INTO tmp_x VALUES (1); SELECT * FROM tmp_x', 'scratch');
    expect(r.ok && r.result?.rows.length).toBe(1);
    expect((await runQuery(db, 'SELECT * FROM tmp_x', 'readonly')).ok).toBe(false);
  });
  it('scratch: COMMIT i ROLLBACK zablokowane, punkty zapisu dozwolone', async () => {
    expect((await runQuery(db, 'DELETE FROM stores; COMMIT', 'scratch')).ok).toBe(false);
    expect((await runQuery(db, 'ROLLBACK', 'scratch')).ok).toBe(false);
    expect((await runQuery(db, 'begin; delete from stores', 'scratch')).ok).toBe(false);
    const sp = await runQuery(db, "SAVEPOINT a; UPDATE stores SET name = 'Y'; ROLLBACK TO SAVEPOINT a; RELEASE a; SELECT COUNT(*) FROM stores WHERE name = 'Y'", 'scratch');
    expect(sp.ok && sp.result?.rows[0][0]).toBe('0');
    expect((await run('SELECT COUNT(*) FROM stores')).rows[0][0]).toBe('8');
  });
  it('scratch: błąd w środku skryptu nie zostawia otwartej transakcji', async () => {
    expect((await runQuery(db, 'DELETE FROM late_penalties; SELECT nme FROM x', 'scratch')).ok).toBe(false);
    expect(Number((await run('SELECT COUNT(*) FROM late_penalties')).rows[0][0])).toBeGreaterThan(0);
  });
  it('błąd ma polskie wyjaśnienie', async () => {
    const r = await runQuery(db, 'SELECT nme FROM products', 'readonly');
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error.explanation).toMatch(/nie istnieje/);
  });
});
