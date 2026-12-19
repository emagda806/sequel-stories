import type { Lesson } from '../types';

export const lesson62: Lesson = {
  id: '6.2',
  title: 'Rankingi',
  summary: 'ROW_NUMBER, RANK, DENSE_RANK: top N w grupie i usuwanie duplikatów.',
  sprite: 'star',
  card: {
    intro:
      'Funkcje rankingowe numerują wiersze w oknie według `ORDER BY` w `OVER`. Różnią się tylko tym, co robią z **remisami**. To najczęstszy temat zadań z funkcji okna na rozmowach: „top 3 produkty w każdym sklepie”, „drugi najwyższy”, „ostatni rekord klienta”.',
    blocks: [
      { kind: 'syntax', code: 'ROW_NUMBER() OVER (PARTITION BY grupa ORDER BY kolumna DESC)\nRANK()       OVER (…)\nDENSE_RANK() OVER (…)' },
      {
        kind: 'table',
        headers: ['Cena', 'ROW_NUMBER', 'RANK', 'DENSE_RANK'],
        rows: [
          ['6.49', '1', '1', '1'],
          ['6.49', '2', '1', '1'],
          ['5.79', '3', '3', '2'],
          ['5.79', '4', '3', '2'],
          ['5.49', '5', '5', '3'],
        ],
      },
      {
        kind: 'example',
        title: 'Trzy rankingi obok siebie (Soki)',
        sql: 'SELECT name, list_price,\n       ROW_NUMBER() OVER (ORDER BY list_price DESC, product_id) AS rn,\n       RANK()       OVER (ORDER BY list_price DESC) AS rnk,\n       DENSE_RANK() OVER (ORDER BY list_price DESC) AS dense\nFROM products\nWHERE category_id = 52\nORDER BY list_price DESC, product_id;',
      },
      {
        kind: 'example',
        title: 'Top 3 produkty w każdym sklepie',
        sql: "WITH sales AS (\n  SELECT r.store_id, ri.product_id,\n         SUM(ri.quantity * ri.unit_price - ri.discount_amount) AS revenue\n  FROM receipt_items AS ri\n  JOIN receipts AS r ON r.receipt_id = ri.receipt_id\n  WHERE r.issued_at >= '2026-04-01'\n  GROUP BY r.store_id, ri.product_id\n),\nranked AS (\n  SELECT *, ROW_NUMBER() OVER (PARTITION BY store_id ORDER BY revenue DESC, product_id) AS rn\n  FROM sales\n)\nSELECT * FROM ranked WHERE rn <= 3 ORDER BY store_id, rn;",
        note: 'Schemat „top N w grupie”: policz, ponumeruj w CTE, odfiltruj piętro wyżej.',
      },
      {
        kind: 'table',
        headers: ['Pytanie', 'Funkcja'],
        rows: [
          ['dokładnie N wierszy na grupę, duplikaty do usunięcia', 'ROW_NUMBER (z rozstrzygnięciem remisu w ORDER BY)'],
          ['miejsce w zawodach: dwóch drugich, potem czwarty', 'RANK'],
          ['„druga najwyższa cena” — wartość, nie wiersz', 'DENSE_RANK'],
        ],
      },
      {
        kind: 'pitfall',
        text: 'ROW_NUMBER przy remisie nadaje numery w **dowolnej** kolejności — wynik może się zmieniać między uruchomieniami. Zawsze dopisz w ORDER BY kolumnę, która rozstrzyga remis, np. `ORDER BY revenue DESC, product_id`.',
      },
      {
        kind: 'pitfall',
        text: 'Filtr `WHERE rn <= 3` nie może stać w tym samym zapytaniu co ROW_NUMBER (okna liczą się po WHERE). W Postgresie potrzebne jest CTE albo podzapytanie. W BigQuery jest skrót `QUALIFY`, opisany niżej.',
      },
      {
        kind: 'why',
        title: 'QUALIFY w BigQuery: WHERE dla funkcji okna',
        text: '`QUALIFY` filtruje wiersze **po** policzeniu funkcji okna. Jest dla okien tym, czym `HAVING` dla agregatów. Dzięki temu „top N w grupie” i „ostatni rekord klienta” piszesz bez CTE.\n\nMa go BigQuery, a także Snowflake, Databricks i DuckDB. **PostgreSQL go nie ma**, dlatego tej aplikacji nie da się na nim uruchomić: przykłady poniżej są tylko do czytania.\n\nKolejność wykonania: FROM → WHERE → GROUP BY → HAVING → **funkcje okna → QUALIFY** → SELECT DISTINCT → ORDER BY → LIMIT.',
      },
      {
        kind: 'syntax',
        code: "-- PostgreSQL (i każdy SQL): okno w CTE, filtr piętro wyżej\nWITH ranked AS (\n  SELECT store_id, product_id, revenue,\n         ROW_NUMBER() OVER (PARTITION BY store_id ORDER BY revenue DESC, product_id) AS rn\n  FROM store_sales\n)\nSELECT store_id, product_id, revenue FROM ranked WHERE rn <= 3;\n\n-- BigQuery: to samo z QUALIFY\nSELECT store_id, product_id, revenue\nFROM store_sales\nQUALIFY ROW_NUMBER() OVER (PARTITION BY store_id ORDER BY revenue DESC, product_id) <= 3;",
      },
      {
        kind: 'table',
        headers: ['BigQuery', 'Do czego'],
        rows: [
          ['QUALIFY ROW_NUMBER() OVER (PARTITION BY customer_id ORDER BY issued_at DESC) = 1', 'ostatni rekord klienta, usuwanie duplikatów'],
          ['QUALIFY ROW_NUMBER() OVER (PARTITION BY store_id ORDER BY revenue DESC) <= 3', 'top 3 w każdej grupie'],
          ['QUALIFY RANK() OVER (PARTITION BY category_id ORDER BY list_price DESC) = 1', 'najdroższe w kategorii, z remisami'],
          ['QUALIFY total_amount > AVG(total_amount) OVER (PARTITION BY store_id)', 'wiersze powyżej średniej swojej grupy'],
          ['SELECT …, ROW_NUMBER() OVER (…) AS rn … QUALIFY rn = 1', 'okno z aliasem z SELECT, wtedy widać też rn w wyniku'],
        ],
      },
      {
        kind: 'pitfall',
        text: '`QUALIFY` nie zmienia tego, co widzi okno: okno liczy się na wierszach po WHERE. `WHERE issued_at >= \'2026-01-01\' QUALIFY ROW_NUMBER() OVER (PARTITION BY card_id ORDER BY issued_at) = 1` daje pierwszy paragon karty **w 2026 roku**, a nie pierwszy w ogóle. Żeby znaleźć karty, których pierwszy zakup był w 2026, ponumeruj wszystkie paragony, a warunek na rok dopisz do QUALIFY: `QUALIFY ROW_NUMBER() OVER (…) = 1 AND issued_at >= \'2026-01-01\'`.',
      },
      {
        kind: 'pitfall',
        text: 'Z `RANK` albo `DENSE_RANK` filtr `QUALIFY … <= 3` przepuszcza remisy, więc grupa może mieć więcej niż 3 wiersze. Dokładnie N wierszy daje tylko `ROW_NUMBER` z rozstrzygnięciem remisu.',
      },
    ],
  },
  quiz: [
    {
      id: 'q6.2.1',
      kind: 'choice',
      prompt: 'Ceny: 10, 10, 8, 7. Jakie wartości da `RANK() OVER (ORDER BY cena DESC)`?',
      options: [
        { text: '1, 1, 3, 4', correct: true, why: 'Remis dzieli miejsce, a kolejne miejsce przeskakuje.' },
        { text: '1, 1, 2, 3', why: 'Tak liczy DENSE_RANK.' },
        { text: '1, 2, 3, 4', why: 'Tak liczy ROW_NUMBER.' },
      ],
      explanation: 'RANK zostawia dziury po remisach, DENSE_RANK nie.',
    },
    {
      id: 'q6.2.2',
      kind: 'gap',
      prompt: 'Uzupełnij: najnowsza karta każdego klienta (dokładnie jedna).',
      template: 'WITH r AS (\n  SELECT customer_id, card_id,\n         {{0}} OVER (PARTITION BY {{1}} ORDER BY issued_at DESC, card_id DESC) AS rn\n  FROM loyalty_cards\n)\nSELECT customer_id, card_id FROM r WHERE rn = 1;',
      gaps: [
        { options: ['ROW_NUMBER()', 'RANK()', 'DENSE_RANK()'], answer: 'ROW_NUMBER()', why: { 'RANK()': 'Przy remisie dwie karty dostałyby 1. Tu remis rozstrzyga `card_id`, ale ROW_NUMBER gwarantuje jeden wiersz zawsze.', 'DENSE_RANK()': 'Jak RANK — przy remisie kilka wierszy z 1.' } },
        { options: ['customer_id', 'card_id', 'issued_at'], answer: 'customer_id', why: { card_id: 'Każda karta byłaby osobną grupą — wszystkie dostałyby 1.', issued_at: 'Grupowanie po dacie nie ma związku z klientem.' } },
      ],
      explanation: 'Deduplikacja: ROW_NUMBER w grupie klienta, najnowsza na górze, zostaw rn = 1.',
    },
    {
      id: 'q6.2.3',
      kind: 'bug',
      prompt: 'Zapytanie ma zwrócić top 3 produkty w każdym sklepie, ale kończy się błędem. Gdzie?',
      fragments: [
        'SELECT store_id, product_id, revenue,',
        '\n       ROW_NUMBER() OVER (PARTITION BY store_id ORDER BY revenue DESC, product_id) AS rn',
        '\nFROM store_sales',
        '\nWHERE rn <= 3;',
      ],
      bugIndex: 3,
      fixedSql: 'WITH ranked AS (\n  SELECT store_id, product_id, revenue,\n         ROW_NUMBER() OVER (PARTITION BY store_id ORDER BY revenue DESC, product_id) AS rn\n  FROM store_sales\n)\nSELECT * FROM ranked WHERE rn <= 3;',
      explanation: '`rn` powstaje po WHERE, więc WHERE go nie widzi. Opakuj w CTE (albo w BigQuery użyj QUALIFY).',
    },
    {
      id: 'q6.2.4',
      kind: 'choice',
      prompt: 'Druga najwyższa **cena** w kategorii Soki (ceny: 6.49, 6.49, 5.79, …). Która funkcja w warunku `= 2` da 5.79?',
      options: [
        { text: 'DENSE_RANK', correct: true, why: 'Dwa produkty po 6.49 mają 1, następna cena ma 2.' },
        { text: 'ROW_NUMBER', why: 'Numer 2 dostanie drugi produkt za 6.49.' },
        { text: 'RANK', why: 'Po remisie na 1 następna cena ma 3 — wartości 2 nie ma wcale.' },
      ],
      explanation: '„N-ta najwyższa wartość” = DENSE_RANK. Klasyk z rozmów.',
    },
    {
      id: 'q6.2.5',
      kind: 'choice',
      prompt: 'Dlaczego do ROW_NUMBER dopisuje się `product_id` w `ORDER BY revenue DESC, product_id`?',
      options: [
        { text: 'Żeby remisy w `revenue` zawsze rozstrzygały się tak samo i wynik był powtarzalny.', correct: true, why: 'Bez tego kolejność remisów jest dowolna.' },
        { text: 'Bo ROW_NUMBER wymaga dwóch kolumn.', why: 'Wystarczy jedna — ale wtedy wynik bywa niedeterministyczny.' },
        { text: 'Żeby sortować wynik końcowy.', why: 'ORDER BY w OVER ustala tylko numerację, nie kolejność wyniku.' },
      ],
      explanation: 'Kolejność wyniku ustala osobne ORDER BY na końcu zapytania.',
    },
    {
      id: 'q6.2.6',
      kind: 'choice',
      prompt: 'W BigQuery top 3 w grupie można zapisać bez CTE. Jak?',
      options: [
        { text: '`… QUALIFY ROW_NUMBER() OVER (PARTITION BY store_id ORDER BY revenue DESC) <= 3`', correct: true, why: 'QUALIFY filtruje po funkcjach okna — jak HAVING dla agregatów.' },
        { text: '`… HAVING ROW_NUMBER() OVER (…) <= 3`', why: 'HAVING działa przed oknami.' },
        { text: '`… LIMIT 3 PER store_id`', why: 'Nie ma takiej składni.' },
      ],
      explanation: 'W Postgresie QUALIFY nie istnieje — tam CTE z filtrem.',
    },
    {
      id: 'q6.2.8',
      kind: 'order',
      prompt: 'BigQuery: ułóż etapy wykonania zapytania z `GROUP BY`, funkcją okna i `QUALIFY`.',
      items: ['FROM / JOIN', 'WHERE', 'GROUP BY / HAVING', 'funkcje okna', 'QUALIFY', 'ORDER BY / LIMIT'],
      explanation: 'QUALIFY stoi zaraz po oknach: widzi ich wyniki, a WHERE i HAVING jeszcze nie.',
    },
    {
      id: 'q6.2.9',
      kind: 'choice',
      prompt: 'Pewna karta lojalnościowa ma 5 paragonów: 3 z 2025 roku i 2 z 2026 roku. Zapytanie w BigQuery: `SELECT * FROM receipts WHERE issued_at >= \'2026-01-01\' QUALIFY ROW_NUMBER() OVER (PARTITION BY card_id ORDER BY issued_at) = 1`. Który paragon tej karty zwróci?',
      options: [
        { text: 'Pierwszy paragon z 2026 roku.', correct: true, why: 'WHERE działa przed oknem, więc numeracja zaczyna się od paragonów z 2026.' },
        { text: 'Żaden, bo jego pierwszy paragon w ogóle jest z 2025 roku.', why: 'Tak byłoby, gdyby okno liczyło się przed WHERE. Liczy się po nim.' },
        { text: 'Najwcześniejszy paragon z 2025 roku.', why: 'Paragony z 2025 odpadają w WHERE, zanim powstanie numeracja.' },
      ],
      explanation: 'Okno widzi tylko wiersze po WHERE. Pierwszy paragon w ogóle wymagałby filtra na rok dopiero po rankingu: w CTE albo w QUALIFY.',
    },
    {
      id: 'q6.2.10',
      kind: 'choice',
      prompt: 'W kategorii 52 dwa najdroższe produkty kosztują po 6,49 zł, a trzeci 5,79 zł. Ile wierszy z tej kategorii zwróci w BigQuery `QUALIFY RANK() OVER (PARTITION BY category_id ORDER BY list_price DESC) = 1`?',
      options: [
        { text: '2', correct: true, why: 'Oba produkty po 6,49 zł mają RANK = 1.' },
        { text: '1', why: 'Jeden wiersz dałby `ROW_NUMBER() = 1`.' },
        { text: '3', why: 'Produkt za 5,79 zł ma RANK = 3.' },
      ],
      explanation: 'QUALIFY z RANK zostawia remisy. Dokładnie jeden wiersz na grupę daje ROW_NUMBER.',
    },
    {
      id: 'q6.2.7',
      kind: 'order',
      prompt: 'Ułóż kroki „top 3 produkty w każdym sklepie”.',
      items: [
        'CTE: sprzedaż na (sklep, produkt) z GROUP BY',
        'CTE: ROW_NUMBER() OVER (PARTITION BY sklep ORDER BY sprzedaż DESC, produkt)',
        'Główne zapytanie: WHERE rn <= 3',
        'ORDER BY sklep, rn',
      ],
      explanation: 'Agregacja, numeracja, filtr, sortowanie — schemat do zapamiętania.',
    },
  ],
  problems: [
    {
      id: 'p6.2.1',
      title: 'Podium sklepów',
      difficulty: 1,
      story: 'Na koniec półrocza zarząd chce ranking sklepów według obrotu.',
      task: "Zwróć **store_id**, `revenue` (suma `total_amount` z 2026 roku, `issued_at` od 1 stycznia 2026) i `place` — miejsce sklepu w rankingu malejąco po `revenue` (funkcja RANK). Posortuj po `place`. Tabela: `receipts`.",
      hints: ['GROUP BY store_id, obok `RANK() OVER (ORDER BY SUM(total_amount) DESC)`.'],
      solution: "SELECT store_id,\n       SUM(total_amount) AS revenue,\n       RANK() OVER (ORDER BY SUM(total_amount) DESC) AS place\nFROM receipts\nWHERE issued_at >= '2026-01-01'\nGROUP BY store_id\nORDER BY place;",
      ordered: true,
      wrongSolutions: [
        "SELECT store_id, SUM(total_amount) AS revenue, RANK() OVER (ORDER BY SUM(total_amount)) AS place FROM receipts WHERE issued_at >= '2026-01-01' GROUP BY store_id ORDER BY place;",
        "SELECT store_id, SUM(total_amount) AS revenue, RANK() OVER (ORDER BY store_id) AS place FROM receipts WHERE issued_at >= '2026-01-01' GROUP BY store_id ORDER BY place;",
      ],
    },
    {
      id: 'p6.2.2',
      title: 'Hity każdego sklepu',
      difficulty: 2,
      story: 'Każdy kierownik dostanie listę trzech produktów, które w II kwartale przyniosły jego sklepowi najwięcej pieniędzy.',
      task: "Dla linii paragonów z II kwartału 2026 (`issued_at` od 1 kwietnia do 30 czerwca) policz sprzedaż `quantity * unit_price - discount_amount` na (sklep, produkt). Zwróć dla każdego sklepu **3** produkty o największej sprzedaży: **store_id**, **product_id**, `revenue` i `rn` (1–3). Remis rozstrzyga mniejsze `product_id`. Posortuj po `store_id`, potem `rn`. Tabele: `receipts`, `receipt_items`.",
      hints: [
        'CTE `sales`: GROUP BY `r.store_id, ri.product_id`.',
        'CTE `ranked`: `ROW_NUMBER() OVER (PARTITION BY store_id ORDER BY revenue DESC, product_id)`.',
        'Na końcu `WHERE rn <= 3`.',
      ],
      solution: "WITH sales AS (\n  SELECT r.store_id, ri.product_id,\n         SUM(ri.quantity * ri.unit_price - ri.discount_amount) AS revenue\n  FROM receipt_items AS ri\n  JOIN receipts AS r ON r.receipt_id = ri.receipt_id\n  WHERE r.issued_at >= '2026-04-01' AND r.issued_at < '2026-07-01'\n  GROUP BY r.store_id, ri.product_id\n),\nranked AS (\n  SELECT store_id, product_id, revenue,\n         ROW_NUMBER() OVER (PARTITION BY store_id ORDER BY revenue DESC, product_id) AS rn\n  FROM sales\n)\nSELECT store_id, product_id, revenue, rn\nFROM ranked\nWHERE rn <= 3\nORDER BY store_id, rn;",
      ordered: true,
      wrongSolutions: [
        "WITH sales AS (SELECT r.store_id, ri.product_id, SUM(ri.quantity * ri.unit_price - ri.discount_amount) AS revenue FROM receipt_items ri JOIN receipts r ON r.receipt_id = ri.receipt_id WHERE r.issued_at >= '2026-04-01' AND r.issued_at < '2026-07-01' GROUP BY r.store_id, ri.product_id), ranked AS (SELECT store_id, product_id, revenue, ROW_NUMBER() OVER (ORDER BY revenue DESC, product_id) AS rn FROM sales) SELECT store_id, product_id, revenue, rn FROM ranked WHERE rn <= 3 ORDER BY store_id, rn;",
        "WITH sales AS (SELECT r.store_id, ri.product_id, SUM(ri.quantity * ri.unit_price - ri.discount_amount) AS revenue FROM receipt_items ri JOIN receipts r ON r.receipt_id = ri.receipt_id WHERE r.issued_at >= '2026-04-01' AND r.issued_at < '2026-07-01' GROUP BY r.store_id, ri.product_id), ranked AS (SELECT store_id, product_id, revenue, ROW_NUMBER() OVER (PARTITION BY store_id ORDER BY revenue, product_id) AS rn FROM sales) SELECT store_id, product_id, revenue, rn FROM ranked WHERE rn <= 3 ORDER BY store_id, rn;",
      ],
      solutionNote: 'Bez PARTITION BY ranking jest jeden dla całej sieci — dostaniesz 3 wiersze zamiast 24.',
    },
    {
      id: 'p6.2.3',
      title: 'Jedna karta na klienta',
      difficulty: 2,
      story: 'Część klientów ma dwie karty. Do wysyłki newslettera potrzebna jest tylko najnowsza.',
      task: 'Dla każdego klienta z kartą zwróć **customer_id**, **card_id** i **issued_at** jego **najnowszej** karty (największe `issued_at`; przy remisie większe `card_id`). Dokładnie jeden wiersz na klienta. Tabela: `loyalty_cards`.',
      hints: ['`ROW_NUMBER() OVER (PARTITION BY customer_id ORDER BY issued_at DESC, card_id DESC)` w CTE.', 'Zostaw `rn = 1`.'],
      solution: 'WITH ranked AS (\n  SELECT customer_id, card_id, issued_at,\n         ROW_NUMBER() OVER (PARTITION BY customer_id ORDER BY issued_at DESC, card_id DESC) AS rn\n  FROM loyalty_cards\n)\nSELECT customer_id, card_id, issued_at\nFROM ranked\nWHERE rn = 1;',
      ordered: false,
      wrongSolutions: [
        'WITH ranked AS (SELECT customer_id, card_id, issued_at, ROW_NUMBER() OVER (ORDER BY issued_at DESC, card_id DESC) AS rn FROM loyalty_cards) SELECT customer_id, card_id, issued_at FROM ranked WHERE rn = 1;',
        'WITH ranked AS (SELECT customer_id, card_id, issued_at, ROW_NUMBER() OVER (PARTITION BY customer_id ORDER BY issued_at, card_id) AS rn FROM loyalty_cards) SELECT customer_id, card_id, issued_at FROM ranked WHERE rn = 1;',
      ],
      solutionNote: 'Bez PARTITION BY numeracja jest jedna dla całej tabeli i zostaje jedna karta w ogóle. Kusi też `MAX(card_id), MAX(issued_at)` z GROUP BY — tu przypadkiem zadziała, ale ogólnie skleja kolumny z różnych wierszy.',
    },
    {
      id: 'p6.2.4',
      title: 'Wicemistrz ceny',
      difficulty: 3,
      story: 'Klasyczne pytanie z rozmowy: „podaj drugą najwyższą cenę w każdej kategorii”. Uwaga na remisy — dwa produkty z tą samą najwyższą ceną to wciąż jedna, pierwsza cena.',
      task: 'Dla każdej kategorii zwróć produkty, których `list_price` jest **drugą najwyższą różną ceną** w tej kategorii: **category_id**, **product_id**, **name**, **list_price**. Kategorie z jedną ceną pomiń, produkty bez kategorii też. Posortuj po `category_id`, potem `product_id`. Tabela: `products`.',
      hints: ['`DENSE_RANK() OVER (PARTITION BY category_id ORDER BY list_price DESC)`', 'Zostaw `= 2`. ROW_NUMBER i RANK potkną się na remisach.'],
      solution: 'WITH ranked AS (\n  SELECT category_id, product_id, name, list_price,\n         DENSE_RANK() OVER (PARTITION BY category_id ORDER BY list_price DESC) AS dr\n  FROM products\n  WHERE category_id IS NOT NULL\n)\nSELECT category_id, product_id, name, list_price\nFROM ranked\nWHERE dr = 2\nORDER BY category_id, product_id;',
      ordered: true,
      wrongSolutions: [
        'WITH ranked AS (SELECT category_id, product_id, name, list_price, ROW_NUMBER() OVER (PARTITION BY category_id ORDER BY list_price DESC, product_id) AS dr FROM products WHERE category_id IS NOT NULL) SELECT category_id, product_id, name, list_price FROM ranked WHERE dr = 2 ORDER BY category_id, product_id;',
        'WITH ranked AS (SELECT category_id, product_id, name, list_price, RANK() OVER (PARTITION BY category_id ORDER BY list_price DESC) AS dr FROM products WHERE category_id IS NOT NULL) SELECT category_id, product_id, name, list_price FROM ranked WHERE dr = 2 ORDER BY category_id, product_id;',
      ],
      solutionNote: 'W Sokach (52) dwa produkty kosztują po 6.49. ROW_NUMBER = 2 zwróci drugi z nich, RANK = 2 nie zwróci nic, dopiero DENSE_RANK da cenę 5.79.',
    },
  ],
};
