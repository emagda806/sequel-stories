import type { Path } from '../types';
import { lesson61 } from './lesson-6-1';
import { lesson62 } from './lesson-6-2';
import { lesson63 } from './lesson-6-3';
import { lesson64 } from './lesson-6-4';
import { lesson65 } from './lesson-6-5';

const BOSS_SOLUTION = `WITH RECURSIVE months AS (
  SELECT DATE '2026-01-01' AS month
  UNION ALL
  SELECT (month + INTERVAL '1 month')::date
  FROM months
  WHERE month < DATE '2026-06-01'
),
sales AS (
  SELECT store_id, date_trunc('month', issued_at)::date AS month, SUM(total_amount) AS revenue
  FROM receipts
  WHERE issued_at >= '2026-01-01' AND issued_at < '2026-07-01'
  GROUP BY store_id, 2
),
grid AS (
  SELECT s.store_id, m.month, COALESCE(sa.revenue, 0) AS revenue
  FROM stores AS s
  CROSS JOIN months AS m
  LEFT JOIN sales AS sa ON sa.store_id = s.store_id AND sa.month = m.month
)
SELECT month, store_id, revenue,
       RANK() OVER (PARTITION BY month ORDER BY revenue DESC) AS rank_in_month,
       LAG(revenue) OVER (PARTITION BY store_id ORDER BY month) AS prev_revenue,
       SUM(revenue) OVER (PARTITION BY store_id ORDER BY month) AS ytd_revenue
FROM grid
ORDER BY month, rank_in_month, store_id;`;

/** Wariant rozwiązania z podmienionym fragmentem — do testów pułapek. */
const wrong = (from: string, to: string) => {
  if (!BOSS_SOLUTION.includes(from)) throw new Error(`Brak fragmentu w rozwiązaniu bossa: ${from}`);
  return BOSS_SOLUTION.replace(from, to);
};

export const path06: Path = {
  id: 6,
  title: 'Funkcje okna',
  subtitle: 'ROW_NUMBER, RANK, LAG/LEAD, sumy narastające, ramki',
  sprite: 'milk',
  badge: { name: 'Władca Okien', description: 'Ukończona ścieżka 6: Funkcje okna.' },
  lessons: [lesson61, lesson62, lesson63, lesson64, lesson65],
  plannedLessons: [],
  boss: {
    id: 'boss-6',
    boss: true,
    title: 'Tablica wyników sieci',
    difficulty: 3,
    story:
      'Zegarmistrz Zamętu zatrzymał kalendarz w jednym ze sklepów i w danych zniknął cały miesiąc. Zarząd i tak chce co miesiąc oglądać tablicę wyników: kto prowadzi, ile każdy sklep zarobił miesiąc wcześniej i ile uzbierał od stycznia. Miesiąc bez sprzedaży to w tablicy **zero**, a nie brak wiersza.',
    task:
      'Dla **każdego** sklepu i **każdego** miesiąca od stycznia do czerwca 2026 (także miesięcy, w których sklep nie wystawił żadnego paragonu) zwróć:\n\n' +
      '• **month** — pierwszy dzień miesiąca jako data,\n' +
      '• **store_id**,\n' +
      '• `revenue` — suma `total_amount` paragonów sklepu w tym miesiącu (0, gdy brak),\n' +
      '• `rank_in_month` — miejsce sklepu w tym miesiącu malejąco po `revenue` (funkcja RANK),\n' +
      '• `prev_revenue` — `revenue` tego sklepu w **poprzednim miesiącu kalendarzowym** (NULL dla stycznia),\n' +
      '• `ytd_revenue` — obrót sklepu od stycznia do tego miesiąca włącznie.\n\n' +
      'Posortuj po `month`, potem `rank_in_month`, potem `store_id`. Tabele: `stores`, `receipts`.',
    hints: [
      'Kalendarz miesięcy: rekurencyjne CTE od `2026-01-01`, krok `(month + INTERVAL \'1 month\')::date` (albo `generate_series`).',
      'Siatka: `stores CROSS JOIN months`, a do niej LEFT JOIN sprzedaży i `COALESCE(revenue, 0)`. Dopiero na siatce licz okna.',
      'Trzy okna: `RANK() OVER (PARTITION BY month …)`, `LAG(revenue) OVER (PARTITION BY store_id ORDER BY month)`, `SUM(revenue) OVER (PARTITION BY store_id ORDER BY month)`.',
    ],
    solution: BOSS_SOLUTION,
    ordered: true,
    solutionNote:
      'Sklep 5 (Kraków) nie ma ani jednego paragonu z lutego 2026. Bez siatki zniknąłby z lutowej tablicy, a jego marcowe `prev_revenue` pokazałoby styczeń. W ścieżce 8 dowiesz się, skąd ta dziura.',
    wrongSolutions: [
      wrong(
        'FROM stores AS s\n  CROSS JOIN months AS m\n  LEFT JOIN sales AS sa ON sa.store_id = s.store_id AND sa.month = m.month',
        'FROM stores AS s\n  CROSS JOIN months AS m\n  JOIN sales AS sa ON sa.store_id = s.store_id AND sa.month = m.month',
      ),
      wrong('RANK() OVER (PARTITION BY month ORDER BY revenue DESC)', 'RANK() OVER (ORDER BY revenue DESC)'),
      wrong('LAG(revenue) OVER (PARTITION BY store_id ORDER BY month)', 'LAG(revenue) OVER (ORDER BY store_id, month)'),
      wrong('SUM(revenue) OVER (PARTITION BY store_id ORDER BY month)', 'SUM(revenue) OVER (PARTITION BY store_id)'),
      wrong('COALESCE(sa.revenue, 0)', 'sa.revenue'),
      wrong("WHERE month < DATE '2026-06-01'", "WHERE month < DATE '2026-05-01'"),
    ],
  },
};
