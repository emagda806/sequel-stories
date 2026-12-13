import type { Path } from '../types';
import { lesson21 } from './lesson-2-1';
import { lesson22 } from './lesson-2-2';
import { lesson23 } from './lesson-2-3';
import { lesson24 } from './lesson-2-4';
import { lesson25 } from './lesson-2-5';
import { lesson26 } from './lesson-2-6';

const BOSS_SOLUTION = `SELECT customer_id,
       last_name || ', ' || first_name AS full_name,
       LOWER(TRIM(email)) AS email_clean,
       CASE
         WHEN email IS NOT NULL THEN 'e-mail'
         WHEN phone IS NOT NULL THEN 'SMS'
         ELSE 'brak'
       END AS channel,
       EXTRACT(YEAR FROM AGE(DATE '2026-06-30', birth_date))::int AS age,
       CASE
         WHEN birth_date IS NULL THEN 'nieznany'
         WHEN EXTRACT(YEAR FROM AGE(DATE '2026-06-30', birth_date)) < 30 THEN 'młodzi'
         WHEN EXTRACT(YEAR FROM AGE(DATE '2026-06-30', birth_date)) < 50 THEN 'w sile wieku'
         ELSE 'dojrzali'
       END AS segment,
       TO_CHAR(registered_at, 'YYYY-MM') AS joined
FROM customers
WHERE COALESCE(city, 'Lublin') = 'Lublin'
ORDER BY last_name, first_name, customer_id;`;

/** Wariant rozwiązania z podmienionym fragmentem — do testów pułapek. */
const wrong = (from: string, to: string) => {
  if (!BOSS_SOLUTION.includes(from)) throw new Error(`Brak fragmentu w rozwiązaniu bossa: ${from}`);
  return BOSS_SOLUTION.replace(from, to);
};

export const path02: Path = {
  id: 2,
  title: 'Funkcje i wyrażenia',
  subtitle: 'CASE, COALESCE, NULLIF, teksty, daty, rzutowanie, PESEL',
  sprite: 'lemon',
  badge: { name: 'Mistrz Wyrażeń', description: 'Ukończona ścieżka 2: Funkcje i wyrażenia.' },
  lessons: [lesson21, lesson22, lesson23, lesson24, lesson25, lesson26],
  plannedLessons: [],
  boss: {
    id: 'boss-2',
    boss: true,
    title: 'Kartoteka Lublina',
    difficulty: 3,
    story:
      'Smok Duplikatów pomieszał kartotekę klientów przed otwarciem nowego punktu obsługi w Lublinie! Zespół CRM potrzebuje czystej listy klientów do kampanii powitalnej — z ujednoliconymi danymi i segmentami. Część klientów nie podała miasta; zespół postanowił potraktować ich jak mieszkańców Lublina (tam jest najwięcej sklepów).',
    task:
      'Dla klientów z miastem (`city`) **Lublin** albo **bez podanego miasta** zwróć kolumny:\n\n' +
      '• **customer_id**,\n' +
      '• `full_name` w formacie `Nazwisko, Imię` (z `last_name` i `first_name`),\n' +
      '• `email_clean` — `email` małymi literami, bez spacji z początku i końca (NULL zostaje NULL-em),\n' +
      "• `channel` — `e-mail`, jeśli klient ma e-mail; w przeciwnym razie `SMS`, jeśli ma telefon (`phone`); w przeciwnym razie `brak`,\n" +
      '• `age` — wiek w pełnych latach na 2026-06-30 (z `birth_date`) jako liczba całkowita (NULL, gdy brak daty urodzenia),\n' +
      "• `segment` — `nieznany` (brak daty urodzenia), `młodzi` (poniżej 30 lat), `w sile wieku` (30–49), `dojrzali` (50+),\n" +
      "• `joined` — rok i miesiąc rejestracji (`registered_at`) jako tekst w formacie `RRRR-MM`, np. `2025-07`.\n\n" +
      'Posortuj po nazwisku, imieniu i `customer_id`.',
    hints: [
      "Filtr miasta jednym warunkiem: `COALESCE(city, 'Lublin') = 'Lublin'` (albo `city = 'Lublin' OR city IS NULL`).",
      "Wiek: `EXTRACT(YEAR FROM AGE(DATE '2026-06-30', birth_date))::int`. W CASE segmentu najpierw obsłuż NULL — inaczej klienci bez daty wpadną do `dojrzali`.",
      "Tekst daty: `TO_CHAR(registered_at, 'YYYY-MM')`. W `email_clean` kolejność LOWER/TRIM nie ma znaczenia, ale TRIM jest konieczny — w danych są adresy ze spacjami.",
    ],
    solution: BOSS_SOLUTION,
    ordered: true,
    solutionNote:
      'Wyrażenie wieku powtarza się trzy razy. W ścieżce 5 poznasz CTE, które pozwalają policzyć je raz i nadać mu nazwę — a w BigQuery pomaga też to, że można odwołać się do aliasu w tym samym SELECT (`QUALIFY`/lateral alias).',
    wrongSolutions: [
      wrong("WHERE COALESCE(city, 'Lublin') = 'Lublin'", "WHERE city = 'Lublin'"),
      wrong('LOWER(TRIM(email))', 'LOWER(email)'),
      wrong("WHEN email IS NOT NULL THEN 'e-mail'\n         WHEN phone IS NOT NULL THEN 'SMS'", "WHEN phone IS NOT NULL THEN 'SMS'\n         WHEN email IS NOT NULL THEN 'e-mail'"),
      wrong("EXTRACT(YEAR FROM AGE(DATE '2026-06-30', birth_date))::int AS age", '(2026 - EXTRACT(YEAR FROM birth_date))::int AS age'),
      wrong("WHEN birth_date IS NULL THEN 'nieznany'\n         ", ''),
      wrong("TO_CHAR(registered_at, 'YYYY-MM')", "TO_CHAR(registered_at, 'YYYY-MM-DD')"),
      wrong('ORDER BY last_name, first_name, customer_id', 'ORDER BY first_name, last_name, customer_id'),
    ],
  },
};
