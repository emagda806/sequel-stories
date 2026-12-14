import type { Lesson } from '../types';

export const lesson34: Lesson = {
  id: '3.4',
  title: 'Agregacja warunkowa',
  summary: 'FILTER i SUM(CASE …): kilka liczników w jednym przejściu, tabele przestawne, odsetki.',
  sprite: 'gear',
  card: {
    intro:
      'Czasem w jednym wierszu wyniku potrzebujesz kilku liczników z różnymi warunkami: wszystkie paragony, paragony z BLIK-iem, paragony z kartą. WHERE tu nie pomoże — odciąłby wiersze dla wszystkich kolumn naraz. Pomaga **agregacja warunkowa**: warunek wędruje **do środka** agregatu.',
    blocks: [
      {
        kind: 'syntax',
        code: "AGREGAT(…) FILTER (WHERE warunek)          -- Postgres (standard SQL)\nSUM(CASE WHEN warunek THEN x ELSE 0 END)   -- działa wszędzie\nCOUNT(CASE WHEN warunek THEN 1 END)        -- liczy tylko pasujące (reszta to NULL)\nCOUNTIF(warunek)                           -- BigQuery",
      },
      {
        kind: 'example',
        title: 'Kilka liczników w jednym zapytaniu',
        sql: "SELECT store_id,\n       COUNT(*)                                          AS all_receipts,\n       COUNT(*) FILTER (WHERE payment_method = 'gotówka') AS cash,\n       COUNT(*) FILTER (WHERE payment_method = 'BLIK')    AS blik,\n       SUM(total_amount) FILTER (WHERE card_id IS NOT NULL) AS revenue_with_card\nFROM receipts\nGROUP BY store_id\nORDER BY store_id;",
      },
      {
        kind: 'example',
        title: 'To samo przez CASE',
        sql: "SELECT store_id,\n       SUM(CASE WHEN payment_method = 'BLIK' THEN 1 ELSE 0 END) AS blik,\n       COUNT(CASE WHEN payment_method = 'BLIK' THEN 1 END)      AS blik_too\nFROM receipts\nGROUP BY store_id\nORDER BY store_id;",
        note: 'COUNT liczy niepuste wartości: CASE bez ELSE zwraca NULL dla niepasujących wierszy, więc liczą się tylko pasujące.',
      },
      {
        kind: 'example',
        title: 'Odsetek',
        sql: 'SELECT store_id,\n       ROUND(100.0 * COUNT(card_id) / COUNT(*), 1) AS card_share_pct\nFROM receipts\nGROUP BY store_id\nORDER BY store_id;',
        note: '`100.0` wymusza dzielenie dziesiętne. Samo `100 * COUNT(card_id) / COUNT(*)` da liczbę całkowitą.',
      },
      {
        kind: 'why',
        title: 'Tabela przestawna w SQL',
        text: 'Wiersze → kolumny: jedna kolumna z agregatem na każdą wartość (`zrealizowane`, `częściowo`, `anulowane`). To ręczny PIVOT — działa w każdej bazie, a na rozmowie rekrutacyjnej jest jednym z najczęstszych zadań.',
      },
      {
        kind: 'example',
        title: 'Histogram: ile paragonów w każdym przedziale kwoty',
        sql: "SELECT LEAST(FLOOR(total_amount / 25), 6) * 25 AS bucket_from,\n       COUNT(*) AS receipts\nFROM receipts\nGROUP BY 1\nORDER BY 1;",
        note: 'Przedziały po 25 zł: `FLOOR(kwota / 25) * 25` to dolna granica przedziału. `LEAST(…, 6)` zbiera wszystko od 150 zł w jeden ostatni przedział. Gotowa funkcja: `WIDTH_BUCKET(total_amount, 0, 150, 6)` zwraca numer przedziału 1–6, a 7 dla kwot od 150 zł. Rozkład pokazuje, że średnia (ok. 52 zł) jest zawyżona przez nieliczne duże zakupy: najwięcej paragonów ma poniżej 25 zł.',
      },
      {
        kind: 'pitfall',
        text: '`SUM(CASE WHEN … THEN 1 END)` — bez `ELSE 0` — dla grupy bez żadnego pasującego wiersza zwraca **NULL**, nie 0. W raporcie zobaczysz pustą komórkę. Dopisz `ELSE 0` albo użyj `COUNT(*) FILTER (…)`, które daje 0.',
      },
      {
        kind: 'pitfall',
        text: "`EXTRACT(DOW …)` numeruje dni od niedzieli = 0 do soboty = 6. `EXTRACT(ISODOW …)` od poniedziałku = 1 do niedzieli = **7**. Weekend to `DOW IN (0, 6)` albo `ISODOW IN (6, 7)` — pomieszanie obu gubi niedziele.",
      },
    ],
  },
  quiz: [
    {
      id: 'q3.4.1',
      kind: 'choice',
      prompt: "Chcesz w jednym wierszu: liczbę wszystkich paragonów i liczbę paragonów BLIK. Dlaczego `WHERE payment_method = 'BLIK'` nie wystarczy?",
      options: [
        { text: 'WHERE odetnie inne paragony dla wszystkich kolumn — obie liczby będą równe.', correct: true, why: 'WHERE działa przed agregacją na cały wiersz wyniku. Warunek dla jednej kolumny musi być w FILTER albo CASE.' },
        { text: 'WHERE nie działa z COUNT.', why: 'Działa — tylko filtruje dane dla całego zapytania.' },
        { text: 'Wystarczy — wynik będzie poprawny.', why: 'Licznik „wszystkich” policzy wtedy tylko BLIK.' },
      ],
      explanation: '`COUNT(*)` i `COUNT(*) FILTER (WHERE payment_method = \'BLIK\')` obok siebie — to jest agregacja warunkowa.',
    },
    {
      id: 'q3.4.2',
      kind: 'gap',
      prompt: 'Uzupełnij: liczba zamówień anulowanych każdego dostawcy (0, gdy nie było).',
      template: "SELECT supplier_id,\n       COUNT(*) {{0}} (WHERE status = 'anulowane') AS cancelled\nFROM purchase_orders\nGROUP BY supplier_id;",
      gaps: [
        { options: ['FILTER', 'HAVING', 'WHERE'], answer: 'FILTER', why: { HAVING: 'HAVING odsiewa całe grupy — dostawcy bez anulowań znikną z wyniku.', WHERE: 'WHERE nie może stać przy funkcji agregującej w SELECT.' } },
      ],
      explanation: 'FILTER to standard SQL:2003; Postgres go obsługuje, BigQuery ma `COUNTIF`, a CASE działa wszędzie.',
    },
    {
      id: 'q3.4.3',
      kind: 'choice',
      prompt: "Dostawca 7 nie ma żadnych anulowanych zamówień. Co zwróci dla niego `SUM(CASE WHEN status = 'anulowane' THEN 1 END)`?",
      options: [
        { text: 'NULL', correct: true, why: 'CASE bez ELSE daje NULL dla każdego wiersza, a SUM z samych NULL-i to NULL.' },
        { text: '0', why: '0 dałoby `ELSE 0` albo `COUNT(*) FILTER (…)`.' },
        { text: 'Dostawca 7 zniknie z wyniku', why: 'Agregacja warunkowa nie usuwa grup — tylko HAVING i WHERE to robią.' },
      ],
      explanation: 'Dlatego przy SUM(CASE …) zawsze dopisuj `ELSE 0`.',
    },
    {
      id: 'q3.4.4',
      kind: 'choice',
      prompt: 'Sklep ma 583 paragony, z czego 331 z kartą. Co zwróci `100 * COUNT(card_id) / COUNT(*)`?',
      options: [
        { text: '56', correct: true, why: 'Wszystkie składniki są całkowite — 33100 / 583 to dzielenie całkowite.' },
        { text: '56.8', why: 'Tak będzie z `100.0 * …` i zaokrągleniem do 1 miejsca.' },
        { text: '0', why: 'Zero wyszłoby przy `COUNT(card_id) / COUNT(*) * 100` — najpierw 331 / 583 = 0, potem 0 · 100.' },
      ],
      explanation: 'Kolejność ma znaczenie: `COUNT(card_id) / COUNT(*) * 100` → 0, `100 * COUNT(card_id) / COUNT(*)` → 56, `100.0 * …` → 56.78…',
    },
    {
      id: 'q3.4.5',
      kind: 'bug',
      prompt: 'Raport „obrót w weekendy” pomija wszystkie niedziele. Który fragment jest winny?',
      fragments: ['SELECT SUM(total_amount) ', 'FILTER (WHERE EXTRACT(ISODOW FROM issued_at) IN (0, 6))', ' AS weekend_revenue', '\nFROM receipts;'],
      bugIndex: 1,
      fixedSql: 'SELECT SUM(total_amount) FILTER (WHERE EXTRACT(ISODOW FROM issued_at) IN (6, 7)) AS weekend_revenue\nFROM receipts;',
      explanation: 'ISODOW: poniedziałek = 1 … niedziela = 7. Wartość 0 nie występuje. Albo `ISODOW IN (6, 7)`, albo `DOW IN (0, 6)`.',
    },
    {
      id: 'q3.4.6',
      kind: 'choice',
      multiple: true,
      prompt: "Które wyrażenia policzą paragony BLIK w grupie? Zaznacz wszystkie poprawne.",
      options: [
        { text: "`COUNT(*) FILTER (WHERE payment_method = 'BLIK')`", correct: true, why: 'Standardowy FILTER.' },
        { text: "`SUM(CASE WHEN payment_method = 'BLIK' THEN 1 ELSE 0 END)`", correct: true, why: 'Suma jedynek = liczba pasujących wierszy.' },
        { text: "`COUNT(CASE WHEN payment_method = 'BLIK' THEN 1 END)`", correct: true, why: 'Niepasujące wiersze dają NULL, którego COUNT nie liczy.' },
        { text: "`COUNT(CASE WHEN payment_method = 'BLIK' THEN 1 ELSE 0 END)`", why: 'Z `ELSE 0` każdy wiersz ma wartość niepustą — COUNT policzy wszystkie paragony.' },
      ],
      explanation: 'COUNT liczy niepuste, SUM sumuje wartości — stąd różnica między `ELSE 0` w SUM i w COUNT.',
    },
    {
      id: 'q3.4.7',
      kind: 'choice',
      prompt: 'Co zwróci zapytanie?',
      sql: "SELECT COUNT(*) FILTER (WHERE status = 'naliczona') AS open_cnt,\n       SUM(amount) FILTER (WHERE status = 'naliczona') AS open_amount\nFROM late_penalties\nWHERE status = 'zapłacona';",
      options: [
        { text: '`open_cnt` = 0, `open_amount` = NULL', correct: true, why: 'WHERE zostawił tylko kary zapłacone — FILTER nie ma już czego wybrać. COUNT pustego zbioru = 0, SUM = NULL.' },
        { text: 'Liczbę i kwotę kar naliczonych', why: 'WHERE wykonuje się przed FILTER i już wyrzucił naliczone kary.' },
        { text: 'Zero wierszy', why: 'Agregacja bez GROUP BY zawsze daje jeden wiersz.' },
      ],
      explanation: 'FILTER zawęża dane **po** WHERE, nigdy ich nie poszerza.',
    },
    {
      id: 'q3.4.8',
      kind: 'choice',
      prompt: 'Jak w BigQuery najprościej policzyć paragony z kartą w grupie?',
      options: [
        { text: '`COUNTIF(card_id IS NOT NULL)`', correct: true, why: 'BigQuery ma COUNTIF; FILTER nie jest tam obsługiwany.' },
        { text: '`COUNT(*) FILTER (WHERE card_id IS NOT NULL)`', why: 'W BigQuery nie zadziała — FILTER to składnia Postgresa (i standardu).' },
        { text: '`COUNT(card_id IS NOT NULL)`', why: 'Wyrażenie logiczne nigdy nie jest NULL — policzy wszystkie wiersze. (Zadziałałoby `COUNT(card_id)`.)' },
      ],
      explanation: 'Przenośna wersja dla każdej bazy: `SUM(CASE WHEN … THEN 1 ELSE 0 END)`.',
    },
    {
      id: 'q3.4.9',
      kind: 'choice',
      prompt: 'Co zwróci `FLOOR(total_amount / 25) * 25` dla paragonu na 63,40 zł?',
      options: [
        { text: '50', correct: true, why: '63,40 / 25 = 2,536; FLOOR daje 2; 2 · 25 = 50 — dolna granica przedziału 50–75.' },
        { text: '75', why: 'To górna granica. FLOOR zaokrągla w dół.' },
        { text: '63,40', why: 'FLOOR obcina część ułamkową ilorazu, więc kwota trafia do przedziału.' },
      ],
      explanation: 'Histogram w SQL to GROUP BY po dolnej granicy przedziału. Na rozmowach pada jako „pokaż rozkład kwot zamówień” albo „ilu klientów zrobiło 0, 1, 2, 3+ zakupów”.',
    },
  ],
  problems: [
    {
      id: 'p3.4.1',
      title: 'Udział BLIK-a',
      difficulty: 1,
      story: 'Bank proponuje promocję BLIK. Kierowniczka chce zobaczyć przy każdym sklepie liczbę wszystkich paragonów i paragonów opłaconych BLIK-iem.',
      task: "Dla każdego sklepu zwróć **store_id**, `receipts` — liczbę wszystkich paragonów i `blik_receipts` — liczbę paragonów z `payment_method = 'BLIK'` (cały okres).",
      hints: ["`COUNT(*) FILTER (WHERE payment_method = 'BLIK')`", 'Nie wstawiaj warunku do WHERE — obetnie też pierwszą kolumnę.'],
      solution: "SELECT store_id,\n       COUNT(*) AS receipts,\n       COUNT(*) FILTER (WHERE payment_method = 'BLIK') AS blik_receipts\nFROM receipts\nGROUP BY store_id;",
      ordered: false,
      wrongSolutions: [
        "SELECT store_id, COUNT(*), COUNT(*) FROM receipts WHERE payment_method = 'BLIK' GROUP BY store_id;",
        "SELECT store_id, COUNT(*), COUNT(CASE WHEN payment_method = 'BLIK' THEN 1 ELSE 0 END) FROM receipts GROUP BY store_id;",
      ],
    },
    {
      id: 'p3.4.2',
      title: 'Karta jakości dostawcy',
      difficulty: 2,
      story: 'Dział zakupów ocenia rzetelność dostawców. Dla każdego chce jedną linię: ile zamówień złożono i ile z nich zrealizowano w całości, częściowo albo anulowano. Brak przypadków ma być zerem, nie pustym polem.',
      task: "Zwróć **supplier_id**, `orders` — liczbę wszystkich zamówień, `completed` (status `zrealizowane`), `partial` (`częściowo`) i `cancelled` (`anulowane`).",
      hints: ['Jedna kolumna na status: `COUNT(*) FILTER (WHERE status = …)`.', 'Jeśli wolisz CASE: `SUM(CASE WHEN … THEN 1 ELSE 0 END)` — bez `ELSE 0` dostaniesz NULL tam, gdzie nie było anulowań.'],
      solution: "SELECT supplier_id,\n       COUNT(*) AS orders,\n       COUNT(*) FILTER (WHERE status = 'zrealizowane') AS completed,\n       COUNT(*) FILTER (WHERE status = 'częściowo')    AS partial,\n       COUNT(*) FILTER (WHERE status = 'anulowane')    AS cancelled\nFROM purchase_orders\nGROUP BY supplier_id;",
      ordered: false,
      wrongSolutions: [
        "SELECT supplier_id, COUNT(*), SUM(CASE WHEN status = 'zrealizowane' THEN 1 END), SUM(CASE WHEN status = 'częściowo' THEN 1 END), SUM(CASE WHEN status = 'anulowane' THEN 1 END) FROM purchase_orders GROUP BY supplier_id;",
        "SELECT supplier_id, COUNT(*), COUNT(*) FILTER (WHERE status = 'zrealizowane'), COUNT(*) FILTER (WHERE status = 'częściowo'), COUNT(*) FILTER (WHERE status = 'anulowane') FROM purchase_orders WHERE status <> 'w drodze' GROUP BY supplier_id;",
      ],
    },
    {
      id: 'p3.4.3',
      title: 'Kartą czy bez',
      difficulty: 2,
      story: 'Program lojalnościowy mierzy „penetrację karty”: jaki procent paragonów w sklepie wydano z kartą klienta.',
      task: 'Dla każdego sklepu zwróć **store_id** i `card_share_pct` — procent paragonów z kartą (`card_id` niepuste) wśród wszystkich paragonów sklepu, zaokrąglony do **1** miejsca po przecinku (cały okres).',
      hints: ['`COUNT(card_id)` liczy paragony z kartą.', '`ROUND(100.0 * COUNT(card_id) / COUNT(*), 1)` — `100.0`, żeby uniknąć dzielenia całkowitego.'],
      solution: 'SELECT store_id,\n       ROUND(100.0 * COUNT(card_id) / COUNT(*), 1) AS card_share_pct\nFROM receipts\nGROUP BY store_id;',
      ordered: false,
      wrongSolutions: [
        'SELECT store_id, 100 * COUNT(card_id) / COUNT(*) FROM receipts GROUP BY store_id;',
        'SELECT store_id, ROUND(100.0 * COUNT(DISTINCT card_id) / COUNT(*), 1) FROM receipts GROUP BY store_id;',
      ],
    },
    {
      id: 'p3.4.4',
      title: 'Weekend kontra tydzień',
      difficulty: 3,
      story: 'Planowanie grafików: kierownik chce wiedzieć, jaka część obrotu przypada na weekendy. Potrzebuje zestawienia miesięcznego za 2026 rok, z obrotem weekendowym i w dni robocze obok siebie.',
      task: "Dla paragonów z **2026** roku (`issued_at`) zwróć `month` (pierwszy dzień miesiąca), `weekend_revenue` — obrót (`total_amount`) z sobót i niedziel, `weekday_revenue` — obrót z poniedziałków–piątków. Posortuj chronologicznie.",
      hints: [
        "Grupuj po `DATE_TRUNC('month', issued_at)`.",
        '`SUM(total_amount) FILTER (WHERE EXTRACT(DOW FROM issued_at) IN (0, 6))` — w DOW niedziela to 0.',
        'Dni robocze: `NOT IN (0, 6)`.',
      ],
      solution: "SELECT DATE_TRUNC('month', issued_at)::date AS month,\n       SUM(total_amount) FILTER (WHERE EXTRACT(DOW FROM issued_at) IN (0, 6))     AS weekend_revenue,\n       SUM(total_amount) FILTER (WHERE EXTRACT(DOW FROM issued_at) NOT IN (0, 6)) AS weekday_revenue\nFROM receipts\nWHERE issued_at >= '2026-01-01'\nGROUP BY 1\nORDER BY 1;",
      ordered: true,
      solutionNote: 'Sklepy są zamknięte w większość niedziel (poza handlowymi), więc niedziel w danych jest mało — ale są, i `ISODOW IN (0, 6)` by je zgubiło.',
      wrongSolutions: [
        "SELECT DATE_TRUNC('month', issued_at), SUM(total_amount) FILTER (WHERE EXTRACT(ISODOW FROM issued_at) IN (0, 6)), SUM(total_amount) FILTER (WHERE EXTRACT(ISODOW FROM issued_at) NOT IN (0, 6)) FROM receipts WHERE issued_at >= '2026-01-01' GROUP BY 1 ORDER BY 1;",
        "SELECT DATE_TRUNC('month', issued_at), SUM(total_amount) FILTER (WHERE EXTRACT(DOW FROM issued_at) IN (0, 6)), SUM(total_amount) FILTER (WHERE EXTRACT(DOW FROM issued_at) NOT IN (0, 6)) FROM receipts GROUP BY 1 ORDER BY 1;",
        "SELECT DATE_TRUNC('month', issued_at), SUM(total_amount) FILTER (WHERE EXTRACT(DOW FROM issued_at) = 6), SUM(total_amount) FILTER (WHERE EXTRACT(DOW FROM issued_at) <> 6) FROM receipts WHERE issued_at >= '2026-01-01' GROUP BY 1 ORDER BY 1;",
      ],
    },
  ],
};
