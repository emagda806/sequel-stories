import type { Lesson } from '../types';

const PREMIERE = `SELECT v.opened_at::date - l.valid_from AS day_offset,
       COUNT(*) AS views,
       ROUND(100.0 * COUNT(*) / SUM(COUNT(*)) OVER (), 1) AS share_pct
FROM leaflet_views AS v
JOIN leaflets AS l USING (leaflet_id)
GROUP BY 1
ORDER BY 1;`;

const TOP_Q2 = `SELECT l.leaflet_id, l.title,
       COUNT(DISTINCT v.customer_id) AS readers,
       COUNT(*) AS views
FROM leaflets AS l
JOIN leaflet_views AS v USING (leaflet_id)
WHERE l.valid_from >= '2026-04-01' AND l.valid_from < '2026-07-01'
GROUP BY l.leaflet_id, l.title
ORDER BY readers DESC, l.leaflet_id
LIMIT 5;`;

const WITH_LEAFLET = `WITH s AS (
  SELECT s.customer_id, s.started_at,
         MAX(s.duration_sec) AS duration_sec,
         BOOL_OR(EXISTS (SELECT 1 FROM leaflet_views AS v WHERE v.session_id = s.session_id)) AS with_leaflet
  FROM app_sessions AS s
  WHERE s.started_at >= '2026-04-01' AND s.started_at < '2026-07-01'
  GROUP BY s.customer_id, s.started_at
)
SELECT CASE WHEN with_leaflet THEN 'z gazetką' ELSE 'bez gazetki' END AS segment,
       COUNT(*) AS sessions,
       ROUND(AVG(duration_sec) / 60.0, 1) AS avg_min,
       percentile_cont(0.5) WITHIN GROUP (ORDER BY duration_sec) AS median_sec
FROM s
GROUP BY 1
ORDER BY 1;`;

const MEDIAN = `WITH s AS (
  SELECT DISTINCT customer_id, started_at, duration_sec
  FROM app_sessions
  WHERE started_at >= '2026-04-01' AND started_at < '2026-07-01'
)
SELECT u.platform,
       DATE_TRUNC('month', s.started_at)::date AS month,
       COUNT(*) AS sessions,
       percentile_cont(0.5) WITHIN GROUP (ORDER BY s.duration_sec) AS median_sec
FROM s
JOIN app_users AS u USING (customer_id)
GROUP BY u.platform, DATE_TRUNC('month', s.started_at)::date
ORDER BY u.platform, month;`;

const NEW_READERS = `WITH f AS (
  SELECT customer_id, leaflet_id,
         ROW_NUMBER() OVER (PARTITION BY customer_id ORDER BY opened_at, view_id) AS rn
  FROM leaflet_views
)
SELECT l.leaflet_id, l.title, l.valid_from,
       COUNT(*) AS new_readers
FROM f
JOIN leaflets AS l USING (leaflet_id)
WHERE f.rn = 1 AND l.valid_from >= '2026-01-01'
GROUP BY l.leaflet_id, l.title, l.valid_from
ORDER BY new_readers DESC, l.leaflet_id
LIMIT 5;`;

const NEXT = `WITH r AS (
  SELECT DISTINCT customer_id, leaflet_id
  FROM leaflet_views
),
l AS (
  SELECT leaflet_id, title, valid_from,
         LEAD(leaflet_id) OVER (ORDER BY valid_from) AS next_id
  FROM leaflets
)
SELECT l.leaflet_id, l.title,
       COUNT(*) AS readers,
       COUNT(*) FILTER (WHERE EXISTS (
         SELECT 1 FROM r AS r2
         WHERE r2.customer_id = r.customer_id AND r2.leaflet_id = l.next_id)) AS read_next,
       ROUND(100.0 * COUNT(*) FILTER (WHERE EXISTS (
         SELECT 1 FROM r AS r2
         WHERE r2.customer_id = r.customer_id AND r2.leaflet_id = l.next_id)) / COUNT(*), 1) AS next_pct
FROM l
JOIN r USING (leaflet_id)
WHERE l.valid_from >= '2026-05-01' AND l.valid_from <= '2026-06-18'
GROUP BY l.leaflet_id, l.title
ORDER BY l.leaflet_id;`;

