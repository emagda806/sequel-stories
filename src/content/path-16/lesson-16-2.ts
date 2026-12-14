import type { Lesson } from '../types';

const HOURS = `SELECT EXTRACT(HOUR FROM started_at)::int AS hour,
       COUNT(*) AS sessions,
       ROUND(100.0 * COUNT(*) / SUM(COUNT(*)) OVER (), 1) AS share_pct
FROM app_sessions
WHERE started_at >= '2026-06-01'
  AND started_at < '2026-07-01'
GROUP BY 1
ORDER BY hour;`;

const VISITS = `WITH e AS (
  SELECT customer_id,
         searched_at,
         LAG(searched_at) OVER (PARTITION BY customer_id ORDER BY searched_at) AS prev_at
  FROM search_events
),
f AS (
  SELECT searched_at,
         CASE WHEN prev_at IS NULL OR searched_at - prev_at > INTERVAL '30 minutes' THEN 1 ELSE 0 END AS new_visit
  FROM e
)
SELECT DATE_TRUNC('month', searched_at)::date AS month,
       COUNT(*) AS searches,
       SUM(new_visit) AS visits,
       ROUND(1.0 * COUNT(*) / SUM(new_visit), 2) AS searches_per_visit
FROM f
WHERE searched_at >= '2026-01-01'
GROUP BY 1
ORDER BY month;`;

const STREAKS = `WITH d AS (
  SELECT DISTINCT customer_id,
         started_at::date AS day
  FROM app_sessions
  WHERE started_at >= '2026-04-01'
    AND started_at < '2026-07-01'
),
g AS (
  SELECT customer_id,
         day,
         day - ROW_NUMBER() OVER (PARTITION BY customer_id ORDER BY day)::int AS grp
  FROM d
),
streaks AS (
  SELECT customer_id,
         grp,
         COUNT(*) AS days
  FROM g
  GROUP BY customer_id, grp
),
best AS (
  SELECT customer_id,
         MAX(days) AS longest
  FROM streaks
  GROUP BY customer_id
)
SELECT u.platform,
       COUNT(*) AS users,
       ROUND(AVG(b.longest), 1) AS avg_longest,
       COUNT(*) FILTER (WHERE b.longest >= 7) AS week_streakers
FROM best AS b
JOIN app_users AS u ON u.customer_id = b.customer_id
GROUP BY u.platform
ORDER BY u.platform;`;

