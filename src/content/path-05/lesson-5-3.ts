import type { Lesson } from '../types';

export const lesson53: Lesson = {
  id: '5.3',
  title: 'CTE (WITH)',
  summary: 'Nazwane kroki zapytania: czytelniej niż podzapytania w podzapytaniach.',
  sprite: 'scroll',
  card: {
    intro:
      '**CTE** (Common Table Expression) to podzapytanie z nazwą, zapisane **przed** głównym zapytaniem w klauzuli WITH. Zamiast zagnieżdżać nawiasy, układasz zapytanie w kroki czytane z góry na dół: najpierw policz to, potem z tego tamto. Na testach rekrutacyjnych CTE to najczęstszy sposób zapisu dłuższych rozwiązań, w Postgresie i w BigQuery tak samo.',
    blocks: [
      { kind: 'syntax', code: 'WITH krok1 AS (\n  SELECT …\n),\nkrok2 AS (\n  SELECT … FROM krok1 …     -- może korzystać z wcześniejszych CTE\n)\nSELECT …\nFROM krok2;' },
      {
        kind: 'example',
        title: 'Miesiące powyżej średniej',
        sql: "WITH monthly AS (\n  SELECT date_trunc('month', issued_at)::date AS month,\n         SUM(total_amount) AS revenue\n  FROM receipts\n  WHERE issued_at >= '2026-01-01'\n  GROUP BY 1\n)\nSELECT month, revenue\nFROM monthly\nWHERE revenue > (SELECT AVG(revenue) FROM monthly)\nORDER BY month;",
        note: 'CTE `monthly` jest użyte **dwa razy**: w FROM i w podzapytaniu. Z tabelą pochodną trzeba by przepisać ją dwukrotnie.',
      },
      {
        kind: 'example',
        title: 'Kilka kroków po kolei',
        sql: "WITH spend AS (\n  SELECT l.customer_id, SUM(r.total_amount) AS spend\n  FROM receipts AS r\n  JOIN loyalty_cards AS l ON l.card_id = r.card_id\n  WHERE r.issued_at >= '2026-01-01'\n  GROUP BY l.customer_id\n),\nsegments AS (\n  SELECT customer_id,\n         CASE WHEN spend >= 300 THEN 'duży'\n              WHEN spend >= 100 THEN 'średni'\n              ELSE 'mały' END AS segment\n  FROM spend\n)\nSELECT segment, COUNT(*) AS customers\nFROM segments\nGROUP BY segment;",
        note: 'Każdy krok można sprawdzić osobno: zamień końcowy SELECT na `SELECT * FROM spend` i zobacz wynik pośredni.',
      },
      {
        kind: 'table',
        headers: ['', 'Tabela pochodna (FROM (…) AS t)', 'CTE (WITH t AS (…))'],
        rows: [
          ['Kolejność czytania', 'od środka na zewnątrz', 'z góry na dół'],
          ['Użycie kilka razy', 'trzeba powtórzyć kod', 'raz zdefiniowane, wiele odwołań'],
          ['Rekurencja', 'nie', 'tak (WITH RECURSIVE, lekcja 5.4)'],
          ['Wynik', 'ten sam', 'ten sam'],
        ],
      },
      {
        kind: 'why',
        title: 'Czy CTE jest szybsze?',
        text: 'Zwykle nie jest ani szybsze, ani wolniejsze. Od Postgresa 12 planer wkleja CTE w zapytanie jak podzapytanie (chyba że użyjesz go kilka razy albo dopiszesz `AS MATERIALIZED`). W BigQuery CTE użyte dwa razy może być policzone dwa razy — i dwa razy zapłacisz za skan. CTE wybiera się dla czytelności.',
      },
      {
        kind: 'pitfall',
        text: 'Kolejne CTE oddziela **przecinek**, a słowo WITH pisze się tylko raz: `WITH a AS (…), b AS (…) SELECT …`. Drugie `WITH` przed `b` to błąd składni. Po ostatnim CTE nie ma przecinka.',
      },
      {
        kind: 'pitfall',
        text: 'CTE istnieje tylko w obrębie jednego zapytania. Po średniku już go nie ma — kolejne zapytanie musi zdefiniować je od nowa.',
      },
    ],
  },
  quiz: [
    {
      id: 'q5.3.1',
      kind: 'gap',
      prompt: 'Uzupełnij składnię dwóch CTE.',
      template: '{{0}} monthly AS (\n  SELECT … FROM receipts GROUP BY 1\n){{1}}\nbest AS (\n  SELECT * FROM monthly WHERE …\n)\nSELECT * FROM best;',
      gaps: [
        { options: ['WITH', 'CREATE', 'DECLARE'], answer: 'WITH', why: { CREATE: 'CREATE tworzy trwały obiekt w bazie, np. widok — CTE jest tymczasowe.', DECLARE: 'DECLARE to zmienne w skryptach (BigQuery), nie CTE.' } },
        { options: [',', ';', 'WITH'], answer: ',', why: { ';': 'Średnik kończy całe zapytanie — `best` nie zobaczy `monthly`.', WITH: 'WITH pisze się raz, na początku.' } },
      ],
      explanation: 'WITH raz, potem CTE oddzielone przecinkami, na końcu główny SELECT.',
    },
    {
      id: 'q5.3.2',
      kind: 'bug',
      prompt: 'Które miejsce psuje to zapytanie?',
      fragments: ['WITH spend AS (\n  SELECT card_id, SUM(total_amount) AS spend\n  FROM receipts\n  GROUP BY card_id\n),', '\nWITH top AS (\n  SELECT * FROM spend WHERE spend > 500\n)', '\nSELECT COUNT(*) FROM top;'],
      bugIndex: 1,
      fixedSql: 'WITH spend AS (\n  SELECT card_id, SUM(total_amount) AS spend\n  FROM receipts\n  GROUP BY card_id\n),\ntop AS (\n  SELECT * FROM spend WHERE spend > 500\n)\nSELECT COUNT(*) FROM top;',
      explanation: 'Drugie CTE nie dostaje własnego WITH — wystarczy przecinek po pierwszym.',
    },
    {
      id: 'q5.3.3',
      kind: 'choice',
      prompt: 'Główna przewaga CTE nad tabelą pochodną w FROM to:',
      options: [
        { text: 'Czytelność i możliwość odwołania się do tego samego kroku kilka razy.', correct: true, why: 'Tak — wynik jest ten sam, zmienia się zapis.' },
        { text: 'CTE zawsze działa szybciej.', why: 'Planer zwykle traktuje je jak podzapytanie. W BigQuery wielokrotne użycie może nawet kosztować więcej.' },
        { text: 'CTE zapisuje wynik w bazie na stałe.', why: 'CTE żyje tylko w jednym zapytaniu.' },
      ],
      explanation: 'Na rozmowie powiedz: „CTE dla czytelności; jeśli coś liczy się dwa razy, rozważę tabelę tymczasową”.',
    },
    {
      id: 'q5.3.4',
      kind: 'choice',
      prompt: 'Czy drugie CTE może korzystać z pierwszego, a pierwsze z drugiego?',
      sql: 'WITH a AS (SELECT … FROM b),\n     b AS (SELECT … FROM receipts)\nSELECT * FROM a;',
      options: [
        { text: 'Nie — CTE widzi tylko te zdefiniowane wcześniej. Tu będzie błąd, że `b` nie istnieje.', correct: true, why: 'Kolejność ma znaczenie (poza WITH RECURSIVE).' },
        { text: 'Tak, kolejność CTE nie ma znaczenia.', why: 'Ma — odwołania idą tylko „w górę”.' },
        { text: 'Tak, ale tylko w BigQuery.', why: 'W BigQuery obowiązuje ta sama zasada.' },
      ],
      explanation: 'Przestaw kroki tak, by każdy korzystał tylko z wcześniejszych.',
    },
    {
      id: 'q5.3.5',
      kind: 'order',
      prompt: 'Ułóż zapytanie „sklepy z obrotem w 2026 powyżej średniej sklepów”.',
      items: [
        'WITH store_rev AS (',
        "  SELECT store_id, SUM(total_amount) AS revenue FROM receipts WHERE issued_at >= '2026-01-01' GROUP BY store_id",
        ')',
        'SELECT store_id, revenue FROM store_rev',
        'WHERE revenue > (SELECT AVG(revenue) FROM store_rev);',
      ],
      explanation: 'CTE liczy obrót sklepów raz, a główne zapytanie używa go dwa razy.',
    },
    {
      id: 'q5.3.6',
      kind: 'choice',
      prompt: 'Porównujesz obrót sklepów w I półroczu 2025 i 2026 dwoma CTE: `h25` i `h26`. Sklep 8 otwarto we wrześniu 2025. Jak go nie zgubić?',
      options: [
        { text: '`FROM h26 LEFT JOIN h25 USING (store_id)` — sklep 8 zostanie, z NULL zamiast obrotu 2025.', correct: true, why: 'Bazą są sklepy z bieżącego okresu.' },
        { text: '`FROM h26 JOIN h25 USING (store_id)`', why: 'INNER JOIN wyrzuci sklep 8, bo nie ma go w `h25`.' },
        { text: '`FROM h25 LEFT JOIN h26 USING (store_id)`', why: 'Bazą jest 2025, a tam sklepu 8 nie ma — też zniknie.' },
      ],
      explanation: 'CTE łączysz jak zwykłe tabele — działają te same reguły JOIN-ów co w ścieżce 4.',
    },
    {
      id: 'q5.3.7',
      kind: 'choice',
      prompt: 'Jak najszybciej sprawdzić, co zwraca środkowe CTE w długim zapytaniu?',
      options: [
        { text: 'Podmienić końcowy SELECT na `SELECT * FROM nazwa_cte`.', correct: true, why: 'Reszta zapytania zostaje, a widzisz wynik pośredni.' },
        { text: 'Dopisać `PRINT nazwa_cte`.', why: 'W SQL nie ma takiej instrukcji.' },
        { text: 'Nie da się — CTE są widoczne tylko dla planera.', why: 'Da się. To najlepszy sposób debugowania długich zapytań.' },
      ],
      explanation: 'Sprawdzanie krok po kroku to główna zaleta CTE na teście z SQL.',
    },
  ],
  problems: [
    {
      id: 'p5.3.1',
      title: 'Dobre miesiące',
      difficulty: 1,
      story: 'Księgowa chce wiedzieć, które miesiące 2026 roku były lepsze niż przeciętny miesiąc.',
      task: "Policz obrót (`SUM(total_amount)`) w każdym miesiącu 2026 roku (`issued_at` od 1 stycznia 2026). Zwróć **month** (pierwszy dzień miesiąca jako data) i `revenue` tylko dla miesięcy, w których obrót był **większy niż średni** obrót miesięczny w tym okresie. Posortuj po `month`. Tabela: `receipts`.",
      hints: ["CTE: `WITH monthly AS (SELECT date_trunc('month', issued_at)::date AS month, SUM(total_amount) AS revenue …)`", 'W głównym zapytaniu: `WHERE revenue > (SELECT AVG(revenue) FROM monthly)`.'],
      solution: "WITH monthly AS (\n  SELECT date_trunc('month', issued_at)::date AS month,\n         SUM(total_amount) AS revenue\n  FROM receipts\n  WHERE issued_at >= '2026-01-01'\n  GROUP BY 1\n)\nSELECT month, revenue\nFROM monthly\nWHERE revenue > (SELECT AVG(revenue) FROM monthly)\nORDER BY month;",
      ordered: true,
      wrongSolutions: [
        "WITH monthly AS (SELECT date_trunc('month', issued_at)::date AS month, SUM(total_amount) AS revenue FROM receipts WHERE issued_at >= '2026-01-01' GROUP BY 1) SELECT month, revenue FROM monthly WHERE revenue > (SELECT AVG(total_amount) FROM receipts WHERE issued_at >= '2026-01-01') ORDER BY month;",
        "WITH monthly AS (SELECT date_trunc('month', issued_at)::date AS month, SUM(total_amount) AS revenue FROM receipts GROUP BY 1) SELECT month, revenue FROM monthly WHERE revenue > (SELECT AVG(revenue) FROM monthly) ORDER BY month;",
      ],
      solutionNote: 'Pierwsza pułapka porównuje miesiąc ze średnim **paragonem**, więc przechodzą wszystkie miesiące.',
    },
    {
      id: 'p5.3.2',
      title: 'Segmenty klientów',
      difficulty: 2,
      story: 'Marketing dzieli posiadaczy kart na segmenty według wydatków w 2026 roku.',
      task: "Policz wydatki każdego klienta w 2026 roku: suma `total_amount` paragonów (`issued_at` od 1 stycznia 2026) zapłaconych którąkolwiek z jego kart. Przypisz segment: `duży` (co najmniej 300), `średni` (co najmniej 100), `mały` (reszta). Zwróć **segment**, `customers` (liczba klientów) i `revenue` (suma ich wydatków). Posortuj malejąco po `revenue`. Tabele: `receipts`, `loyalty_cards`.",
      hints: [
        'Pierwsze CTE: wydatki na `l.customer_id` (paragony JOIN karty).',
        'Drugie CTE albo CASE w głównym zapytaniu: segment liczony od najwyższego progu (`WHEN spend >= 300 … WHEN spend >= 100 …`).',
        'Grupuj po klientach **przed** nadaniem segmentu — klient z dwiema kartami to jeden klient.',
      ],
      solution: "WITH spend AS (\n  SELECT l.customer_id, SUM(r.total_amount) AS spend\n  FROM receipts AS r\n  JOIN loyalty_cards AS l ON l.card_id = r.card_id\n  WHERE r.issued_at >= '2026-01-01'\n  GROUP BY l.customer_id\n),\nsegments AS (\n  SELECT customer_id, spend,\n         CASE WHEN spend >= 300 THEN 'duży'\n              WHEN spend >= 100 THEN 'średni'\n              ELSE 'mały' END AS segment\n  FROM spend\n)\nSELECT segment, COUNT(*) AS customers, SUM(spend) AS revenue\nFROM segments\nGROUP BY segment\nORDER BY revenue DESC;",
      ordered: true,
      wrongSolutions: [
        "WITH spend AS (SELECT r.card_id, SUM(r.total_amount) AS spend FROM receipts r WHERE r.card_id IS NOT NULL AND r.issued_at >= '2026-01-01' GROUP BY r.card_id) SELECT CASE WHEN spend >= 300 THEN 'duży' WHEN spend >= 100 THEN 'średni' ELSE 'mały' END AS segment, COUNT(*) AS customers, SUM(spend) AS revenue FROM spend GROUP BY 1 ORDER BY revenue DESC;",
        "WITH spend AS (SELECT l.customer_id, SUM(r.total_amount) AS spend FROM receipts r JOIN loyalty_cards l ON l.card_id = r.card_id WHERE r.issued_at >= '2026-01-01' GROUP BY l.customer_id) SELECT CASE WHEN spend >= 100 THEN 'średni' WHEN spend >= 300 THEN 'duży' ELSE 'mały' END AS segment, COUNT(*) AS customers, SUM(spend) AS revenue FROM spend GROUP BY 1 ORDER BY revenue DESC;",
      ],
      solutionNote: 'CASE zatrzymuje się na pierwszym spełnionym warunku, dlatego progi idą od najwyższego.',
    },
    {
      id: 'p5.3.3',
      title: 'Rok do roku',
      difficulty: 2,
      story: 'Zarząd porównuje pierwsze półrocze 2026 z pierwszym półroczem 2025. Sklep w Rzeszowie otwarto dopiero we wrześniu 2025 — też ma być w raporcie.',
      task: "Dla każdego sklepu, który ma paragony w I półroczu 2026 (`issued_at` od 1 stycznia do 30 czerwca 2026), zwróć **store_id**, `rev_2025` (obrót w I półroczu 2025), `rev_2026` (obrót w I półroczu 2026) i `growth_pct` — zmianę w procentach `100 * (rev_2026 - rev_2025) / rev_2025`, zaokrągloną do 2 miejsc. Gdy sklep nie ma obrotu w 2025, `rev_2025` i `growth_pct` mają być NULL. Posortuj po `store_id`. Tabela: `receipts`.",
      hints: [
        'Dwa CTE: `h25` i `h26`, każde z `SUM(total_amount)` na `store_id` w swoim półroczu.',
        'Bazą jest `h26`: `FROM h26 LEFT JOIN h25 USING (store_id)`.',
        'Dzielenie przez NULL daje NULL, więc `growth_pct` sam będzie pusty dla nowego sklepu.',
      ],
      solution: "WITH h25 AS (\n  SELECT store_id, SUM(total_amount) AS rev_2025\n  FROM receipts\n  WHERE issued_at >= '2025-01-01' AND issued_at < '2025-07-01'\n  GROUP BY store_id\n),\nh26 AS (\n  SELECT store_id, SUM(total_amount) AS rev_2026\n  FROM receipts\n  WHERE issued_at >= '2026-01-01' AND issued_at < '2026-07-01'\n  GROUP BY store_id\n)\nSELECT store_id, rev_2025, rev_2026,\n       ROUND(100 * (rev_2026 - rev_2025) / rev_2025, 2) AS growth_pct\nFROM h26\nLEFT JOIN h25 USING (store_id)\nORDER BY store_id;",
      ordered: true,
      wrongSolutions: [
        "WITH h25 AS (SELECT store_id, SUM(total_amount) AS rev_2025 FROM receipts WHERE issued_at >= '2025-01-01' AND issued_at < '2025-07-01' GROUP BY store_id), h26 AS (SELECT store_id, SUM(total_amount) AS rev_2026 FROM receipts WHERE issued_at >= '2026-01-01' AND issued_at < '2026-07-01' GROUP BY store_id) SELECT store_id, rev_2025, rev_2026, ROUND(100 * (rev_2026 - rev_2025) / rev_2025, 2) AS growth_pct FROM h26 JOIN h25 USING (store_id) ORDER BY store_id;",
        "WITH h25 AS (SELECT store_id, SUM(total_amount) AS rev_2025 FROM receipts WHERE issued_at >= '2025-01-01' AND issued_at < '2025-07-01' GROUP BY store_id), h26 AS (SELECT store_id, SUM(total_amount) AS rev_2026 FROM receipts WHERE issued_at >= '2026-01-01' AND issued_at < '2026-07-01' GROUP BY store_id) SELECT store_id, rev_2025, rev_2026, ROUND(100 * (rev_2026 - rev_2025) / rev_2026, 2) AS growth_pct FROM h26 LEFT JOIN h25 USING (store_id) ORDER BY store_id;",
      ],
      solutionNote: 'Sklep 5 (Kraków) stracił ponad 18% — w ścieżce 8 sprawdzisz, czy to prawdziwy spadek, czy dziura w danych.',
    },
    {
      id: 'p5.3.4',
      title: 'Klienci ponad przeciętną',
      difficulty: 3,
      story: 'Do programu VIP zaproszeni zostaną klienci, którzy w 2026 roku wydali co najmniej dwa razy więcej niż przeciętny posiadacz karty.',
      task: "Policz wydatki klientów w 2026 roku tak jak w zadaniu „Segmenty klientów”. Zwróć **customer_id**, **first_name**, **last_name** i `spend` klientów, których wydatki są **co najmniej dwa razy większe** niż średnie wydatki klienta z co najmniej jednym zakupem w 2026. Posortuj malejąco po `spend`. Tabele: `receipts`, `loyalty_cards`, `customers`.",
      hints: [
        'CTE `spend` jak w poprzednim zadaniu.',
        'Drugie CTE: `avg_spend AS (SELECT AVG(spend) AS a FROM spend)`, albo podzapytanie skalarne.',
        'Dołącz `customers`, by pokazać imię i nazwisko.',
      ],
      solution: "WITH spend AS (\n  SELECT l.customer_id, SUM(r.total_amount) AS spend\n  FROM receipts AS r\n  JOIN loyalty_cards AS l ON l.card_id = r.card_id\n  WHERE r.issued_at >= '2026-01-01'\n  GROUP BY l.customer_id\n),\navg_spend AS (\n  SELECT AVG(spend) AS a FROM spend\n)\nSELECT c.customer_id, c.first_name, c.last_name, s.spend\nFROM spend AS s\nJOIN customers AS c ON c.customer_id = s.customer_id\nCROSS JOIN avg_spend\nWHERE s.spend >= 2 * avg_spend.a\nORDER BY s.spend DESC;",
      ordered: true,
      wrongSolutions: [
        "WITH spend AS (SELECT l.customer_id, SUM(r.total_amount) AS spend FROM receipts r JOIN loyalty_cards l ON l.card_id = r.card_id WHERE r.issued_at >= '2026-01-01' GROUP BY l.customer_id) SELECT c.customer_id, c.first_name, c.last_name, s.spend FROM spend s JOIN customers c ON c.customer_id = s.customer_id WHERE s.spend >= 2 * (SELECT AVG(total_amount) FROM receipts WHERE card_id IS NOT NULL AND issued_at >= '2026-01-01') ORDER BY s.spend DESC;",
        "WITH spend AS (SELECT l.customer_id, SUM(r.total_amount) AS spend FROM receipts r JOIN loyalty_cards l ON l.card_id = r.card_id WHERE r.issued_at >= '2026-01-01' GROUP BY l.customer_id) SELECT c.customer_id, c.first_name, c.last_name, s.spend FROM spend s JOIN customers c ON c.customer_id = s.customer_id WHERE s.spend >= 2 * (SELECT AVG(spend) FROM spend) ORDER BY s.spend;",
      ],
      solutionNote: 'CROSS JOIN z jednowierszowym CTE dokleja średnią do każdego wiersza. Podzapytanie `(SELECT AVG(spend) FROM spend)` w WHERE da ten sam wynik.',
    },
  ],
};