const GAPS = `WITH d AS (
  SELECT DISTINCT s.customer_id, u.platform, s.started_at::date AS day
  FROM app_sessions AS s
  JOIN app_users AS u USING (customer_id)
  WHERE s.started_at >= '2026-04-01' AND s.started_at < '2026-07-01'
),
g AS (
  SELECT platform,
         day - LAG(day) OVER (PARTITION BY customer_id ORDER BY day) AS gap
  FROM d
)
SELECT platform,
       COUNT(*) AS gaps,
       percentile_cont(0.5) WITHIN GROUP (ORDER BY gap) AS median_gap,
       ROUND(AVG(gap), 1) AS avg_gap
FROM g
WHERE gap IS NOT NULL
GROUP BY platform
ORDER BY platform;`;

const RUNS = `WITH l AS (
  SELECT leaflet_id, ROW_NUMBER() OVER (ORDER BY valid_from) AS seq
  FROM leaflets
),
r AS (
  SELECT DISTINCT v.customer_id, l.seq
  FROM leaflet_views AS v
  JOIN l USING (leaflet_id)
),
g AS (
  SELECT customer_id, seq,
         seq - ROW_NUMBER() OVER (PARTITION BY customer_id ORDER BY seq) AS grp
  FROM r
),
s AS (
  SELECT customer_id, COUNT(*) AS run
  FROM g
  GROUP BY customer_id, grp
),
b AS (
  SELECT customer_id, MAX(run) AS longest
  FROM s
  GROUP BY customer_id
)
SELECT longest, COUNT(*) AS users
FROM b
GROUP BY longest
ORDER BY longest;`;

