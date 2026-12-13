import type { Lesson } from '../types';

export const lesson63: Lesson = {
  id: '6.3',
  title: 'LAG / LEAD',
  summary: 'Poprzedni i następny wiersz: zmiany miesiąc do miesiąca, przerwy między zakupami.',
  sprite: 'receipt',
  card: {
    intro:
      '`LAG` sięga do **poprzedniego** wiersza w oknie, `LEAD` do **następnego**. Kolejność wyznacza `ORDER BY` w `OVER`, a `PARTITION BY` pilnuje, żeby nie zaglądać do cudzej grupy. Tak liczy się zmiany miesiąc do miesiąca, odstępy między zakupami czy podwyżki cen.',
    blocks: [
      { kind: 'syntax', code: 'LAG(kolumna)                 OVER (PARTITION BY … ORDER BY …)   -- wartość z poprzedniego wiersza\nLEAD(kolumna)                OVER (…)                           -- z następnego\nLAG(kolumna, 2)              OVER (…)                           -- 2 wiersze wstecz\nLEAD(kolumna, 1, domyślna)   OVER (…)                           -- gdy następnego nie ma' },
      {
        kind: 'example',
        title: 'Miesiąc do miesiąca',
        sql: "WITH monthly AS (\n  SELECT date_trunc('month', issued_at)::date AS month, SUM(total_amount) AS revenue\n  FROM receipts\n  WHERE issued_at >= '2026-01-01'\n  GROUP BY 1\n)\nSELECT month, revenue,\n       LAG(revenue) OVER (ORDER BY month) AS prev_revenue,\n       revenue - LAG(revenue) OVER (ORDER BY month) AS diff\nFROM monthly\nORDER BY month;",
        note: 'Styczeń nie ma poprzednika, więc `prev_revenue` i `diff` to NULL.',
      },
      {
        kind: 'example',
        title: 'Dni od poprzedniego zakupu (karta 289)',
        sql: "SELECT receipt_id, issued_at::date AS day,\n       issued_at::date - LAG(issued_at::date) OVER (ORDER BY issued_at) AS days_since\nFROM receipts\nWHERE card_id = 289 AND issued_at >= '2026-01-01'\nORDER BY issued_at;",
        note: 'Różnica dwóch dat w Postgresie to liczba dni. W BigQuery: `DATE_DIFF(a, b, DAY)`.',
      },
      {
        kind: 'example',
        title: 'Podwyżka w kolejnej umowie',
        sql: 'SELECT supplier_id, product_id, valid_from, unit_price,\n       LAG(unit_price) OVER (PARTITION BY supplier_id, product_id ORDER BY valid_from) AS prev_price\nFROM contracts\nORDER BY supplier_id, product_id, valid_from;',
        note: 'PARTITION BY po dwóch kolumnach: poprzednia umowa **tego samego** dostawcy na **ten sam** produkt.',
      },
      {
        kind: 'why',
        title: 'LAG patrzy na wiersze, nie na kalendarz',
        text: 'LAG bierze poprzedni **wiersz**, a nie poprzedni miesiąc. Jeśli w danych brakuje lutego, dla marca „poprzedni” będzie styczeń. Gdy luki są możliwe, najpierw zbuduj kalendarz (lekcja 5.4) i dołącz do niego dane z zerami.',
      },
      {
        kind: 'pitfall',
        text: 'Bez PARTITION BY okno obejmuje wszystko: pierwszy miesiąc sklepu 2 dostanie jako „poprzedni” ostatni miesiąc sklepu 1. Przy danych z wieloma grupami zawsze pytaj: poprzedni w obrębie czego?',
      },
      {
        kind: 'pitfall',
        text: 'Trzeci argument (`LEAD(x, 1, wartość)`) zastępuje NULL tylko wtedy, gdy następnego wiersza **nie ma**. Jeśli następny wiersz istnieje, ale ma NULL w kolumnie, wynik dalej jest NULL.',
      },
    ],
  },
  quiz: [
    {
      id: 'q6.3.1',
      kind: 'gap',
      prompt: 'Uzupełnij: obrót miesiąca i obrót miesiąca poprzedniego.',
      template: 'SELECT month, revenue,\n       {{0}}(revenue) OVER (ORDER BY {{1}}) AS prev_revenue\nFROM monthly;',
      gaps: [
        { options: ['LAG', 'LEAD', 'FIRST_VALUE'], answer: 'LAG', why: { LEAD: 'LEAD da następny miesiąc.', FIRST_VALUE: 'FIRST_VALUE da zawsze pierwszy miesiąc okna.' } },
        { options: ['month', 'revenue', 'revenue DESC'], answer: 'month', why: { revenue: 'Poprzedni byłby miesiąc z najbliższym mniejszym obrotem, a nie wcześniejszy w czasie.', 'revenue DESC': 'Kolejność po obrocie, nie po czasie.' } },
      ],
      explanation: '„Poprzedni” zawsze w kolejności czasu: ORDER BY po dacie.',
    },
    {
      id: 'q6.3.2',
      kind: 'choice',
      prompt: 'Co zwróci `LAG(revenue) OVER (ORDER BY month)` dla pierwszego miesiąca?',
      options: [
        { text: 'NULL', correct: true, why: 'Nie ma poprzedniego wiersza.' },
        { text: '0', why: 'Zero dałoby `LAG(revenue, 1, 0)`.' },
        { text: 'Obrót tego samego miesiąca.', why: 'LAG nie wraca do bieżącego wiersza.' },
      ],
      explanation: 'Domyślną wartość podasz trzecim argumentem: `LAG(revenue, 1, 0)`.',
    },
    {
      id: 'q6.3.3',
      kind: 'bug',
      prompt: 'Zapytanie ma pokazać zmianę obrotu każdego sklepu miesiąc do miesiąca. Pierwszy miesiąc sklepu 2 ma jednak „poprzedni” obrót. Gdzie błąd?',
      fragments: [
        'SELECT store_id, month, revenue,',
        '\n       revenue - LAG(revenue) OVER (ORDER BY store_id, month) AS diff',
        '\nFROM store_monthly',
        '\nORDER BY store_id, month;',
      ],
      bugIndex: 1,
      fixedSql: 'SELECT store_id, month, revenue,\n       revenue - LAG(revenue) OVER (PARTITION BY store_id ORDER BY month) AS diff\nFROM store_monthly\nORDER BY store_id, month;',
      explanation: 'Bez PARTITION BY ostatni miesiąc sklepu 1 staje się poprzednikiem pierwszego miesiąca sklepu 2.',
    },
    {
      id: 'q6.3.4',
      kind: 'choice',
      prompt: 'Sklep nie ma sprzedaży w lutym (brak wiersza). Co pokaże `LAG(revenue) OVER (PARTITION BY store_id ORDER BY month)` dla marca?',
      options: [
        { text: 'Obrót ze stycznia.', correct: true, why: 'LAG bierze poprzedni wiersz, a wiersza lutego nie ma.' },
        { text: 'NULL, bo luty jest pusty.', why: 'Byłby NULL, gdyby luty istniał jako wiersz z NULL. Tu go nie ma wcale.' },
        { text: '0', why: 'LAG nie wymyśla brakujących wierszy.' },
      ],
      explanation: 'Gdy luki są możliwe, zbuduj kalendarz i LEFT JOIN-em dołącz dane.',
    },
    {
      id: 'q6.3.5',
      kind: 'choice',
      prompt: 'Jak policzyć, ile dni minęło od ostatniego zakupu karty do 30 czerwca 2026, dla każdego zakupu jako „następny” termin?',
      options: [
        { text: "`LEAD(issued_at::date, 1, DATE '2026-06-30') OVER (PARTITION BY card_id ORDER BY issued_at) - issued_at::date`", correct: true, why: 'Ostatni zakup nie ma następnego, więc dostaje datę końca danych.' },
        { text: '`LEAD(issued_at::date) OVER (…) - issued_at::date`', why: 'Dla ostatniego zakupu wynik to NULL — najdłuższa „cisza” umknie.' },
        { text: "`LAG(issued_at::date, 1, DATE '2026-06-30') OVER (…)`", why: 'LAG patrzy wstecz; wartość domyślna trafiłaby do pierwszego zakupu.' },
      ],
      explanation: 'Trzeci argument LEAD/LAG to wartość dla brzegu okna.',
    },
    {
      id: 'q6.3.6',
      kind: 'choice',
      multiple: true,
      prompt: 'Które zapisy dadzą obrót **sprzed dwóch** miesięcy? Zaznacz wszystkie.',
      options: [
        { text: '`LAG(revenue, 2) OVER (ORDER BY month)`', correct: true, why: 'Drugi argument to przesunięcie.' },
        { text: '`LEAD(revenue, 2) OVER (ORDER BY month DESC)`', correct: true, why: 'Odwrócona kolejność: „następny” w malejącej to wcześniejszy w czasie.' },
        { text: '`LAG(LAG(revenue)) OVER (ORDER BY month)`', why: 'Funkcji okna nie można zagnieżdżać.' },
      ],
      explanation: 'Najczytelniej: `LAG(x, 2)` z rosnącą kolejnością czasu.',
    },
    {
      id: 'q6.3.7',
      kind: 'order',
      prompt: 'Ułóż kroki „zmiana obrotu każdego sklepu miesiąc do miesiąca w %”.',
      items: [
        'CTE: obrót na (sklep, miesiąc) z GROUP BY',
        'LAG(revenue) OVER (PARTITION BY sklep ORDER BY miesiąc) jako prev',
        '100 * (revenue - prev) / prev',
        'ORDER BY sklep, miesiąc',
      ],
      explanation: 'Najpierw agregacja, potem okno na zagregowanych wierszach.',
    },
  ],
  problems: [
    {
      id: 'p6.3.1',
      title: 'Miesiąc po miesiącu',
      difficulty: 1,
      story: 'Księgowa chce widzieć przy każdym miesiącu, o ile obrót zmienił się względem poprzedniego.',
      task: "Policz obrót (`SUM(total_amount)`) w każdym miesiącu 2026 roku (`issued_at` od 1 stycznia 2026). Zwróć **month** (pierwszy dzień miesiąca jako data), `revenue`, `prev_revenue` (obrót poprzedniego miesiąca) i `diff` = `revenue - prev_revenue`. Posortuj po `month`. Tabela: `receipts`.",
      hints: ['CTE z obrotem miesięcznym.', '`LAG(revenue) OVER (ORDER BY month)`'],
      solution: "WITH monthly AS (\n  SELECT date_trunc('month', issued_at)::date AS month, SUM(total_amount) AS revenue\n  FROM receipts\n  WHERE issued_at >= '2026-01-01'\n  GROUP BY 1\n)\nSELECT month, revenue,\n       LAG(revenue) OVER (ORDER BY month) AS prev_revenue,\n       revenue - LAG(revenue) OVER (ORDER BY month) AS diff\nFROM monthly\nORDER BY month;",
      ordered: true,
      wrongSolutions: [
        "WITH monthly AS (SELECT date_trunc('month', issued_at)::date AS month, SUM(total_amount) AS revenue FROM receipts WHERE issued_at >= '2026-01-01' GROUP BY 1) SELECT month, revenue, LEAD(revenue) OVER (ORDER BY month) AS prev_revenue, revenue - LEAD(revenue) OVER (ORDER BY month) AS diff FROM monthly ORDER BY month;",
        "WITH monthly AS (SELECT date_trunc('month', issued_at)::date AS month, SUM(total_amount) AS revenue FROM receipts WHERE issued_at >= '2026-01-01' GROUP BY 1) SELECT month, revenue, LAG(revenue, 1, 0) OVER (ORDER BY month) AS prev_revenue, revenue - LAG(revenue, 1, 0) OVER (ORDER BY month) AS diff FROM monthly ORDER BY month;",
      ],
      solutionNote: 'Styczeń zostaje z NULL — zero sugerowałoby, że w grudniu nic nie sprzedano.',
    },
    {
      id: 'p6.3.2',
      title: 'Rytm zakupów',
      difficulty: 2,
      story: 'Analityczka programu lojalnościowego bada, jak często wraca właściciel jednej z najaktywniejszych kart — numer 289.',
      task: "Dla paragonów karty `289` z 2026 roku (`issued_at` od 1 stycznia 2026) zwróć **receipt_id**, `day` (data paragonu, `issued_at::date`), `prev_day` (data poprzedniego paragonu tej karty **w tym okresie**) i `days_since` — liczbę dni między nimi (NULL dla pierwszego). Posortuj po `issued_at`. Tabela: `receipts`.",
      hints: ['`LAG(issued_at::date) OVER (ORDER BY issued_at)`', 'Różnica dwóch dat to liczba dni: `issued_at::date - LAG(…)`.'],
      solution: "SELECT receipt_id,\n       issued_at::date AS day,\n       LAG(issued_at::date) OVER (ORDER BY issued_at) AS prev_day,\n       issued_at::date - LAG(issued_at::date) OVER (ORDER BY issued_at) AS days_since\nFROM receipts\nWHERE card_id = 289 AND issued_at >= '2026-01-01'\nORDER BY issued_at;",
      ordered: true,
      wrongSolutions: [
        "SELECT receipt_id, issued_at::date AS day, LAG(issued_at::date) OVER (ORDER BY receipt_id DESC) AS prev_day, issued_at::date - LAG(issued_at::date) OVER (ORDER BY receipt_id DESC) AS days_since FROM receipts WHERE card_id = 289 AND issued_at >= '2026-01-01' ORDER BY issued_at;",
        "SELECT receipt_id, day, prev_day, day - prev_day AS days_since FROM (SELECT receipt_id, issued_at, issued_at::date AS day, LAG(issued_at::date) OVER (ORDER BY issued_at) AS prev_day FROM receipts WHERE card_id = 289) t WHERE issued_at >= '2026-01-01' ORDER BY issued_at;",
      ],
      solutionNote: 'Druga pułapka liczy okno przed filtrem na rok, więc pierwszy paragon 2026 dostaje poprzednika z grudnia 2025. Czasem tego właśnie chcesz — czytaj polecenie.',
    },
    {
      id: 'p6.3.3',
      title: 'Podwyżki dostawców',
      difficulty: 2,
      story: 'Dział zakupów przygotowuje negocjacje. Potrzebuje listy największych podwyżek w kolejnych umowach.',
      task: 'Dla każdej pary (dostawca, produkt) porównaj cenę umowy z ceną **poprzedniej umowy tej samej pary** (wg `valid_from`). Zwróć **supplier_id**, **product_id**, `old_price`, `new_price` i `increase_pct` = `100 * (new_price - old_price) / old_price`, zaokrąglone do 2 miejsc — tylko gdy podwyżka wynosi **co najmniej 8%**. Posortuj malejąco po `increase_pct`, potem po `supplier_id` i `product_id`. Tabela: `contracts`.',
      hints: [
        'W CTE: `LAG(unit_price) OVER (PARTITION BY supplier_id, product_id ORDER BY valid_from) AS old_price`.',
        'Filtruj piętro wyżej: `WHERE old_price IS NOT NULL AND unit_price >= 1.08 * old_price`.',
      ],
      solution: 'WITH c AS (\n  SELECT supplier_id, product_id, unit_price AS new_price,\n         LAG(unit_price) OVER (PARTITION BY supplier_id, product_id ORDER BY valid_from) AS old_price\n  FROM contracts\n)\nSELECT supplier_id, product_id, old_price, new_price,\n       ROUND(100 * (new_price - old_price) / old_price, 2) AS increase_pct\nFROM c\nWHERE new_price >= 1.08 * old_price\nORDER BY increase_pct DESC, supplier_id, product_id;',
      ordered: true,
      wrongSolutions: [
        'WITH c AS (SELECT supplier_id, product_id, unit_price AS new_price, LAG(unit_price) OVER (PARTITION BY product_id ORDER BY valid_from) AS old_price FROM contracts) SELECT supplier_id, product_id, old_price, new_price, ROUND(100 * (new_price - old_price) / old_price, 2) AS increase_pct FROM c WHERE new_price >= 1.08 * old_price ORDER BY increase_pct DESC, supplier_id, product_id;',
        'WITH c AS (SELECT supplier_id, product_id, unit_price AS new_price, LAG(unit_price) OVER (PARTITION BY supplier_id, product_id ORDER BY valid_from) AS old_price FROM contracts) SELECT supplier_id, product_id, old_price, new_price, ROUND(100 * (new_price - old_price) / new_price, 2) AS increase_pct FROM c WHERE new_price >= 1.08 * old_price ORDER BY increase_pct DESC, supplier_id, product_id;',
      ],
      solutionNote: 'Porównanie z NULL nie jest prawdą, więc pierwsze umowy (bez poprzedniczki) wypadają same. `PARTITION BY product_id` mieszałoby ceny różnych dostawców.',
    },
    {
      id: 'p6.3.4',
      title: 'Długa cisza',
      difficulty: 3,
      story: 'Program lojalnościowy szuka kart, które choć raz zamilkły na bardzo długo — także tych, które milczą do dziś. Dane kończą się 30 czerwca 2026.',
      task: "Dla każdej karty z co najmniej jednym paragonem policz **najdłuższą przerwę** w dniach: między kolejnymi zakupami (po `issued_at::date`) **oraz** od ostatniego zakupu do `2026-06-30`. Zwróć **card_id** i `max_gap_days` dla kart, w których ta przerwa wynosi **co najmniej 300** dni. Posortuj malejąco po `max_gap_days`, potem po `card_id`. Tabela: `receipts`.",
      hints: [
        "`LEAD(issued_at::date, 1, DATE '2026-06-30') OVER (PARTITION BY card_id ORDER BY issued_at)` — ostatni zakup dostaje datę końca danych.",
        'Przerwa = następna data minus bieżąca. Potem `MAX` na kartę i `HAVING` (albo filtr piętro wyżej).',
        'Pomiń paragony bez karty: `WHERE card_id IS NOT NULL`.',
      ],
      solution: "WITH gaps AS (\n  SELECT card_id,\n         LEAD(issued_at::date, 1, DATE '2026-06-30') OVER (PARTITION BY card_id ORDER BY issued_at)\n           - issued_at::date AS gap\n  FROM receipts\n  WHERE card_id IS NOT NULL\n)\nSELECT card_id, MAX(gap) AS max_gap_days\nFROM gaps\nGROUP BY card_id\nHAVING MAX(gap) >= 300\nORDER BY max_gap_days DESC, card_id;",
      ordered: true,
      wrongSolutions: [
        "WITH gaps AS (SELECT card_id, LEAD(issued_at::date) OVER (PARTITION BY card_id ORDER BY issued_at) - issued_at::date AS gap FROM receipts WHERE card_id IS NOT NULL) SELECT card_id, MAX(gap) AS max_gap_days FROM gaps GROUP BY card_id HAVING MAX(gap) >= 300 ORDER BY max_gap_days DESC, card_id;",
        "WITH gaps AS (SELECT card_id, LEAD(issued_at::date, 1, DATE '2026-06-30') OVER (ORDER BY card_id, issued_at) - issued_at::date AS gap FROM receipts WHERE card_id IS NOT NULL) SELECT card_id, MAX(gap) AS max_gap_days FROM gaps GROUP BY card_id HAVING MAX(gap) >= 300 ORDER BY max_gap_days DESC, card_id;",
      ],
      solutionNote: 'Bez wartości domyślnej w LEAD zostaje 10 kart zamiast 26 — znikają te, które milczą do dziś, czyli najważniejsze dla akcji „wróć do nas”.',
    },
  ],
};
