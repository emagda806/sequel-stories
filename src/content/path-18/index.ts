import type { Path } from '../types';
import { lesson181 } from './lesson-18-1';
import { lesson182 } from './lesson-18-2';
import { lesson183 } from './lesson-18-3';
import { lesson184 } from './lesson-18-4';
import { lesson185 } from './lesson-18-5';
import { lesson186 } from './lesson-18-6';
import { lesson187 } from './lesson-18-7';
import { lesson188 } from './lesson-18-8';

const BOSS_SOLUTION = `WITH w AS (
  SELECT u.customer_id, u.ab_group
  FROM app_users AS u
  WHERE u.ab_group IS NOT NULL
    AND EXISTS (SELECT 1 FROM app_sessions AS s
                WHERE s.customer_id = u.customer_id
                  AND s.started_at >= '2026-05-04' AND s.started_at < '2026-06-01')
),
per_user AS (
  SELECT w.customer_id, w.ab_group,
         (SELECT COUNT(DISTINCT s.started_at) FROM app_sessions AS s
          WHERE s.customer_id = w.customer_id
            AND s.started_at >= '2026-05-04' AND s.started_at < '2026-06-01') AS sessions,
         EXISTS (SELECT 1 FROM leaflet_views AS v
                 WHERE v.customer_id = w.customer_id
                   AND v.opened_at >= '2026-05-04' AND v.opened_at < '2026-06-01') AS opened_leaflet,
         (SELECT COUNT(*) FROM leaflet_clicks AS c
          JOIN leaflet_views AS v USING (view_id)
          WHERE v.customer_id = w.customer_id
            AND c.clicked_at >= '2026-05-04' AND c.clicked_at < '2026-06-01') AS clicks,
         EXISTS (SELECT 1 FROM coupon_activations AS a
                 WHERE a.customer_id = w.customer_id
                   AND a.redeemed_receipt_id IS NOT NULL
                   AND a.activated_at >= '2026-05-04' AND a.activated_at < '2026-06-01') AS redeemed_coupon
  FROM w
)
SELECT ab_group,
       COUNT(*) AS users,
       ROUND(AVG(sessions), 2) AS sessions_per_user,
       ROUND(100.0 * AVG(opened_leaflet::int), 1) AS leaflet_pct,
       ROUND(AVG(clicks), 2) AS clicks_per_user,
       ROUND(100.0 * AVG(redeemed_coupon::int), 1) AS coupon_pct
FROM per_user
GROUP BY ab_group
ORDER BY ab_group;`;

/** Wariant rozwiązania z podmienionym fragmentem — do testów pułapek. */
const wrong = (from: string, to: string, all = false) => {
  if (!BOSS_SOLUTION.includes(from)) throw new Error(`Brak fragmentu w rozwiązaniu bossa: ${from}`);
  return all ? BOSS_SOLUTION.replaceAll(from, to) : BOSS_SOLUTION.replace(from, to);
};

