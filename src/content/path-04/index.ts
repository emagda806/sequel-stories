import type { Path } from '../types';
import { lesson41 } from './lesson-4-1';
import { lesson42 } from './lesson-4-2';
import { lesson43 } from './lesson-4-3';
import { lesson44 } from './lesson-4-4';
import { lesson45 } from './lesson-4-5';

const BOSS_SOLUTION = `SELECT s.supplier_id,
       s.name,
       COUNT(DISTINCT po.po_id)                                  AS orders,
       COUNT(d.delivered_at)                                     AS deliveries,
       COUNT(*) FILTER (WHERE d.delivered_at > po.expected_date) AS late_deliveries,
       COALESCE(SUM(d.qty_rejected), 0)                          AS rejected_qty
FROM suppliers AS s
LEFT JOIN purchase_orders AS po
       ON po.supplier_id = s.supplier_id
      AND po.ordered_at >= '2026-04-01'
      AND po.ordered_at < '2026-07-01'
      AND po.status <> 'anulowane'
LEFT JOIN deliveries AS d ON d.po_id = po.po_id
GROUP BY s.supplier_id, s.name
ORDER BY late_deliveries DESC, s.supplier_id;`;

/** Wariant rozwiązania z podmienionym fragmentem — do testów pułapek. */
const wrong = (from: string, to: string) => {
  if (!BOSS_SOLUTION.includes(from)) throw new Error(`Brak fragmentu w rozwiązaniu bossa: ${from}`);
  return BOSS_SOLUTION.replace(from, to);
};

export const path04: Path = {
  id: 4,
  title: 'JOIN-y',
  subtitle: 'INNER, LEFT, FULL, CROSS, self join, anti join, fan-out',
  sprite: 'toast',
  badge: { name: 'Łącznik Tabel', description: 'Ukończona ścieżka 4: JOIN-y.' },
  lessons: [lesson41, lesson42, lesson43, lesson44, lesson45],
  plannedLessons: [],
  boss: {
    id: 'boss-4',
    boss: true,
    title: 'Karta oceny dostawców',
    difficulty: 3,
    story:
      'Smok Spóźnień poprzestawiał terminy w magazynie i zarząd chce wiedzieć, kto naprawdę zawodzi. Dział zakupów potrzebuje karty oceny **wszystkich** dostawców za drugi kwartał 2026 — także tych, którzy nic nie dowieźli. Pamiętaj: jedno zamówienie bywa dostarczane w kilku dostawach, a dostawa „w drodze” nie ma jeszcze daty dostarczenia.',
    task:
      'Weź zamówienia złożone w **II kwartale 2026** (`ordered_at` od 1 kwietnia do 30 czerwca) o statusie (`status`) innym niż `anulowane` oraz ich dostawy. Dla **każdego** dostawcy zwróć:\n\n' +
      '• **supplier_id**, **name**,\n' +
      '• `orders` — liczba takich zamówień,\n' +
      '• `deliveries` — liczba dostaw **dostarczonych** (z datą `delivered_at`),\n' +
      '• `late_deliveries` — liczba dostaw dostarczonych po `expected_date` zamówienia,\n' +
      '• `rejected_qty` — suma `qty_rejected` z tych dostaw (0, gdy brak).\n\n' +
      'Posortuj malejąco po `late_deliveries`, przy remisie rosnąco po `supplier_id`. Tabele: `suppliers`, `purchase_orders`, `deliveries`.',
    hints: [
      '`suppliers` w FROM, dalej dwa LEFT JOIN-y. Warunki na zamówienia (daty, status) wpisz w ON złączenia z `purchase_orders`.',
      'Zamówienie z dwiema dostawami pojawi się dwa razy — `COUNT(DISTINCT po.po_id)`. Dostawy dostarczone: `COUNT(d.delivered_at)`.',
      'Spóźnione: `COUNT(*) FILTER (WHERE d.delivered_at > po.expected_date)`. Suma odrzuconych: `COALESCE(SUM(d.qty_rejected), 0)`.',
    ],
    solution: BOSS_SOLUTION,
    ordered: true,
    solutionNote:
      'Dostawca 25 to duplikat dostawcy 2 (ten sam podmiot, inny zapis NIP i nazwy) — w ścieżce 8 nauczysz się takie przypadki wykrywać i scalać. Tu każdy `supplier_id` jest osobnym wierszem.',
    wrongSolutions: [
      wrong('COUNT(DISTINCT po.po_id)', 'COUNT(po.po_id)'),
      wrong('LEFT JOIN deliveries AS d', 'JOIN deliveries AS d'),
      wrong('COUNT(d.delivered_at)', 'COUNT(d.delivery_id)'),
      wrong('d.delivered_at > po.expected_date', 'd.delivered_at >= po.expected_date'),
      wrong("      AND po.status <> 'anulowane'\n", ''),
      wrong('ORDER BY late_deliveries DESC, s.supplier_id', 'ORDER BY late_deliveries, s.supplier_id'),
      wrong("      AND po.ordered_at < '2026-07-01'\n", "      AND po.ordered_at < '2026-06-30'\n"),
    ],
  },
};
