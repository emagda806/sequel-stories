import type { Path } from '../types';
import { lesson141, PO_CTE } from './lesson-14-1';
import { lesson142 } from './lesson-14-2';
import { lesson143 } from './lesson-14-3';

const BOSS_SOLUTION = `WITH ${PO_CTE},
s AS (
  SELECT supplier_id,
         REGEXP_REPLACE(tax_id, '[^0-9]', '', 'g') AS nip,
         name
  FROM suppliers
),
otif AS (
  SELECT s.nip,
         COUNT(*) AS orders,
         ROUND(100.0 * COUNT(*) FILTER (WHERE f.on_time AND f.in_full) / COUNT(*), 1) AS otif_pct
  FROM flags AS f
  JOIN s ON s.supplier_id = f.supplier_id
  GROUP BY s.nip
),
due AS (
  SELECT s.nip,
         SUM(lp.amount) AS penalties_due
  FROM late_penalties AS lp
  JOIN deliveries AS d ON d.delivery_id = lp.delivery_id
  JOIN purchase_orders AS o ON o.po_id = d.po_id
  JOIN s ON s.supplier_id = o.supplier_id
  WHERE lp.status = 'naliczona'
  GROUP BY s.nip
),
missing AS (
  SELECT s.nip,
         SUM((d.delivered_at - o.expected_date) * c.penalty_per_day) AS missing_amount
  FROM deliveries AS d
  JOIN purchase_orders AS o ON o.po_id = d.po_id
  JOIN contracts AS c ON c.contract_id = o.contract_id
  JOIN s ON s.supplier_id = o.supplier_id
  WHERE d.delivered_at > o.expected_date
    AND NOT EXISTS (SELECT 1 FROM late_penalties AS lp WHERE lp.delivery_id = d.delivery_id)
  GROUP BY s.nip
)
SELECT otif.nip,
       (SELECT MIN(name) FROM s WHERE s.nip = otif.nip) AS supplier,
       otif.orders,
       otif.otif_pct,
       COALESCE(due.penalties_due, 0) AS penalties_due,
       COALESCE(missing.missing_amount, 0) AS missing_amount
FROM otif
LEFT JOIN due ON due.nip = otif.nip
LEFT JOIN missing ON missing.nip = otif.nip
ORDER BY otif.otif_pct, otif.nip;`;

/** Wariant rozwiązania z podmienionym fragmentem — do testów pułapek. */
const wrong = (from: string, to: string) => {
  if (!BOSS_SOLUTION.includes(from)) throw new Error(`Brak fragmentu w rozwiązaniu bossa: ${from}`);
  return BOSS_SOLUTION.replace(from, to);
};

export const path14: Path = {
  id: 14,
  floor: 2,
  title: 'Operacje',
  subtitle: 'Dostawy na czas i w całości, zapasy i rotacja, porównanie sklepów i anomalie',
  sprite: 'truck',
  badge: { name: 'Szefowa Operacji', description: 'Ukończona ścieżka 14: Operacje.' },
  lessons: [lesson141, lesson142, lesson143],
  plannedLessons: [],
  boss: {
    id: 'boss-14',
    boss: true,
    title: 'Karta dostawców',
    difficulty: 3,
    story:
      'Za tydzień doroczne negocjacje z dostawcami. Dyrektor zakupów chce jednej tabeli, z którą wejdzie na każde spotkanie: jak dostawca dowozi, ile nam jest winien za naliczone kary i ile kar w ogóle nie naliczyliśmy.',
    task:
      'Dla każdego dostawcy (scalonego po NIP-ie bez znaków innych niż cyfry), który ma zakończone zamówienia, zwróć:\n\n' +
      '- `nip`, `supplier` (alfabetycznie pierwsza nazwa pod tym NIP-em),\n' +
      '- `orders` i `otif_pct` — jak w lekcji 14.1 (zamówienia `zrealizowane` i `częściowo`, ostatnia dostawa ≤ termin, przyjęte ≥ zamówione, 1 miejsce),\n' +
      '- `penalties_due` — suma kar ze statusem `naliczona` (0, gdy brak),\n' +
      '- `missing_amount` — suma nienaliczonych kar za spóźnione dostawy zamówień z umową (dni opóźnienia × kara za dzień; 0, gdy brak).\n\n' +
      'Sortuj od najniższego OTIF, przy remisie po `nip`.',
    hints: [
      'Trzy osobne agregaty na poziomie NIP-u: OTIF, kary należne, kary brakujące — każdy w swoim CTE.',
      'Złącz je LEFT JOIN-ami do OTIF-u; złączenie surowych tabel przed agregacją pomnoży kwoty.',
      'Kary należne: `late_penalties → deliveries → purchase_orders → dostawca`.',
    ],
    solution: BOSS_SOLUTION,
    ordered: true,
    wrongSolutions: [
      wrong("REGEXP_REPLACE(tax_id, '[^0-9]', '', 'g') AS nip", 'tax_id AS nip'),
      wrong("  WHERE lp.status = 'naliczona'\n", ''),
      wrong('LEFT JOIN due ON', 'JOIN due ON'),
      wrong('COALESCE(last_delivery <= expected_date, false) AS on_time', 'last_delivery <= expected_date AS on_time').replace('FILTER (WHERE f.on_time AND f.in_full) / COUNT(*)', 'FILTER (WHERE f.on_time AND f.in_full) / COUNT(f.on_time)'),
    ],
    solutionNote:
      'Każdy wskaźnik ma swoje „ziarno”: OTIF liczy zamówienia, kary należne — wpisy kar, kary brakujące — dostawy. Dlatego każdy liczysz osobno do poziomu dostawcy i dopiero gotowe wyniki łączysz.',
    insight: {
      id: 'boss-14.insight',
      kind: 'choice',
      prompt: 'Najsłabszy OTIF ma Napoje Magiczny Bąbelek (30,4%). Jak dyrektor powinien użyć tej tabeli na spotkaniu z nim?',
      options: [
        { text: 'Pokazać OTIF na tle sieci, rozliczyć należne kary i kary nienaliczone, a w nowej umowie wpisać cel OTIF i jasną definicję jego liczenia.', correct: true, why: 'Fakty, pieniądze i zasady na przyszłość — z definicją, żeby nie było sporu o liczby.' },
        { text: 'Zażądać zapłaty wszystkich kar i zerwać współpracę.', why: 'Kary nienaliczone mogą wymagać weryfikacji; zerwanie to ostateczność, nie punkt wyjścia.' },
        { text: 'Pominąć kary — liczy się relacja z dostawcą.', why: 'Kary są w umowie po to, żeby jakość dostaw miała cenę.' },
      ],
      explanation: 'Wskaźnik bez wspólnej definicji kończy się sporem „czyje liczby są dobre”. Definicja z lekcji 14.1 powinna trafić do umowy.',
    },
  },
};
