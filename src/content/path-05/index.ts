import type { Path } from '../types';
import { lesson51 } from './lesson-5-1';
import { lesson52 } from './lesson-5-2';
import { lesson53 } from './lesson-5-3';
import { lesson54 } from './lesson-5-4';

const BOSS_SOLUTION = `WITH RECURSIVE tree AS (
  SELECT category_id, category_id AS root_id
  FROM categories
  WHERE parent_category_id IS NULL
  UNION ALL
  SELECT c.category_id, t.root_id
  FROM categories AS c
  JOIN tree AS t ON c.parent_category_id = t.category_id
),
product_rev AS (
  SELECT t.root_id, ri.product_id,
         SUM(ri.quantity * ri.unit_price - ri.discount_amount) AS revenue
  FROM receipt_items AS ri
  JOIN receipts AS r ON r.receipt_id = ri.receipt_id
  JOIN products AS p ON p.product_id = ri.product_id
  JOIN tree AS t ON t.category_id = p.category_id
  WHERE r.issued_at >= '2026-04-01' AND r.issued_at < '2026-07-01'
  GROUP BY t.root_id, ri.product_id
),
root_rev AS (
  SELECT root_id, SUM(revenue) AS revenue
  FROM product_rev
  GROUP BY root_id
)
SELECT c.name AS category,
       ROUND(rr.revenue, 2) AS revenue,
       ROUND(100 * rr.revenue / (SELECT SUM(revenue) FROM root_rev), 2) AS share_pct,
       p.name AS top_product,
       ROUND(pr.revenue, 2) AS top_product_revenue
FROM root_rev AS rr
JOIN categories AS c ON c.category_id = rr.root_id
JOIN product_rev AS pr
  ON pr.root_id = rr.root_id
 AND pr.revenue = (SELECT MAX(p2.revenue) FROM product_rev AS p2 WHERE p2.root_id = rr.root_id)
JOIN products AS p ON p.product_id = pr.product_id
ORDER BY rr.revenue DESC;`;

/** Wariant rozwiązania z podmienionym fragmentem — do testów pułapek. */
const wrong = (from: string, to: string) => {
  if (!BOSS_SOLUTION.includes(from)) throw new Error(`Brak fragmentu w rozwiązaniu bossa: ${from}`);
  return BOSS_SOLUTION.replace(from, to);
};

export const path05: Path = {
  id: 5,
  title: 'Podzapytania i CTE',
  subtitle: 'Podzapytania, EXISTS, WITH, rekurencja',
  sprite: 'onigiri',
  badge: { name: 'Architekt CTE', description: 'Ukończona ścieżka 5: Podzapytania i CTE.' },
  lessons: [lesson51, lesson52, lesson53, lesson54],
  plannedLessons: [],
  boss: {
    id: 'boss-5',
    boss: true,
    title: 'Raport działów',
    difficulty: 3,
    story:
      'Mroczny Plątacz splątał drzewo kategorii i nikt już nie wie, który dział zarabia najwięcej. Zarząd chce na jednej stronie zobaczyć **kategorie główne** z obrotem za II kwartał 2026, ich udziałem w całości i hitem sprzedaży każdego działu. Uważaj: produkty leżą w podkategoriach na różnych poziomach drzewa.',
    task:
      'Weź linie paragonów z **II kwartału 2026** (`issued_at` od 1 kwietnia do 30 czerwca). Wartość linii to `quantity * unit_price - discount_amount`. Każdy produkt przypisz do jego **kategorii głównej** (przodka bez rodzica, na dowolnej głębokości); produkty bez kategorii pomiń. Dla każdej kategorii głównej zwróć:\n\n' +
      '• `category` — nazwa kategorii głównej,\n' +
      '• `revenue` — suma wartości linii, zaokrąglona do 2 miejsc,\n' +
      '• `share_pct` — udział w obrocie **wszystkich kategorii głównych** w procentach, zaokrąglony do 2 miejsc,\n' +
      '• `top_product` — nazwa produktu o największej wartości sprzedaży w tej kategorii,\n' +
      '• `top_product_revenue` — jego wartość sprzedaży, zaokrąglona do 2 miejsc.\n\n' +
      'Posortuj malejąco po `revenue`. Tabele: `categories`, `products`, `receipts`, `receipt_items`.',
    hints: [
      'Rekurencyjne CTE `tree`: każda kategoria z `root_id` — kotwica to kategorie główne (`root_id = category_id`), krok przekazuje `root_id` dzieciom.',
      'CTE `product_rev`: wartość sprzedaży na `(root_id, product_id)`. CTE `root_rev`: suma na `root_id`.',
      'Hit działu: dołącz `product_rev` z warunkiem `pr.revenue = (SELECT MAX(p2.revenue) FROM product_rev p2 WHERE p2.root_id = rr.root_id)`. Udział: `rr.revenue / (SELECT SUM(revenue) FROM root_rev)`.',
    ],
    solution: BOSS_SOLUTION,
    ordered: true,
    solutionNote:
      'Trzy techniki ścieżki w jednym zapytaniu: rekurencja (przypisanie do działu), CTE użyte kilka razy i podzapytanie skorelowane (hit działu). W ścieżce 6 hit działu wybierzesz prościej, funkcją `ROW_NUMBER()`.',
    wrongSolutions: [
      wrong(
        "  UNION ALL\n  SELECT c.category_id, t.root_id\n  FROM categories AS c\n  JOIN tree AS t ON c.parent_category_id = t.category_id\n",
        "  UNION ALL\n  SELECT c.category_id, c.parent_category_id\n  FROM categories AS c\n  WHERE c.parent_category_id IS NOT NULL\n",
      ),
      wrong('(SELECT MAX(p2.revenue) FROM product_rev AS p2 WHERE p2.root_id = rr.root_id)', '(SELECT MAX(p2.revenue) FROM product_rev AS p2)'),
      wrong('(SELECT SUM(revenue) FROM root_rev)', "(SELECT SUM(total_amount) FROM receipts WHERE issued_at >= '2026-01-01')"),
      wrong('SUM(ri.quantity * ri.unit_price - ri.discount_amount)', 'SUM(ri.quantity * ri.unit_price)'),
      wrong("r.issued_at < '2026-07-01'", "r.issued_at < '2026-06-30'"),
      wrong('ORDER BY rr.revenue DESC', 'ORDER BY rr.revenue'),
    ],
  },
};
