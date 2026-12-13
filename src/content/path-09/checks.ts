/**
 * Zapytanie sprawdzające strukturę tabeli: kolumny (typ, NOT NULL, DEFAULT) i ograniczenia
 * (klucz główny, obcy, UNIQUE, CHECK — z nazwami kolumn, bez nazw ograniczeń i treści warunku).
 */
export const shapeCheck = (table: string) => `SELECT 'kolumna' AS item, column_name AS name,
       data_type
         || CASE WHEN is_nullable = 'NO' THEN ' NOT NULL' ELSE '' END
         || COALESCE(' DEFAULT ' || column_default, '') AS detail
FROM information_schema.columns
WHERE table_schema = 'public' AND table_name = '${table}'
UNION ALL
SELECT 'ograniczenie',
       CASE c.contype WHEN 'p' THEN 'PRIMARY KEY' WHEN 'f' THEN 'FOREIGN KEY' WHEN 'u' THEN 'UNIQUE' ELSE 'CHECK' END,
       (SELECT string_agg(a.attname, ', ' ORDER BY a.attname)
        FROM pg_attribute AS a
        WHERE a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey))
         || CASE WHEN c.contype = 'f' THEN ' -> ' || c.confrelid::regclass::text ELSE '' END
FROM pg_constraint AS c
WHERE c.conrelid = to_regclass('public.${table}') AND c.contype IN ('p', 'f', 'u', 'c')
ORDER BY item, name, detail;`;
