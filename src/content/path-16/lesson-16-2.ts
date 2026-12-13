import type { Lesson } from '../types';

const INSTALLS = `SELECT platform, COUNT(*) AS installs
FROM app_users
WHERE installed_at >= '2026-01-01'
GROUP BY platform
ORDER BY installs DESC;`;

const DAU = `SELECT started_at::date AS day,
       COUNT(DISTINCT customer_id) AS dau
FROM app_sessions
WHERE started_at >= '2026-06-01' AND started_at < '2026-07-01'
GROUP BY 1
ORDER BY 1;`;

const TOP_CLICKED = `WITH c AS (
  SELECT DATE_TRUNC('month', lc.clicked_at)::date AS month,
         p.name,
         COUNT(*) AS clicks
  FROM leaflet_clicks AS lc
  JOIN products AS p USING (product_id)
  WHERE lc.clicked_at >= '2026-04-01'
  GROUP BY 1, 2
),
r AS (
  SELECT *, DENSE_RANK() OVER (PARTITION BY month ORDER BY clicks DESC) AS rk
  FROM c
)
SELECT month, name, clicks
FROM r
WHERE rk <= 3
ORDER BY month, clicks DESC, name;`;

const DORMANT = `SELECT u.platform, COUNT(*) AS dormant_users
FROM app_users AS u
WHERE EXISTS (
        SELECT 1 FROM app_sessions AS s
        WHERE s.customer_id = u.customer_id
          AND s.started_at >= '2026-05-01' AND s.started_at < '2026-06-01')
  AND NOT EXISTS (
        SELECT 1 FROM app_sessions AS s
        WHERE s.customer_id = u.customer_id
          AND s.started_at >= '2026-06-01')
GROUP BY u.platform
ORDER BY dormant_users DESC, u.platform;`;

const PAGES = `SELECT l.title,
       COUNT(*) AS views,
       ROUND(AVG(LEAST(v.pages_viewed, l.pages) * 100.0 / l.pages), 1) AS avg_pages_pct
FROM leaflet_views AS v
JOIN leaflets AS l USING (leaflet_id)
GROUP BY l.title
ORDER BY avg_pages_pct DESC;`;

const STREAK = `WITH d AS (
  SELECT DISTINCT customer_id, played_at::date AS day
  FROM shake_plays
),
g AS (
  SELECT customer_id, day,
         day - (ROW_NUMBER() OVER (PARTITION BY customer_id ORDER BY day))::int AS grp
  FROM d
),
s AS (
  SELECT customer_id, COUNT(*) AS streak
  FROM g
  GROUP BY customer_id, grp
)
SELECT customer_id, MAX(streak) AS longest_streak
FROM s
GROUP BY customer_id
HAVING MAX(streak) >= 15
ORDER BY longest_streak DESC, customer_id;`;

