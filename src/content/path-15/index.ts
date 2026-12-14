import type { Path } from '../types';
import { lesson151 } from './lesson-15-1';
import { lesson152 } from './lesson-15-2';
import { lesson153 } from './lesson-15-3';
import { lesson154 } from './lesson-15-4';

const BOSS_SOLUTION = `CREATE VIEW monthly_store_report AS
WITH months AS (
  SELECT g::date AS month
  FROM generate_series(DATE '2026-01-01', DATE '2026-06-01', INTERVAL '1 month') AS g
),
sales AS (
  SELECT DATE_TRUNC('month', issued_at)::date AS month,
         store_id,
         COUNT(*) AS receipts,
         SUM(total_amount) AS revenue
  FROM receipts
  GROUP BY 1, 2
)
SELECT m.month,
       s.store_id,
       s.name AS store_name,
       COALESCE(x.receipts, 0) AS receipts,
       COALESCE(x.revenue, 0) AS revenue,
       ly.revenue AS revenue_ly,
       ROUND(100 * (COALESCE(x.revenue, 0) - ly.revenue) / ly.revenue, 1) AS yoy_pct
FROM months AS m
CROSS JOIN stores AS s
LEFT JOIN sales AS x ON x.month = m.month
                    AND x.store_id = s.store_id
LEFT JOIN sales AS ly ON ly.month = (m.month - INTERVAL '1 year')::date
                     AND ly.store_id = s.store_id;`;

const BOSS_CHECK = `SELECT month, store_id, store_name, receipts, revenue, revenue_ly, yoy_pct
FROM monthly_store_report
ORDER BY month, store_id;`;

/** Wariant rozwiązania z podmienionym fragmentem — do testów pułapek. */
const wrong = (from: string, to: string) => {
  if (!BOSS_SOLUTION.includes(from)) throw new Error(`Brak fragmentu w rozwiązaniu bossa: ${from}`);
  return BOSS_SOLUTION.replace(from, to);
};

export const path15: Path = {
  id: 15,
  floor: 2,
  title: 'SQL pod Power BI',
  subtitle: 'Model gwiazdy, tabela kalendarza, widoki pod raport, SQL a DAX',
  sprite: 'chart',
  badge: { name: 'Architektka Raportów', description: 'Ukończona ścieżka 15: SQL pod Power BI.' },
  lessons: [lesson151, lesson152, lesson153, lesson154],
  plannedLessons: [],
  boss: {
    id: 'boss-15',
    boss: true,
    title: 'Raport miesięczny sklepów',
    difficulty: 3,
    story:
      'Zarząd dostaje co miesiąc raport w Power BI: macierz „miesiąc × sklep” z obrotem i dynamiką rok do roku. Do tej pory liczono go w DAX na surowych paragonach i każdy miesiąc ktoś poprawiał ręcznie. Masz przygotować jeden widok, który Power BI tylko wyświetli.',
    task:
      'Utwórz widok **monthly_store_report** dla miesięcy od stycznia do czerwca 2026 z kolumnami:\n\n' +
      '- `month` (pierwszy dzień miesiąca, typ date), `store_id`, `store_name`,\n' +
      '- `receipts` i `revenue` — liczba i suma paragonów sklepu w miesiącu (**0**, gdy sklep nic nie sprzedał),\n' +
      '- `revenue_ly` — obrót sklepu w tym samym miesiącu rok wcześniej (NULL, gdy wtedy nie sprzedawał),\n' +
      '- `yoy_pct` — zmiana r/r w procentach, 1 miejsce (NULL, gdy nie ma z czym porównać).\n\n' +
      'Każdy sklep ma mieć wiersz w każdym miesiącu. Sprawdzimy widok, odczytując te kolumny po nazwach.',
    hints: [
      'Siatka raportu: sześć miesięcy z `generate_series` × `stores` (CROSS JOIN).',
      'Sprzedaż policz raz na poziomie miesiąc × sklep i dołącz ją dwa razy LEFT JOIN-em: na ten sam miesiąc i na `month - INTERVAL \'1 year\'`.',
      'Zero tylko tam, gdzie siatka nie ma sprzedaży w bieżącym miesiącu; brak zeszłego roku zostaw jako NULL.',
    ],
    solution: BOSS_SOLUTION,
    check: BOSS_CHECK,
    ordered: true,
    wrongSolutions: [
      wrong('FROM months AS m\nCROSS JOIN stores AS s\nLEFT JOIN sales AS x ON x.month = m.month\n                    AND x.store_id = s.store_id',
        'FROM months AS m\nJOIN sales AS x ON x.month = m.month\nJOIN stores AS s ON s.store_id = x.store_id'),
      wrong('       ly.revenue AS revenue_ly,', '       COALESCE(ly.revenue, 0) AS revenue_ly,')
        .replace('/ ly.revenue, 1)', '/ NULLIF(COALESCE(ly.revenue, 0), 0), 1)'),
      wrong("(m.month - INTERVAL '1 year')::date", "(m.month - INTERVAL '1 month')::date"),
      wrong('  FROM receipts\n  GROUP BY 1, 2', "  FROM receipts\n  WHERE issued_at >= '2026-01-01'\n  GROUP BY 1, 2"),
    ],
    solutionNote:
      'Raport ma ziarno „miesiąc × sklep”, więc zaczyna się od siatki tego ziarna, a nie od sprzedaży — inaczej sklep zamknięty w lutym zniknie z macierzy. Sprzedaż liczysz raz i dołączasz dwa razy; w DAX to odpowiednik miary z `SAMEPERIODLASTYEAR` na tabeli kalendarza.',
    insight: {
      id: 'boss-15.insight',
      kind: 'choice',
      prompt: 'Sklep 5 w lutym 2026 ma obrót 0 i yoy_pct = −100%. Co z tym zrobić w raporcie dla zarządu?',
      options: [
        { text: 'Zostawić wiersz, ale oznaczyć zamknięcie sklepu i porównywać dynamikę sieci na sklepach porównywalnych (bez dni zamknięcia).', correct: true, why: 'Zero jest prawdziwe, ale dynamika −100% to skutek zamknięcia, a nie spadku popytu.' },
        { text: 'Usunąć wiersz — psuje wykres.', why: 'Zarząd straciłby informację o miesiącu bez sprzedaży.' },
        { text: 'Wpisać obrót z lutego 2025, żeby dynamika była 0%.', why: 'To fałszowanie danych.' },
      ],
      explanation: 'Wiersz z zerem to informacja; interpretację dynamiki porządkuje flaga sklepu porównywalnego z lekcji 15.3.',
    },
  },
};
