import type { Lesson } from '../types';

export const lesson65: Lesson = {
  id: '6.5',
  title: 'FIRST_VALUE, NTILE, udziały',
  summary: 'Pierwsza i ostatnia wartość w oknie, podział na kwartyle, analiza ABC.',
  sprite: 'cheese',
  card: {
    intro:
      'Ostatnia porcja funkcji okna: `FIRST_VALUE` i `LAST_VALUE` biorą wartość z pierwszego lub ostatniego wiersza ramki, `NTILE(n)` dzieli wiersze na `n` równych koszyków (kwartyle, decyle), a udział w grupie liczysz dzieleniem przez `SUM(…) OVER (PARTITION BY …)`. Razem z sumą narastającą dają klasyczną analizę ABC (Pareto).',
    blocks: [
      { kind: 'syntax', code: 'FIRST_VALUE(x) OVER (PARTITION BY … ORDER BY …)\nLAST_VALUE(x)  OVER (PARTITION BY … ORDER BY … ROWS BETWEEN UNBOUNDED PRECEDING AND UNBOUNDED FOLLOWING)\nNTILE(4)       OVER (ORDER BY …)                    -- 1, 2, 3, 4\nx / SUM(x)     OVER (PARTITION BY grupa)             -- udział w grupie' },
      {
        kind: 'example',
        title: 'Najtańszy produkt kategorii obok każdego produktu',
        sql: 'SELECT product_id, name, category_id, list_price,\n       FIRST_VALUE(name) OVER (PARTITION BY category_id ORDER BY list_price, product_id) AS cheapest\nFROM products\nWHERE category_id IS NOT NULL\nORDER BY category_id, list_price;',
      },
      {
        kind: 'example',
        title: 'Kwartyle klientów według wydatków',
        sql: "WITH spend AS (\n  SELECT l.customer_id, SUM(r.total_amount) AS spend\n  FROM receipts AS r\n  JOIN loyalty_cards AS l ON l.card_id = r.card_id\n  WHERE r.issued_at >= '2026-01-01'\n  GROUP BY l.customer_id\n)\nSELECT customer_id, spend,\n       NTILE(4) OVER (ORDER BY spend DESC, customer_id) AS quartile\nFROM spend\nORDER BY spend DESC;",
        note: 'NTILE dzieli po **liczbie wierszy**, nie po wartościach: 377 klientów to koszyki 95, 94, 94, 94. Pierwsze koszyki są o jeden większe.',
      },
      {
        kind: 'example',
        title: 'Udział produktu w sprzedaży jego kategorii',
        sql: "WITH sales AS (\n  SELECT p.category_id, ri.product_id,\n         SUM(ri.quantity * ri.unit_price - ri.discount_amount) AS revenue\n  FROM receipt_items AS ri\n  JOIN receipts AS r ON r.receipt_id = ri.receipt_id\n  JOIN products AS p ON p.product_id = ri.product_id\n  WHERE r.issued_at >= '2026-04-01'\n  GROUP BY p.category_id, ri.product_id\n)\nSELECT category_id, product_id, ROUND(revenue, 2) AS revenue,\n       ROUND(100 * revenue / SUM(revenue) OVER (PARTITION BY category_id), 2) AS share_pct\nFROM sales\nORDER BY category_id, share_pct DESC;",
      },
      {
        kind: 'why',
        title: 'Analiza ABC',
        text: 'Produkty sortuje się malejąco po sprzedaży i liczy **skumulowany udział**. Klasa A to produkty, które razem dają pierwsze 80% obrotu, B — kolejne 15%, C — reszta. Zwykle mała część asortymentu robi większość pieniędzy. To częste zadanie na testach dla analityków.',
      },
      {
        kind: 'pitfall',
        text: '`LAST_VALUE(x) OVER (ORDER BY …)` bez ramki zwraca **bieżący** wiersz, bo domyślna ramka kończy się na bieżącym wierszu. Dopisz `ROWS BETWEEN UNBOUNDED PRECEDING AND UNBOUNDED FOLLOWING` albo użyj `FIRST_VALUE` z odwróconym sortowaniem.',
      },
      {
        kind: 'pitfall',
        text: 'NTILE przy remisach może rozdzielić klientów z identycznymi wydatkami do różnych koszyków. Zawsze dodaj kolumnę rozstrzygającą w ORDER BY, żeby wynik był powtarzalny.',
      },
    ],
  },
  quiz: [
    {
      id: 'q6.5.1',
      kind: 'choice',
      prompt: 'Co zwróci `LAST_VALUE(name) OVER (PARTITION BY category_id ORDER BY list_price)` bez jawnej ramki?',
      options: [
        { text: 'Nazwę bieżącego produktu (lub ostatniego z remisem ceny).', correct: true, why: 'Domyślna ramka kończy się na bieżącym wierszu i jego remisach.' },
        { text: 'Nazwę najdroższego produktu w kategorii.', why: 'Tak byłoby z ramką do UNBOUNDED FOLLOWING.' },
        { text: 'Błąd — LAST_VALUE wymaga ramki.', why: 'Nie wymaga, ale bez niej rzadko daje to, czego chcesz.' },
      ],
      explanation: 'Najdroższy w kategorii: `FIRST_VALUE(name) OVER (… ORDER BY list_price DESC)` — bez kłopotu z ramką.',
    },
    {
      id: 'q6.5.2',
      kind: 'gap',
      prompt: 'Uzupełnij: udział produktu w sprzedaży jego kategorii.',
      template: 'SELECT product_id,\n       revenue / SUM(revenue) OVER ({{0}}) AS share\nFROM sales;',
      gaps: [
        { options: ['PARTITION BY category_id', 'ORDER BY category_id', ''], answer: 'PARTITION BY category_id', why: { 'ORDER BY category_id': 'ORDER BY daje sumę narastającą, nie sumę kategorii.', '': 'Puste OVER () to suma całej sprzedaży — udział w sklepie, nie w kategorii.' } },
      ],
      explanation: 'Mianownik udziału w grupie: SUM w oknie z PARTITION BY tej grupy, bez ORDER BY.',
    },
    {
      id: 'q6.5.3',
      kind: 'choice',
      prompt: '10 wierszy, `NTILE(4) OVER (ORDER BY x)`. Ile wierszy trafi do koszyków 1, 2, 3, 4?',
      options: [
        { text: '3, 3, 2, 2', correct: true, why: 'Reszta z dzielenia trafia do pierwszych koszyków.' },
        { text: '2, 2, 3, 3', why: 'Większe są pierwsze koszyki, nie ostatnie.' },
        { text: '2.5 w każdym', why: 'Wiersz nie może być w połowie koszyka.' },
      ],
      explanation: 'NTILE dzieli liczbę wierszy, nie zakres wartości.',
    },
    {
      id: 'q6.5.4',
      kind: 'bug',
      prompt: 'Zapytanie ma pokazać przy każdej transakcji karty 289 datę jej **ostatniej** transakcji, ale pokazuje bieżącą. Gdzie poprawić?',
      fragments: [
        'SELECT txn_id, created_at,',
        '\n       LAST_VALUE(created_at) OVER (ORDER BY created_at, txn_id) AS last_txn',
        '\nFROM points_transactions',
        '\nWHERE card_id = 289;',
      ],
      bugIndex: 1,
      fixedSql: 'SELECT txn_id, created_at,\n       LAST_VALUE(created_at) OVER (ORDER BY created_at, txn_id\n         ROWS BETWEEN UNBOUNDED PRECEDING AND UNBOUNDED FOLLOWING) AS last_txn\nFROM points_transactions\nWHERE card_id = 289;',
      explanation: 'Domyślna ramka kończy się na bieżącym wierszu. Prościej: `MAX(created_at) OVER ()`.',
    },
    {
      id: 'q6.5.5',
      kind: 'order',
      prompt: 'Ułóż kroki analizy ABC produktów.',
      items: [
        'Sprzedaż na produkt (GROUP BY)',
        'Sortowanie malejąco po sprzedaży w oknie',
        'Skumulowany udział: SUM(revenue) OVER (ORDER BY revenue DESC, product_id) / SUM(revenue) OVER ()',
        'CASE: A do 80%, B do 95%, C reszta',
        'GROUP BY klasa: liczba produktów i ich sprzedaż',
      ],
      explanation: 'Agregacja, okna, klasyfikacja, podsumowanie.',
    },
    {
      id: 'q6.5.6',
      kind: 'choice',
      multiple: true,
      prompt: 'Które zapisy dadzą przy każdym produkcie **najwyższą** cenę w jego kategorii? Zaznacz wszystkie.',
      options: [
        { text: '`MAX(list_price) OVER (PARTITION BY category_id)`', correct: true, why: 'Najprostsze.' },
        { text: '`FIRST_VALUE(list_price) OVER (PARTITION BY category_id ORDER BY list_price DESC)`', correct: true, why: 'Pierwszy wiersz przy malejącej cenie.' },
        { text: '`LAST_VALUE(list_price) OVER (PARTITION BY category_id ORDER BY list_price)`', why: 'Bez pełnej ramki zwraca cenę bieżącego wiersza.' },
      ],
      explanation: 'Gdy chodzi o samą wartość, MAX/MIN w oknie jest najpewniejszy. FIRST_VALUE przydaje się, gdy chcesz innej kolumny z tego wiersza (np. nazwy).',
    },
  ],
  problems: [
    {
      id: 'p6.5.1',
      title: 'Najtańsza alternatywa',
      difficulty: 1,
      story: 'Przy każdym produkcie w sklepie internetowym ma się pojawić podpowiedź „najtańszy w tej kategorii”.',
      task: 'Dla produktów z kategorią zwróć **product_id**, **name**, **category_id**, **list_price** i `cheapest` — nazwę **najtańszego** produktu w tej samej kategorii (przy remisie ceny: mniejsze `product_id`). Tabela: `products`.',
      hints: ['`FIRST_VALUE(name) OVER (PARTITION BY category_id ORDER BY list_price, product_id)`'],
      solution: 'SELECT product_id, name, category_id, list_price,\n       FIRST_VALUE(name) OVER (PARTITION BY category_id ORDER BY list_price, product_id) AS cheapest\nFROM products\nWHERE category_id IS NOT NULL;',
      ordered: false,
      wrongSolutions: [
        'SELECT product_id, name, category_id, list_price, LAST_VALUE(name) OVER (PARTITION BY category_id ORDER BY list_price DESC, product_id DESC) AS cheapest FROM products WHERE category_id IS NOT NULL;',
        'SELECT product_id, name, category_id, list_price, MIN(name) OVER (PARTITION BY category_id) AS cheapest FROM products WHERE category_id IS NOT NULL;',
      ],
      solutionNote: '`MIN(name)` to alfabetycznie pierwsza nazwa, a nie nazwa najtańszego produktu.',
    },
    {
      id: 'p6.5.2',
      title: 'Kto ciągnie kategorię',
      difficulty: 2,
      story: 'Menedżerka kategorii chce wiedzieć, jaki kawałek sprzedaży kategorii robi każdy produkt.',
      task: "Dla linii paragonów z II kwartału 2026 (`issued_at` od 1 kwietnia do 30 czerwca) policz sprzedaż `quantity * unit_price - discount_amount` na produkt. Zwróć **category_id**, **product_id**, `revenue` (zaokrąglone do 2 miejsc) i `share_pct` — udział produktu w sprzedaży **jego kategorii** w procentach, zaokrąglony do 2 miejsc. Pomiń produkty bez kategorii. Tabele: `receipts`, `receipt_items`, `products`.",
      hints: ['CTE `sales` na (category_id, product_id).', '`100 * revenue / SUM(revenue) OVER (PARTITION BY category_id)`'],
      solution: "WITH sales AS (\n  SELECT p.category_id, ri.product_id,\n         SUM(ri.quantity * ri.unit_price - ri.discount_amount) AS revenue\n  FROM receipt_items AS ri\n  JOIN receipts AS r ON r.receipt_id = ri.receipt_id\n  JOIN products AS p ON p.product_id = ri.product_id\n  WHERE r.issued_at >= '2026-04-01' AND r.issued_at < '2026-07-01'\n    AND p.category_id IS NOT NULL\n  GROUP BY p.category_id, ri.product_id\n)\nSELECT category_id, product_id, ROUND(revenue, 2) AS revenue,\n       ROUND(100 * revenue / SUM(revenue) OVER (PARTITION BY category_id), 2) AS share_pct\nFROM sales;",
      ordered: false,
      wrongSolutions: [
        "WITH sales AS (SELECT p.category_id, ri.product_id, SUM(ri.quantity * ri.unit_price - ri.discount_amount) AS revenue FROM receipt_items ri JOIN receipts r ON r.receipt_id = ri.receipt_id JOIN products p ON p.product_id = ri.product_id WHERE r.issued_at >= '2026-04-01' AND r.issued_at < '2026-07-01' AND p.category_id IS NOT NULL GROUP BY p.category_id, ri.product_id) SELECT category_id, product_id, ROUND(revenue, 2) AS revenue, ROUND(100 * revenue / SUM(revenue) OVER (), 2) AS share_pct FROM sales;",
        "WITH sales AS (SELECT p.category_id, ri.product_id, SUM(ri.quantity * ri.unit_price - ri.discount_amount) AS revenue FROM receipt_items ri JOIN receipts r ON r.receipt_id = ri.receipt_id JOIN products p ON p.product_id = ri.product_id WHERE r.issued_at >= '2026-04-01' AND r.issued_at < '2026-07-01' AND p.category_id IS NOT NULL GROUP BY p.category_id, ri.product_id) SELECT category_id, product_id, ROUND(revenue, 2) AS revenue, ROUND(100 * revenue / SUM(revenue) OVER (PARTITION BY category_id ORDER BY revenue), 2) AS share_pct FROM sales;",
      ],
      solutionNote: 'Kontrola: udziały w każdej kategorii sumują się do około 100.',
    },
    {
      id: 'p6.5.3',
      title: 'Kwartyle klientów',
      difficulty: 2,
      story: 'Marketing chce porównać cztery równoliczne grupy klientów — od najbardziej do najmniej wydających.',
      task: "Policz wydatki klientów w 2026 roku (suma `total_amount` paragonów z ich kart, `issued_at` od 1 stycznia 2026). Podziel klientów na 4 kwartyle funkcją `NTILE(4)` malejąco po wydatkach (remis rozstrzyga mniejsze `customer_id`). Zwróć **quartile**, `customers` (liczba), `min_spend`, `max_spend` i `avg_spend` (zaokrąglone do 2 miejsc). Posortuj po `quartile`. Tabele: `receipts`, `loyalty_cards`.",
      hints: [
        'CTE `spend` na `l.customer_id`.',
        'CTE `q`: `NTILE(4) OVER (ORDER BY spend DESC, customer_id) AS quartile`.',
        'Na końcu GROUP BY quartile.',
      ],
      solution: "WITH spend AS (\n  SELECT l.customer_id, SUM(r.total_amount) AS spend\n  FROM receipts AS r\n  JOIN loyalty_cards AS l ON l.card_id = r.card_id\n  WHERE r.issued_at >= '2026-01-01'\n  GROUP BY l.customer_id\n),\nq AS (\n  SELECT customer_id, spend,\n         NTILE(4) OVER (ORDER BY spend DESC, customer_id) AS quartile\n  FROM spend\n)\nSELECT quartile,\n       COUNT(*) AS customers,\n       MIN(spend) AS min_spend,\n       MAX(spend) AS max_spend,\n       ROUND(AVG(spend), 2) AS avg_spend\nFROM q\nGROUP BY quartile\nORDER BY quartile;",
      ordered: true,
      wrongSolutions: [
        "WITH spend AS (SELECT l.customer_id, SUM(r.total_amount) AS spend FROM receipts r JOIN loyalty_cards l ON l.card_id = r.card_id WHERE r.issued_at >= '2026-01-01' GROUP BY l.customer_id), q AS (SELECT customer_id, spend, NTILE(4) OVER (ORDER BY spend, customer_id) AS quartile FROM spend) SELECT quartile, COUNT(*) AS customers, MIN(spend) AS min_spend, MAX(spend) AS max_spend, ROUND(AVG(spend), 2) AS avg_spend FROM q GROUP BY quartile ORDER BY quartile;",
        "WITH spend AS (SELECT r.card_id AS customer_id, SUM(r.total_amount) AS spend FROM receipts r WHERE r.card_id IS NOT NULL AND r.issued_at >= '2026-01-01' GROUP BY r.card_id), q AS (SELECT customer_id, spend, NTILE(4) OVER (ORDER BY spend DESC, customer_id) AS quartile FROM spend) SELECT quartile, COUNT(*) AS customers, MIN(spend) AS min_spend, MAX(spend) AS max_spend, ROUND(AVG(spend), 2) AS avg_spend FROM q GROUP BY quartile ORDER BY quartile;",
      ],
      solutionNote: 'Kwartyl 1 ma 95 klientów, pozostałe po 94. Zwróć uwagę, jak bardzo średnia pierwszego kwartyla odstaje od reszty.',
    },
    {
      id: 'p6.5.4',
      title: 'Analiza ABC',
      difficulty: 3,
      story: 'Zarząd chce wiedzieć, ile produktów naprawdę robi obrót. Klasyczna analiza ABC za II kwartał 2026.',
      task: "Policz sprzedaż `quantity * unit_price - discount_amount` każdego produktu w II kwartale 2026 (`issued_at` od 1 kwietnia do 30 czerwca). Posortuj produkty malejąco po sprzedaży (remis: mniejsze `product_id`) i policz **skumulowany udział** `cum_pct` = suma sprzedaży od pierwszego produktu do bieżącego włącznie / sprzedaż wszystkich produktów * 100. Klasa: `A`, gdy skumulowany udział **przed** dodaniem produktu (`cum_pct` minus jego własny udział) jest mniejszy niż 80; `B`, gdy jest mniejszy niż 95; w pozostałych przypadkach `C`. Zwróć **class**, `products` (liczba produktów) i `revenue` (ich sprzedaż, zaokrąglona do 2 miejsc). Posortuj po `class`. Tabele: `receipts`, `receipt_items`.",
      hints: [
        'CTE `sales` na produkt, CTE `cum` z `SUM(revenue) OVER (ORDER BY revenue DESC, product_id ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW)` i `SUM(revenue) OVER ()`.',
        'Udział przed produktem: `100 * (running - revenue) / total`.',
        'CASE na tym udziale, potem GROUP BY klasa.',
      ],
      solution: "WITH sales AS (\n  SELECT ri.product_id,\n         SUM(ri.quantity * ri.unit_price - ri.discount_amount) AS revenue\n  FROM receipt_items AS ri\n  JOIN receipts AS r ON r.receipt_id = ri.receipt_id\n  WHERE r.issued_at >= '2026-04-01' AND r.issued_at < '2026-07-01'\n  GROUP BY ri.product_id\n),\ncum AS (\n  SELECT product_id, revenue,\n         100 * (SUM(revenue) OVER (ORDER BY revenue DESC, product_id ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW) - revenue)\n           / SUM(revenue) OVER () AS pct_before\n  FROM sales\n),\nabc AS (\n  SELECT product_id, revenue,\n         CASE WHEN pct_before < 80 THEN 'A'\n              WHEN pct_before < 95 THEN 'B'\n              ELSE 'C' END AS class\n  FROM cum\n)\nSELECT class, COUNT(*) AS products, ROUND(SUM(revenue), 2) AS revenue\nFROM abc\nGROUP BY class\nORDER BY class;",
      ordered: true,
      wrongSolutions: [
        "WITH sales AS (SELECT ri.product_id, SUM(ri.quantity * ri.unit_price - ri.discount_amount) AS revenue FROM receipt_items ri JOIN receipts r ON r.receipt_id = ri.receipt_id WHERE r.issued_at >= '2026-04-01' AND r.issued_at < '2026-07-01' GROUP BY ri.product_id), cum AS (SELECT product_id, revenue, 100 * (SUM(revenue) OVER (ORDER BY revenue, product_id) - revenue) / SUM(revenue) OVER () AS pct_before FROM sales), abc AS (SELECT product_id, revenue, CASE WHEN pct_before < 80 THEN 'A' WHEN pct_before < 95 THEN 'B' ELSE 'C' END AS class FROM cum) SELECT class, COUNT(*) AS products, ROUND(SUM(revenue), 2) AS revenue FROM abc GROUP BY class ORDER BY class;",
        "WITH sales AS (SELECT ri.product_id, SUM(ri.quantity * ri.unit_price - ri.discount_amount) AS revenue FROM receipt_items ri JOIN receipts r ON r.receipt_id = ri.receipt_id WHERE r.issued_at >= '2026-04-01' AND r.issued_at < '2026-07-01' GROUP BY ri.product_id), cum AS (SELECT product_id, revenue, 100 * SUM(revenue) OVER (ORDER BY revenue DESC, product_id) / SUM(revenue) OVER () AS pct_before FROM sales), abc AS (SELECT product_id, revenue, CASE WHEN pct_before < 80 THEN 'A' WHEN pct_before < 95 THEN 'B' ELSE 'C' END AS class FROM cum) SELECT class, COUNT(*) AS products, ROUND(SUM(revenue), 2) AS revenue FROM abc GROUP BY class ORDER BY class;",
      ],
      solutionNote: 'Wynik: 90 z 247 sprzedanych produktów robi 80% obrotu. Liczenie udziału **przed** produktem sprawia, że produkt, który przekracza próg 80%, wciąż jest w klasie A. Rosnące sortowanie (pierwsza pułapka) odwraca całą analizę.',
    },
  ],
};
