import type { Lesson } from '../types';

const STORE_KPI = `WITH r AS (
  SELECT store_id,
         SUM(total_amount) AS revenue,
         COUNT(*) AS receipts
  FROM receipts
  WHERE issued_at >= '2026-04-01'
    AND issued_at < '2026-07-01'
  GROUP BY store_id
),
e AS (
  SELECT store_id, COUNT(*) AS employees
  FROM employees
  GROUP BY store_id
)
SELECT s.store_id,
       s.city,
       r.revenue,
       r.receipts,
       ROUND(r.revenue / s.area_m2, 2) AS revenue_per_m2,
       e.employees,
       ROUND(r.revenue / e.employees, 2) AS revenue_per_employee
FROM stores AS s
JOIN r ON r.store_id = s.store_id
JOIN e ON e.store_id = s.store_id
ORDER BY revenue_per_m2 DESC;`;

const MISSING_DAYS = `WITH network_days AS (
  SELECT DISTINCT issued_at::date AS day
  FROM receipts
  WHERE issued_at >= '2026-01-01'
),
store_days AS (
  SELECT DISTINCT store_id, issued_at::date AS day
  FROM receipts
  WHERE issued_at >= '2026-01-01'
)
SELECT s.store_id,
       COUNT(*) AS missing_days,
       MIN(n.day) AS first_missing,
       MAX(n.day) AS last_missing
FROM stores AS s
CROSS JOIN network_days AS n
WHERE NOT EXISTS (
  SELECT 1
  FROM store_days AS sd
  WHERE sd.store_id = s.store_id
    AND sd.day = n.day
)
GROUP BY s.store_id
ORDER BY s.store_id;`;

const ANOMALIES = `WITH daily AS (
  SELECT store_id,
         issued_at::date AS day,
         SUM(total_amount) AS revenue
  FROM receipts
  WHERE issued_at >= '2026-01-01'
  GROUP BY store_id, issued_at::date
),
z AS (
  SELECT store_id,
         day,
         revenue,
         (revenue - AVG(revenue) OVER w) / STDDEV_SAMP(revenue) OVER w AS z_score
  FROM daily
  WINDOW w AS (PARTITION BY store_id, EXTRACT(ISODOW FROM day))
)
SELECT store_id,
       day,
       revenue,
       ROUND(z_score, 2) AS z_score
FROM z
WHERE ABS(z_score) >= 3
ORDER BY ABS(z_score) DESC, store_id;`;

