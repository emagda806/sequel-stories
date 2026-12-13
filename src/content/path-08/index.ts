import type { Path } from '../types';
import { lesson81 } from './lesson-8-1';
import { lesson82 } from './lesson-8-2';
import { lesson83 } from './lesson-8-3';
import { lesson84 } from './lesson-8-4';

const BOSS_SOLUTION = `WITH lines AS (
  SELECT receipt_id, ROUND(SUM(quantity * unit_price - discount_amount), 2) AS lines_total
  FROM receipt_items
  GROUP BY receipt_id
),
checks AS (
  SELECT 'klienci zarejestrowani ponownie' AS check_name,
         (SELECT COALESCE(SUM(n - 1), 0)
          FROM (SELECT COUNT(*) AS n FROM customers WHERE email IS NOT NULL
                GROUP BY LOWER(TRIM(email)) HAVING COUNT(*) > 1) AS g) AS issues
  UNION ALL
  SELECT 'zdublowane kody kuponów',
         (SELECT COUNT(*) FROM (SELECT code FROM coupons GROUP BY code HAVING COUNT(*) > 1) AS g)
  UNION ALL
  SELECT 'paragony z niezgodną sumą',
         (SELECT COUNT(*) FROM receipts AS r JOIN lines AS l ON l.receipt_id = r.receipt_id
          WHERE ABS(r.total_amount - l.lines_total) > 0.01)
  UNION ALL
  SELECT 'zakupy na zablokowaną kartę',
         (SELECT COUNT(*) FROM receipts AS r JOIN loyalty_cards AS lc ON lc.card_id = r.card_id
          WHERE r.issued_at::date > lc.blocked_at)
  UNION ALL
  SELECT 'zrealizowane zamówienia bez dostawy',
         (SELECT COUNT(*) FROM purchase_orders AS po
          WHERE po.status = 'zrealizowane'
            AND NOT EXISTS (SELECT 1 FROM deliveries AS d WHERE d.po_id = po.po_id))
  UNION ALL
  SELECT 'spóźnione dostawy bez kary',
         (SELECT COUNT(*) FROM deliveries AS d JOIN purchase_orders AS po ON po.po_id = d.po_id
          WHERE d.delivered_at > po.expected_date
            AND NOT EXISTS (SELECT 1 FROM late_penalties AS lp WHERE lp.delivery_id = d.delivery_id))
  UNION ALL
  SELECT 'kupony użyte po terminie',
         (SELECT COUNT(*) FROM coupons AS k JOIN receipts AS r ON r.receipt_id = k.used_receipt_id
          WHERE r.issued_at::date > k.valid_until)
  UNION ALL
  SELECT 'transakcje punktowe bez paragonu',
         (SELECT COUNT(*) FROM points_transactions AS p
          WHERE p.receipt_id IS NOT NULL
            AND NOT EXISTS (SELECT 1 FROM receipts AS r WHERE r.receipt_id = p.receipt_id))
)
SELECT check_name, issues
FROM checks
ORDER BY issues DESC, check_name;`;

/** Wariant rozwiązania z podmienionym fragmentem — do testów pułapek. */
const wrong = (from: string, to: string) => {
  if (!BOSS_SOLUTION.includes(from)) throw new Error(`Brak fragmentu w rozwiązaniu bossa: ${from}`);
  return BOSS_SOLUTION.replace(from, to);
};

export const path08: Path = {
  id: 8,
  title: 'Jakość danych',
  subtitle: 'Wyrażenia regularne, duplikaty, rozbieżności, spójność',
  sprite: 'egg',
  badge: { name: 'Detektyw Danych', description: 'Ukończona ścieżka 8: Jakość danych.' },
  lessons: [lesson81, lesson82, lesson83, lesson84],
  plannedLessons: [],
  boss: {
    id: 'boss-8',
    boss: true,
    title: 'Raport jakości danych',
    difficulty: 3,
    story:
      'Chochlik Bałaganu przez półtora roku po cichu psuł dane sklepu. Zanim zarząd zaufa jakiemukolwiek raportowi, chce jednej tabeli: ile problemów każdego rodzaju jest w bazie. Każdy wiersz to jedna reguła, każda liczba — ile rekordów ją łamie.',
    task:
      'Zwróć **check_name** i `issues` dla ośmiu sprawdzeń (nazwy dokładnie jak poniżej):\n\n' +
      '• `klienci zarejestrowani ponownie` — **nadmiarowe** rekordy klientów: w każdej grupie o tym samym `LOWER(TRIM(email))` (z pominięciem pustych e-maili) wszystkie oprócz jednego,\n' +
      '• `zdublowane kody kuponów` — liczba kodów, które występują więcej niż raz,\n' +
      '• `paragony z niezgodną sumą` — paragony, w których `total_amount` różni się od zaokrąglonej do 2 miejsc sumy pozycji o więcej niż 0.01,\n' +
      '• `zakupy na zablokowaną kartę` — paragony z dniem późniejszym niż `blocked_at` karty,\n' +
      '• `zrealizowane zamówienia bez dostawy` — zamówienia o statusie `zrealizowane` bez żadnej dostawy,\n' +
      '• `spóźnione dostawy bez kary` — dostawy z `delivered_at` późniejszym niż `expected_date` zamówienia, bez żadnej kary,\n' +
      '• `kupony użyte po terminie` — kupony wykorzystane na paragonie z dnia późniejszego niż `valid_until`,\n' +
      '• `transakcje punktowe bez paragonu` — transakcje z `receipt_id`, którego nie ma w `receipts`.\n\n' +
      'Posortuj malejąco po `issues`, przy remisie po `check_name`.',
    hints: [
      'Każde sprawdzenie to osobny `SELECT \'nazwa\', (SELECT COUNT(*) …)`. Wszystkie połącz `UNION ALL` (ścieżka 7) — najlepiej w CTE, żeby posortować wynik piętro wyżej.',
      'Nadmiarowe rekordy: policz grupy z `COUNT(*) > 1`, a potem `SUM(n - 1)`. Sumy pozycji paragonu policz w osobnym CTE przed złączeniem.',
      'Wszystkie reguły znasz z lekcji 8.2–8.4 i 4.4 — tu chodzi o złożenie ich w jeden raport.',
    ],
    solution: BOSS_SOLUTION,
    ordered: true,
    solutionNote:
      'Tak wygląda prawdziwy zestaw testów jakości: każda reguła to zapytanie, a wynik idzie na dashboard. Zero przy regule = spokój. Liczba większa niż wczoraj = alarm. Na rozmowie rekrutacyjnej opowiedz o takim raporcie — to konkret, który odróżnia analityczkę od osoby piszącej same SELECT-y.',
    wrongSolutions: [
      wrong('GROUP BY LOWER(TRIM(email)) HAVING COUNT(*) > 1', 'GROUP BY email HAVING COUNT(*) > 1'),
      wrong('(SELECT COALESCE(SUM(n - 1), 0)', '(SELECT COALESCE(SUM(n), 0)'),
      wrong('WHERE ABS(r.total_amount - l.lines_total) > 0.01)', 'WHERE r.total_amount <> l.lines_total)'),
      wrong('WHERE r.issued_at::date > lc.blocked_at)', 'WHERE r.issued_at::date >= lc.issued_at)'),
      wrong('WHERE d.delivered_at > po.expected_date\n', 'WHERE d.delivered_at >= po.expected_date\n'),
      wrong('ORDER BY issues DESC, check_name', 'ORDER BY check_name'),
    ],
  },
};
