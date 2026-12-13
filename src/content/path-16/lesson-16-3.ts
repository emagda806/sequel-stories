import type { Lesson } from '../types';

const ZERO = `SELECT LOWER(TRIM(query)) AS query,
       COUNT(*) AS searches
FROM search_events
WHERE results_count = 0
GROUP BY 1
HAVING COUNT(*) >= 3
ORDER BY searches DESC, query;`;

const MONTHLY_RATING = `SELECT DATE_TRUNC('month', reviewed_at)::date AS month,
       COUNT(*) AS reviews,
       ROUND(AVG(rating), 2) AS avg_rating
FROM product_reviews
WHERE reviewed_at >= '2026-01-01'
GROUP BY 1
ORDER BY 1;`;

const CTR = `SELECT u.platform,
       COUNT(*) AS searches,
       COUNT(s.clicked_product_id) AS clicks,
       ROUND(100.0 * COUNT(s.clicked_product_id) / COUNT(*), 1) AS ctr_pct
FROM search_events AS s
JOIN app_users AS u USING (customer_id)
WHERE s.results_count > 0
GROUP BY u.platform
ORDER BY ctr_pct DESC;`;

const MEDIAN = `SELECT u.platform,
       PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY s.duration_sec) AS median_sec,
       ROUND(AVG(s.duration_sec)) AS avg_sec
FROM app_sessions AS s
JOIN app_users AS u USING (customer_id)
GROUP BY u.platform
ORDER BY u.platform;`;

const LATEST_RATING = `WITH latest AS (
  SELECT product_id, customer_id, rating,
         ROW_NUMBER() OVER (PARTITION BY customer_id, product_id
                            ORDER BY reviewed_at DESC, review_id DESC) AS rn
  FROM product_reviews
)
SELECT p.name,
       COUNT(*) AS reviewers,
       ROUND(AVG(l.rating), 2) AS avg_rating
FROM latest AS l
JOIN products AS p USING (product_id)
WHERE l.rn = 1
GROUP BY p.name
HAVING COUNT(*) >= 8
ORDER BY avg_rating DESC, p.name;`;

const REFORMULATED = `WITH s AS (
  SELECT search_id, results_count,
         LEAD(results_count) OVER w AS next_results,
         LEAD(searched_at) OVER w - searched_at AS gap
  FROM search_events
  WINDOW w AS (PARTITION BY session_id ORDER BY searched_at, search_id)
)
SELECT COUNT(*) AS zero_result_searches,
       COUNT(*) FILTER (WHERE next_results > 0 AND gap <= INTERVAL '60 seconds') AS reformulated,
       ROUND(100.0 * COUNT(*) FILTER (WHERE next_results > 0 AND gap <= INTERVAL '60 seconds') / COUNT(*), 1) AS reformulated_pct
FROM s
WHERE results_count = 0;`;

