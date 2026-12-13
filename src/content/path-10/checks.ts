/**
 * Zapytania sprawdzające dla ścieżki 10 (uruchamiane po skrypcie, w wycofywanej transakcji).
 */

/** Indeksy tabeli (bez nazw): `CREATE [UNIQUE] INDEX ON tabela USING btree (…) [WHERE …]`. */
export const indexCheck = (table: string) => `SELECT regexp_replace(pg_get_indexdef(i.indexrelid), 'INDEX \\S+ ON (public\\.)?', 'INDEX ON ') AS indeks
FROM pg_index AS i
WHERE i.indrelid = 'public.${table}'::regclass
ORDER BY 1;`;

/**
 * Funkcja pg_temp.scans(zapytanie): z planu EXPLAIN wyciąga, które tabele są czytane
 * i jak — „cała tabela” albo „indeks: kolumny”. Bez kosztów i nazw indeksów.
 */
export const SCANS_FN = `CREATE FUNCTION pg_temp.scans(q text) RETURNS TABLE (tabela text, odczyt text) LANGUAGE plpgsql AS $f$
DECLARE l text; m text[];
BEGIN
  FOR l IN EXECUTE 'EXPLAIN (COSTS OFF) ' || q LOOP
    m := regexp_match(l, '(Seq Scan|Bitmap Index Scan on (\\S+)|Index (?:Only )?Scan(?: Backward)? using (\\S+) on (\\S+)|Bitmap Heap Scan on \\S+)( on (\\S+))?');
    IF m IS NULL OR l ~ 'Bitmap Heap Scan' THEN CONTINUE; END IF;
    IF m[1] = 'Seq Scan' THEN
      tabela := m[6]; odczyt := 'cała tabela';
    ELSE
      tabela := COALESCE(m[4], (SELECT c.relname FROM pg_index i JOIN pg_class c ON c.oid = i.indrelid WHERE i.indexrelid = COALESCE(m[2], m[3])::regclass));
      odczyt := 'indeks: ' || regexp_replace(pg_get_indexdef(COALESCE(m[2], m[3])::regclass), '^.*USING \\w+ \\((.*)\\).*$', '\\1');
    END IF;
    RETURN NEXT;
  END LOOP;
END $f$;`;

/**
 * Sprawdza plan i wynik widoku: które tabele czyta (przy wyłączonym pełnym skanie, gdy tylko się da)
 * oraz liczbę wierszy i sumę kolumny `sumCol`. `setup` — np. indeks tworzony przed sprawdzeniem.
 */
export const planCheck = (view: string, sumCol: string, setup = '') => `${SCANS_FN}
${setup}
SET LOCAL enable_seqscan = off;
SELECT 'plan' AS item, tabela AS a, odczyt AS b FROM pg_temp.scans('SELECT * FROM ${view}') GROUP BY tabela, odczyt
UNION ALL
SELECT 'wynik', COUNT(*)::text, SUM(${sumCol})::text FROM ${view}
ORDER BY 1, 2, 3;`;
