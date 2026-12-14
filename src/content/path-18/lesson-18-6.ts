import type { Lesson } from '../types';

const DONE = `SELECT l.pages,
       COUNT(*) AS views,
       ROUND(100.0 * COUNT(*) FILTER (WHERE v.pages_viewed >= l.pages) / COUNT(*), 1) AS done_pct,
       ROUND(AVG(LEAST(v.pages_viewed, l.pages)), 1) AS avg_pages
FROM leaflet_views AS v
JOIN leaflets AS l USING (leaflet_id)
GROUP BY l.pages
ORDER BY l.pages;`;

const FEATURES = `WITH e AS (
  SELECT 'gra' AS feature, customer_id FROM shake_plays
  WHERE played_at >= '2026-06-01' AND played_at < '2026-07-01'
  UNION ALL
  SELECT 'gazetka', customer_id FROM leaflet_views
  WHERE opened_at >= '2026-06-01' AND opened_at < '2026-07-01'
  UNION ALL
  SELECT 'wyszukiwarka', customer_id FROM search_events
  WHERE searched_at >= '2026-06-01' AND searched_at < '2026-07-01'
  UNION ALL
  SELECT 'kupon', customer_id FROM coupon_activations
  WHERE activated_at >= '2026-06-01' AND activated_at < '2026-07-01'
)
SELECT feature,
       COUNT(*) AS events,
       COUNT(DISTINCT customer_id) AS users,
       ROUND(1.0 * COUNT(*) / COUNT(DISTINCT customer_id), 1) AS events_per_user
FROM e
GROUP BY feature
ORDER BY users DESC, feature;`;

const FAVOURITE = `WITH c AS (
  SELECT v.customer_id, cat.name AS category, COUNT(*) AS clicks
  FROM leaflet_clicks AS lc
  JOIN leaflet_views AS v USING (view_id)
  JOIN products AS p USING (product_id)
  JOIN categories AS cat USING (category_id)
  WHERE lc.clicked_at >= '2026-04-01'
  GROUP BY v.customer_id, cat.name
),
r AS (
  SELECT customer_id, category,
         ROW_NUMBER() OVER (PARTITION BY customer_id ORDER BY clicks DESC, category) AS rn
  FROM c
)
SELECT category, COUNT(*) AS users
FROM r
WHERE rn = 1
GROUP BY category
ORDER BY users DESC, category
LIMIT 5;`;

const FIRST = `WITH e AS (
  SELECT 'gra' AS feature, customer_id, played_at AS at FROM shake_plays
  UNION ALL
  SELECT 'gazetka', customer_id, opened_at FROM leaflet_views
  UNION ALL
  SELECT 'wyszukiwarka', customer_id, searched_at FROM search_events
  UNION ALL
  SELECT 'kupon', customer_id, activated_at FROM coupon_activations
),
f AS (
  SELECT u.customer_id, e.feature,
         ROW_NUMBER() OVER (PARTITION BY u.customer_id ORDER BY e.at, e.feature) AS rn
  FROM app_users AS u
  JOIN e USING (customer_id)
  WHERE u.installed_at >= '2026-04-01'
)
SELECT feature AS first_feature, COUNT(*) AS users
FROM f
WHERE rn = 1
GROUP BY feature
ORDER BY users DESC, feature;`;

const ROLLING = `WITH days AS (
  SELECT generate_series(DATE '2026-06-01', DATE '2026-06-30', INTERVAL '1 day')::date AS day
),
p AS (
  SELECT DISTINCT customer_id, played_at::date AS d
  FROM shake_plays
)
SELECT days.day,
       COUNT(DISTINCT p.customer_id) AS players_7d
FROM days
LEFT JOIN p ON p.d BETWEEN days.day - 6 AND days.day
GROUP BY days.day
ORDER BY days.day;`;

