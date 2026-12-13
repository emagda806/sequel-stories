import type { Path } from '../types';
import { lesson31 } from './lesson-3-1';
import { lesson32 } from './lesson-3-2';
import { lesson33 } from './lesson-3-3';
import { lesson34 } from './lesson-3-4';

const BOSS_SOLUTION = `SELECT store_id,
       COUNT(*)                                    AS receipts,
       SUM(total_amount)                           AS revenue,
       ROUND(AVG(total_amount), 2)                 AS avg_receipt,
       ROUND(100.0 * COUNT(card_id) / COUNT(*), 1) AS card_share_pct,
       COUNT(DISTINCT card_id)                     AS unique_cards
FROM receipts
WHERE issued_at >= '2026-01-01'
  AND issued_at < '2026-07-01'
GROUP BY store_id
HAVING COUNT(*) >= 300
ORDER BY revenue DESC;`;

/** Wariant rozwiązania z podmienionym fragmentem — do testów pułapek. */
const wrong = (from: string, to: string) => {
  if (!BOSS_SOLUTION.includes(from)) throw new Error(`Brak fragmentu w rozwiązaniu bossa: ${from}`);
  return BOSS_SOLUTION.replace(from, to);
};

export const path03: Path = {
  id: 3,
  title: 'Agregacje',
  subtitle: 'COUNT, SUM, AVG, GROUP BY, HAVING, agregacja warunkowa',
  sprite: 'cheese',
  badge: { name: 'Księgowy Grup', description: 'Ukończona ścieżka 3: Agregacje.' },
  lessons: [lesson31, lesson32, lesson33, lesson34],
  plannedLessons: [],
  boss: {
    id: 'boss-3',
    boss: true,
    title: 'Raport półroczny',
    difficulty: 3,
    story:
      'Smok Sumowania zjadł arkusz z raportem półrocznym tuż przed posiedzeniem zarządu! Trzeba go odtworzyć z paragonów. Zarząd patrzy tylko na sklepy, które w półroczu wystawiły co najmniej 300 paragonów — mniejsze punkty omawia osobno.',
    task:
      'Dla paragonów z **pierwszego półrocza 2026** (`issued_at` od 1 stycznia do 30 czerwca włącznie, z całym 30 czerwca) zwróć dla każdego sklepu:\n\n' +
      '• **store_id**,\n' +
      '• `receipts` — liczba paragonów,\n' +
      '• `revenue` — suma `total_amount`,\n' +
      '• `avg_receipt` — średnia wartość paragonu, zaokrąglona do 2 miejsc,\n' +
      '• `card_share_pct` — procent paragonów z kartą lojalnościową (`card_id`), zaokrąglony do 1 miejsca,\n' +
      '• `unique_cards` — liczba różnych kart użytych w sklepie.\n\n' +
      'Pokaż tylko sklepy z **co najmniej 300** paragonami. Posortuj malejąco po `revenue`.',
    hints: [
      "Zakres dat: `issued_at >= '2026-01-01' AND issued_at < '2026-07-01'`. `BETWEEN … AND '2026-06-30'` zgubi paragony z 30 czerwca.",
      'Procent: `ROUND(100.0 * COUNT(card_id) / COUNT(*), 1)`. Różne karty: `COUNT(DISTINCT card_id)`.',
      'Próg 300 paragonów to warunek na grupę → `HAVING COUNT(*) >= 300`.',
    ],
    solution: BOSS_SOLUTION,
    ordered: true,
    solutionNote:
      'Jedno przejście po tabeli daje sześć różnych miar — to jest siła GROUP BY. Sklep 5 (zamknięty w lutym) ledwo łapie się na próg, a sklep 8 (otwarty we wrześniu 2025) odpada.',
    wrongSolutions: [
      wrong("WHERE issued_at >= '2026-01-01'\n  AND issued_at < '2026-07-01'", "WHERE issued_at BETWEEN '2026-01-01' AND '2026-06-30'"),
      wrong('ROUND(100.0 * COUNT(card_id) / COUNT(*), 1)', '100 * COUNT(card_id) / COUNT(*)'),
      wrong('COUNT(DISTINCT card_id)                     AS unique_cards', 'COUNT(card_id) AS unique_cards'),
      wrong('HAVING COUNT(*) >= 300\n', ''),
      wrong('ORDER BY revenue DESC', 'ORDER BY revenue'),
      wrong('ROUND(AVG(total_amount), 2)', 'ROUND(SUM(total_amount) / COUNT(DISTINCT card_id), 2)'),
    ],
  },
};