export const lesson143: Lesson = {
  id: '14.3',
  title: 'Sklepy i anomalie',
  summary: 'Porównanie sklepów na wskaźnikach względnych, pułapka mnożenia wierszy przy złączeniach, brakujące dni, nietypowe dni wykryte z-score.',
  sprite: 'magnifier',
  card: {
    intro:
      'Sklepy różnią się wielkością, więc porównuje się je **wskaźnikami względnymi**: obrót na m², obrót na pracownika, paragony na dzień otwarcia. Drugi temat to **anomalie** — dni, które odstają od normy sklepu. Dwa rodzaje:\n\n- **dziury**: dzień, w którym sieć sprzedawała, a sklep nie (zamknięcie, awaria kasy, brak danych),\n- **odstające wartości**: obrót dnia nietypowo wysoki lub niski. Miara: **z-score** = (wartość − średnia) / odchylenie standardowe. |z| ≥ 3 to rzadkość, którą warto sprawdzić.\n\nNormę liczy się w porównywalnych grupach: ten sam sklep i ten sam dzień tygodnia — sobota w dużym sklepie to inna norma niż wtorek w małym.',
    blocks: [
      { kind: 'syntax', code: "-- kalendarz dni (wszystkie, także bez sprzedaży)\nSELECT g::date AS day FROM generate_series(DATE '2026-01-01', DATE '2026-06-30', INTERVAL '1 day') AS g\n\n-- z-score w grupie\n(revenue - AVG(revenue) OVER w) / STDDEV_SAMP(revenue) OVER w AS z_score\n...\nWINDOW w AS (PARTITION BY store_id, EXTRACT(ISODOW FROM day))" },
      {
        kind: 'example',
        title: 'Kalendarz z generate_series',
        sql: "SELECT g::date AS day,\n       EXTRACT(ISODOW FROM g) AS isodow,\n       EXISTS (SELECT 1 FROM receipts WHERE issued_at::date = g::date) AS network_open\nFROM generate_series(DATE '2026-03-01', DATE '2026-03-14', INTERVAL '1 day') AS g;",
        note: 'Tabela z paragonów zna tylko dni ze sprzedażą. Kalendarz z `generate_series` pokazuje też te bez — tu niedziele niehandlowe. Do szukania dziur w danych sklepu lepszym wzorcem są jednak dni, w które sprzedawała sieć.',
      },
      {
        kind: 'why',
        title: 'Dlaczego najpierw agregować, potem łączyć?',
        text: 'Złączenie `stores → receipts → employees` daje wiersz na każdą parę (paragon, pracownik). Sklep z 10 pracownikami ma wtedy każdy paragon 10 razy i `SUM(total_amount)` jest dziesięciokrotny. Zasada: każdą tabelę „wiele” zagreguj do poziomu sklepu w osobnym CTE i dopiero potem złącz.',
      },
      {
        kind: 'pitfall',
        text: 'Z-score przy kilku paragonach dziennie jest wrażliwy na **jeden** duży paragon. Zanim ogłosisz „rekordowy dzień”, zajrzyj do paragonów tego dnia.',
      },
    ],
  },
  quiz: [
    {
      id: 'q14.3.1',
      kind: 'gap',
      prompt: 'Uzupełnij z-score dziennego obrotu w grupie: sklep i dzień tygodnia.',
      template: 'SELECT store_id, day, revenue,\n       (revenue - {{0}}(revenue) OVER w) / STDDEV_SAMP(revenue) OVER w AS z_score\nFROM daily\nWINDOW w AS (PARTITION BY store_id, {{1}});',
      gaps: [
        { options: ['AVG', 'SUM', 'MAX'], answer: 'AVG', why: { SUM: 'Odejmowałabyś sumę wszystkich dni — z-score zawsze mocno ujemny.', MAX: 'Odległość od maksimum to nie odchylenie od normy.' } },
        { options: ['EXTRACT(ISODOW FROM day)', 'day', 'revenue'], answer: 'EXTRACT(ISODOW FROM day)', why: { day: 'Każdy dzień byłby osobną grupą z jednym wierszem — odchylenie NULL.', revenue: 'Grupa z jedną wartością obrotu nie ma rozrzutu.' } },
      ],
      explanation: 'Klauzula `WINDOW w AS (…)` nazywa okno raz i pozwala go użyć w kilku funkcjach.',
    },
    {
      id: 'q14.3.2',
      kind: 'bug',
      prompt: 'Obrót sklepów w raporcie jest kilka razy większy niż w księgowości. Który fragment jest błędny?',
      fragments: [
        'SELECT s.store_id,\n       SUM(r.total_amount) AS revenue,\n       COUNT(DISTINCT e.employee_id) AS employees\n',
        'FROM stores AS s\nJOIN receipts AS r ON r.store_id = s.store_id\nJOIN employees AS e ON e.store_id = s.store_id\n',
        'GROUP BY s.store_id;',
      ],
      bugIndex: 1,
      fixedSql: 'FROM stores AS s\nJOIN (SELECT store_id, SUM(total_amount) AS revenue FROM receipts GROUP BY store_id) AS r ON r.store_id = s.store_id\nJOIN (SELECT store_id, COUNT(*) AS employees FROM employees GROUP BY store_id) AS e ON e.store_id = s.store_id',
      fragmentWhy: { 0: '`COUNT(DISTINCT)` ratuje liczbę pracowników, ale nie sumę obrotu.', 2: 'Grupowanie po sklepie jest dobre.' },
      explanation: 'Dwa złączenia „jeden do wielu” z tego samego sklepu mnożą się nawzajem. Agreguj przed złączeniem.',
    },
    {
      id: 'q14.3.3',
      kind: 'choice',
      prompt: 'Sklep A: 15 361 zł obrotu, 1200 m². Sklep B: 10 158 zł, 540 m². Który lepiej wykorzystuje powierzchnię?',
      options: [
        { text: 'B: ok. 18,8 zł/m² wobec 12,8 zł/m² w A.', correct: true, why: 'Obrót na m² wyrównuje różnicę wielkości.' },
        { text: 'A, bo ma większy obrót.', why: 'Większy sklep ma większy obrót z samej wielkości.' },
        { text: 'Nie da się porównać sklepów różnej wielkości.', why: 'Właśnie po to są wskaźniki względne.' },
      ],
      explanation: 'Obrót na m² to klasyczny wskaźnik efektywności powierzchni handlowej.',
    },
    {
      id: 'q14.3.4',
      kind: 'choice',
      prompt: 'Dzień ma z-score 3,3 w swojej grupie (sklep 7, poniedziałki). Co sprawdzić najpierw?',
      options: [
        { text: 'Paragony tego dnia: czy wynik nie pochodzi z jednego nietypowo dużego zakupu.', correct: true, why: 'Przy 2–3 paragonach dziennie jeden duży paragon robi „anomalię”.' },
        { text: 'Nic — z-score powyżej 3 to pewny sukces sklepu.', why: 'To sygnał do sprawdzenia, a nie wniosek.' },
        { text: 'Usunąć ten dzień z danych.', why: 'Najpierw zrozum przyczynę; dzień może być prawdziwy.' },
      ],
      explanation: 'Anomalia to pytanie, nie odpowiedź: błąd danych, jednorazowe zdarzenie czy nowy trend?',
    },
    {
      id: 'q14.3.5',
      kind: 'choice',
      prompt: 'Jak znaleźć dni, w które sklep nie miał żadnej sprzedaży, choć sieć była otwarta?',
      options: [
        { text: 'Dni ze sprzedażą w sieci × sklepy, a potem `NOT EXISTS` sprzedaży sklepu w tym dniu.', correct: true, why: 'Brakującego dnia nie ma w paragonach sklepu — trzeba go „wygenerować” z innego źródła.' },
        { text: 'GROUP BY sklep i dzień, potem `HAVING COUNT(*) = 0`.', why: 'Grupa z zerem wierszy nie istnieje — GROUP BY jej nie pokaże.' },
        { text: 'Szukać dni z `total_amount = 0`.', why: 'Dnia bez sprzedaży nie ma w tabeli wcale.' },
      ],
      explanation: 'Braki znajduje się, zestawiając dane z pełną listą tego, co powinno być: kalendarzem, listą sklepów, listą produktów.',
    },
    {
      id: 'q14.3.6',
      kind: 'choice',
      prompt: 'Dlaczego z-score liczymy w grupie „sklep + dzień tygodnia”, a nie dla całej sieci?',
      options: [
        { text: 'Bo norma zależy od sklepu i dnia: zwykła sobota w dużym sklepie wyglądałaby na anomalię na tle wtorków małego.', correct: true, why: 'Porównujesz dzień z podobnymi dniami.' },
        { text: 'Bo `STDDEV_SAMP` nie działa bez PARTITION BY.', why: 'Działa — tylko odpowiada wtedy na inne pytanie.' },
        { text: 'Żeby było mniej wyników.', why: 'Celem jest trafność, nie liczba wyników.' },
      ],
      explanation: 'Im lepiej dobrana grupa porównawcza, tym mniej fałszywych alarmów.',
    },
  ],
  problems: [
    {
      id: 'p14.3.1',
      title: 'Sklepy na jednej skali',
      difficulty: 1,
      story: 'Dyrektor sieci chce porównać sklepy w II kwartale 2026 tak, żeby wielkość sklepu nie zaciemniała obrazu.',
      task: 'Dla każdego sklepu zwróć `store_id`, `city`, `revenue` (suma `total_amount` od 2026-04-01 do 2026-06-30), `receipts`, `revenue_per_m2` (2 miejsca), `employees` (liczba pracowników z tabeli `employees`) i `revenue_per_employee` (2 miejsca). Sortuj od największego obrotu na m².',
      hints: ['Paragony i pracowników zagreguj do poziomu sklepu w **osobnych** CTE.', 'Dopiero potem złącz je ze `stores`.'],
      solution: STORE_KPI,
      ordered: true,
      wrongSolutions: [
        `SELECT s.store_id,
       s.city,
       SUM(r.total_amount) AS revenue,
       COUNT(DISTINCT r.receipt_id) AS receipts,
       ROUND(SUM(r.total_amount) / s.area_m2, 2) AS revenue_per_m2,
       COUNT(DISTINCT e.employee_id) AS employees,
       ROUND(SUM(r.total_amount) / COUNT(DISTINCT e.employee_id), 2) AS revenue_per_employee
FROM stores AS s
JOIN receipts AS r ON r.store_id = s.store_id
JOIN employees AS e ON e.store_id = s.store_id
WHERE r.issued_at >= '2026-04-01'
  AND r.issued_at < '2026-07-01'
GROUP BY s.store_id, s.city, s.area_m2
ORDER BY revenue_per_m2 DESC;`,
        STORE_KPI.replace('ORDER BY revenue_per_m2 DESC;', 'ORDER BY r.revenue DESC;'),
      ],
      insight: {
        id: 'p14.3.1.insight',
        kind: 'choice',
        prompt: 'Największy obrót ma sklep 3 w Warszawie, ale na m² jest dopiero szósty (12,80 zł). Najlepiej na m² wypada sklep 5 w Krakowie (18,81 zł), najsłabiej sklep 7 w Poznaniu (10,09 zł). Co z tego wynika?',
        options: [
          { text: 'Duży sklep 3 ma niewykorzystaną powierzchnię — warto sprawdzić układ i asortyment; sklep 5 to wzorzec do podpatrzenia; sklep 7 wymaga diagnozy.', correct: true, why: 'Wskaźnik względny zmienia obraz z „kto jest duży” na „kto dobrze pracuje”.' },
          { text: 'Sklep 3 jest najlepszy, bo ma największy obrót.', why: 'Ma też największą powierzchnię.' },
          { text: 'Trzeba zamknąć sklep 7.', why: 'Jeden kwartał i jeden wskaźnik to za mało na taką decyzję.' },
        ],
        explanation: 'W benchmarkingu sklepów patrz na kilka wskaźników naraz: na m², na pracownika, LFL (ścieżka 11).',
      },
    },
    {
      id: 'p14.3.2',
      title: 'Dziury w danych',
      difficulty: 2,
      story: 'Zanim dyrektor uwierzy w porównanie sklepów, chce wiedzieć, czy któryś sklep nie ma luk w danych w 2026 roku.',
      task: 'Dniem otwarcia sieci jest każdy dzień od 2026-01-01 z co najmniej jednym paragonem w dowolnym sklepie. Dla sklepów, które w choć jeden taki dzień nie miały żadnego paragonu, zwróć `store_id`, `missing_days`, `first_missing` i `last_missing` (daty). Sortuj po `store_id`.',
      hints: ['Dwa CTE: `DISTINCT issued_at::date` dla sieci i `DISTINCT store_id, issued_at::date` dla sklepów.', 'Sklepy × dni sieci (`CROSS JOIN`), potem `NOT EXISTS` w dniach sklepu.'],
      solution: MISSING_DAYS,
      ordered: true,
      wrongSolutions: [
        MISSING_DAYS.replace("  SELECT DISTINCT issued_at::date AS day\n  FROM receipts\n  WHERE issued_at >= '2026-01-01'", "  SELECT g::date AS day\n  FROM generate_series(DATE '2026-01-01', DATE '2026-06-30', INTERVAL '1 day') AS g"),
        MISSING_DAYS.replace('    AND sd.day = n.day\n', ''),
      ],
      insight: {
        id: 'p14.3.2.insight',
        kind: 'choice',
        prompt: 'Jedyny wynik: sklep 5, 24 dni od 2 do 28 lutego 2026. Co to znaczy dla analiz?',
        options: [
          { text: 'To znany remont sklepu 5 — dane są kompletne. W porównaniach obejmujących luty trzeba go wyłączyć albo porównywać bez lutego (jak w LFL).', correct: true, why: 'Luka ma wyjaśnienie biznesowe i wiadomo, jak ją obsłużyć.' },
          { text: 'Dane sklepu 5 są błędne i trzeba je usunąć.', why: 'Luka ma przyczynę — reszta danych sklepu jest w porządku.' },
          { text: 'Sklep 5 w lutym miał zerową sprzedaż, więc to jego najgorszy miesiąc.', why: 'Zamknięcie to nie słaba sprzedaż; takie porównanie byłoby mylące.' },
        ],
        explanation: 'Sprawdzanie kompletności danych to pierwszy krok każdej analizy porównawczej. Tu potwierdza to, co wiedzieliśmy ze ścieżki 11.',
      },
    },
    {
      id: 'p14.3.3',
      title: 'Nietypowe dni',
      difficulty: 3,
      story: 'Dział kontroli chce automatycznej listy dni, w których obrót sklepu nietypowo odbiegał od jego normy — do sprawdzenia, czy to błąd, czy zdarzenie.',
      task: 'Dla dziennego obrotu sklepów od 2026-01-01 (tylko dni z paragonami) policz z-score w grupie: ten sam sklep i ten sam dzień tygodnia (ISODOW), z odchyleniem `STDDEV_SAMP`. Zwróć `store_id`, `day`, `revenue` i `z_score` (2 miejsca) dla dni z |z| ≥ 3. Sortuj od największego |z|, przy remisie po `store_id`.',
      hints: ['CTE z obrotem dziennym: `GROUP BY store_id, issued_at::date`.', 'Okno: `WINDOW w AS (PARTITION BY store_id, EXTRACT(ISODOW FROM day))`.', 'Filtr na z-score musi być w zapytaniu zewnętrznym — funkcji okna nie użyjesz w WHERE.'],
      solution: ANOMALIES,
      ordered: true,
      wrongSolutions: [
        ANOMALIES.replace('  WINDOW w AS (PARTITION BY store_id, EXTRACT(ISODOW FROM day))', '  WINDOW w AS (PARTITION BY store_id)'),
        ANOMALIES.replace('  GROUP BY store_id, issued_at::date', '  GROUP BY store_id, issued_at'),
        ANOMALIES.replace('STDDEV_SAMP(revenue) OVER w', 'STDDEV_POP(revenue) OVER w'),
      ],
      insight: {
        id: 'p14.3.3.insight',
        kind: 'choice',
        prompt: 'Pierwszy na liście: sklep 7, 27 kwietnia, z = 3,29 — 3 paragony, w tym jeden na 223 zł. Typowy paragon w sieci to ok. 52 zł. Jak to zakwalifikować?',
        options: [
          { text: 'Jednorazowy duży zakup — sprawdzić paragon (np. zamówienie dla firmy), ale nie traktować jako trendu sklepu.', correct: true, why: 'Jedna pozycja tłumaczy całą anomalię.' },
          { text: 'Rekordowy dzień — sklep 7 wraca do formy.', why: 'Jeden duży paragon to nie zmiana zachowania klientów.' },
          { text: 'Błąd kasy — usunąć dzień.', why: 'Nic na to nie wskazuje; najpierw zweryfikuj paragon.' },
        ],
        explanation: 'Przy małej liczbie zdarzeń dziennie lepszą miarą anomalii bywa liczba paragonów albo mediana; z-score obrotu łatwo poruszy jeden zakup.',
      },
    },
  ],
};