const CHART = `WITH c AS (
  SELECT DATE_TRUNC('month', lc.clicked_at)::date AS month,
         cat.name AS category,
         COUNT(*) AS clicks
  FROM leaflet_clicks AS lc
  JOIN products AS p USING (product_id)
  JOIN categories AS cat USING (category_id)
  WHERE lc.clicked_at >= '2026-05-01' AND lc.clicked_at < '2026-07-01'
  GROUP BY 1, 2
),
r AS (
  SELECT month, category, clicks,
         RANK() OVER (PARTITION BY month ORDER BY clicks DESC) AS rnk
  FROM c
),
l AS (
  SELECT month, category, clicks, rnk,
         LAG(rnk) OVER (PARTITION BY category ORDER BY month) AS prev_rnk
  FROM r
)
SELECT category, clicks, rnk, prev_rnk, prev_rnk - rnk AS change
FROM l
WHERE month = '2026-06-01' AND rnk <= 8
ORDER BY rnk, category;`;

const CURRENT = `WITH d AS (
  SELECT DISTINCT customer_id, played_at::date AS day
  FROM shake_plays
),
g AS (
  SELECT customer_id, day,
         day - (ROW_NUMBER() OVER (PARTITION BY customer_id ORDER BY day))::int AS grp
  FROM d
),
s AS (
  SELECT customer_id, MIN(day) AS start_day, MAX(day) AS end_day, COUNT(*) AS streak
  FROM g
  GROUP BY customer_id, grp
)
SELECT customer_id, start_day, streak
FROM s
WHERE end_day = DATE '2026-06-30' AND streak >= 7
ORDER BY streak DESC, customer_id;`;

const WEEKLY = `WITH f AS (
  SELECT customer_id, MIN(played_at::date) AS first_day
  FROM shake_plays
  GROUP BY customer_id
),
w AS (
  SELECT DISTINCT p.customer_id, (p.played_at::date - f.first_day) / 7 AS week
  FROM shake_plays AS p
  JOIN f USING (customer_id)
  WHERE f.first_day < '2026-04-15'
)
SELECT week,
       COUNT(*) AS players,
       ROUND(100.0 * COUNT(*) / FIRST_VALUE(COUNT(*)) OVER (ORDER BY week), 1) AS pct_of_week0
FROM w
WHERE week <= 8
GROUP BY week
ORDER BY week;`;