export const lesson162: Lesson = {
  id: '16.2',
  title: 'Sesje i serie',
  summary: 'Pora dnia, dzielenie zdarzeń na wizyty po 30 minutach przerwy i serie dni z rzędu (wyspy i luki).',
  sprite: 'flag',
  card: {
    intro:
      'Zdarzenia z aplikacji to długa lista znaczników czasu. Dwa pytania pojawiają się na rozmowach bardzo często.\n\n**Gdzie kończy się jedna wizyta, a zaczyna następna?** Umowna reguła: nowa wizyta zaczyna się po **30 minutach** bez aktywności. Robi się to przez `LAG` (czas poprzedniego zdarzenia) i sumę narastającą znaczników „nowa wizyta”.\n\n**Ile dni z rzędu klient był aktywny?** To zadanie „wyspy i luki”. Kolejne dni pomniejszone o ich numer porządkowy dają tę samą datę, dopóki seria trwa.',
    blocks: [
      { kind: 'syntax', code: "-- 1. czas poprzedniego zdarzenia tej samej osoby\nLAG(ts) OVER (PARTITION BY customer_id ORDER BY ts) AS prev_ts\n\n-- 2. znacznik nowej wizyty\nCASE WHEN prev_ts IS NULL OR ts - prev_ts > INTERVAL '30 minutes' THEN 1 ELSE 0 END AS new_visit\n\n-- 3. numer wizyty = suma narastająca znaczników\nSUM(new_visit) OVER (PARTITION BY customer_id ORDER BY ts) AS visit_no" },
      {
        kind: 'table',
        headers: ['day', 'ROW_NUMBER', 'day − ROW_NUMBER', 'seria'],
        rows: [
          ['2026-05-04', '1', '2026-05-03', 'A'],
          ['2026-05-05', '2', '2026-05-03', 'A'],
          ['2026-05-06', '3', '2026-05-03', 'A'],
          ['2026-05-09', '4', '2026-05-05', 'B'],
          ['2026-05-10', '5', '2026-05-05', 'B'],
        ],
      },
      { kind: 'syntax', code: "-- wyspy i luki: jedna osoba, jeden wiersz na dzień\nWITH d AS (SELECT DISTINCT customer_id, ts::date AS day FROM ...)\nSELECT customer_id,\n       day - ROW_NUMBER() OVER (PARTITION BY customer_id ORDER BY day)::int AS grp\nFROM d;\n-- potem GROUP BY customer_id, grp: COUNT(*) = długość serii, MIN/MAX = początek i koniec" },
      {
        kind: 'example',
        title: 'Wizyty jednej klientki w wyszukiwarce',
        sql: "SELECT searched_at,\n       query,\n       searched_at - LAG(searched_at) OVER (ORDER BY searched_at) AS gap\nFROM search_events\nWHERE customer_id = 86\nORDER BY searched_at\nLIMIT 8;",
        note: 'Przerwy kilkusekundowe to ta sama wizyta (poprawki wpisu), przerwy wielodniowe to nowa.',
      },
      {
        kind: 'why',
        title: 'Dlaczego `SELECT DISTINCT` przed numerowaniem dni',
        text: 'Gdy klient ma dwie sesje jednego dnia, ten dzień dostanie dwa numery. Od tego miejsca `day − ROW_NUMBER` przesuwa się o jeden i seria rozpada się na dwie.',
      },
      {
        kind: 'pitfall',
        text: '`LAG` bez `PARTITION BY customer_id` porównuje zdarzenie z poprzednim zdarzeniem **kogokolwiek**. Wizyty różnych osób zleją się w jedną.',
      },
      {
        kind: 'pitfall',
        text: 'Pierwsze zdarzenie osoby ma `prev_ts = NULL`, a porównanie z NULL daje NULL, nie prawdę. Bez `prev_ts IS NULL OR …` pierwsza wizyta każdej osoby nie zostanie policzona.',
      },
    ],
  },
  quiz: [
    {
      id: 'q16.2.1',
      kind: 'gap',
      prompt: 'Uzupełnij znacznik nowej wizyty: przerwa dłuższa niż 30 minut albo pierwsze zdarzenie osoby.',
      template: "CASE WHEN prev_at {{0}} OR searched_at - prev_at {{1}} INTERVAL '30 minutes'\n     THEN 1 ELSE 0 END AS new_visit",
      gaps: [
        { options: ['IS NULL', '= NULL', 'IS NOT NULL'], answer: 'IS NULL', why: { '= NULL': 'Porównanie z NULL przez `=` zawsze daje NULL.', 'IS NOT NULL': 'Pierwsze zdarzenie ma właśnie pusty `prev_at`.' } },
        { options: ['>', '<', '='], answer: '>', why: { '<': 'Krótka przerwa to dalszy ciąg tej samej wizyty.', '=': 'Przerwa równa dokładnie 30 minut zdarza się rzadko; reguła mówi o dłuższej przerwie.' } },
      ],
      explanation: 'Znacznik 1 oznacza początek wizyty. Suma znaczników to liczba wizyt, a suma narastająca to numer wizyty.',
    },
    {
      id: 'q16.2.2',
      kind: 'order',
      prompt: 'Ułóż kroki dzielenia zdarzeń na wizyty.',
      items: [
        'Dla każdego zdarzenia pobierz czas poprzedniego zdarzenia tej samej osoby (LAG z PARTITION BY).',
        'Oznacz 1 zdarzenia, które zaczynają wizytę (brak poprzedniego albo przerwa > 30 min).',
        'Policz sumę narastającą znaczników — to numer wizyty.',
        'Grupuj po osobie i numerze wizyty: początek, koniec, liczba zdarzeń.',
      ],
      explanation: 'Funkcji okna nie można zagnieżdżać, więc każdy krok to osobne CTE.',
    },
    {
      id: 'q16.2.3',
      kind: 'choice',
      prompt: 'Klientka była aktywna 4, 5, 6, 9 i 10 maja. Ile ma serii i jak długich?',
      options: [
        { text: 'Dwie: 3 dni (4–6 maja) i 2 dni (9–10 maja).', correct: true, why: '7 i 8 maja to luka.' },
        { text: 'Jedną serię 5 dni.', why: 'Seria wymaga dni bez przerwy.' },
        { text: 'Jedną serię 7 dni (4–10 maja).', why: 'To rozpiętość od pierwszego do ostatniego dnia, nie seria.' },
      ],
      explanation: '`day − ROW_NUMBER` daje 3 maja dla pierwszej serii i 5 maja dla drugiej, więc powstają dwie grupy.',
    },
    {
      id: 'q16.2.4',
      kind: 'bug',
      prompt: 'Serie wychodzą krótsze, niż powinny: klient aktywny 10 dni z rzędu ma serie 4 i 6 dni. Który fragment jest błędny?',
      fragments: [
        'WITH d AS (\n  SELECT customer_id, started_at::date AS day\n  FROM app_sessions\n)\n',
        'SELECT customer_id,\n       day - ROW_NUMBER() OVER (PARTITION BY customer_id ORDER BY day)::int AS grp\nFROM d;',
      ],
      bugIndex: 0,
      fixedSql: 'WITH d AS (\n  SELECT DISTINCT customer_id, started_at::date AS day\n  FROM app_sessions\n)',
      fragmentWhy: { 1: 'Odejmowanie numeru od dnia jest poprawne — pod warunkiem, że każdy dzień występuje raz.' },
      explanation: 'Dzień z dwiema sesjami dostaje dwa numery, a różnica przesuwa się o jeden. Trzeba najpierw zostawić jeden wiersz na dzień.',
    },
    {
      id: 'q16.2.5',
      kind: 'choice',
      prompt: 'W wersji przez przeglądarkę średnia najdłuższa seria to 1,2 dnia, a w aplikacjach na telefon 5,5–5,9 dnia. Co jest najbardziej prawdopodobnym wyjaśnieniem?',
      options: [
        { text: 'Gry „Potrząśnij truskawką” nie da się uruchomić w przeglądarce, a to ona daje powód do codziennego otwierania.', correct: true, why: 'Różnica wynika z tego, co jest dostępne na platformie, a nie z ludzi.' },
        { text: 'Użytkownicy przeglądarki są mniej lojalni.', why: 'To opis wyniku, a nie jego przyczyna.' },
        { text: 'Błąd w liczeniu serii dla przeglądarki.', why: 'Zapytanie jest to samo dla wszystkich platform.' },
      ],
      explanation: 'Zanim przypiszesz różnicę ludziom, sprawdź, czy platformy dają im te same możliwości.',
    },
    {
      id: 'q16.2.6',
      kind: 'choice',
      prompt: 'Dlaczego nie można napisać `SUM(CASE WHEN … LAG(ts) OVER (…) … END) OVER (…)` w jednym kroku?',
      options: [
        { text: 'Funkcji okna nie można zagnieżdżać w innej funkcji okna. Znacznik trzeba policzyć w CTE, a sumę w następnym kroku.', correct: true, why: 'To ograniczenie SQL, nie tylko PostgreSQL.' },
        { text: 'Bo SUM nie działa na wynikach CASE.', why: 'Działa: CASE zwraca liczby 0 i 1.' },
        { text: 'Bo LAG działa tylko w klauzuli WHERE.', why: 'Funkcji okna w ogóle nie można używać w WHERE.' },
      ],
      explanation: 'Typowy schemat zadań z oknami to „CTE na każdą warstwę okna”. Dzięki temu łatwo też sprawdzić każdy krok osobno.',
    },
  ],
  problems: [
    {
      id: 'p16.2.1',
      title: 'Kiedy klienci otwierają aplikację',
      difficulty: 1,
      story: 'Zespół aplikacji planuje, o której wysyłać powiadomienia o nowej gazetce. Chce zobaczyć, o jakich godzinach ludzie zaglądają do aplikacji.',
      task: 'Dla sesji z czerwca 2026 zwróć `hour` (godzina rozpoczęcia jako liczba całkowita 0–23), `sessions` i `share_pct` (udział w sesjach z czerwca, 1 miejsce). Sortuj po `hour`.',
      hints: ['`EXTRACT(HOUR FROM started_at)::int` daje godzinę.', 'Mianownik udziału: `SUM(COUNT(*)) OVER ()`.'],
      solution: HOURS,
      ordered: true,
      wrongSolutions: [
        HOURS.replace("WHERE started_at >= '2026-06-01'\n  AND started_at < '2026-07-01'\n", ''),
        HOURS.replace('COUNT(*) AS sessions', 'COUNT(DISTINCT customer_id) AS sessions'),
      ],
      insight: {
        id: 'p16.2.1.insight',
        kind: 'choice',
        prompt: 'Szczyt to 19–21 (razem ok. 30% sesji), drugi, mniejszy szczyt to 7–8 rano. O której wysłać powiadomienie o gazetce, która zaczyna obowiązywać w czwartek?',
        options: [
          { text: 'W środę wieczorem albo w czwartek rano, tuż przed szczytem, i sprawdzić obie wersje w teście.', correct: true, why: 'Powiadomienie ma trafić tuż przed chwilą, gdy ludzie i tak otwierają aplikację. Wybór między dwiema porami najlepiej rozstrzygnąć testem.' },
          { text: 'O 3 w nocy, bo wtedy nikt nie korzysta i powiadomienie się wyróżni.', why: 'Nikt go nie zobaczy, a obudzony klient wyłączy powiadomienia.' },
          { text: 'O 20, bo wtedy jest najwięcej sesji.', why: 'Bliskie dobrej odpowiedzi, ale wtedy klient już jest w aplikacji. Lepiej, żeby powiadomienie było powodem otwarcia.' },
        ],
        explanation: 'Rozkład w czasie pokazuje, kiedy ludzie są aktywni. Nie mówi, co zadziała najlepiej. To rozstrzyga test.',
      },
    },
    {
      id: 'p16.2.2',
      title: 'Wizyty w wyszukiwarce',
      difficulty: 2,
      story: 'Zespół wyszukiwarki chce wiedzieć, ile razy klient wpisuje coś podczas jednej wizyty. Wizytą nazywa ciąg wyszukań tej samej osoby bez przerwy dłuższej niż 30 minut.',
      task: 'Podziel wszystkie wyszukania z `search_events` na wizyty: nowa wizyta zaczyna się przy pierwszym wyszukaniu osoby albo po przerwie dłuższej niż 30 minut. Dla miesięcy 2026 zwróć `month` (typ date), `searches`, `visits` (liczba wyszukań, które zaczynają wizytę) i `searches_per_visit` (2 miejsca). Sortuj po `month`.',
      hints: [
        'Znacznik nowej wizyty licz na **wszystkich** danych (z poprzednim wyszukaniem z 2025), a rok filtruj dopiero na końcu.',
        '`LAG(searched_at) OVER (PARTITION BY customer_id ORDER BY searched_at)`.',
        'Liczba wizyt to `SUM(new_visit)`.',
      ],
      solution: VISITS,
      ordered: true,
      wrongSolutions: [
        VISITS.replace('OVER (PARTITION BY customer_id ORDER BY searched_at)', 'OVER (ORDER BY searched_at)'),
        VISITS.replace('prev_at IS NULL OR ', ''),
        VISITS.replace("INTERVAL '30 minutes'", "INTERVAL '1 minute'"),
      ],
      insight: {
        id: 'p16.2.2.insight',
        kind: 'choice',
        prompt: 'Wizyt wyliczonych z 30 minut przerwy jest prawie tyle, ile sesji aplikacji z wyszukaniem (465 i 467 w czerwcu). Średnio 1,6 wyszukania na wizytę. Co z tego wynika?',
        options: [
          { text: 'Reguła 30 minut dobrze odtwarza sesje aplikacji. Ponad 40% wizyt ma więcej niż jedno wyszukanie. Często to poprawka po literówce albo pustym wyniku.', correct: true, why: 'Porównanie z niezależnym źródłem sprawdza regułę. Druga część to trop do lekcji 16.5.' },
          { text: 'Klienci wyszukują średnio 1,6 produktu na zakupy.', why: 'Wizyta w wyszukiwarce to nie zakupy, a drugie wyszukanie bywa poprawką tego samego.' },
          { text: '30 minut to za długo — trzeba skrócić do 5 minut.', why: 'Wynik zgadza się z sesjami aplikacji, więc nie ma powodu zmieniać progu.' },
        ],
        explanation: 'Próg 30 minut to umowa. Warto go sprawdzić na danych: porównać z innym źródłem albo z rozkładem przerw.',
      },
    },
    {
      id: 'p16.2.3',
      title: 'Najdłuższe serie',
      difficulty: 3,
      story: 'Zespół aplikacji chce nagradzać serie: klient, który otwiera aplikację dzień po dniu, dostanie odznakę. Najpierw trzeba sprawdzić, jak długie serie ludzie robią dziś.',
      task: 'Dla II kwartału 2026 (kwiecień–czerwiec) znajdź dla każdego aktywnego użytkownika jego **najdłuższą** serię dni z rzędu z co najmniej jedną sesją. Dla każdej platformy zwróć `platform`, `users` (aktywni w kwartale), `avg_longest` (średnia najdłuższa seria w dniach, 1 miejsce) i `week_streakers` (ile osób ma serię co najmniej 7 dni). Sortuj po `platform`.',
      hints: [
        'Najpierw `SELECT DISTINCT customer_id, started_at::date AS day`.',
        '`day - ROW_NUMBER() OVER (PARTITION BY customer_id ORDER BY day)::int` jest stałe w ramach serii.',
        'Serie: `GROUP BY customer_id, grp`. Najdłuższa: `MAX(days)` po kliencie.',
      ],
      solution: STREAKS,
      ordered: true,
      wrongSolutions: [
        STREAKS.replace('SELECT DISTINCT customer_id,\n         started_at::date AS day', 'SELECT customer_id,\n         started_at::date AS day'),
        STREAKS.replace('MAX(days) AS longest', 'SUM(days) AS longest'),
        STREAKS.replace('MAX(days) AS longest', 'COUNT(*) AS longest'),
      ],
      insight: {
        id: 'p16.2.3.insight',
        kind: 'choice',
        prompt: 'Android: średnio 5,5 dnia, 59 osób z serią tygodniową. iOS: 5,9 dnia, 55 osób. Przeglądarka: 1,2 dnia, nikt. Co zaproponujesz zespołowi?',
        options: [
          { text: 'Odznakę za 7 dni z rzędu ma szansę zdobyć około 40% użytkowników telefonów, więc próg jest osiągalny. Użytkownicy przeglądarki potrzebują innego powodu do powrotu, bo nie mają gry.', correct: true, why: 'Sprawdzasz, czy cel jest realny, i zauważasz grupę, dla której nagroda nie zadziała.' },
          { text: 'Ustawić odznakę za 30 dni, żeby była prestiżowa.', why: 'W kwartale najdłuższa seria to 20 dni, więc nikt by jej nie zdobył.' },
          { text: 'Wyłączyć wersję przez przeglądarkę.', why: 'To 7% użytkowników. Sam wynik serii nie uzasadnia takiej decyzji.' },
        ],
        explanation: 'Rozkład serii pokazuje, jaki cel jest osiągalny. Próg nagrody ustawia się na podstawie danych, a nie zgaduje.',
      },
    },
  ],
};