export const lesson162: Lesson = {
  id: '16.2',
  title: 'Screen techniczny: zestaw A',
  summary: 'Banan z IT daje 6 zadań na 60 minut: instalacje, DAU, top 3 w grupie, uśpieni użytkownicy, przewijanie gazetki i najdłuższa seria gry.',
  sprite: 'gear',
  timeLimitMin: 60,
  card: {
    intro:
      'Banan poprawia okulary. „Format jak w testach online dużych firm: pięć zadań łatwych lub średnich i jedno trudne. Zegar startuje, gdy klikniesz Start na liście zadań. Nie blokuje — po prostu zobaczysz, czy się zmieścisz.”',
    blocks: [
      {
        kind: 'table',
        headers: ['Zasada', 'Dlaczego'],
        rows: [
          ['Najpierw przeczytaj wszystkie zadania', 'Zacznij od łatwych — punkty są za każde zadanie'],
          ['Sprawdź ziarno tabeli', '`app_sessions` ma zdublowane sesje — liczysz sesje czy ludzi?'],
          ['Uruchamiaj kawałkami', 'CTE po CTE, z `LIMIT 10` przy podglądzie'],
          ['Czytaj polecenie o sortowaniu', 'Zła kolejność wierszy = zła odpowiedź'],
        ],
      },
      {
        kind: 'example',
        title: 'Rozgrzewka: aktywni w czerwcu',
        sql: "SELECT COUNT(DISTINCT customer_id) AS active_users\nFROM app_sessions\nWHERE started_at >= '2026-06-01';",
        note: 'Aktywny użytkownik to osoba, a nie sesja: `COUNT(DISTINCT customer_id)`.',
      },
      {
        kind: 'why',
        title: 'Wyspy i luki (gaps and islands)',
        text: 'Seria dni z rzędu: od daty odejmij jej numer kolejny w obrębie klienta. Dni z jednej serii dają tę samą różnicę — po niej grupujesz. Duplikaty dat psują numerację, więc najpierw `DISTINCT`.',
      },
      {
        kind: 'example',
        title: 'Jak wygląda klucz serii',
        sql: "WITH d AS (\n  SELECT DISTINCT customer_id, played_at::date AS day\n  FROM shake_plays\n  WHERE customer_id = 86\n)\nSELECT day,\n       ROW_NUMBER() OVER (ORDER BY day) AS rn,\n       day - (ROW_NUMBER() OVER (ORDER BY day))::int AS grp\nFROM d\nORDER BY day\nLIMIT 12;",
        note: 'Dopóki dni idą po kolei, `grp` się nie zmienia. Przerwa w graniu = nowa wartość `grp`.',
      },
      {
        kind: 'pitfall',
        text: 'Zdublowane zdarzenia to ulubiona pułapka testów: `COUNT(*)` liczy wiersze, a pytanie zwykle dotyczy ludzi albo dni. Zanim policzysz, zapytaj siebie: „co ma być jednym wierszem wyniku?”.',
      },
    ],
  },
  quiz: [
    {
      id: 'q16.2.1',
      kind: 'choice',
      prompt: 'DAU na 1 czerwca to:',
      options: [
        { text: '`COUNT(DISTINCT customer_id)` z sesji tego dnia.', correct: true, why: 'DAU liczy osoby, nie sesje.' },
        { text: '`COUNT(*)` z sesji tego dnia.', why: 'Liczy sesje — razem z kilkoma sesjami tej samej osoby i duplikatami.' },
        { text: '`COUNT(DISTINCT session_id)` z sesji tego dnia.', why: 'Różne `session_id` to wciąż sesje, a nie osoby.' },
      ],
      explanation: 'Daily Active Users — liczba różnych osób aktywnych danego dnia.',
    },
    {
      id: 'q16.2.2',
      kind: 'gap',
      prompt: 'Uzupełnij „top 3 w grupie” tak, żeby remisy na 3. miejscu weszły do wyniku.',
      template: 'WITH r AS (\n  SELECT *, {{0}}() OVER (PARTITION BY month ORDER BY clicks DESC) AS rk\n  FROM c\n)\nSELECT * FROM r WHERE rk {{1}} 3;',
      gaps: [
        { options: ['DENSE_RANK', 'ROW_NUMBER'], answer: 'DENSE_RANK', why: { ROW_NUMBER: 'ROW_NUMBER rozstrzyga remisy przypadkowo i odetnie jeden z równych produktów.' } },
        { options: ['<=', '<'], answer: '<=', why: { '<': '`< 3` da tylko dwa pierwsze miejsca.' } },
      ],
      explanation: 'Przy rankingach zawsze powiedz głośno, jak traktujesz remisy — to częste pytanie dodatkowe.',
    },
    {
      id: 'q16.2.3',
      kind: 'choice',
      prompt: 'Klient grał 3, 4, 4 (dwie gry), 5 i 7 czerwca. Co da `day - ROW_NUMBER()` bez `DISTINCT` na datach?',
      options: [
        { text: 'Druga gra 4 czerwca przesunie numerację i rozbije serię 3–5 na dwie części.', correct: true, why: 'Numery: 1, 2, 3, 4 dla dni 3, 4, 4, 5 — różnice wychodzą 2, 2, 1, 1.' },
        { text: 'Wynik będzie poprawny, bo duplikat nic nie zmienia.', why: 'Duplikat dostaje własny numer i zmienia różnicę.' },
        { text: 'Zapytanie zwróci błąd.', why: 'Zapytanie się wykona — tylko źle policzy.' },
      ],
      explanation: 'Dlatego w zadaniu o seriach pierwszy krok to `SELECT DISTINCT customer_id, played_at::date`.',
    },
    {
      id: 'q16.2.4',
      kind: 'bug',
      prompt: 'Średni odsetek przejrzanych stron wychodzi ponad 100% dla niektórych gazetek. Gdzie błąd?',
      fragments: ['SELECT l.title,', '\n       ROUND(AVG(v.pages_viewed * 100.0 / l.pages), 1)', '\nFROM leaflet_views AS v\nJOIN leaflets AS l USING (leaflet_id)', '\nGROUP BY l.title;'],
      bugIndex: 1,
      fixedSql: 'SELECT l.title,\n       ROUND(AVG(LEAST(v.pages_viewed, l.pages) * 100.0 / l.pages), 1)\nFROM leaflet_views AS v\nJOIN leaflets AS l USING (leaflet_id)\nGROUP BY l.title;',
      fragmentWhy: { 0: 'Kolumna grupująca jest w porządku.', 2: 'Złączenie jest poprawne.', 3: 'Grupowanie jest poprawne.' },
      explanation: 'Licznik stron liczy też powroty do strony, więc `pages_viewed` bywa większe niż `pages`. `LEAST` przycina wartość do długości gazetki.',
    },
    {
      id: 'q16.2.5',
      kind: 'choice',
      prompt: '„Uśpieni”: aktywni w maju, nieaktywni w czerwcu. Która konstrukcja jest poprawna?',
      options: [
        { text: '`EXISTS` (sesja w maju) `AND NOT EXISTS` (sesja w czerwcu).', correct: true, why: 'Każdy warunek sprawdza istnienie osobno — bez mnożenia wierszy.' },
        { text: "`JOIN app_sessions` i `WHERE started_at < '2026-06-01'`.", why: 'To tylko „aktywni przed czerwcem” — nie sprawdza braku aktywności w czerwcu.' },
        { text: "`LEFT JOIN app_sessions` i `WHERE started_at >= '2026-06-01' IS NULL`.", why: 'Warunek jest pomieszany i nie wyklucza czerwcowych sesji.' },
      ],
      explanation: 'Można też `EXCEPT`: klienci z maja minus klienci z czerwca.',
    },
    {
      id: 'q16.2.6',
      kind: 'choice',
      prompt: 'Zadanie: „instalacje w 2026 według platformy”. Kolumna `installed_at` jest typu timestamp. Który warunek jest najlepszy?',
      options: [
        { text: "`installed_at >= '2026-01-01'` (i ewentualnie `< '2027-01-01'`).", correct: true, why: 'Zakres na surowej kolumnie może użyć indeksu i nie gubi godzin.' },
        { text: '`EXTRACT(YEAR FROM installed_at) = 2026`.', why: 'Działa, ale funkcja na kolumnie utrudnia użycie indeksu.' },
        { text: "`installed_at = '2026'`.", why: 'Porównuje z jedną chwilą, a nie z rokiem.' },
      ],
      explanation: 'Na rozmowie bonus za uzasadnienie: „zakres zamiast funkcji, bo indeks”.',
    },
  ],
  problems: [
    {
      id: 'p16.2.1',
      title: 'Instalacje w 2026',
      difficulty: 1,
      story: 'Zespół mobilny chce wiedzieć, na którą platformę przychodzi najwięcej nowych użytkowników w tym roku.',
      task: 'Zwróć `platform` i `installs` — liczbę instalacji od 1 stycznia 2026. Sortuj malejąco po `installs`.',
      hints: ['Tabela `app_users`, kolumna `installed_at`.'],
      solution: INSTALLS,
      ordered: true,
      wrongSolutions: [INSTALLS.replace("WHERE installed_at >= '2026-01-01'\n", ''), INSTALLS.replace("'2026-01-01'", "'2026-06-01'")],
    },
    {
      id: 'p16.2.2',
      title: 'DAU w czerwcu',
      difficulty: 1,
      story: 'Dashboard aplikacji pokazuje DAU — liczbę osób aktywnych każdego dnia. Trzeba sprawdzić czerwiec.',
      task: 'Dla każdego dnia czerwca 2026 zwróć `day` (data) i `dau`. Sortuj po dniu.',
      hints: ['`started_at::date` jako dzień.', 'Osoby, nie sesje: `COUNT(DISTINCT customer_id)`.'],
      solution: DAU,
      ordered: true,
      wrongSolutions: [DAU.replace('COUNT(DISTINCT customer_id)', 'COUNT(*)'), DAU.replace('COUNT(DISTINCT customer_id)', 'COUNT(DISTINCT session_id)')],
    },
    {
      id: 'p16.2.3',
      title: 'Najchętniej klikane oferty',
      difficulty: 2,
      story: 'Dział promocji chce wiedzieć, które oferty z gazetki przyciągały uwagę w II kwartale.',
      task: 'Dla każdego miesiąca od kwietnia 2026 zwróć `month` (pierwszy dzień miesiąca, typ date), `name` (nazwa produktu) i `clicks` — produkty z **trzech najwyższych wyników** kliknięć w miesiącu (remisy wchodzą wszystkie). Sortuj po miesiącu, malejąco po kliknięciach, potem po nazwie.',
      hints: ['Policz kliknięcia na (miesiąc, produkt) w CTE.', '`DENSE_RANK() OVER (PARTITION BY month ORDER BY clicks DESC)` i filtr `<= 3` piętro wyżej.'],
      solution: TOP_CLICKED,
      ordered: true,
      wrongSolutions: [
        TOP_CLICKED.replace('DENSE_RANK()', 'ROW_NUMBER()'),
        TOP_CLICKED.replace('PARTITION BY month ORDER BY clicks DESC', 'ORDER BY clicks DESC'),
        TOP_CLICKED.replace('WHERE rk <= 3', 'WHERE rk < 3'),
      ],
    },
    {
      id: 'p16.2.4',
      title: 'Uśpieni po maju',
      difficulty: 2,
      story: 'CRM chce wysłać powiadomienie do osób, które w maju korzystały z aplikacji, a w czerwcu już nie.',
      task: 'Policz takich użytkowników według platformy: `platform`, `dormant_users`. Sortuj malejąco po liczbie, potem po platformie.',
      hints: ['Dwa warunki: `EXISTS` (sesja w maju) i `NOT EXISTS` (sesja od 1 czerwca).'],
      solution: DORMANT,
      ordered: true,
      wrongSolutions: [
        DORMANT.replace("  AND NOT EXISTS (\n        SELECT 1 FROM app_sessions AS s\n        WHERE s.customer_id = u.customer_id\n          AND s.started_at >= '2026-06-01')\n", ''),
        DORMANT.replace("s.started_at >= '2026-05-01' AND s.started_at < '2026-06-01'", "s.started_at < '2026-06-01'"),
      ],
    },
    {
      id: 'p16.2.5',
      title: 'Jak daleko przewijamy gazetkę',
      difficulty: 2,
      story: 'Grafik pyta, czy gazetki świąteczne są przeglądane tak samo jak zwykłe. Jeśli nie, skróci je.',
      task: 'Dla każdego tytułu gazetki zwróć `title`, `views` (liczba otwarć) i `avg_pages_pct` — średni odsetek przejrzanych stron (1 miejsce). Przejrzane strony przytnij do liczby stron gazetki. Sortuj malejąco po `avg_pages_pct`.',
      hints: ['`LEAST(v.pages_viewed, l.pages)`', 'Odsetek dla jednego otwarcia: `… * 100.0 / l.pages`, potem `AVG`.'],
      solution: PAGES,
      ordered: true,
      wrongSolutions: [
        PAGES.replace('LEAST(v.pages_viewed, l.pages) * 100.0 / l.pages', 'v.pages_viewed * 100.0 / l.pages'),
        PAGES.replace('ROUND(AVG(LEAST(v.pages_viewed, l.pages) * 100.0 / l.pages), 1)', 'ROUND(AVG(LEAST(v.pages_viewed, l.pages)) * 100.0 / MAX(l.pages), 1)'),
      ],
    },
    {
      id: 'p16.2.6',
      title: 'Najdłuższa seria gry',
      difficulty: 3,
      story: 'Gra „Potrząśnij truskawką” ma nagradzać serie. Zanim zespół wymyśli nagrody, chce wiedzieć, jak długie serie już się zdarzają.',
      task: 'Dla każdego klienta policz najdłuższą serię **kolejnych dni** z co najmniej jedną grą. Zwróć `customer_id` i `longest_streak` dla klientów z serią **co najmniej 15 dni**. Sortuj malejąco po serii, potem po `customer_id`.',
      hints: ['Najpierw `DISTINCT customer_id, played_at::date` — zdarzają się dwie gry jednego dnia.', 'Klucz serii: `day - ROW_NUMBER() OVER (PARTITION BY customer_id ORDER BY day)`.', 'Długość serii: `COUNT(*)` na (klient, klucz). Potem `MAX` na klienta.'],
      solution: STREAK,
      ordered: true,
      wrongSolutions: [
        STREAK.replace('SELECT DISTINCT customer_id, played_at::date AS day', 'SELECT customer_id, played_at::date AS day'),
        STREAK.replace('ROW_NUMBER() OVER (PARTITION BY customer_id ORDER BY day)', 'ROW_NUMBER() OVER (ORDER BY day)'),
        STREAK.replace('SELECT customer_id, MAX(streak) AS longest_streak', 'SELECT customer_id, SUM(streak) AS longest_streak').replace('HAVING MAX(streak) >= 15', 'HAVING SUM(streak) >= 15'),
      ],
      solutionNote: 'Zadanie „wyspy i luki” to jedno z najczęstszych trudnych zadań w testach online. Ten sam wzorzec liczy serie logowań, dni z zakupem czy ciągłe przerwy w dostawach.',
    },
  ],
};
