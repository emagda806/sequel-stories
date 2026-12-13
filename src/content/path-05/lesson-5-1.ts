import type { Lesson } from '../types';

export const lesson51: Lesson = {
  id: '5.1',
  title: 'Podzapytania',
  summary: 'Zapytanie w zapytaniu: w WHERE, w SELECT i w FROM.',
  sprite: 'crate',
  card: {
    intro:
      '**Podzapytanie** to SELECT w nawiasach wewnątrz innego zapytania. Najpierw liczy się środek, potem zewnętrzne zapytanie używa jego wyniku. Rodzaj podzapytania zależy od tego, co zwraca: jedną wartość, listę albo całą tabelę.',
    blocks: [
      {
        kind: 'table',
        headers: ['Zwraca', 'Gdzie', 'Przykład'],
        rows: [
          ['jedną wartość (skalar)', 'WHERE, SELECT', '`WHERE list_price > (SELECT AVG(list_price) FROM products)`'],
          ['jedną kolumnę, wiele wierszy', 'WHERE … IN', '`WHERE supplier_id IN (SELECT supplier_id FROM suppliers WHERE city = \'Łódź\')`'],
          ['tabelę', 'FROM (tabela pochodna)', '`FROM (SELECT …) AS t`'],
        ],
      },
      {
        kind: 'example',
        title: 'Droższe niż średnia',
        sql: 'SELECT product_id, name, list_price\nFROM products\nWHERE list_price > (SELECT AVG(list_price) FROM products)\nORDER BY list_price DESC;',
        note: 'Średniej nie da się wpisać do WHERE wprost (`WHERE list_price > AVG(list_price)` to błąd). Podzapytanie liczy ją osobno.',
      },
      {
        kind: 'example',
        title: 'Lista z podzapytania: IN',
        sql: "SELECT product_id, name\nFROM products\nWHERE product_id IN (\n  SELECT product_id\n  FROM contracts\n  WHERE supplier_id IN (SELECT supplier_id FROM suppliers WHERE city = 'Łódź')\n);",
        note: 'Podzapytania można zagnieżdżać. IN nie powiela wierszy, nawet gdy produkt ma kilka umów.',
      },
      {
        kind: 'example',
        title: 'Udział w całości: skalar w SELECT',
        sql: "SELECT store_id,\n       SUM(total_amount) AS revenue,\n       ROUND(100 * SUM(total_amount) / (SELECT SUM(total_amount) FROM receipts WHERE issued_at >= '2026-01-01'), 2) AS share_pct\nFROM receipts\nWHERE issued_at >= '2026-01-01'\nGROUP BY store_id;",
        note: 'Podzapytanie w SELECT zwraca tę samą liczbę dla każdego wiersza: obrót całej sieci. Warunek na datę musi być w obu miejscach.',
      },
      {
        kind: 'example',
        title: 'Agregat z agregatu: tabela pochodna w FROM',
        sql: "SELECT store_id, ROUND(AVG(day_revenue), 2) AS avg_day_revenue\nFROM (\n  SELECT store_id, issued_at::date AS day, SUM(total_amount) AS day_revenue\n  FROM receipts\n  WHERE issued_at >= '2026-06-01'\n  GROUP BY store_id, issued_at::date\n) AS daily\nGROUP BY store_id;",
        note: 'Średnia dziennego obrotu wymaga dwóch kroków: najpierw suma na dzień, potem średnia z tych sum. `AVG(SUM(…))` w jednym zapytaniu to błąd.',
      },
      {
        kind: 'why',
        title: 'Skalar musi być jeden',
        text: 'Podzapytanie po `=`, `>` albo w SELECT musi zwrócić **najwyżej jeden wiersz**. Gdy zwróci kilka, Postgres zgłosi błąd „more than one row returned by a subquery”. Gdy nie zwróci nic, wynikiem jest NULL.',
      },
      {
        kind: 'pitfall',
        text: 'Tabela pochodna w FROM **musi mieć alias** w Postgresie: `FROM (SELECT …) AS daily`. Bez aliasu jest błąd składni. Kolumny wyliczone w środku (np. `SUM(…)`) też nazwij, inaczej nie odwołasz się do nich na zewnątrz.',
      },
      {
        kind: 'pitfall',
        text: '`NOT IN (podzapytanie)` zwraca zero wierszy, gdy podzapytanie zawiera choć jeden NULL (lekcja 4.4). Przy NOT IN dopisz `WHERE kolumna IS NOT NULL` albo użyj NOT EXISTS (lekcja 5.2).',
      },
    ],
  },
  quiz: [
    {
      id: 'q5.1.1',
      kind: 'gap',
      prompt: 'Uzupełnij: produkty droższe niż średnia cena katalogowa.',
      template: 'SELECT name, list_price\nFROM products\nWHERE list_price > {{0}};',
      gaps: [
        {
          options: ['(SELECT AVG(list_price) FROM products)', 'AVG(list_price)', '(SELECT list_price FROM products)'],
          answer: '(SELECT AVG(list_price) FROM products)',
          why: {
            'AVG(list_price)': 'Funkcji agregującej nie wolno użyć w WHERE — WHERE działa na pojedynczych wierszach.',
            '(SELECT list_price FROM products)': 'To zwraca 269 wierszy, a po `>` potrzebna jest jedna wartość. Błąd: more than one row.',
          },
        },
      ],
      explanation: 'Skalar w nawiasach liczy się raz, a potem każdy wiersz jest z nim porównywany.',
    },
    {
      id: 'q5.1.2',
      kind: 'choice',
      prompt: 'Co się stanie, gdy podzapytanie po `=` zwróci 3 wiersze?',
      sql: "SELECT * FROM products\nWHERE category_id = (SELECT category_id FROM categories WHERE parent_category_id = 1);",
      options: [
        { text: 'Błąd: more than one row returned by a subquery.', correct: true, why: 'Po `=` musi być jedna wartość. Nabiał ma kilka podkategorii.' },
        { text: 'Postgres weźmie pierwszy wiersz.', why: 'Nie zgaduje — zgłasza błąd.' },
        { text: 'Zadziała jak IN.', why: 'Tak działa dopiero `IN (…)` albo `= ANY (…)`.' },
      ],
      explanation: 'Gdy podzapytanie może zwrócić kilka wierszy, użyj IN.',
    },
    {
      id: 'q5.1.3',
      kind: 'bug',
      prompt: 'Zapytanie ma policzyć średni dzienny obrót sklepu, ale kończy się błędem. Który fragment jest winny?',
      fragments: [
        'SELECT store_id, AVG(day_revenue)',
        '\nFROM (\n  SELECT store_id, issued_at::date AS day, SUM(total_amount) AS day_revenue\n  FROM receipts\n  GROUP BY store_id, issued_at::date\n)',
        '\nGROUP BY store_id;',
      ],
      bugIndex: 1,
      fixedSql: 'SELECT store_id, AVG(day_revenue)\nFROM (\n  SELECT store_id, issued_at::date AS day, SUM(total_amount) AS day_revenue\n  FROM receipts\n  GROUP BY store_id, issued_at::date\n) AS daily\nGROUP BY store_id;',
      fragmentWhy: { 0: 'Kolumna `day_revenue` istnieje — nazwano ją w środku.', 2: 'Grupowanie po sklepie jest tu właściwe.' },
      explanation: 'Tabela pochodna w FROM potrzebuje aliasu: `) AS daily`.',
    },
    {
      id: 'q5.1.4',
      kind: 'choice',
      prompt: 'Ile wierszy na sklep zwróci to zapytanie?',
      sql: "SELECT store_id,\n       SUM(total_amount) AS revenue,\n       (SELECT SUM(total_amount) FROM receipts) AS total\nFROM receipts\nGROUP BY store_id;",
      options: [
        { text: 'Jeden; `total` jest taki sam we wszystkich wierszach.', correct: true, why: 'Skalar w SELECT nie zależy od wiersza — to suma całej tabeli.' },
        { text: 'Tyle, ile paragonów ma sklep.', why: 'GROUP BY store_id zwija paragony do jednego wiersza na sklep.' },
        { text: 'Błąd — podzapytania nie wolno mieszać z GROUP BY.', why: 'Wolno. Podzapytanie bez odwołań do zewnętrznych kolumn to po prostu stała.' },
      ],
      explanation: 'Dzięki temu udział liczysz jako `revenue / total` w jednym zapytaniu.',
    },
    {
      id: 'q5.1.5',
      kind: 'choice',
      multiple: true,
      prompt: 'Gdzie może stać podzapytanie? Zaznacz wszystkie.',
      options: [
        { text: 'W WHERE (np. po `>` albo IN).', correct: true, why: 'Najczęstsze miejsce.' },
        { text: 'W SELECT, jako jedna wartość na wiersz.', correct: true, why: 'Skalar w SELECT, np. udział w całości.' },
        { text: 'W FROM, jako tabela pochodna z aliasem.', correct: true, why: 'Pozwala policzyć agregat z agregatu.' },
        { text: 'W HAVING.', correct: true, why: 'Np. `HAVING SUM(…) > (SELECT AVG(…) FROM …)`.' },
      ],
      explanation: 'Podzapytanie może stać wszędzie, gdzie pasuje jego wynik: wartość, lista albo tabela.',
    },
    {
      id: 'q5.1.6',
      kind: 'gap',
      prompt: 'Uzupełnij: produkty z umowami u dostawców z Gdańska.',
      template: "SELECT name FROM products\nWHERE product_id {{0}} (\n  SELECT product_id FROM contracts\n  WHERE supplier_id IN (SELECT supplier_id FROM suppliers WHERE city = 'Gdańsk')\n);",
      gaps: [
        {
          options: ['IN', '=', 'EXISTS'],
          answer: 'IN',
          why: { '=': 'Podzapytanie zwraca wiele produktów — `=` zgłosi błąd.', EXISTS: 'EXISTS nie stoi po nazwie kolumny; pisze się `WHERE EXISTS (…)` i zwykle z odwołaniem do zewnętrznego wiersza (lekcja 5.2).' },
        },
      ],
      explanation: 'IN porównuje wartość z całą listą zwróconą przez podzapytanie.',
    },
    {
      id: 'q5.1.7',
      kind: 'order',
      prompt: 'Ułóż kroki, w jakich Postgres liczy średni dzienny obrót z tabeli pochodnej.',
      items: [
        'Wewnętrzny SELECT grupuje paragony po sklepie i dniu',
        'Wynik dostaje alias i działa jak zwykła tabela',
        'Zewnętrzny SELECT grupuje dni po sklepie',
        'AVG liczy średnią z sum dziennych',
      ],
      explanation: 'Tabela pochodna to gotowy wynik, który zewnętrzne zapytanie czyta jak tabelę.',
    },
    {
      id: 'q5.1.8',
      kind: 'choice',
      prompt: 'Jaki jest wynik `WHERE list_price > (SELECT MAX(list_price) FROM products WHERE category_id = 999)`, jeśli kategorii 999 nie ma?',
      options: [
        { text: 'Zero wierszy, bo podzapytanie daje NULL, a porównanie z NULL nie jest prawdą.', correct: true, why: 'MAX z pustego zbioru to NULL.' },
        { text: 'Wszystkie produkty.', why: 'Porównanie z NULL nie daje TRUE.' },
        { text: 'Błąd: no rows returned.', why: 'Puste podzapytanie skalarne daje NULL, nie błąd.' },
      ],
      explanation: 'Gdy wynik dziwnie jest pusty, sprawdź podzapytanie osobno — zaznacz je i uruchom.',
    },
  ],
  problems: [
    {
      id: 'p5.1.1',
      title: 'Powyżej średniej',
      difficulty: 1,
      story: 'Dział cen chce przejrzeć produkty, które kosztują więcej niż przeciętny produkt w ofercie.',
      task: 'Zwróć **product_id**, **name** i **list_price** produktów, których `list_price` jest **większa niż średnia** cena katalogowa wszystkich produktów. Posortuj malejąco po `list_price`, przy remisie rosnąco po `product_id`. Tabela: `products`.',
      hints: ['Średnią policz w podzapytaniu: `(SELECT AVG(list_price) FROM products)`.', 'Porównaj z nią w WHERE.'],
      solution: 'SELECT product_id, name, list_price\nFROM products\nWHERE list_price > (SELECT AVG(list_price) FROM products)\nORDER BY list_price DESC, product_id;',
      ordered: true,
      wrongSolutions: [
        'SELECT product_id, name, list_price FROM products WHERE list_price > (SELECT AVG(DISTINCT list_price) FROM products) ORDER BY list_price DESC, product_id;',
        'SELECT product_id, name, list_price FROM products WHERE list_price > (SELECT AVG(list_price) FROM products) ORDER BY list_price, product_id;',
      ],
    },
    {
      id: 'p5.1.2',
      title: 'Towar z Gdańska',
      difficulty: 2,
      story: 'Most na trasie do Gdańska jest w remoncie. Kierownik logistyki chce wiedzieć, które produkty mają umowy z dostawcami z tego miasta.',
      task: "Zwróć **product_id** i **name** produktów, dla których istnieje umowa (`contracts`) z dostawcą z miasta `Gdańsk`. Każdy produkt **raz**. Tabele: `products`, `contracts`, `suppliers`.",
      hints: [
        'Najpierw lista dostawców: `SELECT supplier_id FROM suppliers WHERE city = \'Gdańsk\'`.',
        'Potem produkty z ich umów: `product_id IN (SELECT product_id FROM contracts WHERE supplier_id IN (…))`.',
      ],
      solution: "SELECT product_id, name\nFROM products\nWHERE product_id IN (\n  SELECT product_id\n  FROM contracts\n  WHERE supplier_id IN (SELECT supplier_id FROM suppliers WHERE city = 'Gdańsk')\n);",
      ordered: false,
      solutionNote: 'Ten sam wynik da JOIN z DISTINCT. IN jest tu wygodniejsze, bo nie powiela produktu z kilkoma umowami.',
      wrongSolutions: [
        "SELECT p.product_id, p.name FROM products p JOIN contracts c ON c.product_id = p.product_id JOIN suppliers s ON s.supplier_id = c.supplier_id WHERE s.city = 'Gdańsk';",
        "SELECT product_id, name FROM products WHERE product_id IN (SELECT product_id FROM contracts WHERE supplier_id IN (SELECT supplier_id FROM suppliers WHERE city IN ('Gdańsk', 'Gdynia')));",
      ],
    },
    {
      id: 'p5.1.3',
      title: 'Przeciętny dzień w czerwcu',
      difficulty: 2,
      story: 'Kierowniczka regionu porównuje sklepy po tym, ile zarabiają w typowym dniu otwarcia.',
      task: "Dla każdego sklepu policz **średni dzienny obrót** w czerwcu 2026 (`issued_at` od 1 do 30 czerwca), licząc tylko dni, w których sklep wystawił paragony. Zwróć **store_id** i `avg_day_revenue` zaokrąglone do 2 miejsc. Posortuj malejąco po `avg_day_revenue`. Tabela: `receipts`.",
      hints: [
        'W podzapytaniu w FROM policz `SUM(total_amount)` na sklep i dzień (`issued_at::date`).',
        'Nadaj podzapytaniu alias, a na zewnątrz policz `ROUND(AVG(day_revenue), 2)` na sklep.',
      ],
      solution: "SELECT store_id, ROUND(AVG(day_revenue), 2) AS avg_day_revenue\nFROM (\n  SELECT store_id, issued_at::date AS day, SUM(total_amount) AS day_revenue\n  FROM receipts\n  WHERE issued_at >= '2026-06-01' AND issued_at < '2026-07-01'\n  GROUP BY store_id, issued_at::date\n) AS daily\nGROUP BY store_id\nORDER BY avg_day_revenue DESC;",
      ordered: true,
      wrongSolutions: [
        "SELECT store_id, ROUND(AVG(total_amount), 2) AS avg_day_revenue FROM receipts WHERE issued_at >= '2026-06-01' AND issued_at < '2026-07-01' GROUP BY store_id ORDER BY avg_day_revenue DESC;",
        "SELECT store_id, ROUND(SUM(total_amount) / 30, 2) AS avg_day_revenue FROM receipts WHERE issued_at >= '2026-06-01' AND issued_at < '2026-07-01' GROUP BY store_id ORDER BY avg_day_revenue DESC;",
      ],
      solutionNote: '`AVG(total_amount)` to średni **paragon**, nie średni dzień. Dzielenie przez 30 wlicza dni, w których sklep był zamknięty — w lekcji 5.4 zrobisz z nich kalendarz.',
    },
    {
      id: 'p5.1.4',
      title: 'Kawałek tortu',
      difficulty: 3,
      story: 'Na zebraniu zarządu każdy kierownik chce wiedzieć, jaką część obrotu sieci w 2026 roku zrobił jego sklep.',
      task: "Dla każdego sklepu zwróć **store_id**, `revenue` — sumę `total_amount` paragonów z 2026 roku (`issued_at` od 1 stycznia 2026) — i `share_pct`: udział w obrocie **całej sieci** w 2026 w procentach, zaokrąglony do 2 miejsc. Posortuj malejąco po `revenue`. Tabela: `receipts`.",
      hints: [
        'Obrót sieci policz w podzapytaniu skalarnym w SELECT.',
        "Ten sam warunek `issued_at >= '2026-01-01'` musi być w zapytaniu i w podzapytaniu.",
        'Mnóż przez 100 przed dzieleniem: `ROUND(100 * SUM(total_amount) / (SELECT …), 2)`.',
      ],
      solution: "SELECT store_id,\n       SUM(total_amount) AS revenue,\n       ROUND(100 * SUM(total_amount) / (SELECT SUM(total_amount) FROM receipts WHERE issued_at >= '2026-01-01'), 2) AS share_pct\nFROM receipts\nWHERE issued_at >= '2026-01-01'\nGROUP BY store_id\nORDER BY revenue DESC;",
      ordered: true,
      wrongSolutions: [
        "SELECT store_id, SUM(total_amount) AS revenue, ROUND(100 * SUM(total_amount) / (SELECT SUM(total_amount) FROM receipts), 2) AS share_pct FROM receipts WHERE issued_at >= '2026-01-01' GROUP BY store_id ORDER BY revenue DESC;",
        "SELECT store_id, SUM(total_amount) AS revenue, ROUND(SUM(total_amount) / (SELECT SUM(total_amount) FROM receipts WHERE issued_at >= '2026-01-01'), 2) AS share_pct FROM receipts WHERE issued_at >= '2026-01-01' GROUP BY store_id ORDER BY revenue DESC;",
      ],
      solutionNote: 'Kontrola: kolumna `share_pct` powinna sumować się do około 100. W ścieżce 6 ten sam udział policzysz funkcją okna `SUM(…) OVER ()`.',
    },
  ],
};