export const path18: Path = {
  id: 18,
  floor: 3,
  title: 'Rozmowa rekrutacyjna',
  subtitle: 'HR, screen techniczny na czas, rundy w stylu Meta, Spotify, Netflix, Amazon i Google, finał u prezesa',
  sprite: 'scroll',
  badge: { name: 'Zatrudniona!', description: 'Ukończona ścieżka 18: przeszłaś całą rekrutację do zespołu danych Truskaweczki.' },
  lessons: [lesson181, lesson182, lesson183, lesson184, lesson185, lesson186, lesson187, lesson188],
  plannedLessons: [],
  boss: {
    id: 'boss-18',
    boss: true,
    title: 'Decyzja prezesa',
    difficulty: 3,
    story:
      'Pomidor odkłada okulary Banana na biurko. „W maju testowaliśmy nowy ekran główny: grupa B widziała gazetkę od razu po otwarciu aplikacji. Zespół mówi, że to sukces. Ja chcę jednej tabeli, z której sam zdecyduję, czy to wdrażamy. Przekonaj mnie — albo odradź.”',
    task:
      'Test trwał od **4 do 31 maja 2026** włącznie. Weź użytkowników z grupą testu (`ab_group`), którzy mieli w tym czasie co najmniej jedną sesję. Dla każdej grupy zwróć:\n\n' +
      '• `users` — liczba takich użytkowników,\n' +
      '• `sessions_per_user` — średnia liczba sesji w okresie testu, **bez zdublowanych zdarzeń** (ta sama osoba i ten sam `started_at` to jedna sesja), 2 miejsca,\n' +
      '• `leaflet_pct` — odsetek użytkowników, którzy otworzyli gazetkę w okresie testu (1 miejsce),\n' +
      '• `clicks_per_user` — średnia liczba kliknięć ofert z gazetki w okresie testu (2 miejsca),\n' +
      '• `coupon_pct` — odsetek użytkowników z co najmniej jednym kuponem aktywowanym w okresie testu i zrealizowanym na paragonie (1 miejsce).\n\n' +
      'Sortuj po grupie.',
    hints: [
      'CTE `w`: użytkownicy testu z sesją w oknie (`EXISTS`).',
      'Policz wszystkie miary **na użytkownika** w drugim CTE (podzapytania skorelowane albo osobne agregaty), dopiero potem uśrednij po grupie — złączenie sesji, gazetek i kliknięć w jednym JOIN-ie zmnoży wiersze.',
      "Koniec testu: `< '2026-06-01'` łapie cały 31 maja. Sesje bez duplikatów: `COUNT(DISTINCT s.started_at)` dla jednej osoby.",
    ],
    solution: BOSS_SOLUTION,
    ordered: true,
    solutionNote:
      'To typowy przegląd eksperymentu: metryka, którą zmiana miała poruszyć (gazetka, kliknięcia), i metryki „strażnicze” (sesje, zakupy). Najpierw sprawdź proporcje grup (114 i 121 — w porządku), potem czytaj wyniki.',
    wrongSolutions: [
      wrong('(SELECT COUNT(DISTINCT s.started_at) FROM app_sessions AS s', '(SELECT COUNT(*) FROM app_sessions AS s'),
      wrong("< '2026-06-01'", "< '2026-05-31'", true),
      wrong(
        "    AND EXISTS (SELECT 1 FROM app_sessions AS s\n                WHERE s.customer_id = u.customer_id\n                  AND s.started_at >= '2026-05-04' AND s.started_at < '2026-06-01')\n",
        "    AND u.installed_at < '2026-06-01'\n",
      ),
      wrong('AND a.redeemed_receipt_id IS NOT NULL\n', ''),
      wrong('ROUND(100.0 * AVG(opened_leaflet::int), 1) AS leaflet_pct', 'ROUND(100.0 * SUM(opened_leaflet::int) / 235, 1) AS leaflet_pct'),
    ],
    definition: {
      id: 'boss-18.definition',
      kind: 'choice',
      prompt: 'Najpierw definicja. Kto wchodzi do porównania grup?',
      options: [
        { text: 'Użytkownicy z przypisaną grupą, którzy w czasie testu choć raz otworzyli aplikację — tylko oni mogli zobaczyć nowy ekran.', correct: true, why: 'Kto nie otworzył aplikacji, nie był „wystawiony” na zmianę.' },
        { text: 'Wszyscy użytkownicy aplikacji.', why: 'Osoby spoza testu (bez grupy) nie mają z nim nic wspólnego.' },
        { text: 'Tylko ci, którzy otworzyli gazetkę.', why: 'To wynik testu, a nie warunek wejścia — porównanie byłoby stronnicze.' },
      ],
      explanation: 'Populacja analizy to osoby wystawione na wariant. Filtrowanie po zachowaniu, na które wpływa test, psuje losowość.',
    },
    insight: {
      id: 'boss-18.insight',
      kind: 'choice',
      prompt: 'B: gazetka 95% (A: 79%), kliknięcia 2,64 (A: 1,20) na osobę, ale kupony 6,6% (A: 7,0%) i sesje 9,1 (A: 9,6). Co mówisz prezesowi?',
      options: [
        { text: 'Nowy ekran podwaja zainteresowanie gazetką, ale nie zwiększa zakupów z kuponów ani częstotliwości wizyt. Wdrożyć można, jeśli celem jest zasięg gazetki — sukcesu sprzedażowego nie ogłaszać; sprawdzić sprzedaż klikanych produktów w dłuższym teście.', correct: true, why: 'Oddziela metrykę docelową od metryk biznesowych i proponuje następny krok.' },
        { text: 'Wdrożyć natychmiast: kliknięcia wzrosły ponad dwukrotnie.', why: 'Kliknięcia to nie przychód — metryki zakupowe stoją w miejscu.' },
        { text: 'Odrzucić: grupa B ma mniej sesji i kuponów.', why: 'Różnice w sesjach i kuponach są małe przy ok. 120 osobach w grupie — to raczej brak efektu niż szkoda.' },
      ],
      explanation: 'Na finałowej rundzie ocenia się nie tylko SQL, ale też rekomendację: co wiemy, czego nie wiemy i co zrobić dalej.',
    },
  },
};