export const lesson186: Lesson = {
  id: '18.6',
  title: 'Runda w stylu Spotify',
  summary: 'Banan sprawdza funkcje okna i nawyki: dokończone gazetki, log zdarzeń z UNION ALL, ulubiona kategoria, pierwsza funkcja, okno 7 dni, lista przebojów z awansami, trwające serie i retencja tygodniowa.',
  sprite: 'star',
  card: {
    intro:
      'Banan: „W firmach muzycznych pytają o listy przebojów, serie słuchania i to, kto wraca co tydzień. U nas zamiast piosenek są kategorie w gazetce, a zamiast słuchania — codzienna gra. Dużo funkcji okna, więc rozgrzej palce.”',
    blocks: [
      {
        kind: 'table',
        headers: ['Funkcja', 'Remis (dwa razy 25 kliknięć)', 'Kiedy'],
        rows: [
          ['ROW_NUMBER()', '4, 5 — kolejność losowa, jeśli brak drugiego klucza', 'dokładnie jeden wiersz na grupę (ulubiona kategoria)'],
          ['RANK()', '4, 4, potem 6', 'lista przebojów: ex aequo, następne miejsce przeskakuje'],
          ['DENSE_RANK()', '4, 4, potem 5', 'top N „poziomów” bez dziur w numeracji'],
        ],
      },
      {
        kind: 'example',
        title: 'Log zdarzeń z kilku tabel',
        sql: "SELECT 'gra' AS feature, customer_id, played_at AS at FROM shake_plays\nUNION ALL\nSELECT 'gazetka', customer_id, opened_at FROM leaflet_views\nORDER BY at DESC\nLIMIT 8;",
        note: 'Kolumny łączy się po pozycji, a nazwy bierze z pierwszego SELECT-a. Etykieta w pierwszej kolumnie mówi, skąd jest wiersz.',
      },
      {
        kind: 'why',
        title: 'Okno kroczące z kalendarza',
        text: '„Aktywni w ostatnich 7 dniach” liczysz dla każdego dnia osobno: kalendarz z `generate_series` i złączenie warunkiem `d BETWEEN day - 6 AND day`. Funkcja okna `ROWS BETWEEN 6 PRECEDING` tu nie pomoże: potrzebujesz **różnych osób** w oknie, a `COUNT(DISTINCT …) OVER` w PostgreSQL nie istnieje.',
      },
      {
        kind: 'pitfall',
        text: '`UNION` bez `ALL` usuwa identyczne wiersze. W logu zdarzeń dwie gry tej samej osoby wyglądają identycznie (`gra`, ten sam klient), więc `UNION` zostawi jedną i zaniży liczbę zdarzeń.',
      },
    ],
  },
  quiz: [
    {
      id: 'q18.6.1',
      kind: 'choice',
      prompt: 'Łączysz zdarzenia z czterech tabel w jeden log, a potem liczysz zdarzenia na funkcję. `UNION` czy `UNION ALL`?',
      options: [
        { text: '`UNION ALL` — każde zdarzenie ma zostać, nawet gdy wiersze wyglądają tak samo.', correct: true, why: 'Liczysz zdarzenia, więc nie wolno ich deduplikować.' },
        { text: '`UNION` — usunie duplikaty i wynik będzie czystszy.', why: 'Usunie też prawdziwe, powtarzające się zdarzenia tej samej osoby.' },
        { text: 'Obojętne, wynik jest taki sam.', why: 'Przy kolumnach (funkcja, klient) wyniki bardzo się różnią.' },
      ],
      explanation: '`UNION` to `UNION ALL` plus `DISTINCT`. Używaj go tylko wtedy, gdy deduplikacja jest celem.',
    },
    {
      id: 'q18.6.2',
      kind: 'gap',
      prompt: 'Lista przebojów: dwie kategorie mają po 25 kliknięć na miejscu 4. Następna ma być na miejscu 6.',
      template: '{{0}}() OVER (PARTITION BY {{1}} ORDER BY clicks DESC) AS rnk',
      gaps: [
        { options: ['RANK', 'DENSE_RANK', 'ROW_NUMBER'], answer: 'RANK', why: { DENSE_RANK: 'Dałby miejsce 5, bez przeskoku.', ROW_NUMBER: 'Rozdzieliłby remis na miejsca 4 i 5.' } },
        { options: ['month', 'category'], answer: 'month', why: { category: 'Ranking ma być w obrębie miesiąca, a nie kategorii.' } },
      ],
      explanation: 'Miejsce w rankingu liczysz w obrębie okresu. Zmianę miejsca liczysz potem `LAG` w obrębie kategorii.',
    },
    {
      id: 'q18.6.3',
      kind: 'choice',
      prompt: 'Dlaczego w metodzie wysp (`day - ROW_NUMBER()`) kolejne dni jednej serii dostają tę samą wartość?',
      options: [
        { text: 'Data i numer wiersza rosną o 1 jednocześnie, więc różnica stoi w miejscu. Przerwa w dniach zmienia różnicę.', correct: true, why: 'To cała sztuczka metody wysp.' },
        { text: 'Bo `ROW_NUMBER` grupuje dni.', why: '`ROW_NUMBER` tylko numeruje, grupowanie robi `GROUP BY grp`.' },
        { text: 'Bo PostgreSQL zaokrągla daty.', why: 'Nic nie jest zaokrąglane.' },
      ],
      explanation: 'Przed numerowaniem usuń duplikaty dni (`DISTINCT`), bo dwie gry jednego dnia rozbiłyby serię.',
    },
    {
      id: 'q18.6.4',
      kind: 'bug',
      prompt: 'Zapytanie miało znaleźć serie gry, które **trwają** na koniec danych (30 czerwca). Zwraca też serie zakończone dawno temu. Gdzie błąd?',
      fragments: [
        'WITH d AS (\n  SELECT DISTINCT customer_id, played_at::date AS day FROM shake_plays\n),',
        '\ng AS (\n  SELECT customer_id, day,\n         day - (ROW_NUMBER() OVER (PARTITION BY customer_id ORDER BY day))::int AS grp\n  FROM d\n)',
        '\nSELECT customer_id, MIN(day) AS start_day, COUNT(*) AS streak\nFROM g\nGROUP BY customer_id, grp',
        '\nHAVING COUNT(*) >= 7;',
      ],
      bugIndex: 3,
      fixedSql:
        "WITH d AS (\n  SELECT DISTINCT customer_id, played_at::date AS day FROM shake_plays\n),\ng AS (\n  SELECT customer_id, day,\n         day - (ROW_NUMBER() OVER (PARTITION BY customer_id ORDER BY day))::int AS grp\n  FROM d\n)\nSELECT customer_id, MIN(day) AS start_day, COUNT(*) AS streak\nFROM g\nGROUP BY customer_id, grp\nHAVING COUNT(*) >= 7 AND MAX(day) = DATE '2026-06-30';",
      fragmentWhy: { 0: 'Dni bez duplikatów to dobry początek.', 1: 'Wyznaczanie wysp jest poprawne.', 2: 'Grupowanie po wyspie jest poprawne.' },
      explanation: 'Seria „trwa”, gdy jej ostatni dzień to ostatni dzień danych: `MAX(day) = DATE \'2026-06-30\'`.',
    },
    {
      id: 'q18.6.5',
      kind: 'choice',
      prompt: 'Ulubiona kategoria klienta: dwie kategorie mają u niego po 3 kliknięcia. Co robisz?',
      options: [
        { text: 'Dodaję drugi klucz sortowania, np. `ORDER BY clicks DESC, category`, i mówię o tej regule na głos.', correct: true, why: 'Wynik musi być powtarzalny, a reguła remisu jawna.' },
        { text: 'Nic, `ROW_NUMBER` sam wybierze.', why: 'Wybierze dowolnie i przy kolejnym uruchomieniu może wybrać inaczej.' },
        { text: 'Usuwam takich klientów.', why: 'Tracisz dane bez powodu.' },
      ],
      explanation: 'Na rozmowie pytanie „a co przy remisie?” pada prawie zawsze. Miej gotową odpowiedź.',
    },
    {
      id: 'q18.6.6',
      kind: 'choice',
      prompt: 'Dlaczego liczba aktywnych graczy w oknie 7 dni wymaga kalendarza z `generate_series`, a nie samej tabeli gier?',
      options: [
        { text: 'Okno trzeba policzyć dla każdego dnia, także takiego, w którym nikt nie grał. Kalendarz daje wszystkie dni, a `LEFT JOIN` zostawia je w wyniku.', correct: true, why: 'Dni bez zdarzeń znikają, jeśli zaczynasz od tabeli zdarzeń.' },
        { text: 'Bo `shake_plays` nie ma dat.', why: 'Ma `played_at`.' },
        { text: 'Bo `generate_series` jest szybszy.', why: 'Chodzi o poprawność, nie o szybkość.' },
      ],
      explanation: 'Kalendarz jako lewa tabela to standard przy metrykach dziennych i kroczących.',
    },
    {
      id: 'q18.6.7',
      kind: 'choice',
      prompt: 'Nowy wygląd gry w teście A/B: pierwszy tydzień +12% gier, czwarty tydzień +1%. Jak to opiszesz?',
      options: [
        { text: 'Efekt nowości: ludzie sprawdzają zmianę, a potem wracają do nawyku. Decyzję opieram na późniejszych tygodniach.', correct: true, why: 'Wczesny skok często znika.' },
        { text: 'Zmiana działa, +12%.', why: 'Pierwszy tydzień przeszacowuje trwały efekt.' },
        { text: 'Test się zepsuł w czwartym tygodniu.', why: 'Wygasanie efektu jest typowe i nie jest błędem.' },
      ],
      explanation: 'Przy zmianach widocznych dla użytkownika patrz na efekt w czasie, a nie tylko na sumę z całego testu.',
    },
    {
      id: 'q18.6.8',
      kind: 'order',
      prompt: 'Ułóż kroki zapytania „lista przebojów z awansami”.',
      items: ['Policz kliknięcia na miesiąc i kategorię', 'Nadaj miejsce w miesiącu: RANK() OVER (PARTITION BY month …)', 'Weź poprzednie miejsce: LAG(rnk) OVER (PARTITION BY category ORDER BY month)', 'Odfiltruj bieżący miesiąc i top 8'],
      explanation: 'Filtr na bieżący miesiąc musi być na końcu. Gdyby był na początku, `LAG` nie miałby poprzedniego miesiąca.',
    },
  ],
  problems: [
    {
      id: 'p18.6.1',
      title: 'Dokończone gazetki',
      difficulty: 1,
      story: 'Banan: „Jak dokończone słuchanie utworu, tylko z gazetką. Czy dłuższe gazetki ludzie porzucają?”',
      task: 'Według liczby stron gazetki (`pages`) zwróć: `views` (otwarcia), `done_pct` — odsetek otwarć, w których przejrzano wszystkie strony (`pages_viewed` co najmniej `pages`; bywa więcej, bo ktoś wraca do stron), 1 miejsce — i `avg_pages`, średnią przejrzanych stron obciętą do liczby stron (1 miejsce). Sortuj po liczbie stron.',
      hints: ['`COUNT(*) FILTER (WHERE v.pages_viewed >= l.pages)`', '`LEAST(v.pages_viewed, l.pages)` obcina powroty do stron.'],
      solution: DONE,
      ordered: true,
      wrongSolutions: [DONE.replace('v.pages_viewed >= l.pages', 'v.pages_viewed = l.pages'), DONE.replace('ROUND(100.0 * COUNT(*) FILTER', 'ROUND(100 * COUNT(*) FILTER')],
      insight: {
        id: 'p18.6.1.insight',
        kind: 'choice',
        prompt: 'Dokończonych jest 28–32% otwarć niezależnie od długości, a średnio przeglądane są ok. 2/3 stron (7,7 z 12, 15,2 z 24). Co z tego wynika?',
        options: [
          { text: 'Długość nie odstrasza: ludzie przeglądają podobną część każdej gazetki. Ważniejsze jest, co stoi na pierwszych stronach.', correct: true, why: 'Odsetek przejrzanych stron jest stały, więc kolejność ofert ma większe znaczenie niż liczba stron.' },
          { text: 'Trzeba skrócić gazetki do 12 stron.', why: 'Krótsze nie są czytane do końca częściej.' },
          { text: 'Gazetki 16-stronicowe są najlepsze.', why: 'Różnica 31,6% wobec 29,7% to szum.' },
        ],
        explanation: 'Metryka „dokończenia” ma sens dopiero razem z głębokością: jak daleko dochodzą ci, którzy nie kończą.',
      },
    },
    {
      id: 'p18.6.2',
      title: 'Funkcje aplikacji w czerwcu',
      difficulty: 1,
      story: 'Banan: „Zrób jeden log zdarzeń z gry, gazetki, wyszukiwarki i kuponów i powiedz, czego ludzie używają.”',
      task: 'Połącz zdarzenia z czerwca 2026 z czterech tabel: `shake_plays` (`gra`), `leaflet_views` (`gazetka`), `search_events` (`wyszukiwarka`), `coupon_activations` (`kupon`). Dla każdej funkcji (`feature`) zwróć `events`, `users` (różne osoby) i `events_per_user` (1 miejsce). Sortuj malejąco po `users`, przy remisie po nazwie funkcji.',
      hints: ['CTE z czterema SELECT-ami połączonymi `UNION ALL`.', 'Etykieta funkcji jako stały tekst w pierwszej kolumnie.'],
      solution: FEATURES,
      ordered: true,
      wrongSolutions: [FEATURES.replaceAll('UNION ALL', 'UNION'), FEATURES.replace('ROUND(1.0 * COUNT(*)', 'ROUND(COUNT(*)')],
      insight: {
        id: 'p18.6.2.insight',
        kind: 'choice',
        prompt: 'Gazetka i wyszukiwarka: po 201 osób i ok. 3 zdarzenia na osobę. Gra: 141 osób, ale ok. 14 zdarzeń na osobę. Jak to opisać?',
        options: [
          { text: 'Gazetka i wyszukiwarka mają szeroki zasięg, a gra głęboki nawyk w mniejszej grupie. To dwa różne cele: dotarcie i powroty.', correct: true, why: 'Zasięg i częstość to dwie osie, nie jedna.' },
          { text: 'Gra jest najpopularniejsza, bo ma najwięcej zdarzeń.', why: 'Zdarzeń jest dużo, bo gra się codziennie, a osób jest mniej.' },
          { text: 'Kupony trzeba wyłączyć, bo używa ich najmniej osób.', why: 'Kupon to funkcja blisko zakupu, mała liczba nie znaczy mała wartość.' },
        ],
        explanation: 'Przy porównaniu funkcji zawsze podawaj dwie liczby: ile osób i jak często.',
      },
    },
    {
      id: 'p18.6.3',
      title: 'Ulubiona kategoria',
      difficulty: 2,
      story: 'Banan: „Jak „ulubiony artysta” słuchacza. Dla każdego klienta znajdź kategorię, którą najczęściej klika w gazetce, i pokaż, które kategorie są najczęściej ulubione.”',
      task: 'Weź kliknięcia ofert w gazetce od 1 kwietnia 2026. Dla każdego klienta znajdź kategorię produktu (`categories.name`) z największą liczbą kliknięć. Przy remisie wygrywa nazwa wcześniejsza alfabetycznie. Zwróć 5 kategorii z największą liczbą klientów (`category`, `users`), przy remisie po nazwie.',
      hints: ['Klient jest w `leaflet_views`, kliknięcie łączy się z otwarciem po `view_id`.', '`ROW_NUMBER() OVER (PARTITION BY customer_id ORDER BY clicks DESC, category)`'],
      solution: FAVOURITE,
      ordered: true,
      wrongSolutions: [
        FAVOURITE.replace('ROW_NUMBER() OVER (PARTITION BY customer_id ORDER BY clicks DESC, category)', 'RANK() OVER (PARTITION BY customer_id ORDER BY clicks DESC)'),
        FAVOURITE.replace("  WHERE lc.clicked_at >= '2026-04-01'\n", ''),
      ],
    },
    {
      id: 'p18.6.4',
      title: 'Pierwsza funkcja po instalacji',
      difficulty: 2,
      story: 'Malinki: „Od czego nowi użytkownicy zaczynają? To pomoże ułożyć ekran powitalny.”',
      task: 'Dla użytkowników z instalacją od 1 kwietnia 2026 znajdź pierwsze zdarzenie spośród: gra, gazetka, wyszukiwarka, kupon (te same tabele co w zadaniu o funkcjach). Przy identycznym czasie wygrywa nazwa funkcji wcześniejsza alfabetycznie. Użytkownicy bez żadnego zdarzenia odpadają. Zwróć `first_feature` i `users`, malejąco po liczbie, przy remisie po nazwie.',
      hints: ['Log zdarzeń z `UNION ALL` z kolumną czasu `at`.', '`ROW_NUMBER() OVER (PARTITION BY customer_id ORDER BY at, feature)` i `rn = 1`.'],
      solution: FIRST,
      ordered: true,
      wrongSolutions: [FIRST.replace('ORDER BY e.at, e.feature', 'ORDER BY e.at DESC, e.feature'), FIRST.replace("  WHERE u.installed_at >= '2026-04-01'\n", '')],
      insight: {
        id: 'p18.6.4.insight',
        kind: 'choice',
        prompt: 'Nowi zaczynają od gazetki (25) i wyszukiwarki (24), a od gry tylko 9. Jaki wniosek dla ekranu powitalnego?',
        options: [
          { text: 'Ludzie przychodzą z konkretną potrzebą zakupową. Gazetka i wyszukiwarka powinny być od razu pod ręką, a grę można pokazać jako drugi krok — i sprawdzić to testem.', correct: true, why: 'Pierwsza akcja pokazuje, po co ktoś zainstalował aplikację.' },
          { text: 'Grę trzeba usunąć.', why: 'Gra buduje nawyk u tych, którzy już zostali.' },
          { text: 'Ekran powitalny nie ma znaczenia.', why: 'Pierwsza akcja silnie wiąże się z tym, czy ktoś wróci.' },
        ],
        explanation: 'Zachowanie na starcie mówi o motywacji, ale zmianę ekranu i tak sprawdza się testem.',
      },
    },
    {
      id: 'p18.6.5',
      title: 'Gracze w oknie 7 dni',
      difficulty: 2,
      story: 'Banan: „Dzienna liczba graczy skacze. Pokaż mi dla każdego dnia czerwca, ilu różnych ludzi grało w ostatnich 7 dniach.”',
      task: 'Dla każdego dnia od 1 do 30 czerwca 2026 zwróć `day` i `players_7d` — liczbę różnych klientów, którzy grali w dniach od `day - 6` do `day` włącznie. Sortuj po dniu.',
      hints: ['Kalendarz: `generate_series(DATE \'2026-06-01\', DATE \'2026-06-30\', INTERVAL \'1 day\')::date`.', '`LEFT JOIN … ON p.d BETWEEN days.day - 6 AND days.day` i `COUNT(DISTINCT p.customer_id)`.'],
      solution: ROLLING,
      ordered: true,
      wrongSolutions: [ROLLING.replace('BETWEEN days.day - 6 AND days.day', 'BETWEEN days.day - 7 AND days.day'), ROLLING.replace('COUNT(DISTINCT p.customer_id) AS players_7d', 'COUNT(p.customer_id) AS players_7d')],
    },
    {
      id: 'p18.6.6',
      title: 'Lista przebojów kategorii',
      difficulty: 3,
      story: 'Banan: „Jak cotygodniowa lista przebojów, tylko miesięczna: top 8 kategorii w gazetce w czerwcu i o ile miejsc awansowały od maja.”',
      task: 'Policz kliknięcia ofert w gazetce według miesiąca i kategorii dla maja i czerwca 2026. Nadaj miejsce w miesiącu funkcją `RANK()` (remisy dzielą miejsce). Dla czerwca zwróć kategorie z miejscem do 8: `category`, `clicks`, `rnk`, `prev_rnk` (miejsce w maju) i `change` (`prev_rnk - rnk`, dodatnie = awans). Sortuj po miejscu, potem po nazwie.',
      hints: ['Najpierw ranking w miesiącu, potem `LAG(rnk) OVER (PARTITION BY category ORDER BY month)`.', 'Filtr na czerwiec dopiero w ostatnim SELECT, inaczej `LAG` nie zobaczy maja.'],
      solution: CHART,
      ordered: true,
      wrongSolutions: [
        CHART.replace('RANK() OVER (PARTITION BY month ORDER BY clicks DESC)', 'DENSE_RANK() OVER (PARTITION BY month ORDER BY clicks DESC)'),
        CHART.replace("  WHERE lc.clicked_at >= '2026-05-01' AND lc.clicked_at < '2026-07-01'", "  WHERE lc.clicked_at >= '2026-06-01' AND lc.clicked_at < '2026-07-01'"),
      ],
    },
    {
      id: 'p18.6.7',
      title: 'Serie, które trwają',
      difficulty: 3,
      story: 'Zespół gry chce wysłać gratulacje osobom, które grają codziennie i nadal nie przerwały serii.',
      task: 'Znajdź serie kolejnych dni z grą, które trwają na koniec danych (ostatni dzień serii to 30 czerwca 2026) i mają co najmniej 7 dni. Zwróć `customer_id`, `start_day` i `streak` (liczba dni). Sortuj malejąco po `streak`, potem po `customer_id`.',
      hints: ['Dni gry bez duplikatów, potem `day - ROW_NUMBER()` jako identyfikator wyspy.', 'Seria trwa, gdy `MAX(day) = DATE \'2026-06-30\'`.'],
      solution: CURRENT,
      ordered: true,
      wrongSolutions: [
        CURRENT.replace("  SELECT DISTINCT customer_id, played_at::date AS day\n  FROM shake_plays", '  SELECT customer_id, played_at::date AS day\n  FROM shake_plays'),
        CURRENT.replace("WHERE end_day = DATE '2026-06-30' AND streak >= 7", 'WHERE streak >= 7'),
      ],
    },
    {
      id: 'p18.6.8',
      title: 'Kto wraca co tydzień',
      difficulty: 3,
      story: 'Banan: „Krzywa retencji tygodniowej, jak dla nowych słuchaczy. Weź graczy z pierwszych dwóch tygodni gry.”',
      task: 'Weź graczy, których pierwsza gra przypada na 1–14 kwietnia 2026. Tydzień gry = (dzień gry − dzień pierwszej gry) / 7, liczony w całych tygodniach (tydzień 0 to pierwsze 7 dni). Dla tygodni 0–8 zwróć `week`, `players` (różne osoby grające w tym tygodniu) i `pct_of_week0` — procent liczby z tygodnia 0 (1 miejsce). Sortuj po tygodniu.',
      hints: ['Różnica dat (`date - date`) to liczba dni, a dzielenie liczb całkowitych przez 7 daje tydzień.', '`DISTINCT customer_id, week`, potem `FIRST_VALUE(COUNT(*)) OVER (ORDER BY week)` jako mianownik.'],
      solution: WEEKLY,
      ordered: true,
      wrongSolutions: [
        WEEKLY.replace('  SELECT DISTINCT p.customer_id, (p.played_at::date - f.first_day) / 7 AS week', '  SELECT p.customer_id, (p.played_at::date - f.first_day) / 7 AS week'),
        WEEKLY.replace("  WHERE f.first_day < '2026-04-15'", "  WHERE p.played_at < '2026-04-15'"),
      ],
      insight: {
        id: 'p18.6.8.insight',
        kind: 'choice',
        prompt: 'Krzywa spada do ok. 82% w tygodniu 2 i dalej trzyma się 79–93%. Co to znaczy?',
        options: [
          { text: 'Krzywa się wypłaszcza: po pierwszych tygodniach zostaje stała grupa z nawykiem. To dobry znak dla funkcji.', correct: true, why: 'Płaski ogon krzywej retencji oznacza trwały nawyk.' },
          { text: 'Gra traci graczy, bo spadek z 100%.', why: 'Spadek na początku jest naturalny, liczy się, czy krzywa się stabilizuje.' },
          { text: 'W tygodniu 8 coś się zepsuło, bo jest wzrost.', why: 'Wahania kilku osób w małej kohorcie są normalne.' },
        ],
        explanation: 'Na rozmowie mów o kształcie krzywej: czy spada do zera, czy wypłaszcza się na jakimś poziomie.',
      },
    },
  ],
};
