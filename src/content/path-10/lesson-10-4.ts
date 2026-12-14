import type { Lesson } from '../types';

const BYTES_SOLUTION = `SELECT
  SUM(8 + 16) AS dwie_kolumny,
  SUM(8 + 8
      + CASE WHEN card_id IS NULL THEN 0 ELSE 8 END
      + 8
      + 2 + OCTET_LENGTH(payment_method)
      + 16) AS caly_wiersz,
  SUM(8 + 16) FILTER (WHERE issued_at >= '2026-06-01' AND issued_at < '2026-07-01') AS czerwiec_dwie_kolumny
FROM receipts;`;

const DAILY_SOLUTION = `CREATE TABLE daily_store_sales AS
SELECT issued_at::date AS sale_date,
       store_id,
       COUNT(*) AS receipts,
       SUM(total_amount) AS revenue
FROM receipts
GROUP BY issued_at::date, store_id;`;

const DAILY_CHECK = 'SELECT sale_date, store_id, receipts, revenue FROM daily_store_sales ORDER BY sale_date, store_id;';

const INCR_STARTER = `-- Tabela zbudowana nocą 28/29 czerwca (dane do 28 czerwca włącznie):
CREATE TABLE daily_store_sales AS
SELECT issued_at::date AS sale_date, store_id, COUNT(*) AS receipts, SUM(total_amount) AS revenue
FROM receipts
WHERE issued_at < '2026-06-29'
GROUP BY 1, 2;
`;

const incr = (where: string) => `${INCR_STARTER}
INSERT INTO daily_store_sales (sale_date, store_id, receipts, revenue)
SELECT issued_at::date, store_id, COUNT(*), SUM(total_amount)
FROM receipts
${where}
GROUP BY 1, 2;`;

const INCR_CHECK = 'SELECT sale_date, COUNT(*) AS wiersze, SUM(receipts) AS paragony, SUM(revenue) AS obrot\nFROM daily_store_sales\nGROUP BY sale_date\nORDER BY sale_date;';

