import type { Lesson } from '../types';

export const lesson64: Lesson = {
  id: '6.4',
  title: 'Sumy narastające i ramki',
  summary: 'SUM z ORDER BY w oknie, ROWS BETWEEN, średnia krocząca i pułapka remisów.',
  sprite: 'coin',
  card: {
    intro:
      'Gdy do `OVER` dodasz `ORDER BY`, agregat liczy się nie na całej grupie, ale na **ramce**: domyślnie od początku okna do bieżącego wiersza. Tak powstaje suma narastająca (saldo, obrót od początku roku). Ramkę można ustawić samodzielnie, np. „6 poprzednich wierszy i bieżący” — to średnia krocząca.',
    blocks: [
      { kind: 'syntax', code: 'SUM(x) OVER (PARTITION BY … ORDER BY …)                       -- narastająco\nSUM(x) OVER (ORDER BY … ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW)\nAVG(x) OVER (ORDER BY … ROWS BETWEEN 6 PRECEDING AND CURRENT ROW)   -- krocząca z 7 wierszy' },
      {
        kind: 'example',
        title: 'Obrót narastająco w czerwcu',
        sql: "WITH daily AS (\n  SELECT issued_at::date AS day, SUM(total_amount) AS revenue\n  FROM receipts\n  WHERE issued_at >= '2026-06-01'\n  GROUP BY 1\n)\nSELECT day, revenue,\n       SUM(revenue) OVER (ORDER BY day) AS running_revenue\nFROM daily\nORDER BY day;",
      },
      {
        kind: 'example',
        title: 'Średnia krocząca z 7 dni sprzedaży',
        sql: "WITH daily AS (\n  SELECT issued_at::date AS day, SUM(total_amount) AS revenue\n  FROM receipts\n  WHERE issued_at >= '2026-06-01'\n  GROUP BY 1\n)\nSELECT day, revenue,\n       ROUND(AVG(revenue) OVER (ORDER BY day ROWS BETWEEN 6 PRECEDING AND CURRENT ROW), 2) AS avg_7\nFROM daily\nORDER BY day;",
        note: 'ROWS liczy **wiersze**. Niedziele bez sprzedaży nie mają wiersza, więc 7 wierszy to czasem 8 dni kalendarza. Postgres ma też `RANGE BETWEEN INTERVAL \'6 days\' PRECEDING AND CURRENT ROW` — wtedy liczą się dni.',
      },
      {
        kind: 'table',
        headers: ['Ramka', 'Znaczenie'],
        rows: [
          ['(brak ORDER BY)', 'całe okno'],
          ['ORDER BY, bez ramki', 'RANGE od początku do bieżącego wiersza **razem z remisami**'],
          ['ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW', 'od początku do bieżącego wiersza, dokładnie'],
          ['ROWS BETWEEN 2 PRECEDING AND 2 FOLLOWING', '5 wierszy wokół bieżącego'],
        ],
      },
      {
        kind: 'why',
        title: 'Remisy i domyślna ramka',
        text: 'Domyślna ramka to RANGE: wiersze z **tą samą** wartością w ORDER BY („peers”) wchodzą do sumy razem. Na karcie 289 zbieranie i wydanie punktów często mają identyczny `created_at` — oba wiersze pokażą wtedy to samo saldo, już po obu operacjach. Rozwiązanie: dopisz kolumnę rozstrzygającą (`ORDER BY created_at, txn_id`) albo użyj ROWS.',
      },
      {
        kind: 'pitfall',
        text: '`ORDER BY` w OVER zmienia wynik agregatu. `SUM(x) OVER (PARTITION BY store_id)` to suma całego sklepu w każdym wierszu, a `SUM(x) OVER (PARTITION BY store_id ORDER BY month)` to suma narastająca.',
      },
      {
        kind: 'pitfall',
        text: 'Suma narastająca „od początku roku” wymaga PARTITION BY po roku (albo filtra na rok). Inaczej grudzień 2025 dopisze się do stycznia 2026.',
      },
    ],
  },
  quiz: [
    {
      id: 'q6.4.1',
      kind: 'choice',
      prompt: 'Wartości 5, 3, 2 (w tej kolejności). Co da `SUM(x) OVER (ORDER BY kolejność)`?',
      options: [
        { text: '5, 8, 10', correct: true, why: 'Suma od początku do bieżącego wiersza.' },
        { text: '10, 10, 10', why: 'Tak byłoby bez ORDER BY w OVER.' },
        { text: '5, 3, 2', why: 'To same wartości, bez sumowania.' },
      ],
      explanation: 'ORDER BY w OVER zamienia sumę całości w sumę narastającą.',
    },
    {
      id: 'q6.4.2',
      kind: 'gap',
      prompt: 'Uzupełnij: średnia krocząca z bieżącego i 6 poprzednich dni sprzedaży.',
      template: 'AVG(revenue) OVER (\n  ORDER BY day\n  {{0}} BETWEEN {{1}} PRECEDING AND CURRENT ROW\n)',
      gaps: [
        { options: ['ROWS', 'GROUPS BY', 'LIMIT'], answer: 'ROWS', why: { 'GROUPS BY': 'Nie ma takiej klauzuli (jest `GROUPS`, ale liczy grupy remisów).', LIMIT: 'LIMIT ogranicza wynik całego zapytania, nie ramkę.' } },
        { options: ['6', '7', 'UNBOUNDED'], answer: '6', why: { '7': '7 poprzednich + bieżący = 8 wierszy.', UNBOUNDED: 'To średnia od początku, nie krocząca.' } },
      ],
      explanation: '6 PRECEDING + CURRENT ROW = 7 wierszy.',
    },
    {
      id: 'q6.4.3',
      kind: 'bug',
      prompt: 'Saldo punktów karty pokazuje to samo saldo w dwóch wierszach z identycznym `created_at`. Gdzie poprawić?',
      fragments: [
        'SELECT txn_id, created_at, points,',
        '\n       SUM(points) OVER (ORDER BY created_at) AS balance',
        '\nFROM points_transactions',
        '\nWHERE card_id = 289;',
      ],
      bugIndex: 1,
      fixedSql: 'SELECT txn_id, created_at, points,\n       SUM(points) OVER (ORDER BY created_at, txn_id) AS balance\nFROM points_transactions\nWHERE card_id = 289;',
      explanation: 'Domyślna ramka RANGE sumuje wszystkie wiersze z tym samym `created_at` naraz. Dodaj kolumnę rozstrzygającą albo `ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW`.',
    },
    {
      id: 'q6.4.4',
      kind: 'choice',
      prompt: 'Obrót od początku roku dla każdego sklepu osobno, miesiąc po miesiącu. Które okno?',
      options: [
        { text: '`SUM(revenue) OVER (PARTITION BY store_id ORDER BY month)`', correct: true, why: 'Osobna suma narastająca dla każdego sklepu.' },
        { text: '`SUM(revenue) OVER (ORDER BY month)`', why: 'Sumuje wszystkie sklepy razem.' },
        { text: '`SUM(revenue) OVER (PARTITION BY store_id)`', why: 'Bez ORDER BY to suma całego półrocza w każdym wierszu.' },
      ],
      explanation: 'PARTITION BY = osobno dla…, ORDER BY = narastająco po…',
    },
    {
      id: 'q6.4.5',
      kind: 'choice',
      prompt: 'Dni sprzedaży w czerwcu nie obejmują niedziel niehandlowych. Co liczy `AVG(revenue) OVER (ORDER BY day ROWS BETWEEN 6 PRECEDING AND CURRENT ROW)`?',
      options: [
        { text: 'Średnią z 7 ostatnich **dni ze sprzedażą** — czasem z 8 dni kalendarza.', correct: true, why: 'ROWS liczy wiersze, a pustych dni nie ma w danych.' },
        { text: 'Średnią z 7 dni kalendarza.', why: 'Tak liczy `RANGE BETWEEN INTERVAL \'6 days\' PRECEDING AND CURRENT ROW`.' },
        { text: 'Średnią z całego czerwca.', why: 'Ramka jest ograniczona do 7 wierszy.' },
      ],
      explanation: 'Na rozmowie dopowiedz, czy „7 dni” to dni kalendarza, czy dni z danymi.',
    },
    {
      id: 'q6.4.6',
      kind: 'choice',
      prompt: 'Ile wierszy wchodzi do ramki `ROWS BETWEEN 2 PRECEDING AND 2 FOLLOWING` dla **pierwszego** wiersza okna?',
      options: [
        { text: '3: bieżący i 2 następne.', correct: true, why: 'Poprzednich nie ma, ramka się skraca.' },
        { text: '5', why: 'Pięć będzie dopiero od trzeciego wiersza.' },
        { text: '0 — wynik to NULL.', why: 'Ramka nie jest pusta, ma bieżący i następne wiersze.' },
      ],
      explanation: 'Na brzegach okna ramka jest krótsza, więc pierwsze średnie kroczące liczą się z mniejszej liczby wartości.',
    },
    {
      id: 'q6.4.7',
      kind: 'order',
      prompt: 'Ułóż ramkę „od początku okna do bieżącego wiersza, bez łączenia remisów”.',
      items: ['ROWS', 'BETWEEN', 'UNBOUNDED PRECEDING', 'AND', 'CURRENT ROW'],
      explanation: 'To jawny zapis zwykłej sumy narastającej, odporny na remisy.',
    },
  ],
  problems: [
    {
      id: 'p6.4.1',
      title: 'Licznik czerwca',
      difficulty: 1,
      story: 'Kierownik sieci chce widzieć, jak w czerwcu przybywało obrotu dzień po dniu.',
      task: "Dla dni czerwca 2026, w których były paragony (`issued_at` od 1 do 30 czerwca), zwróć **day** (`issued_at::date`), `revenue` (suma `total_amount` w całej sieci) i `running_revenue` — obrót od 1 czerwca do tego dnia włącznie. Posortuj po `day`. Tabela: `receipts`.",
      hints: ['CTE z sumą na dzień.', '`SUM(revenue) OVER (ORDER BY day)`'],
      solution: "WITH daily AS (\n  SELECT issued_at::date AS day, SUM(total_amount) AS revenue\n  FROM receipts\n  WHERE issued_at >= '2026-06-01' AND issued_at < '2026-07-01'\n  GROUP BY 1\n)\nSELECT day, revenue,\n       SUM(revenue) OVER (ORDER BY day) AS running_revenue\nFROM daily\nORDER BY day;",
      ordered: true,
      wrongSolutions: [
        "WITH daily AS (SELECT issued_at::date AS day, SUM(total_amount) AS revenue FROM receipts WHERE issued_at >= '2026-06-01' AND issued_at < '2026-07-01' GROUP BY 1) SELECT day, revenue, SUM(revenue) OVER () AS running_revenue FROM daily ORDER BY day;",
        "WITH daily AS (SELECT issued_at::date AS day, SUM(total_amount) AS revenue FROM receipts WHERE issued_at >= '2026-06-01' AND issued_at < '2026-07-01' GROUP BY 1) SELECT day, revenue, SUM(revenue) OVER (ORDER BY day DESC) AS running_revenue FROM daily ORDER BY day;",
      ],
    },
    {
      id: 'p6.4.2',
      title: 'Saldo punktów',
      difficulty: 2,
      story: 'Klient z kartą 289 reklamuje saldo punktów. Biuro obsługi chce prześledzić je transakcja po transakcji.',
      task: 'Dla transakcji punktowych karty `289` zwróć **txn_id**, **created_at**, **txn_type**, **points** i `balance` — saldo po tej transakcji (suma `points` od pierwszej transakcji do bieżącej włącznie). Kolejność transakcji: `created_at`, a przy tym samym czasie `txn_id`. Posortuj wynik tak samo. Tabela: `points_transactions`.',
      hints: ['`SUM(points) OVER (ORDER BY created_at, txn_id)`', 'Same `ORDER BY created_at` zsumuje razem transakcje z tą samą sekundą.'],
      solution: 'SELECT txn_id, created_at, txn_type, points,\n       SUM(points) OVER (ORDER BY created_at, txn_id) AS balance\nFROM points_transactions\nWHERE card_id = 289\nORDER BY created_at, txn_id;',
      ordered: true,
      wrongSolutions: [
        'SELECT txn_id, created_at, txn_type, points, SUM(points) OVER (ORDER BY created_at) AS balance FROM points_transactions WHERE card_id = 289 ORDER BY created_at, txn_id;',
        'SELECT txn_id, created_at, txn_type, points, SUM(points) OVER (ORDER BY txn_id DESC) AS balance FROM points_transactions WHERE card_id = 289 ORDER BY created_at, txn_id;',
      ],
      solutionNote: 'Z domyślną ramką RANGE wiersze z tym samym `created_at` dostają jedno saldo — po obu operacjach. Klient widziałby, że wydał punkty, których „jeszcze nie miał”.',
    },
    {
      id: 'p6.4.3',
      title: 'Wygładzony trend',
      difficulty: 2,
      story: 'Wykres dziennego obrotu skacze. Zarząd prosi o linię wygładzoną średnią kroczącą.',
      task: "Dla dni czerwca 2026 z paragonami zwróć **day**, `revenue` (obrót sieci w tym dniu) i `avg_7` — średnią `revenue` z bieżącego i **6 poprzednich wierszy** (dni ze sprzedażą), zaokrągloną do 2 miejsc. Posortuj po `day`. Tabela: `receipts`.",
      hints: ['CTE z obrotem dziennym jak w „Liczniku czerwca”.', '`AVG(revenue) OVER (ORDER BY day ROWS BETWEEN 6 PRECEDING AND CURRENT ROW)`'],
      solution: "WITH daily AS (\n  SELECT issued_at::date AS day, SUM(total_amount) AS revenue\n  FROM receipts\n  WHERE issued_at >= '2026-06-01' AND issued_at < '2026-07-01'\n  GROUP BY 1\n)\nSELECT day, revenue,\n       ROUND(AVG(revenue) OVER (ORDER BY day ROWS BETWEEN 6 PRECEDING AND CURRENT ROW), 2) AS avg_7\nFROM daily\nORDER BY day;",
      ordered: true,
      wrongSolutions: [
        "WITH daily AS (SELECT issued_at::date AS day, SUM(total_amount) AS revenue FROM receipts WHERE issued_at >= '2026-06-01' AND issued_at < '2026-07-01' GROUP BY 1) SELECT day, revenue, ROUND(AVG(revenue) OVER (ORDER BY day), 2) AS avg_7 FROM daily ORDER BY day;",
        "WITH daily AS (SELECT issued_at::date AS day, SUM(total_amount) AS revenue FROM receipts WHERE issued_at >= '2026-06-01' AND issued_at < '2026-07-01' GROUP BY 1) SELECT day, revenue, ROUND(AVG(revenue) OVER (ORDER BY day ROWS BETWEEN 7 PRECEDING AND CURRENT ROW), 2) AS avg_7 FROM daily ORDER BY day;",
      ],
      solutionNote: 'Bez ramki dostajesz średnią od początku miesiąca — z każdym dniem coraz bardziej płaską.',
    },
    {
      id: 'p6.4.4',
      title: 'Od początku roku',
      difficulty: 3,
      story: 'Raport YTD (year to date): każdy sklep widzi swój obrót w każdym miesiącu i ile uzbierał od stycznia.',
      task: "Dla każdego sklepu i każdego miesiąca 2026 roku, w którym sklep miał paragony (`issued_at` od 1 stycznia 2026), zwróć **store_id**, **month** (pierwszy dzień miesiąca jako data), `revenue` i `ytd_revenue` — obrót sklepu od stycznia do tego miesiąca włącznie — oraz `month_share_pct`: udział sklepu w obrocie **całej sieci w tym miesiącu** w procentach, zaokrąglony do 2 miejsc. Posortuj po `store_id`, potem `month`. Tabela: `receipts`.",
      hints: [
        'GROUP BY store_id i miesiąc.',
        'YTD: `SUM(SUM(total_amount)) OVER (PARTITION BY store_id ORDER BY month)`.',
        'Udział w miesiącu: okno z `PARTITION BY month` bez ORDER BY.',
      ],
      solution: "WITH sm AS (\n  SELECT store_id, date_trunc('month', issued_at)::date AS month, SUM(total_amount) AS revenue\n  FROM receipts\n  WHERE issued_at >= '2026-01-01'\n  GROUP BY store_id, 2\n)\nSELECT store_id, month, revenue,\n       SUM(revenue) OVER (PARTITION BY store_id ORDER BY month) AS ytd_revenue,\n       ROUND(100 * revenue / SUM(revenue) OVER (PARTITION BY month), 2) AS month_share_pct\nFROM sm\nORDER BY store_id, month;",
      ordered: true,
      wrongSolutions: [
        "WITH sm AS (SELECT store_id, date_trunc('month', issued_at)::date AS month, SUM(total_amount) AS revenue FROM receipts WHERE issued_at >= '2026-01-01' GROUP BY store_id, 2) SELECT store_id, month, revenue, SUM(revenue) OVER (ORDER BY month) AS ytd_revenue, ROUND(100 * revenue / SUM(revenue) OVER (PARTITION BY month), 2) AS month_share_pct FROM sm ORDER BY store_id, month;",
        "WITH sm AS (SELECT store_id, date_trunc('month', issued_at)::date AS month, SUM(total_amount) AS revenue FROM receipts WHERE issued_at >= '2026-01-01' GROUP BY store_id, 2) SELECT store_id, month, revenue, SUM(revenue) OVER (PARTITION BY store_id ORDER BY month) AS ytd_revenue, ROUND(100 * revenue / SUM(revenue) OVER (PARTITION BY month ORDER BY store_id), 2) AS month_share_pct FROM sm ORDER BY store_id, month;",
        "WITH sm AS (SELECT store_id, date_trunc('month', issued_at)::date AS month, SUM(total_amount) AS revenue FROM receipts GROUP BY store_id, 2), w AS (SELECT store_id, month, revenue, SUM(revenue) OVER (PARTITION BY store_id ORDER BY month) AS ytd_revenue, ROUND(100 * revenue / SUM(revenue) OVER (PARTITION BY month), 2) AS month_share_pct FROM sm) SELECT * FROM w WHERE month >= '2026-01-01' ORDER BY store_id, month;",
      ],
      solutionNote: 'Dwa różne okna w jednym zapytaniu: jedno narastające w sklepie, drugie całościowe w miesiącu. Trzecia pułapka filtruje rok dopiero piętro nad oknami, więc YTD liczy się od stycznia 2025.',
    },
  ],
};