export const lesson163: Lesson = {
  id: '16.3',
  title: 'Screen techniczny: zestaw B',
  summary: 'Wyszukiwarka i oceny: puste wyniki, klikalność, mediana, deduplikacja ocen i poprawione zapytania — 6 zadań na 60 minut.',
  sprite: 'magnifier',
  timeLimitMin: 60,
  card: {
    intro:
      'Banan: „Drugi zestaw jest w stylu sklepów internetowych i wyszukiwarek. Dużo tu tekstu wpisywanego przez ludzi i ocen — czyli bałaganu.”',
    blocks: [
      {
        kind: 'text',
        text: '`search_events` zapisuje zapytanie **tak, jak wpisał je klient** — z wielkimi literami, spacjami i literówkami. `product_reviews` zawiera podwójnie wysłane oceny i oceny zmienione po kilku dniach.',
      },
      {
        kind: 'example',
        title: 'Jedno zapytanie, wiele zapisów',
        sql: "SELECT query, COUNT(*) AS n\nFROM search_events\nWHERE LOWER(TRIM(query)) = 'mleko'\nGROUP BY query\nORDER BY n DESC;",
        note: 'Zanim zaczniesz grupować tekst, znormalizuj go: `LOWER(TRIM(…))`.',
      },
      {
        kind: 'table',
        headers: ['Metryka', 'Licznik', 'Mianownik'],
        rows: [
          ['CTR wyszukiwarki', 'wyszukiwania z kliknięciem', 'wyszukiwania z wynikami (> 0)'],
          ['Odsetek pustych wyników', 'wyszukiwania z 0 wyników', 'wszystkie wyszukiwania'],
          ['Średnia ocena produktu', 'suma ostatnich ocen klientów', 'liczba klientów, którzy ocenili'],
        ],
      },
      {
        kind: 'why',
        title: 'Mediana w SQL',
        text: '`PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY x)` interpoluje między dwoma środkowymi wartościami. `PERCENTILE_DISC` zwraca istniejącą wartość. W BigQuery najczęściej `APPROX_QUANTILES(x, 2)[OFFSET(1)]`.',
      },
      {
        kind: 'pitfall',
        text: 'Mianownik CTR to częsta pułapka: wyszukiwania z zerową liczbą wyników nie dają szansy na kliknięcie, więc obniżają CTR i mieszają dwa problemy (słabe wyniki i brak wyników).',
      },
    ],
  },
  quiz: [
    {
      id: 'q16.3.1',
      kind: 'choice',
      prompt: 'Zapytania `Mleko`, `mleko ` i `MLEKO` mają się liczyć razem. Co wstawić do GROUP BY?',
      options: [
        { text: '`LOWER(TRIM(query))`', correct: true, why: 'Usuwa spacje z brzegów i ujednolica wielkość liter.' },
        { text: '`query`', why: 'Trzy zapisy dadzą trzy grupy.' },
        { text: '`UPPER(query)`', why: 'Spacja na końcu dalej rozdzieli grupy.' },
      ],
      explanation: 'Normalizacja tekstu przed grupowaniem — obowiązkowy krok przy danych wpisywanych przez ludzi.',
    },
    {
      id: 'q16.3.2',
      kind: 'gap',
      prompt: 'Uzupełnij medianę czasu sesji.',
      template: 'SELECT {{0}}(0.5) WITHIN GROUP (ORDER BY {{1}})\nFROM app_sessions;',
      gaps: [
        { options: ['PERCENTILE_CONT', 'AVG', 'MEDIAN'], answer: 'PERCENTILE_CONT', why: { AVG: 'AVG to średnia, a nie mediana.', MEDIAN: 'PostgreSQL nie ma funkcji MEDIAN (ma ją np. Oracle i Snowflake).' } },
        { options: ['duration_sec', 'session_id'], answer: 'duration_sec', why: { session_id: 'Mediana identyfikatorów nie ma sensu biznesowego.' } },
      ],
      explanation: 'Na rozmowie dobrze jest znać zapis z dwóch silników — PostgreSQL i BigQuery.',
    },
    {
      id: 'q16.3.3',
      kind: 'choice',
      prompt: 'Klient ocenił ten sam produkt na 5, a po trzech dniach zmienił zdanie na 3. Którą ocenę liczyć do średniej produktu?',
      options: [
        { text: 'Najnowszą — średnia ma opisywać aktualne zdanie klientów, każdy klient raz.', correct: true, why: 'Inaczej klient, który wysłał ocenę dwa razy, ma podwójny głos.' },
        { text: 'Obie.', why: 'Jeden klient miałby dwa głosy.' },
        { text: 'Pierwszą.', why: 'Pierwsza ocena przestała być aktualna.' },
      ],
      explanation: 'W SQL: `ROW_NUMBER() OVER (PARTITION BY customer_id, product_id ORDER BY reviewed_at DESC, review_id DESC)` i `rn = 1`.',
    },
    {
      id: 'q16.3.4',
      kind: 'bug',
      prompt: 'CTR wyszukiwarki wyszedł niższy niż na dashboardzie. Który fragment odbiega od definicji z karty?',
      fragments: ['SELECT ROUND(100.0 * COUNT(clicked_product_id)', ' / COUNT(*), 1) AS ctr_pct', '\nFROM search_events;'],
      bugIndex: 2,
      fixedSql: 'SELECT ROUND(100.0 * COUNT(clicked_product_id) / COUNT(*), 1) AS ctr_pct\nFROM search_events\nWHERE results_count > 0;',
      fragmentWhy: { 0: '`COUNT(clicked_product_id)` liczy tylko wiersze z kliknięciem — to dobry licznik.', 1: 'Dzielenie jest w porządku — mianownik zmienia się przez filtr w WHERE.' },
      explanation: 'Wyszukiwania bez wyników muszą wypaść z mianownika: `WHERE results_count > 0`.',
    },
    {
      id: 'q16.3.5',
      kind: 'choice',
      prompt: 'Co zwróci `LEAD(searched_at) OVER (PARTITION BY session_id ORDER BY searched_at) - searched_at` dla ostatniego wyszukiwania w sesji?',
      options: [
        { text: 'NULL — nie ma następnego wiersza w tej sesji.', correct: true, why: 'LEAD poza zakresem okna zwraca NULL (albo wartość domyślną z trzeciego argumentu).' },
        { text: '0', why: 'Brak następnika to nie zero.' },
        { text: 'Czas do pierwszego wyszukiwania następnej sesji.', why: 'PARTITION BY session_id odcina inne sesje.' },
      ],
      explanation: 'Warunek `gap <= INTERVAL …` na NULL daje NULL, więc taki wiersz nie zostanie policzony jako poprawione zapytanie — tak ma być.',
    },
    {
      id: 'q16.3.6',
      kind: 'choice',
      prompt: 'Produkt A ma średnią 5,0 z 2 ocen, produkt B 4,6 z 40 ocen. Jak uczciwie zbudować ranking?',
      options: [
        { text: 'Ustalić minimalną liczbę ocen (np. `HAVING COUNT(*) >= 8`) albo użyć średniej ważonej z globalną średnią.', correct: true, why: 'Dwie oceny to za mało, żeby wygrać ranking.' },
        { text: 'Sortować po średniej, bo 5,0 > 4,6.', why: 'Mała próba daje skrajne średnie.' },
        { text: 'Sortować po liczbie ocen.', why: 'Popularność to nie jakość.' },
      ],
      explanation: 'To klasyczne pytanie dodatkowe w zadaniach o ocenach (Amazon, App Store).',
    },
  ],
  problems: [
    {
      id: 'p16.3.1',
      title: 'Puste wyniki',
      difficulty: 1,
      story: 'Zespół wyszukiwarki chce dodać listę synonimów i poprawek literówek. Najpierw musi wiedzieć, czego klienci szukają bez skutku.',
      task: 'Zwróć znormalizowane zapytania (`query`: małe litery, bez spacji na brzegach) z zerową liczbą wyników, które wystąpiły **co najmniej 3 razy**, oraz `searches`. Sortuj malejąco po liczbie, potem po zapytaniu.',
      hints: ['`LOWER(TRIM(query))` w SELECT i GROUP BY.', '`HAVING COUNT(*) >= 3`'],
      solution: ZERO,
      ordered: true,
      wrongSolutions: [ZERO.replace('SELECT LOWER(TRIM(query)) AS query', 'SELECT query'), ZERO.replace('WHERE results_count = 0\n', ''), ZERO.replace('HAVING COUNT(*) >= 3', 'HAVING COUNT(*) > 3')],
    },
    {
      id: 'p16.3.2',
      title: 'Oceny miesiąc po miesiącu',
      difficulty: 1,
      story: 'Kierownik jakości chce zobaczyć, czy średnia ocena produktów w 2026 spada.',
      task: 'Dla każdego miesiąca 2026 zwróć `month` (pierwszy dzień miesiąca, date), `reviews` (liczba ocen) i `avg_rating` (2 miejsca). Sortuj po miesiącu.',
      hints: ["`DATE_TRUNC('month', reviewed_at)::date`"],
      solution: MONTHLY_RATING,
      ordered: true,
      wrongSolutions: [MONTHLY_RATING.replace("WHERE reviewed_at >= '2026-01-01'\n", ''), MONTHLY_RATING.replace('ROUND(AVG(rating), 2)', 'ROUND(AVG(rating))')],
    },
    {
      id: 'p16.3.3',
      title: 'Klikalność wyszukiwarki',
      difficulty: 2,
      story: 'Na iOS wyniki wyświetlają się inaczej niż na Androidzie. Czy to zmienia klikalność?',
      task: 'Dla każdej platformy zwróć `searches` (wyszukiwania z co najmniej jednym wynikiem), `clicks` (z nich — te z kliknięciem) i `ctr_pct` (1 miejsce). Sortuj malejąco po `ctr_pct`.',
      hints: ['Platforma jest w `app_users`.', 'Mianownik: tylko `results_count > 0`.'],
      solution: CTR,
      ordered: true,
      wrongSolutions: [CTR.replace('WHERE s.results_count > 0\n', ''), CTR.replace('COUNT(s.clicked_product_id) AS clicks', 'COUNT(*) AS clicks')],
    },
    {
      id: 'p16.3.4',
      title: 'Typowa sesja',
      difficulty: 2,
      story: 'Średni czas sesji na dashboardzie wygląda imponująco. Banan podejrzewa, że kilka bardzo długich sesji zawyża wynik.',
      task: 'Dla każdej platformy zwróć `median_sec` (mediana `duration_sec`, interpolowana) i `avg_sec` (średnia zaokrąglona do całości). Sortuj po platformie.',
      hints: ['`PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY s.duration_sec)`'],
      solution: MEDIAN,
      ordered: true,
      wrongSolutions: [MEDIAN.replace('PERCENTILE_CONT(0.5)', 'PERCENTILE_DISC(0.5)'), MEDIAN.replace('PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY s.duration_sec)', 'ROUND(AVG(s.duration_sec))')],
      solutionNote: 'Mediana jest wyraźnie niższa niż średnia: rozkład czasu sesji jest prawoskośny. Przy takich metrykach pokazuj medianę albo percentyle.',
    },
    {
      id: 'p16.3.5',
      title: 'Ranking ocen bez podwójnych głosów',
      difficulty: 2,
      story: 'Aplikacja pokaże ranking najlepiej ocenianych produktów. Każdy klient ma mieć jeden głos — jego najnowszą ocenę.',
      task: 'Dla produktów ocenionych przez **co najmniej 8 różnych klientów** zwróć `name`, `reviewers` i `avg_rating` (2 miejsca) liczone z najnowszej oceny każdego klienta. Sortuj malejąco po średniej, potem po nazwie.',
      hints: ['`ROW_NUMBER() OVER (PARTITION BY customer_id, product_id ORDER BY reviewed_at DESC, review_id DESC)`', 'Zostaw `rn = 1`, potem grupuj po produkcie.'],
      solution: LATEST_RATING,
      ordered: true,
      wrongSolutions: [
        LATEST_RATING.replace('WHERE l.rn = 1\n', ''),
        LATEST_RATING.replace('ORDER BY reviewed_at DESC, review_id DESC', 'ORDER BY reviewed_at, review_id'),
      ],
    },
    {
      id: 'p16.3.6',
      title: 'Poprawione wyszukiwania',
      difficulty: 3,
      story: 'Po pustym wyniku część klientów od razu wpisuje zapytanie jeszcze raz, poprawnie. Zespół chce wiedzieć jak duża — to argument za autopoprawką literówek.',
      task: 'Policz wyszukiwania z zerową liczbą wyników (`zero_result_searches`), te z nich, po których **w tej samej sesji, w ciągu 60 sekund**, było następne wyszukiwanie z wynikami (`reformulated`), i ich odsetek (`reformulated_pct`, 1 miejsce).',
      hints: ['`LEAD(results_count)` i `LEAD(searched_at)` w oknie `PARTITION BY session_id ORDER BY searched_at, search_id`.', "Warunek: `next_results > 0 AND gap <= INTERVAL '60 seconds'`. Filtr na zero wyników — piętro wyżej."],
      solution: REFORMULATED,
      ordered: false,
      wrongSolutions: [
        REFORMULATED.replaceAll('LEAD(', 'LAG('),
        REFORMULATED.replaceAll('next_results > 0 AND gap', 'gap'),
        REFORMULATED.replaceAll("INTERVAL '60 seconds'", "INTERVAL '30 seconds'"),
      ],
      solutionNote: 'Funkcje LAG/LEAD w oknie sesji to standard w analizie ścieżek użytkownika: co ktoś zrobił tuż przed i tuż po zdarzeniu.',
    },
  ],
};