export const lesson104: Lesson = {
  id: '10.4',
  title: 'BigQuery: partycje, klastry, koszty',
  summary: 'Płacenie za bajty, magazyn kolumnowy, PARTITION BY i CLUSTER BY, tabele podsumowań i ładowanie przyrostowe.',
  sprite: 'coin',
  card: {
    intro:
      'BigQuery nie ma indeksów. Przechowuje dane **kolumnami** i w modelu na żądanie liczy opłatę od **przeczytanych bajtów**: ile danych mają kolumny, które wymieniasz, w partycjach, których nie udało się pominąć. Czas wykonania prawie nie gra roli — rachunek tak.\n\nTrzy dźwignie: **wymieniaj tylko potrzebne kolumny**, **filtruj po kolumnie partycji** (zwykle dacie), **filtruj po kolumnach klastrowania**. Czwarta to tabele podsumowań: raz policzony dzienny obrót kosztuje grosze, a każde kolejne zapytanie do surowych paragonów — od nowa.',
    blocks: [
      { kind: 'syntax', code: "-- BigQuery (nie uruchomisz tego tutaj)\nCREATE TABLE sklep.receipts\nPARTITION BY DATE(issued_at)\nCLUSTER BY store_id, payment_method\nOPTIONS (require_partition_filter = TRUE)\nAS SELECT * FROM sklep.receipts_raw;\n\nSELECT * EXCEPT (card_id) FROM sklep.receipts\nWHERE issued_at >= TIMESTAMP '2026-06-01';" },
      {
        kind: 'table',
        headers: ['', 'PostgreSQL', 'BigQuery'],
        rows: [
          ['przyspieszenie wyszukiwania', 'indeksy', 'partycje + klastrowanie (bez indeksów)'],
          ['partycje', 'osobne tabele `PARTITION OF`', '`PARTITION BY` w definicji tabeli, partycje tworzą się same'],
          ['płacisz za', 'serwer (czas, CPU)', 'przeczytane bajty (na żądanie) albo zarezerwowaną moc'],
          ['`SELECT *`', 'trochę wolniej', 'czyta **każdą** kolumnę — najdroższa wersja'],
          ['`LIMIT 10`', 'mniej pracy', 'zwykle ten sam koszt: kolumny i tak są czytane w całości'],
        ],
      },
      {
        kind: 'table',
        headers: ['Typ w BigQuery', 'Rozmiar wartości'],
        rows: [
          ['INT64, FLOAT64, DATE, DATETIME, TIMESTAMP', '8 B'],
          ['NUMERIC', '16 B'],
          ['BOOL', '1 B'],
          ['STRING', '2 B + długość w bajtach UTF-8 (`ó` = 2 B)'],
          ['NULL', '0 B'],
        ],
      },
      {
        kind: 'example',
        title: 'Ile bajtów to dwie kolumny?',
        sql: 'SELECT COUNT(*) AS wiersze,\n       COUNT(*) * (8 + 16) AS bajty_store_id_i_total_amount\nFROM receipts;',
        note: 'Tak policzy BigQuery `SELECT store_id, total_amount FROM receipts`: 8 B na INT64 i 16 B na NUMERIC, w każdym wierszu. Bez względu na WHERE po innych kolumnach i bez względu na LIMIT.',
      },
      {
        kind: 'example',
        title: 'Długość w znakach a w bajtach',
        sql: "SELECT payment_method,\n       LENGTH(payment_method) AS znaki,\n       OCTET_LENGTH(payment_method) AS bajty\nFROM receipts\nGROUP BY payment_method;",
        note: '`gotówka` ma 7 znaków, ale 8 bajtów — polskie litery zajmują w UTF-8 po 2.',
      },
      {
        kind: 'why',
        title: 'Tablice: dane zagnieżdżone',
        text: "W BigQuery jeden wiersz często ma w środku **tablicę**: paragon z listą pozycji albo zdarzenie z aplikacji z listą parametrów (tak wygląda eksport z Google Analytics 4). Taki układ jest tańszy, bo nie powtarza danych nagłówka. `ARRAY_AGG` zwija wiersze w tablicę, a `UNNEST` rozwija tablicę z powrotem w wiersze. W BigQuery piszesz `FROM zdarzenia, UNNEST(event_params) AS p`, a w PostgreSQL `UNNEST` działa też w SELECT.",
      },
      { kind: 'syntax', code: "-- BigQuery: parametr zdarzenia z tablicy event_params (eksport GA4)\nSELECT event_date,\n       (SELECT p.value.string_value\n        FROM UNNEST(event_params) AS p\n        WHERE p.key = 'page_title') AS page_title\nFROM analytics.events_20260630;\n\n-- BigQuery: jeden wiersz na pozycję paragonu\nSELECT r.receipt_id, item.product_id, item.quantity\nFROM sklep.receipts_nested AS r, UNNEST(r.items) AS item;" },
      {
        kind: 'example',
        title: 'ARRAY_AGG i UNNEST w PostgreSQL',
        sql: "WITH baskets AS (\n  SELECT receipt_id,\n         ARRAY_AGG(product_id ORDER BY line_no) AS products\n  FROM receipt_items\n  GROUP BY receipt_id\n)\nSELECT receipt_id,\n       products,\n       CARDINALITY(products) AS items,\n       UNNEST(products) AS product_id\nFROM baskets\nORDER BY receipt_id\nLIMIT 8;",
        note: 'Kolumna `products` to cała tablica, a `UNNEST` rozwija ją w osobne wiersze. Tablica pozycji paragonu przydaje się w analizie koszyka (ścieżka 13).',
      },
      {
        kind: 'why',
        title: 'Partycja czy klaster?',
        text: "**Partycja** dzieli tabelę na kawałki, które BigQuery pomija w całości — zwykle po dacie (`PARTITION BY DATE(issued_at)`). Szacunek kosztu widać przed uruchomieniem. **Klastrowanie** sortuje dane w partycji po kilku kolumnach (do 4), np. `store_id` — filtr po nich pozwala pominąć bloki danych, ale zysk znasz dopiero po wykonaniu. Kolumny z wieloma wartościami (klient, sklep, produkt) → klaster; data → partycja.",
      },
      {
        kind: 'pitfall',
        text: "Przycinanie partycji w BigQuery wymaga filtra, który da się ocenić **przed** odczytem: stała albo parametr na kolumnie partycji. Filtr z podzapytania (`WHERE issued_at >= (SELECT MAX(…) …)`) czy `EXTRACT(MONTH FROM issued_at) = 6` (bez roku) zwykle czyta wszystkie partycje. Opcja `require_partition_filter` odrzuca zapytania bez filtra po partycji.",
      },
      {
        kind: 'pitfall',
        text: 'Ładowanie przyrostowe: tabelę podsumowań dopełnia się tylko o nowe dni. Granica liczona z `MAX(sale_date)` musi pominąć ostatni dzień, który już jest w tabeli — inaczej zdublujesz go przy każdym przebiegu.',
      },
    ],
  },
  quiz: [
    {
      id: 'q10.4.1',
      kind: 'gap',
      prompt: 'Tabela paragonów w BigQuery: partycje dzienne, klastrowanie po sklepie.',
      template: 'CREATE TABLE sklep.receipts\nPARTITION BY {{0}}(issued_at)\n{{1}} store_id\nAS SELECT * FROM sklep.receipts_raw;',
      gaps: [
        { options: ['DATE', 'YEAR', 'EXTRACT'], answer: 'DATE', why: { YEAR: 'Partycje w BigQuery są dzienne, godzinowe, miesięczne lub roczne, ale zapisuje się je przez DATE(…) albo TIMESTAMP_TRUNC(…), nie YEAR(…).', EXTRACT: 'EXTRACT zwraca liczbę (np. miesiąc), z której nie da się zrobić partycji czasowej.' } },
        { options: ['CLUSTER BY', 'ORDER BY', 'INDEX BY'], answer: 'CLUSTER BY', why: { 'ORDER BY': 'ORDER BY sortuje wynik zapytania, nie przechowywanie tabeli.', 'INDEX BY': 'W BigQuery nie ma takiej klauzuli — rolę indeksu przejmuje klastrowanie.' } },
      ],
      explanation: '`PARTITION BY DATE(kolumna)` + `CLUSTER BY kolumny` — w samej definicji tabeli.',
    },
    {
      id: 'q10.4.2',
      kind: 'choice',
      prompt: 'Ile bajtów przetworzy w BigQuery `SELECT * FROM sklep.receipts LIMIT 10` na tabeli niepartycjonowanej i nieklastrowanej?',
      options: [
        { text: 'Tyle, ile cała tabela — LIMIT nie zmniejsza odczytu.', correct: true, why: 'Kolumny są czytane w całości, LIMIT obcina dopiero wynik.' },
        { text: 'Tyle, ile 10 wierszy.', why: 'Tak działa podgląd tabeli w konsoli (darmowy), nie zapytanie z LIMIT.' },
        { text: 'Zero — LIMIT poniżej 1000 jest darmowy.', why: 'Nie ma takiej reguły.' },
      ],
      explanation: 'Do podejrzenia danych używaj podglądu tabeli albo `TABLESAMPLE`, a nie `SELECT * … LIMIT`.',
    },
    {
      id: 'q10.4.3',
      kind: 'bug',
      prompt: 'Tabela `sklep.receipts` jest partycjonowana po `DATE(issued_at)` i ma dane z 2025 i 2026 roku. Zapytanie o czerwiec 2026 czyta wszystkie partycje. Który fragment to psuje?',
      fragments: ['SELECT store_id, SUM(total_amount) AS revenue', '\nFROM sklep.receipts', '\nWHERE EXTRACT(MONTH FROM issued_at) = 6', '\nGROUP BY store_id;'],
      bugIndex: 2,
      fixedSql: "SELECT store_id, SUM(total_amount) AS revenue\nFROM sklep.receipts\nWHERE issued_at >= TIMESTAMP '2026-06-01'\n  AND issued_at < TIMESTAMP '2026-07-01'\nGROUP BY store_id;",
      fragmentWhy: { 0: 'Dwie potrzebne kolumny — to dobry wybór.', 1: 'Tabela jest właściwa.', 3: 'Grupowanie nie wpływa na liczbę czytanych partycji.' },
      explanation: 'Bez roku i z funkcją na kolumnie BigQuery nie wie, które dni pominąć. Zakres na `issued_at` pozwala przyciąć partycje — i jest poprawny co do roku.',
    },
    {
      id: 'q10.4.4',
      kind: 'choice',
      multiple: true,
      prompt: 'Co zmniejsza liczbę bajtów przetworzonych przez zapytanie w BigQuery? Zaznacz wszystkie.',
      options: [
        { text: 'Wymienienie tylko potrzebnych kolumn zamiast `SELECT *`', correct: true, why: 'Magazyn kolumnowy: nieużyte kolumny nie są czytane.' },
        { text: 'Filtr po kolumnie partycji', correct: true, why: 'Pominięte partycje nie są czytane.' },
        { text: 'Filtr po kolumnie klastrowania', correct: true, why: 'BigQuery pomija bloki, w których tej wartości nie ma (zysk widać po wykonaniu).' },
        { text: '`ORDER BY` i `LIMIT`', why: 'Działają na wyniku — dane i tak zostaną przeczytane.' },
      ],
      explanation: 'Kolumny, partycje, klastry — w tej kolejności zwykle dają najwięcej.',
    },
    {
      id: 'q10.4.5',
      kind: 'choice',
      prompt: 'Ile bajtów zajmuje w BigQuery wartość STRING `gotówka`?',
      options: [
        { text: '10 B', correct: true, why: '2 B narzutu + 8 B w UTF-8 (7 znaków, `ó` zajmuje 2 bajty).' },
        { text: '9 B', why: 'Tak byłoby, gdyby każda litera miała 1 bajt — `ó` ma 2.' },
        { text: '7 B', why: 'To liczba znaków, bez narzutu i bez dwubajtowego `ó`.' },
      ],
      explanation: 'STRING = 2 B + `OCTET_LENGTH`, nie `LENGTH`.',
    },
    {
      id: 'q10.4.6',
      kind: 'choice',
      prompt: 'Tabela zdarzeń z aplikacji: miliardy wierszy, filtry po dacie i po `customer_id` (miliony klientów). Jak ją ułożyć w BigQuery?',
      options: [
        { text: 'Partycje po dacie, klastrowanie po `customer_id`.', correct: true, why: 'Data — mało wartości, pełne pomijanie dni; klient — dużo wartości, idealny do klastra.' },
        { text: 'Partycje po `customer_id`.', why: 'Partycje całkowitoliczbowe mają limit liczby partycji (rzędu tysięcy), a klientów są miliony.' },
        { text: 'Indeks na `customer_id`.', why: 'BigQuery nie ma indeksów w tym sensie co Postgres.' },
      ],
      explanation: 'Partycja po czasie + klaster po kolumnach z wieloma wartościami to domyślny układ.',
    },
    {
      id: 'q10.4.7',
      kind: 'choice',
      prompt: 'Jak sprawdzić koszt zapytania w BigQuery **przed** jego uruchomieniem?',
      options: [
        { text: 'Dry run — konsola pokazuje „This query will process X GB”.', correct: true, why: 'Suchy przebieg szacuje bajty bez wykonania i bez opłaty.' },
        { text: '`EXPLAIN ANALYZE`', why: 'To polecenie Postgresa, i do tego wykonuje zapytanie.' },
        { text: 'Uruchomić z `LIMIT 1` i pomnożyć.', why: 'LIMIT nie zmniejsza odczytu — zapłacisz za całość już przy próbie.' },
      ],
      explanation: 'Przy klastrowaniu dry run pokazuje górną granicę; faktyczny odczyt bywa mniejszy.',
    },
    {
      id: 'q10.4.8',
      kind: 'choice',
      prompt: 'W eksporcie GA4 w BigQuery każde zdarzenie ma tablicę `event_params`. Jak wyciągnąć parametr `page_title` jako kolumnę?',
      options: [
        { text: "Podzapytaniem: `(SELECT p.value.string_value FROM UNNEST(event_params) AS p WHERE p.key = 'page_title')`.", correct: true, why: 'Podzapytanie zwraca jedną wartość na zdarzenie, więc wiersze się nie mnożą.' },
        { text: "`event_params.page_title`", why: 'Tablicy nie da się odczytać po nazwie klucza: to lista par klucz–wartość.' },
        { text: "`FROM events, UNNEST(event_params) AS p WHERE p.key = 'page_title'` i `COUNT(*)` zdarzeń.", why: 'To zadziała dla jednego parametru, ale przy dwóch kluczach w warunku liczba wierszy się zmieni. Bezpieczniej jest podzapytanie.' },
      ],
      explanation: '`UNNEST` w FROM mnoży wiersze tak jak JOIN. Podzapytanie z UNNEST w SELECT zostawia jeden wiersz na zdarzenie. Na rozmowach o BigQuery to pytanie pada bardzo często.',
    },
  ],
  problems: [
    {
      id: 'p10.4.1',
      title: 'Rachunek za zapytanie',
      difficulty: 2,
      story: 'Zanim tabela paragonów trafi do BigQuery, szef analityki chce wiedzieć, ile bajtów przeczyta typowy raport. Typy w BigQuery: `receipt_id`, `store_id`, `card_id` — INT64, `issued_at` — TIMESTAMP, `payment_method` — STRING, `total_amount` — NUMERIC.',
      task: 'Na podstawie tabeli rozmiarów z karty zwróć jeden wiersz z trzema kolumnami:\n\n- `dwie_kolumny` — bajty dla `SELECT store_id, total_amount FROM receipts`,\n- `caly_wiersz` — bajty dla `SELECT *` (pamiętaj: NULL = 0 B, STRING liczony w bajtach UTF-8),\n- `czerwiec_dwie_kolumny` — bajty dla dwóch kolumn, gdy tabela jest partycjonowana po dniu, a zapytanie dotyczy czerwca 2026.',
      hints: ['Licz bajty w każdym wierszu i sumuj: `SUM(8 + 16)`.', '`card_id` bywa NULL: `CASE WHEN card_id IS NULL THEN 0 ELSE 8 END`. Bajty tekstu: `OCTET_LENGTH`.', 'Trzecia kolumna: `SUM(…) FILTER (WHERE …)` z zakresem czerwca.'],
      solution: BYTES_SOLUTION,
      ordered: false,
      wrongSolutions: [
        BYTES_SOLUTION.replace('OCTET_LENGTH', 'LENGTH'),
        BYTES_SOLUTION.replace('CASE WHEN card_id IS NULL THEN 0 ELSE 8 END', '8'),
        BYTES_SOLUTION.replace("issued_at >= '2026-06-01' AND issued_at < '2026-07-01'", "issued_at BETWEEN '2026-06-01' AND '2026-06-30'"),
      ],
      solutionNote: '`SELECT *` kosztuje tu ponad 2 razy więcej niż dwie kolumny, a partycja jednego miesiąca — jeszcze kilkanaście razy mniej. Na milionach wierszy to różnica w rachunku, nie w sekundach.',
    },
    {
      id: 'p10.4.2',
      title: 'Dzienny obrót sklepów',
      difficulty: 2,
      story: 'Dashboard zarządu co godzinę liczy obrót z surowych paragonów. W BigQuery każde odświeżenie to nowy rachunek. Lepiej raz policzyć tabelę podsumowań i odświeżać tylko ją.',
      task: 'Utwórz tabelę **daily_store_sales** z wyniku zapytania: `sale_date` (dzień paragonu, typ date), `store_id`, `receipts` (liczba paragonów) i `revenue` (suma `total_amount`) dla każdej pary dzień–sklep. Sprawdzimy: `' + DAILY_CHECK + '`',
      hints: ['`CREATE TABLE … AS SELECT …`', 'Dzień z timestampu: `issued_at::date`. Grupuj po dniu i sklepie.'],
      solution: DAILY_SOLUTION,
      check: DAILY_CHECK,
      ordered: true,
      wrongSolutions: [
        DAILY_SOLUTION.replace('GROUP BY issued_at::date, store_id', 'GROUP BY issued_at, store_id').replace('SELECT issued_at::date AS sale_date', 'SELECT issued_at AS sale_date'),
        DAILY_SOLUTION.replace('GROUP BY issued_at::date, store_id', 'GROUP BY issued_at::date, store_id, payment_method'),
        DAILY_SOLUTION.replace('COUNT(*) AS receipts', 'COUNT(DISTINCT card_id) AS receipts'),
      ],
      solutionNote: 'W BigQuery dopisałabyś `PARTITION BY sale_date CLUSTER BY store_id`. Tabela ma ok. 3,5 tys. wierszy zamiast prawie 9 tys. paragonów — a w prawdziwej sieci byłoby to kilka tysięcy wierszy zamiast setek milionów.',
    },
    {
      id: 'p10.4.3',
      title: 'Nocne dociąganie',
      difficulty: 3,
      story: 'Tabela podsumowań powstała w nocy po 28 czerwca. Teraz jest 30 czerwca wieczorem — trzeba dopisać brakujące dni, nie przeliczając całej historii i nie dublując niczego. Ten sam INSERT będzie uruchamiany co noc, więc nie może mieć wpisanej na sztywno daty.',
      task: 'Skrypt startowy tworzy `daily_store_sales` z danymi do 28 czerwca 2026. Dopisz **jeden** `INSERT … SELECT`, który doda dni **późniejsze** niż ostatni dzień w tabeli (wyznacz go z `MAX(sale_date)`). Sprawdzimy: `' + INCR_CHECK.replace(/\n/g, ' ') + '`',
      hints: ['Ostatni dzień w tabeli: `(SELECT MAX(sale_date) FROM daily_store_sales)`.', 'Paragony od **następnego** dnia: `issued_at >= (SELECT MAX(sale_date) + 1 FROM daily_store_sales)` — data + liczba to data o tyle dni późniejsza.'],
      starter: INCR_STARTER + '\n-- Twój INSERT:\n',
      solution: incr('WHERE issued_at >= (SELECT MAX(sale_date) + 1 FROM daily_store_sales)'),
      check: INCR_CHECK,
      ordered: true,
      wrongSolutions: [
        incr('WHERE issued_at > (SELECT MAX(sale_date) FROM daily_store_sales)'),
        incr(''),
        incr("WHERE issued_at >= '2026-06-30'"),
      ],
      solutionNote: '`issued_at > MAX(sale_date)` porównuje timestamp z datą, czyli z północą 28 czerwca — paragony z 28 czerwca po 00:00 wpadną drugi raz. W BigQuery ten sam wzorzec robi się często przez `MERGE` albo nadpisanie całej partycji dnia; filtr z podzapytania nie przytnie jednak partycji źródłowej, więc granicę lepiej policzyć wcześniej i podać jako parametr.',
    },
  ],
};
