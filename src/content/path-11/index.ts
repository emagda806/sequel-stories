import type { Path } from '../types';
import { lesson111 } from './lesson-11-1';
import { lesson112 } from './lesson-11-2';
import { lesson113, LFL_FILTER } from './lesson-11-3';
import { lesson114 } from './lesson-11-4';

const BOSS_SOLUTION = `WITH r AS (
  SELECT EXTRACT(YEAR FROM issued_at) AS yr,
         ${LFL_FILTER.replace(/\n/g, '\n         ')} AS lfl,
         total_amount
  FROM receipts
  WHERE (issued_at >= '2025-01-01' AND issued_at < '2025-07-01')
     OR (issued_at >= '2026-01-01' AND issued_at < '2026-07-01')
),
k AS (
  SELECT 1 AS ord, 'obrót sieci' AS kpi,
         SUM(total_amount) FILTER (WHERE yr = 2025) AS h1_2025,
         SUM(total_amount) FILTER (WHERE yr = 2026) AS h1_2026
  FROM r
  UNION ALL
  SELECT 2, 'obrót LFL',
         SUM(total_amount) FILTER (WHERE yr = 2025 AND lfl),
         SUM(total_amount) FILTER (WHERE yr = 2026 AND lfl)
  FROM r
  UNION ALL
  SELECT 3, 'paragony LFL',
         COUNT(*) FILTER (WHERE yr = 2025 AND lfl),
         COUNT(*) FILTER (WHERE yr = 2026 AND lfl)
  FROM r
  UNION ALL
  SELECT 4, 'średni koszyk LFL',
         ROUND(AVG(total_amount) FILTER (WHERE yr = 2025 AND lfl), 2),
         ROUND(AVG(total_amount) FILTER (WHERE yr = 2026 AND lfl), 2)
  FROM r
)
SELECT kpi, h1_2025, h1_2026,
       ROUND(100 * (h1_2026 / h1_2025 - 1), 2) AS change_pct
FROM k
ORDER BY ord;`;

/** Wariant rozwiązania z podmienionym fragmentem — do testów pułapek. */
const wrong = (from: string, to: string) => {
  if (!BOSS_SOLUTION.includes(from)) throw new Error(`Brak fragmentu w rozwiązaniu bossa: ${from}`);
  return BOSS_SOLUTION.replace(from, to);
};

export const path11: Path = {
  id: 11,
  floor: 2,
  title: 'Sprzedaż i trendy',
  subtitle: 'r/r i m/m, narastająco, sezonowość, porównywalne sklepy, skąd wzrost',
  sprite: 'flag',
  badge: { name: 'Analityczka Trendów', description: 'Ukończona ścieżka 11: Sprzedaż i trendy.' },
  lessons: [lesson111, lesson112, lesson113, lesson114],
  plannedLessons: [],
  boss: {
    id: 'boss-11',
    boss: true,
    title: 'Raport półroczny',
    difficulty: 3,
    story:
      'Jutro posiedzenie zarządu. Prezes ma na slajdzie „+5,8%” i chce ogłosić sukces. Dyrektorka finansowa prosi Cię o jedną tabelę, która pokaże pełny obraz — tak, żeby nikt nie mógł jej źle przeczytać.',
    task:
      'Zwróć 4 wiersze z kolumnami `kpi`, `h1_2025`, `h1_2026`, `change_pct` (zmiana w %, 2 miejsca), w tej kolejności:\n\n' +
      '1. `obrót sieci` — suma `total_amount` w I półroczach,\n' +
      '2. `obrót LFL` — to samo dla sprzedaży porównywalnej (bez sklepu 8 i bez lutego sklepu 5 w obu latach),\n' +
      '3. `paragony LFL` — liczba paragonów porównywalnych,\n' +
      '4. `średni koszyk LFL` — średni paragon porównywalny, zaokrąglony do 2 miejsc **przed** liczeniem zmiany.',
    hints: [
      'CTE z paragonami obu półroczy, kolumną roku i kolumną logiczną `lfl` (warunek LFL jako wartość true/false).',
      'Każdy wiersz raportu to osobny SELECT z `… FILTER (WHERE yr = 2025 AND lfl)`; połącz je UNION ALL z kolumną porządkową.',
      'Zmiana liczona na końcu, raz dla wszystkich wierszy: `ROUND(100 * (h1_2026 / h1_2025 - 1), 2)`. Przy paragonach uważaj na dzielenie liczb całkowitych.',
    ],
    solution: BOSS_SOLUTION,
    ordered: true,
    solutionNote:
      'Jedna tabela opowiada całą historię: sieć +5,80%, ale porównywalnie −1,77% — przy większej liczbie paragonów (+1,14%) i mniejszym koszyku (−2,87%). Liczba paragonów (`COUNT(*)`, bigint) nie dzieli się tu całkowicie, bo UNION ALL nadaje całej kolumnie wspólny typ z pierwszego wiersza: numeric.',
    insight: {
      id: 'boss-11.insight',
      kind: 'choice',
      prompt: 'Jaką rekomendację przedstawisz zarządowi na podstawie tej tabeli?',
      options: [
        { text: 'Wzrost sieci pochodzi z otwarcia; w istniejących sklepach klienci przychodzą tak samo często, ale kupują za mniej. Następny krok: analiza koszyka i asortymentu, priorytet — sklep 6 w Gdańsku.', correct: true, why: 'Rekomendacja oddziela efekt otwarcia od trendu, wskazuje przyczynę (koszyk) i konkretny następny krok.' },
        { text: 'Kontynuować obecną strategię — sieć rośnie o 5,8%.', why: 'Pomija spadek porównywalnej sprzedaży, który bez nowych otwarć stanie się spadkiem sieci.' },
        { text: 'Zamknąć najsłabsze sklepy, bo LFL spada.', why: 'Spadek o 1,8% przy rosnącym ruchu to problem koszyka, a nie dowód, że sklepy są nierentowne.' },
      ],
      explanation: 'Dobra rekomendacja ma trzy części: co się stało, dlaczego (z liczbami) i co zrobić dalej.',
    },
    wrongSolutions: [
      wrong('SUM(total_amount) FILTER (WHERE yr = 2025 AND lfl),\n         SUM(total_amount) FILTER (WHERE yr = 2026 AND lfl)', 'SUM(total_amount) FILTER (WHERE yr = 2025),\n         SUM(total_amount) FILTER (WHERE yr = 2026)'),
      wrong('         AND NOT (store_id = 5 AND EXTRACT(MONTH FROM issued_at) = 2) AS lfl', ' AS lfl'),
      wrong("ROUND(AVG(total_amount) FILTER (WHERE yr = 2025 AND lfl), 2),\n         ROUND(AVG(total_amount) FILTER (WHERE yr = 2026 AND lfl), 2)", "ROUND(AVG(total_amount) FILTER (WHERE yr = 2025), 2),\n         ROUND(AVG(total_amount) FILTER (WHERE yr = 2026), 2)"),
      wrong("  WHERE (issued_at >= '2025-01-01' AND issued_at < '2025-07-01')\n     OR (issued_at >= '2026-01-01' AND issued_at < '2026-07-01')", "  WHERE issued_at >= '2025-01-01'"),
      wrong('ORDER BY ord;', 'ORDER BY kpi;'),
    ],
  },
};