export const lesson187: Lesson = {
  id: '18.7',
  title: 'Runda w stylu Netflix',
  summary: 'Test online na czas: 8 zadań w 90 minut. Gazetki jak tytuły w serwisie: premiera, zasięg, nowi czytelnicy, czytanie kolejnego wydania, mediana i przerwy między wizytami, najdłuższa seria.',
  sprite: 'scroll',
  timeLimitMin: 90,
  card: {
    intro:
      'Banan: „W serwisach z filmami zaczyna się od testu online: kilka łatwych i średnich zadań i jedno, dwa trudne, na czas. Tytuły to u nas gazetki, a oglądanie to przeglądanie stron. Licznik startuje, gdy otworzysz zadania.”',
    blocks: [
      {
        kind: 'text',
        text: 'Gazetka wychodzi w **czwartek** (`valid_from`) i jest ważna tydzień, do środy (`valid_to`). Kolejne wydania ustawiasz po `valid_from`. Otwarcie gazetki (`leaflet_views`) należy do sesji (`session_id`), a w sesjach są zdublowane zdarzenia: ten sam klient i ten sam `started_at`.',
      },
      {
        kind: 'syntax',
        code: '-- mediana w PostgreSQL: agregat jak AVG, działa z GROUP BY\npercentile_cont(0.5) WITHIN GROUP (ORDER BY kolumna)\n\n-- to samo w BigQuery\nAPPROX_QUANTILES(kolumna, 2)[OFFSET(1)]\nPERCENTILE_CONT(kolumna, 0.5) OVER ()',
      },
      {
        kind: 'example',
        title: 'Kolejne wydanie gazetki',
        sql: 'SELECT leaflet_id, title, valid_from,\n       LEAD(leaflet_id) OVER (ORDER BY valid_from) AS next_id\nFROM leaflets\nORDER BY valid_from DESC\nLIMIT 5;',
        note: 'Ostatnie wydanie nie ma następnego (NULL), więc nie wliczaj go do „czytania kolejnego wydania”.',
      },
      {
        kind: 'why',
        title: 'Strategia na test online',
        text: 'Najpierw przeczytaj wszystkie zadania i zrób łatwe. Przy każdym od razu sprawdź liczbę wierszy i jedną liczbę „na oko”. Trudne zostaw na koniec, a jeśli czas się kończy, oddaj działający kawałek z komentarzem, czego brakuje.',
      },
      {
        kind: 'pitfall',
        text: 'Średnia czasu sesji ciągnie się za kilkoma bardzo długimi sesjami. Gdy rozkład jest skośny (a czas prawie zawsze jest), podawaj medianę albo obie liczby.',
      },
    ],
  },
  quiz: [
    {
      id: 'q18.7.1',
      kind: 'choice',
      prompt: 'Średni czas sesji to 2,5 minuty, a mediana 90 sekund. Co to mówi o rozkładzie?',
      options: [
        { text: 'Jest prawoskośny: kilka długich sesji podnosi średnią, a typowa sesja jest krótsza.', correct: true, why: 'Średnia powyżej mediany oznacza długi prawy ogon.' },
        { text: 'Jest symetryczny.', why: 'W rozkładzie symetrycznym średnia i mediana są blisko siebie.' },
        { text: 'Dane są błędne.', why: 'Taki rozkład czasu jest typowy.' },
      ],
      explanation: 'Na rozmowie powiedz, której miary używasz i dlaczego. Dla czasu zwykle mediana.',
    },
    {
      id: 'q18.7.2',
      kind: 'gap',
      prompt: 'Uzupełnij medianę czasu sesji według platformy.',
      template: 'SELECT platform, {{0}}(0.5) WITHIN GROUP (ORDER BY {{1}}) AS median_sec',
      gaps: [
        { options: ['percentile_cont', 'AVG', 'MEDIAN'], answer: 'percentile_cont', why: { AVG: 'AVG to średnia, a nie mediana.', MEDIAN: 'PostgreSQL nie ma funkcji MEDIAN.' } },
        { options: ['duration_sec', 'session_id'], answer: 'duration_sec', why: { session_id: 'Mediana identyfikatorów nie ma sensu.' } },
      ],
      explanation: '`percentile_cont` interpoluje między wartościami, `percentile_disc` zwraca istniejącą wartość.',
    },
    {
      id: 'q18.7.3',
      kind: 'choice',
      prompt: 'Dlaczego w zadaniu o nowych czytelnikach `ROW_NUMBER` ma sortowanie `ORDER BY opened_at, view_id`?',
      options: [
        { text: '`view_id` rozstrzyga remis, gdy dwa otwarcia mają ten sam czas. Wynik jest wtedy powtarzalny.', correct: true, why: 'Bez drugiego klucza pierwszy wiersz przy remisie jest przypadkowy.' },
        { text: 'Bo `opened_at` może być NULL.', why: 'Kolumna jest NOT NULL.' },
        { text: 'Bez powodu.', why: 'Powód jest: powtarzalność wyniku.' },
      ],
      explanation: 'Zawsze dodawaj unikalny klucz na końcu sortowania w `ROW_NUMBER`.',
    },
    {
      id: 'q18.7.4',
      kind: 'bug',
      prompt: 'Zapytanie dzieli sesje na „z gazetką” i „bez”. Sesji „bez” wychodzi za dużo, bo zdublowane zdarzenia liczą się dwa razy. Gdzie błąd?',
      fragments: [
        "SELECT CASE WHEN EXISTS (SELECT 1 FROM leaflet_views AS v WHERE v.session_id = s.session_id)\n            THEN 'z gazetką' ELSE 'bez gazetki' END AS segment,",
        '\n       COUNT(*) AS sessions',
        "\nFROM app_sessions AS s\nWHERE s.started_at >= '2026-04-01'",
        '\nGROUP BY 1;',
      ],
      bugIndex: 2,
      fixedSql:
        "WITH s AS (\n  SELECT s.customer_id, s.started_at,\n         BOOL_OR(EXISTS (SELECT 1 FROM leaflet_views AS v WHERE v.session_id = s.session_id)) AS with_leaflet\n  FROM app_sessions AS s\n  WHERE s.started_at >= '2026-04-01'\n  GROUP BY s.customer_id, s.started_at\n)\nSELECT CASE WHEN with_leaflet THEN 'z gazetką' ELSE 'bez gazetki' END AS segment,\n       COUNT(*) AS sessions\nFROM s\nGROUP BY 1;",
      fragmentWhy: { 0: 'Warunek na otwarcie gazetki jest dobry.', 1: 'Liczenie wierszy jest w porządku, gdy wiersz to jedna sesja.', 3: 'Grupowanie po segmencie jest dobre.' },
      explanation: 'Źródło trzeba najpierw zredukować do jednej sesji na (klient, `started_at`). `BOOL_OR` zbiera flagę ze wszystkich kopii.',
    },
    {
      id: 'q18.7.5',
      kind: 'choice',
      prompt: 'Sesje z gazetką trwają w medianie 101 s, bez gazetki 90 s. Czy gazetka wydłuża sesję?',
      options: [
        { text: 'Nie wiadomo: ludzie, którzy mają czas, częściej otwierają gazetkę. To korelacja, a przyczynę sprawdza test.', correct: true, why: 'Kierunek może być odwrotny: dłuższa wizyta daje szansę na gazetkę.' },
        { text: 'Tak, o 11 sekund.', why: 'Różnica nie mówi nic o przyczynie.' },
        { text: 'Nie, bo 11 sekund to mało.', why: 'Wielkość różnicy też nie rozstrzyga o przyczynie.' },
      ],
      explanation: 'W rundzie z metrykami na takie pytanie odpowiedz: korelacja, możliwy odwrotny kierunek, propozycja testu.',
    },
    {
      id: 'q18.7.6',
      kind: 'choice',
      prompt: 'Mediana przerwy między dniami aktywności: telefony 1 dzień, przeglądarka 8 dni. Jak to opisać?',
      options: [
        { text: 'Na telefonie aplikacja jest codziennym nawykiem, a przeglądarka służy do cotygodniowego zajrzenia do gazetki.', correct: true, why: 'Rytm 8 dni odpowiada wydaniom gazetki.' },
        { text: 'Przeglądarka jest zepsuta.', why: 'Inny rytm to inny sposób używania, a nie błąd.' },
        { text: 'Trzeba usunąć przeglądarkę.', why: 'To wniosek bez porównania wartości dla biznesu.' },
      ],
      explanation: 'Przerwa między wizytami to dobra metryka nawyku, a jej rozkład pokazuje rytm używania.',
    },
    {
      id: 'q18.7.7',
      kind: 'order',
      prompt: 'Ułóż kroki metody wysp dla „najdłuższej serii kolejnych gazetek”.',
      items: [
        'Ponumeruj wydania po dacie (`seq`)',
        'Weź różne pary (klient, `seq`)',
        'Oblicz `seq - ROW_NUMBER()` w obrębie klienta',
        'Policz długość każdej wyspy',
        'Weź najdłuższą wyspę klienta',
      ],
      explanation: 'To ta sama metoda co dla kolejnych dni, tylko zamiast dat są numery wydań.',
    },
    {
      id: 'q18.7.8',
      kind: 'choice',
      prompt: 'Najwięcej otwarć gazetka ma w piątek (dzień 1), a nie w czwartek, gdy wychodzi. Co rekomendujesz?',
      options: [
        { text: 'Sprawdzić porę wysyłki powiadomienia o nowej gazetce: może dociera za późno w czwartek. Można przetestować wcześniejszą godzinę.', correct: true, why: 'Szczyt dzień po premierze sugeruje opóźnione dotarcie.' },
        { text: 'Przenieść premierę na piątek.', why: 'Zmiana całego cyklu promocji na podstawie jednej obserwacji to za dużo.' },
        { text: 'Nic, to bez znaczenia.', why: 'Dwa pierwsze dni to ponad jedna trzecia otwarć, warto o nie zadbać.' },
      ],
      explanation: 'Dobra rekomendacja jest mała i da się ją sprawdzić testem.',
    },
  ],
  problems: [
    {
      id: 'p18.7.1',
      title: 'Dzień premiery',
      difficulty: 1,
      story: 'Banan: „Jak oglądalność nowego odcinka dzień po dniu. Kiedy ludzie otwierają gazetkę?”',
      task: 'Dla wszystkich otwarć gazetek policz `day_offset` — liczbę dni od `valid_from` do dnia otwarcia (0 = dzień wydania). Zwróć `day_offset`, `views` i `share_pct` (udział w %, 1 miejsce). Sortuj po `day_offset`.',
      hints: ['Różnica dat: `v.opened_at::date - l.valid_from` daje liczbę całkowitą.', '`SUM(COUNT(*)) OVER ()` jako mianownik.'],
      solution: PREMIERE,
      ordered: true,
      wrongSolutions: [PREMIERE.replace('v.opened_at::date - l.valid_from', 'l.valid_to - v.opened_at::date'), PREMIERE.replace('SUM(COUNT(*)) OVER ()', 'COUNT(*)')],
    },
    {
      id: 'p18.7.2',
      title: 'Najchętniej czytane wydania',
      difficulty: 1,
      story: 'Dział gazetek chce wiedzieć, które wydania z drugiego kwartału przeczytało najwięcej osób.',
      task: 'Dla gazetek z `valid_from` od 1 kwietnia do 30 czerwca 2026 zwróć `leaflet_id`, `title`, `readers` (różne osoby) i `views` (otwarcia). Pokaż 5 wydań z największą liczbą czytelników, przy remisie po `leaflet_id`.',
      hints: ['`COUNT(DISTINCT v.customer_id)` dla czytelników, `COUNT(*)` dla otwarć.'],
      solution: TOP_Q2,
      ordered: true,
      wrongSolutions: [TOP_Q2.replace('COUNT(DISTINCT v.customer_id) AS readers', 'COUNT(*) AS readers'), TOP_Q2.replace('ORDER BY readers DESC, l.leaflet_id', 'ORDER BY views DESC, l.leaflet_id')],
    },
    {
      id: 'p18.7.3',
      title: 'Sesje z gazetką',
      difficulty: 2,
      story: 'Banan: „Czy sesje, w których ktoś otworzył gazetkę, są dłuższe? Uważaj na zdublowane sesje.”',
      task: 'Weź sesje z drugiego kwartału 2026 (kwiecień–czerwiec). Zdublowane zdarzenia (ten sam klient i `started_at`) to jedna sesja. Sesja jest `z gazetką`, jeśli **którakolwiek** jej kopia ma otwarcie gazetki, w przeciwnym razie `bez gazetki`. Zwróć `segment`, `sessions`, `avg_min` (średni czas w minutach, 1 miejsce) i `median_sec` (mediana czasu w sekundach). Sortuj po segmencie.',
      hints: ['CTE z `GROUP BY customer_id, started_at` i `BOOL_OR(EXISTS (…))`.', 'Mediana: `percentile_cont(0.5) WITHIN GROUP (ORDER BY duration_sec)`.'],
      solution: WITH_LEAFLET,
      ordered: true,
      wrongSolutions: [
        `SELECT CASE WHEN EXISTS (SELECT 1 FROM leaflet_views AS v WHERE v.session_id = s.session_id) THEN 'z gazetką' ELSE 'bez gazetki' END AS segment,
       COUNT(*) AS sessions,
       ROUND(AVG(duration_sec) / 60.0, 1) AS avg_min,
       percentile_cont(0.5) WITHIN GROUP (ORDER BY duration_sec) AS median_sec
FROM app_sessions AS s
WHERE s.started_at >= '2026-04-01' AND s.started_at < '2026-07-01'
GROUP BY 1
ORDER BY 1;`,
        WITH_LEAFLET.replace('BOOL_OR(EXISTS', 'BOOL_AND(EXISTS'),
      ],
    },
    {
      id: 'p18.7.4',
      title: 'Mediana czasu sesji',
      difficulty: 2,
      story: 'Banan: „Średnia czasu sesji mnie nie interesuje. Mediana według platformy i miesiąca.”',
      task: 'Dla sesji z kwietnia–czerwca 2026, bez zdublowanych zdarzeń (ten sam klient, `started_at` i czas trwania), zwróć `platform`, `month` (date), `sessions` i `median_sec` (mediana `duration_sec`). Sortuj po platformie i miesiącu.',
      hints: ['`SELECT DISTINCT customer_id, started_at, duration_sec` w CTE.', '`percentile_cont(0.5) WITHIN GROUP (ORDER BY s.duration_sec)` z `GROUP BY` platformy i miesiąca.'],
      solution: MEDIAN,
      ordered: true,
      wrongSolutions: [
        MEDIAN.replace('  SELECT DISTINCT customer_id, started_at, duration_sec', '  SELECT customer_id, started_at, duration_sec'),
        MEDIAN.replace('percentile_cont(0.5) WITHIN GROUP (ORDER BY s.duration_sec)', 'percentile_disc(0.5) WITHIN GROUP (ORDER BY s.duration_sec)'),
      ],
      insight: {
        id: 'p18.7.4.insight',
        kind: 'choice',
        prompt: 'W przeglądarce mediana skoczyła z ok. 240 s do 488 s w czerwcu. Co powiesz?',
        options: [
          { text: 'To ok. 40 sesji miesięcznie, więc kilka osób przesuwa medianę. Zanim ogłosisz zmianę, sprawdź, kto to jest i czy wzrost się utrzymuje.', correct: true, why: 'Mała próba daje niestabilną medianę.' },
          { text: 'Przeglądarka stała się dużo lepsza.', why: 'W czerwcu nic w niej nie zmieniono, a próba jest mała.' },
          { text: 'To błąd danych, trzeba go usunąć.', why: 'Nic nie wskazuje na błąd, to po prostu mała grupa.' },
        ],
        explanation: 'Przy każdej zmianie metryki sprawdź liczebność segmentu, zanim zaczniesz ją tłumaczyć.',
      },
    },
    {
      id: 'p18.7.5',
      title: 'Wydania, które przyciągają nowych',
      difficulty: 2,
      story: 'Banan: „Jak tytuł, od którego ludzie zaczynają przygodę z serwisem. Które gazetki były czyjąś pierwszą?”',
      task: 'Dla każdego klienta znajdź jego pierwsze otwarcie gazetki w historii (najwcześniejszy `opened_at`, przy remisie mniejszy `view_id`). Policz, ile osób zaczęło od każdego wydania. Zwróć 5 wydań z `valid_from` od 1 stycznia 2026 z największą liczbą nowych czytelników: `leaflet_id`, `title`, `valid_from`, `new_readers`, przy remisie po `leaflet_id`.',
      hints: ['`ROW_NUMBER() OVER (PARTITION BY customer_id ORDER BY opened_at, view_id)` na **całej** historii.', 'Filtr na wydania z 2026 dopiero po wyznaczeniu pierwszego otwarcia.'],
      solution: NEW_READERS,
      ordered: true,
      wrongSolutions: [
        `WITH f AS (
  SELECT customer_id, leaflet_id,
         ROW_NUMBER() OVER (PARTITION BY customer_id ORDER BY opened_at, view_id) AS rn
  FROM leaflet_views
  WHERE opened_at >= '2026-01-01'
)
SELECT l.leaflet_id, l.title, l.valid_from,
       COUNT(*) AS new_readers
FROM f
JOIN leaflets AS l USING (leaflet_id)
WHERE f.rn = 1 AND l.valid_from >= '2026-01-01'
GROUP BY l.leaflet_id, l.title, l.valid_from
ORDER BY new_readers DESC, l.leaflet_id
LIMIT 5;`,
        NEW_READERS.replace('ORDER BY opened_at, view_id', 'ORDER BY opened_at DESC, view_id'),
      ],
      insight: {
        id: 'p18.7.5.insight',
        kind: 'choice',
        prompt: 'Najwięcej nowych czytelników przyciągnęły wydania z marca (25, 14, 11). Dlaczego?',
        options: [
          { text: 'W marcu była kampania instalacji: nowi użytkownicy zaczynają od gazetki, która akurat jest ważna. To zasługa pozyskania, a nie samego wydania.', correct: true, why: 'Liczba nowych czytelników zależy od tego, ilu nowych ludzi było w aplikacji.' },
          { text: 'Marcowe gazetki miały najlepsze oferty.', why: 'Bez porównania z liczbą nowych użytkowników nie da się tego stwierdzić.' },
          { text: 'Wielkanocna gazetka jest najlepsza.', why: 'Jest dopiero na trzecim miejscu, a efekt kampanii dominuje.' },
        ],
        explanation: 'Gdy porównujesz „przyciąganie nowych”, podziel przez liczbę nowych użytkowników w danym tygodniu.',
      },
    },
    {
      id: 'p18.7.6',
      title: 'Czy czytają następne wydanie',
      difficulty: 2,
      story: 'Banan: „Jak odsetek widzów, którzy obejrzeli następny odcinek. Ile osób czytających wydanie otworzyło też kolejne?”',
      task: 'Kolejne wydanie to gazetka z następnym `valid_from`. Dla wydań z `valid_from` od 1 maja do 18 czerwca 2026 zwróć `leaflet_id`, `title`, `readers` (różne osoby), `read_next` (ilu z nich otworzyło kolejne wydanie) i `next_pct` (1 miejsce). Sortuj po `leaflet_id`.',
      hints: ['`LEAD(leaflet_id) OVER (ORDER BY valid_from) AS next_id` na **wszystkich** gazetkach, zanim cokolwiek odfiltrujesz.', 'Pary (klient, wydanie) z `DISTINCT`, potem `EXISTS` na kolejne wydanie.'],
      solution: NEXT,
      ordered: true,
      wrongSolutions: [
        NEXT.replace('  SELECT DISTINCT customer_id, leaflet_id\n  FROM leaflet_views', '  SELECT customer_id, leaflet_id\n  FROM leaflet_views'),
        NEXT.replace('LEAD(leaflet_id) OVER (ORDER BY valid_from)', 'LAG(leaflet_id) OVER (ORDER BY valid_from)'),
      ],
    },
    {
      id: 'p18.7.7',
      title: 'Przerwy między wizytami',
      difficulty: 3,
      story: 'Banan: „Jak często ludzie wracają? Nie liczba wizyt, tylko przerwa między nimi.”',
      task: 'Dla każdego klienta weź różne dni z sesją od 1 kwietnia do 30 czerwca 2026. Przerwa to liczba dni od poprzedniego dnia aktywności tego klienta (pierwszy dzień klienta nie ma przerwy). Według platformy zwróć `gaps` (liczba przerw), `median_gap` (mediana) i `avg_gap` (średnia, 1 miejsce). Sortuj po platformie.',
      hints: ['`DISTINCT` dni na klienta, potem `day - LAG(day) OVER (PARTITION BY customer_id ORDER BY day)`.', 'Pomiń NULL-e (pierwszy dzień).'],
      solution: GAPS,
      ordered: true,
      wrongSolutions: [
        GAPS.replace('  SELECT DISTINCT s.customer_id, u.platform, s.started_at::date AS day', '  SELECT s.customer_id, u.platform, s.started_at::date AS day'),
        GAPS.replace('LAG(day) OVER (PARTITION BY customer_id ORDER BY day)', 'LAG(day) OVER (PARTITION BY platform ORDER BY day)'),
      ],
    },
    {
      id: 'p18.7.8',
      title: 'Najdłuższa seria wydań',
      difficulty: 3,
      story: 'Banan: „Na koniec trudne. Jak maraton serialu: ile kolejnych wydań gazetki z rzędu przeczytali ludzie bez przerwy?”',
      task: 'Ponumeruj wszystkie gazetki po `valid_from` (1, 2, 3…). Dla każdego klienta znajdź najdłuższą serię kolejnych numerów wydań, które otworzył. Zwróć rozkład: `longest` (długość najdłuższej serii) i `users` (liczba klientów). Sortuj po `longest`.',
      hints: ['`ROW_NUMBER() OVER (ORDER BY valid_from) AS seq` dla wydań.', 'Pary (klient, `seq`) bez duplikatów, potem `seq - ROW_NUMBER() OVER (PARTITION BY customer_id ORDER BY seq)`.', 'Najpierw długości wysp, potem `MAX` na klienta, na końcu rozkład.'],
      solution: RUNS,
      ordered: true,
      wrongSolutions: [
        RUNS.replace('  SELECT DISTINCT v.customer_id, l.seq', '  SELECT v.customer_id, l.seq'),
        RUNS.replace('  SELECT customer_id, MAX(run) AS longest', '  SELECT customer_id, SUM(run) AS longest'),
      ],
      insight: {
        id: 'p18.7.8.insight',
        kind: 'choice',
        prompt: 'Najwięcej osób ma najdłuższą serię 2 wydań, a tylko 4 osoby przeczytały 11–12 z rzędu. Co z tego wynika dla działu gazetek?',
        options: [
          { text: 'Mało kto czyta gazetkę co tydzień bez przerwy. Warto przypominać o nowym wydaniu osobom, które czytały poprzednie, i zmierzyć, czy seria się wydłuży.', correct: true, why: 'Wynik wskazuje grupę i działanie, które da się sprawdzić.' },
          { text: 'Gazetki są nudne.', why: 'Seria mierzy regularność, a nie ocenę treści.' },
          { text: 'Nic, 4 osoby to szum.', why: 'Ciekawy jest cały rozkład, a nie tylko ogon.' },
        ],
        explanation: 'Metoda wysp działa na każdej numerowanej sekwencji: dniach, tygodniach, wydaniach, odcinkach.',
      },
    },
  ],
};
