import type { Lesson } from '../types';

export const lesson72: Lesson = {
  id: '7.2',
  title: 'INTERSECT i EXCEPT',
  summary: 'Część wspólna i różnica dwóch wyników: kto był tu i tu, czego brakuje.',
  sprite: 'magnifier',
  card: {
    intro:
      '`INTERSECT` zwraca wiersze, które są w **obu** wynikach. `EXCEPT` zwraca wiersze z pierwszego wyniku, których **nie ma** w drugim. Obie operacje porównują całe wiersze (wszystkie kolumny naraz) i domyślnie usuwają duplikaty. Przy EXCEPT kolejność zapytań ma znaczenie: A EXCEPT B to nie to samo co B EXCEPT A.',
    blocks: [
      { kind: 'syntax', code: 'SELECT … FROM a\nINTERSECT            -- w A i w B\nSELECT … FROM b;\n\nSELECT … FROM a\nEXCEPT               -- w A, ale nie w B\nSELECT … FROM b;' },
      {
        kind: 'example',
        title: 'Produkty sprzedane i w styczniu, i w czerwcu',
        sql: "SELECT ri.product_id\nFROM receipt_items AS ri JOIN receipts AS r ON r.receipt_id = ri.receipt_id\nWHERE r.issued_at >= '2026-01-01' AND r.issued_at < '2026-02-01'\nINTERSECT\nSELECT ri.product_id\nFROM receipt_items AS ri JOIN receipts AS r ON r.receipt_id = ri.receipt_id\nWHERE r.issued_at >= '2026-06-01' AND r.issued_at < '2026-07-01';",
      },
      {
        kind: 'example',
        title: 'Miasta klientów bez naszego sklepu',
        sql: 'SELECT city FROM customers\nEXCEPT\nSELECT city FROM stores;',
        note: 'W wyniku jest też pusty wiersz — NULL. Klienci bez podanego miasta też „nie mają sklepu”.',
      },
      {
        kind: 'why',
        title: 'NULL w operacjach na zbiorach',
        text: 'W WHERE `NULL = NULL` nie jest prawdą. Operacje na zbiorach traktują jednak NULL-e jak **równe sobie** (tak samo jak DISTINCT i GROUP BY). Dlatego `EXCEPT` jest bezpieczny tam, gdzie `NOT IN` się wykłada, ale NULL może trafić do wyniku jako osobna wartość. Odfiltruj go, jeśli nie jest potrzebny.',
      },
      {
        kind: 'table',
        headers: ['Pytanie', 'Zbiory', 'Odpowiednik'],
        rows: [
          ['W A i w B', 'A INTERSECT B', 'WHERE EXISTS (…)'],
          ['W A, nie w B', 'A EXCEPT B', 'WHERE NOT EXISTS (…) / LEFT JOIN … IS NULL'],
          ['Różnice w obie strony', '(A EXCEPT B) UNION ALL (B EXCEPT A)', 'FULL JOIN … WHERE jedna strona IS NULL'],
        ],
      },
      {
        kind: 'pitfall',
        text: 'Zbiory porównują **tylko wybrane kolumny**. Żeby pokazać nazwę produktu przy różnicy, policz EXCEPT na samych `product_id`, a nazwy dołącz potem (CTE + JOIN albo `IN`). Dodanie `name` do obu części zmieni to, co porównujesz.',
      },
      {
        kind: 'pitfall',
        text: 'INTERSECT wiąże mocniej niż UNION i EXCEPT: `A UNION B INTERSECT C` to `A UNION (B INTERSECT C)`. Przy mieszaniu operacji używaj nawiasów. W BigQuery piszesz jawnie `INTERSECT DISTINCT` i `EXCEPT DISTINCT`.',
      },
    ],
  },
  quiz: [
    {
      id: 'q7.2.1',
      kind: 'choice',
      prompt: 'A = {1, 2, 3}, B = {2, 3, 4}. Co da `A EXCEPT B`?',
      options: [
        { text: '{1}', correct: true, why: 'Tylko 1 jest w A i nie ma go w B.' },
        { text: '{4}', why: 'To B EXCEPT A.' },
        { text: '{1, 4}', why: 'To różnica symetryczna — wymaga dwóch EXCEPT i UNION.' },
      ],
      explanation: 'EXCEPT nie jest przemienne: kolejność zapytań decyduje o wyniku.',
    },
    {
      id: 'q7.2.2',
      kind: 'gap',
      prompt: 'Uzupełnij: produkty sprzedane w 2025 roku, których nikt nie kupił w 2026.',
      template: "SELECT ri.product_id FROM receipt_items ri JOIN receipts r ON r.receipt_id = ri.receipt_id\nWHERE r.issued_at {{0}} '2026-01-01'\n{{1}}\nSELECT ri.product_id FROM receipt_items ri JOIN receipts r ON r.receipt_id = ri.receipt_id\nWHERE r.issued_at >= '2026-01-01';",
      gaps: [
        { options: ['<', '>=', '='], answer: '<', why: { '>=': 'Pierwsza część ma być rokiem 2025, czyli przed 1 stycznia 2026.', '=': 'Tylko paragony z dokładnie północy 1 stycznia.' } },
        { options: ['EXCEPT', 'INTERSECT', 'UNION'], answer: 'EXCEPT', why: { INTERSECT: 'Da produkty sprzedawane w obu latach.', UNION: 'Da wszystkie produkty z obu lat.' } },
      ],
      explanation: '„Były, a już nie ma” = stary okres EXCEPT nowy okres.',
    },
    {
      id: 'q7.2.3',
      kind: 'bug',
      prompt: 'Zapytanie miało zwrócić miasta, w których mieszkają klienci, a nie ma sklepu. Wynik zawiera jednak pusty wiersz. Gdzie poprawić?',
      fragments: ['SELECT city FROM customers', '\nEXCEPT', '\nSELECT city FROM stores;'],
      bugIndex: 0,
      fixedSql: 'SELECT city FROM customers WHERE city IS NOT NULL\nEXCEPT\nSELECT city FROM stores;',
      fragmentWhy: { 1: 'EXCEPT to dobra operacja — problem jest w danych pierwszej części.', 2: 'Sklepy zawsze mają miasto.' },
      explanation: 'EXCEPT traktuje NULL jak wartość, więc „brak miasta” trafia do wyniku. Odfiltruj NULL w pierwszej części.',
    },
    {
      id: 'q7.2.4',
      kind: 'choice',
      prompt: '`customers.city` ma NULL-e. Która wersja zwróci te same miasta co `SELECT city FROM customers WHERE city IS NOT NULL EXCEPT SELECT city FROM stores`?',
      options: [
        { text: '`SELECT DISTINCT city FROM customers c WHERE city IS NOT NULL AND NOT EXISTS (SELECT 1 FROM stores s WHERE s.city = c.city)`', correct: true, why: 'NOT EXISTS + DISTINCT + jawny filtr NULL — ten sam wynik.' },
        { text: '`SELECT city FROM customers WHERE city NOT IN (SELECT city FROM stores)`', why: 'Brakuje DISTINCT — każde miasto pojawi się tyle razy, ilu ma klientów.' },
        { text: '`SELECT city FROM customers c LEFT JOIN stores s USING (city) WHERE s.city IS NULL`', why: 'Też bez DISTINCT, a NULL-owe miasta klientów przejdą (nie mają pary).' },
      ],
      explanation: 'EXCEPT sam usuwa duplikaty. Odpowiedniki z NOT EXISTS i LEFT JOIN potrzebują DISTINCT.',
    },
    {
      id: 'q7.2.5',
      kind: 'choice',
      prompt: 'Co zwraca `SELECT product_id, name FROM a EXCEPT SELECT product_id, name FROM b`, jeśli w B produkt 7 ma inną nazwę niż w A?',
      options: [
        { text: 'Produkt 7 jest w wyniku, bo wiersz (7, nazwa z A) nie występuje w B.', correct: true, why: 'Porównywane są całe wiersze, nie sam klucz.' },
        { text: 'Produktu 7 nie ma w wyniku, bo `product_id` się zgadza.', why: 'EXCEPT nie wie, która kolumna jest kluczem.' },
        { text: 'Błąd — kolumny tekstowe nie mogą być porównywane.', why: 'Mogą.' },
      ],
      explanation: 'Przy EXCEPT wybieraj tylko kolumny, po których chcesz porównywać. Resztę dołącz później.',
    },
    {
      id: 'q7.2.6',
      kind: 'choice',
      prompt: 'Jak czyta się `A UNION B INTERSECT C`?',
      options: [
        { text: '`A UNION (B INTERSECT C)`', correct: true, why: 'INTERSECT ma wyższy priorytet.' },
        { text: '`(A UNION B) INTERSECT C`', why: 'Tak byłoby dopiero z nawiasami.' },
        { text: 'Błąd — nie wolno mieszać operacji.', why: 'Wolno, ale warto dodać nawiasy dla jasności.' },
      ],
      explanation: 'INTERSECT jest jak mnożenie, UNION i EXCEPT jak dodawanie i odejmowanie.',
    },
    {
      id: 'q7.2.7',
      kind: 'choice',
      prompt: 'A to lista klientów z zakupami w I kwartale (jeden wiersz na paragon), B — w II kwartale. Co policzy `SELECT COUNT(*) FROM (A INTERSECT B) t`?',
      options: [
        { text: 'Liczbę **różnych** klientów, którzy kupowali w obu kwartałach.', correct: true, why: 'INTERSECT usuwa duplikaty, więc każdy klient liczy się raz.' },
        { text: 'Liczbę paragonów tych klientów.', why: 'Paragony policzyłby JOIN. INTERSECT usuwa powtórzenia.' },
        { text: 'Liczbę klientów z I kwartału.', why: 'To COUNT z samego A (i to z duplikatami).' },
      ],
      explanation: 'Wersje z ALL (`INTERSECT ALL`, `EXCEPT ALL`) zachowują krotności — rzadko są tym, czego chcesz.',
    },
  ],
  problems: [
    {
      id: 'p7.2.1',
      title: 'Stali bywalcy półek',
      difficulty: 1,
      story: 'Kierownik asortymentu chce znać produkty, które sprzedawały się i na początku, i na końcu półrocza.',
      task: "Zwróć **product_id** produktów sprzedanych (występujących na liniach paragonów) **zarówno** w styczniu 2026, **jak i** w czerwcu 2026. Tabele: `receipts`, `receipt_items`.",
      hints: ['Dwa zapytania z `product_id` dla każdego miesiąca.', 'Połącz je przez `INTERSECT`.'],
      solution: "SELECT ri.product_id\nFROM receipt_items AS ri\nJOIN receipts AS r ON r.receipt_id = ri.receipt_id\nWHERE r.issued_at >= '2026-01-01' AND r.issued_at < '2026-02-01'\nINTERSECT\nSELECT ri.product_id\nFROM receipt_items AS ri\nJOIN receipts AS r ON r.receipt_id = ri.receipt_id\nWHERE r.issued_at >= '2026-06-01' AND r.issued_at < '2026-07-01';",
      ordered: false,
      wrongSolutions: [
        "SELECT ri.product_id FROM receipt_items ri JOIN receipts r ON r.receipt_id = ri.receipt_id WHERE r.issued_at >= '2026-01-01' AND r.issued_at < '2026-02-01' UNION SELECT ri.product_id FROM receipt_items ri JOIN receipts r ON r.receipt_id = ri.receipt_id WHERE r.issued_at >= '2026-06-01' AND r.issued_at < '2026-07-01';",
        "SELECT ri.product_id FROM receipt_items ri JOIN receipts r ON r.receipt_id = ri.receipt_id WHERE r.issued_at >= '2026-01-01' AND r.issued_at < '2026-02-01' INTERSECT ALL SELECT ri.product_id FROM receipt_items ri JOIN receipts r ON r.receipt_id = ri.receipt_id WHERE r.issued_at >= '2026-06-01' AND r.issued_at < '2026-07-01';",
      ],
      solutionNote: '`INTERSECT ALL` zostawia produkt tyle razy, ile razy minimalnie wystąpił w obu miesiącach — wynik pełen powtórzeń.',
    },
    {
      id: 'p7.2.2',
      title: 'Zniknięci z koszyków',
      difficulty: 2,
      story: 'Niektóre produkty sprzedawały się w 2025 roku, a w 2026 nikt ich nie kupił. Dział zakupów chce zdecydować, czy wycofać je z oferty.',
      task: "Zwróć **product_id** i **name** produktów sprzedanych w 2025 roku (`issued_at` przed 1 stycznia 2026), które **nie** zostały sprzedane w 2026 roku. Tabele: `receipts`, `receipt_items`, `products`.",
      hints: [
        'Różnicę policz na samych `product_id`: rok 2025 EXCEPT rok 2026.',
        'Nazwy dołącz potem: `WHERE product_id IN (…)` albo CTE z JOIN do `products`.',
      ],
      solution: "WITH gone AS (\n  SELECT ri.product_id\n  FROM receipt_items AS ri\n  JOIN receipts AS r ON r.receipt_id = ri.receipt_id\n  WHERE r.issued_at < '2026-01-01'\n  EXCEPT\n  SELECT ri.product_id\n  FROM receipt_items AS ri\n  JOIN receipts AS r ON r.receipt_id = ri.receipt_id\n  WHERE r.issued_at >= '2026-01-01'\n)\nSELECT p.product_id, p.name\nFROM gone AS g\nJOIN products AS p ON p.product_id = g.product_id;",
      ordered: false,
      wrongSolutions: [
        "WITH gone AS (SELECT ri.product_id FROM receipt_items ri JOIN receipts r ON r.receipt_id = ri.receipt_id WHERE r.issued_at >= '2026-01-01' EXCEPT SELECT ri.product_id FROM receipt_items ri JOIN receipts r ON r.receipt_id = ri.receipt_id WHERE r.issued_at < '2026-01-01') SELECT p.product_id, p.name FROM gone g JOIN products p ON p.product_id = g.product_id;",
        "SELECT p.product_id, p.name FROM products p WHERE NOT p.is_active;",
      ],
      solutionNote: 'Odwrócona kolejność daje produkty **nowe** w 2026. Flaga `is_active` to decyzja biznesowa, a nie fakt sprzedażowy — to nie to samo.',
    },
    {
      id: 'p7.2.3',
      title: 'Gdzie otworzyć sklep',
      difficulty: 2,
      story: 'Zarząd szuka miejsc na nowe sklepy. Pierwszy trop: miasta, w których mieszkają nasi klienci, a nie mamy tam sklepu.',
      task: 'Zwróć **city** — różne miasta z tabeli `customers`, w których **nie ma** żadnego sklepu (`stores`). Pomiń klientów bez podanego miasta. Posortuj alfabetycznie. Tabele: `customers`, `stores`.',
      hints: ['`SELECT city FROM customers … EXCEPT SELECT city FROM stores`', 'EXCEPT przepuści NULL jako osobną wartość — dodaj `WHERE city IS NOT NULL` w pierwszej części.'],
      solution: 'SELECT city FROM customers\nWHERE city IS NOT NULL\nEXCEPT\nSELECT city FROM stores\nORDER BY city;',
      ordered: true,
      wrongSolutions: [
        'SELECT city FROM customers EXCEPT SELECT city FROM stores ORDER BY city;',
        'SELECT city FROM customers WHERE city NOT IN (SELECT city FROM stores) ORDER BY city;',
      ],
      solutionNote: 'Wersja z NOT IN zwraca każde miasto tyle razy, ilu ma klientów. EXCEPT od razu daje unikalną listę.',
    },
    {
      id: 'p7.2.4',
      title: 'Audyt umów i zamówień',
      difficulty: 3,
      story: 'Kontrola wewnętrzna porównuje dwie listy par (dostawca, produkt): umowy obowiązujące w 2026 roku i zamówienia złożone w 2026 roku. Rozbieżności w obie strony trafią do raportu.',
      task: "Umowa obowiązuje w 2026, gdy `contracts.valid_to` jest nie wcześniejsze niż 1 stycznia 2026. Zamówienie z 2026 ma `purchase_orders.ordered_at` od 1 stycznia 2026. Zwróć **issue**, **supplier_id**, **product_id**, gdzie `issue` to:\n\n• `umowa bez zamówień` — para ma umowę obowiązującą w 2026, ale żadnego zamówienia z 2026,\n• `zamówienie bez umowy` — para ma zamówienie z 2026, ale żadnej umowy obowiązującej w 2026.\n\nPosortuj po `issue`, potem `supplier_id`, potem `product_id`. Tabele: `contracts`, `purchase_orders`.",
      hints: [
        'Dwa CTE: `c` (pary z umów 2026) i `o` (pary z zamówień 2026).',
        "`SELECT 'umowa bez zamówień' AS issue, * FROM (SELECT * FROM c EXCEPT SELECT * FROM o) x` — i symetrycznie.",
        'Obie różnice połącz `UNION ALL`, ORDER BY na końcu.',
      ],
      solution: "WITH c AS (\n  SELECT supplier_id, product_id FROM contracts WHERE valid_to >= '2026-01-01'\n),\no AS (\n  SELECT supplier_id, product_id FROM purchase_orders WHERE ordered_at >= '2026-01-01'\n)\nSELECT 'umowa bez zamówień' AS issue, supplier_id, product_id\nFROM (SELECT * FROM c EXCEPT SELECT * FROM o) AS x\nUNION ALL\nSELECT 'zamówienie bez umowy', supplier_id, product_id\nFROM (SELECT * FROM o EXCEPT SELECT * FROM c) AS y\nORDER BY issue, supplier_id, product_id;",
      ordered: true,
      wrongSolutions: [
        "WITH c AS (SELECT supplier_id, product_id FROM contracts), o AS (SELECT supplier_id, product_id FROM purchase_orders WHERE ordered_at >= '2026-01-01') SELECT 'umowa bez zamówień' AS issue, supplier_id, product_id FROM (SELECT * FROM c EXCEPT SELECT * FROM o) x UNION ALL SELECT 'zamówienie bez umowy', supplier_id, product_id FROM (SELECT * FROM o EXCEPT SELECT * FROM c) y ORDER BY issue, supplier_id, product_id;",
        "WITH c AS (SELECT supplier_id, product_id FROM contracts WHERE valid_to >= '2026-01-01'), o AS (SELECT supplier_id, product_id FROM purchase_orders WHERE ordered_at >= '2026-01-01') SELECT 'umowa bez zamówień' AS issue, supplier_id, product_id FROM (SELECT * FROM c EXCEPT SELECT * FROM o) x UNION ALL SELECT 'zamówienie bez umowy', supplier_id, product_id FROM (SELECT * FROM o EXCEPT SELECT * FROM o) y ORDER BY issue, supplier_id, product_id;",
        "WITH c AS (SELECT supplier_id FROM contracts WHERE valid_to >= '2026-01-01'), o AS (SELECT supplier_id FROM purchase_orders WHERE ordered_at >= '2026-01-01') SELECT 'umowa bez zamówień' AS issue, supplier_id, NULL::int AS product_id FROM (SELECT * FROM c EXCEPT SELECT * FROM o) x UNION ALL SELECT 'zamówienie bez umowy', supplier_id, NULL::int FROM (SELECT * FROM o EXCEPT SELECT * FROM c) y ORDER BY issue, supplier_id, product_id;",
      ],
      solutionNote: '26 par dostawca–produkt zamawiano w 2026 bez umowy obowiązującej w tym roku. W ścieżce 8 zbierzesz takie przypadki w raport jakości danych.',
    },
  ],
};
