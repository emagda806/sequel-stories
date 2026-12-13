import type { Path } from '../types';
import { SCANS_FN } from './checks';
import { lesson101 } from './lesson-10-1';
import { lesson102 } from './lesson-10-2';
import { lesson103 } from './lesson-10-3';
import { lesson104 } from './lesson-10-4';

const BOSS_SOLUTION = `CREATE TABLE receipts_p (LIKE receipts)
  PARTITION BY RANGE (issued_at);
CREATE TABLE receipts_p_2025 PARTITION OF receipts_p
  FOR VALUES FROM ('2025-01-01') TO ('2026-01-01');
CREATE TABLE receipts_p_2026_q1 PARTITION OF receipts_p
  FOR VALUES FROM ('2026-01-01') TO ('2026-04-01');
CREATE TABLE receipts_p_2026_q2 PARTITION OF receipts_p
  FOR VALUES FROM ('2026-04-01') TO ('2026-07-01');
CREATE TABLE receipts_p_other PARTITION OF receipts_p DEFAULT;

INSERT INTO receipts_p SELECT * FROM receipts;

CREATE INDEX ON receipts_p (store_id, issued_at);

CREATE VIEW v_store3_q2 AS
SELECT *
FROM receipts_p
WHERE store_id = 3
  AND issued_at >= '2026-04-01'
  AND issued_at < '2026-07-01';`;

const BOSS_CHECK = `${SCANS_FN}
SET LOCAL enable_seqscan = off;
SELECT 'partycja' AS item, tableoid::regclass::text AS a, COUNT(*)::text AS b FROM receipts_p GROUP BY 2
UNION ALL
SELECT 'plan', tabela, odczyt FROM pg_temp.scans('SELECT * FROM v_store3_q2') GROUP BY tabela, odczyt
UNION ALL
SELECT 'wynik', COUNT(*)::text, SUM(total_amount)::text FROM v_store3_q2
ORDER BY 1, 2, 3;`;

/** Wariant rozwiązania z podmienionym fragmentem — do testów pułapek. */
const wrong = (from: string, to: string) => {
  if (!BOSS_SOLUTION.includes(from)) throw new Error(`Brak fragmentu w rozwiązaniu bossa: ${from}`);
  return BOSS_SOLUTION.replace(from, to);
};

export const path10: Path = {
  id: 10,
  title: 'Wydajność',
  subtitle: 'Indeksy, EXPLAIN, partycjonowanie, BigQuery',
  sprite: 'cupcake',
  badge: { name: 'Optymalizator', description: 'Ukończona ścieżka 10: Wydajność.' },
  lessons: [lesson101, lesson102, lesson103, lesson104],
  plannedLessons: [],
  boss: {
    id: 'boss-10',
    boss: true,
    title: 'Ślimak Raportów',
    difficulty: 3,
    story:
      'Ślimak Raportów osiadł na tabeli paragonów: kwartalny raport sklepu 3 ładuje się tak długo, że kierowniczka zdąży rozłożyć dostawę. Sieć planuje dziesięć razy więcej sklepów, więc pora przebudować tabelę: partycje po okresach, indeks pod raport i widok, który czyta tylko to, co trzeba.',
    task:
      'Napisz skrypt, który po kolei:\n\n' +
      '1. Tworzy **receipts_p** z kolumnami jak `receipts`, partycjonowaną zakresami po `issued_at`, z partycjami: **receipts_p_2025** (cały 2025), **receipts_p_2026_q1** (I kwartał 2026), **receipts_p_2026_q2** (II kwartał 2026) i domyślną **receipts_p_other**.\n' +
      '2. Wstawia do niej wszystkie paragony.\n' +
      '3. Tworzy na `receipts_p` **jeden** indeks pod raport: sklep + zakres dat.\n' +
      '4. Tworzy widok **v_store3_q2**: wszystkie kolumny paragonów sklepu 3 z II kwartału 2026 (do 30 czerwca włącznie) — z warunkiem, który przytnie partycje i użyje indeksu.\n\n' +
      'Sprawdzimy liczbę wierszy w każdej partycji, plan widoku (które partycje czyta i jak) oraz liczbę i sumę `total_amount` jego wierszy.',
    hints: [
      '`CREATE TABLE receipts_p (LIKE receipts) PARTITION BY RANGE (issued_at);` — granice partycji: TO jednej = FROM następnej.',
      'Indeks na tabeli partycjonowanej tworzy się raz, na tabeli głównej — Postgres założy go w każdej partycji. Kolejność kolumn: najpierw `=`, potem zakres.',
      "Widok: `WHERE store_id = 3 AND issued_at >= '2026-04-01' AND issued_at < '2026-07-01'`.",
    ],
    solution: BOSS_SOLUTION,
    check: BOSS_CHECK,
    ordered: true,
    solutionNote:
      'W planie zostaje jedna partycja i jeden skok po indeksie `(store_id, issued_at)`: baza nie dotyka 2025 roku ani I kwartału, a w II kwartale czyta tylko paragony sklepu 3. Partycja DEFAULT jest pusta — i dobrze: to siatka bezpieczeństwa na paragony z lipca, zanim ktoś doda partycję III kwartału.',
    wrongSolutions: [
      wrong('CREATE INDEX ON receipts_p (store_id, issued_at);', 'CREATE INDEX ON receipts_p (issued_at, store_id);'),
      wrong('CREATE INDEX ON receipts_p (store_id, issued_at);', 'CREATE INDEX ON receipts_p (store_id);'),
      wrong("FOR VALUES FROM ('2025-01-01') TO ('2026-01-01')", "FOR VALUES FROM ('2025-01-01') TO ('2025-12-31')"),
      wrong("  AND issued_at >= '2026-04-01'\n  AND issued_at < '2026-07-01';", "  AND EXTRACT(YEAR FROM issued_at) = 2026\n  AND EXTRACT(QUARTER FROM issued_at) = 2;"),
      wrong("  AND issued_at < '2026-07-01';", "  AND issued_at <= '2026-06-30';"),
      wrong('FROM receipts_p\nWHERE', 'FROM receipts\nWHERE'),
    ],
  },
};
