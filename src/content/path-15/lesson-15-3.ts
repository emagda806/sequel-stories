import type { Lesson } from '../types';
import { FACT_SALES } from './lesson-15-1';

const DIM_STORE = `CREATE VIEW dim_store AS
SELECT store_id,
       name AS store_name,
       city,
       region,
       opened_at,
       area_m2,
       opened_at <= DATE '2025-01-01' AS is_comparable
FROM stores;`;

const DIM_STORE_CHECK = `SELECT store_id, store_name, city, region, opened_at, area_m2, is_comparable
FROM dim_store
ORDER BY store_id;`;

const FACT_VIEW = `CREATE VIEW fact_sales AS
${FACT_SALES};`;

/** Sprawdzenie widoku faktów: nazwy kolumn (przez odwołania) i sumy kontrolne. */
export const FACT_CHECK = `SELECT COUNT(*) AS row_count,
       COUNT(DISTINCT (receipt_id, line_no)) AS lines,
       MIN(date_key) AS first_day,
       MAX(date_key) AS last_day,
       COUNT(DISTINCT store_id) AS stores,
       COUNT(DISTINCT product_id) AS products,
       COUNT(customer_id) AS with_customer,
       COUNT(DISTINCT customer_id) AS customers,
       ROUND(SUM(quantity), 3) AS quantity,
       ROUND(SUM(sales_value), 2) AS sales_value,
       ROUND(SUM(discount_amount), 2) AS discount_amount
FROM fact_sales;`;

const DAILY = `CREATE VIEW daily_store_sales AS
WITH r AS (
  SELECT issued_at::date AS date_key,
         store_id,
         COUNT(*) AS receipts,
         SUM(total_amount) AS revenue
  FROM receipts
  GROUP BY 1, 2
),
i AS (
  SELECT r.issued_at::date AS date_key,
         r.store_id,
         SUM(i.quantity * i.unit_price - i.discount_amount) AS items_value
  FROM receipt_items AS i
  JOIN receipts AS r ON r.receipt_id = i.receipt_id
  GROUP BY 1, 2
)
SELECT r.date_key,
       r.store_id,
       r.receipts,
       r.revenue,
       COALESCE(i.items_value, 0) AS items_value
FROM r
LEFT JOIN i ON i.date_key = r.date_key
           AND i.store_id = r.store_id;`;

const DAILY_CHECK = `SELECT COUNT(*) AS store_days,
       SUM(receipts) AS receipts,
       ROUND(SUM(revenue), 2) AS revenue,
       ROUND(SUM(items_value), 2) AS items_value,
       COUNT(*) FILTER (WHERE ROUND(revenue, 2) <> ROUND(items_value, 2)) AS mismatched_days
FROM daily_store_sales;`;

export const lesson153: Lesson = {
  id: '15.3',
  title: 'Widoki pod raport',
  summary: 'Widok jako źródło danych dla Power BI, nazwy kolumn jako umowa, wymiar sklepu, widok faktów, widok zagregowany i uzgodnienie dwóch źródeł obrotu.',
  sprite: 'card',
  card: {
    intro:
      'Power BI może czytać tabele bezpośrednio, ale lepszą praktyką jest **warstwa widoków**: dla każdej tabeli modelu jeden widok (`dim_store`, `fact_sales`, …) z gotowymi kolumnami, nazwami i logiką. Zalety:\n\n- logika (LFL, klient z karty, wartość pozycji) jest **w jednym miejscu**, a nie w kilku raportach,\n- zmiana w bazie nie psuje raportu, dopóki widok zwraca te same kolumny — **nazwy kolumn to umowa** z raportem,\n- widok może od razu agregować do ziarna raportu (np. sklep × dzień), więc raport ładuje mniej danych.\n\nW zadaniach tworzysz widoki (`CREATE VIEW`). Sprawdzarka odpyta je po **nazwach kolumn** z polecenia, a cała zmiana jest wycofywana po sprawdzeniu.',
    blocks: [
      { kind: 'syntax', code: "CREATE VIEW dim_store AS\nSELECT store_id,\n       name AS store_name,                          -- nazwa jednoznaczna w całym modelu\n       opened_at <= DATE '2025-01-01' AS is_comparable\nFROM stores;\n\nCREATE OR REPLACE VIEW …   -- podmiana definicji (te same kolumny na początku listy)" },
      {
        kind: 'example',
        title: 'Dwa źródła obrotu',
        sql: "SELECT (SELECT ROUND(SUM(total_amount), 2) FROM receipts) AS receipts_total,\n       (SELECT ROUND(SUM(quantity * unit_price - discount_amount), 2) FROM receipt_items) AS items_total;",
        note: 'Suma paragonów i suma pozycji różnią się o ok. 245 zł (to rozbieżności z lekcji 8.3). Raport musi mówić, z którego źródła liczy obrót — inaczej dwa raporty pokażą dwie różne liczby.',
      },
      {
        kind: 'why',
        title: 'Dlaczego `name AS store_name`?',
        text: 'W modelu będzie też `product_name`, `supplier_name`, `category`. Kolumna `name` w kilku tabelach myli w panelu pól Power BI i w formułach DAX. Nazwy w widokach nadaje się raz, czytelnie i bez skrótów.',
      },
      {
        kind: 'pitfall',
        text: 'Widok zagregowany z dwóch tabel „wiele” (paragony i pozycje) wymaga agregacji **każdej osobno** przed złączeniem — inaczej obrót paragonu powtórzy się tyle razy, ile ma pozycji (lekcja 14.3).',
      },
      {
        kind: 'pitfall',
        text: '`CREATE OR REPLACE VIEW` nie pozwala usunąć ani przemianować kolumn — tylko dodać nowe na końcu. Zmiana nazw w widoku, z którego korzysta raport, i tak go zepsuje: to właśnie „umowa”.',
      },
    ],
  },
  quiz: [
    {
      id: 'q15.3.1',
      kind: 'gap',
      prompt: 'Uzupełnij widok wymiaru sklepu.',
      template: "{{0}} dim_store AS\nSELECT store_id,\n       name {{1}} store_name,\n       city\nFROM stores;",
      gaps: [
        { options: ['CREATE VIEW', 'CREATE TABLE', 'SELECT INTO'], answer: 'CREATE VIEW', why: { 'CREATE TABLE': 'Tabela byłaby kopią danych na dziś — nie zaktualizuje się z bazą.', 'SELECT INTO': 'Tworzy tabelę z kopią danych, nie widok.' } },
        { options: ['AS', '=', 'TO'], answer: 'AS', why: { '=': 'Alias kolumny w PostgreSQL nadaje się przez AS (albo spację).', TO: 'TO nie jest składnią aliasu.' } },
      ],
      explanation: 'Widok to zapisane zapytanie: przy każdym odczycie liczy się od nowa z aktualnych danych.',
    },
    {
      id: 'q15.3.2',
      kind: 'choice',
      prompt: 'Raport Power BI czyta widok `dim_store`. Ktoś zmienia w widoku `store_name` na `name`. Co się stanie?',
      options: [
        { text: 'Raport przestanie działać przy odświeżeniu: kolumna, której używa, zniknęła.', correct: true, why: 'Nazwy kolumn widoku to umowa z raportem.' },
        { text: 'Nic — Power BI dopasuje kolumnę.', why: 'Power BI szuka kolumn po nazwie.' },
        { text: 'Raport pokaże puste wartości, ale zadziała.', why: 'Zwykle odświeżenie kończy się błędem brakującej kolumny.' },
      ],
      explanation: 'Zmiany w widokach raportowych robi się ostrożnie: dodawanie kolumn jest bezpieczne, zmiana nazw — nie.',
    },
    {
      id: 'q15.3.3',
      kind: 'choice',
      prompt: 'Gdzie umieścić logikę „sklep porównywalny” (LFL), z której korzysta pięć raportów?',
      options: [
        { text: 'W widoku `dim_store` — raz, dla wszystkich raportów.', correct: true, why: 'Jedna definicja, jedna zmiana, spójne liczby.' },
        { text: 'W każdym raporcie osobno, jako kolumnę DAX.', why: 'Pięć kopii definicji szybko się rozjedzie.' },
        { text: 'W Excelu, z którego raporty importują listę sklepów.', why: 'Ręczna lista się zestarzeje i nikt nie będzie wiedział, skąd jest.' },
      ],
      explanation: 'Zasada „jedno źródło prawdy”: definicje biznesowe żyją w jednej warstwie, a raporty z niej korzystają.',
    },
    {
      id: 'q15.3.4',
      kind: 'bug',
      prompt: 'Widok dzienny pokazuje obrót kilka razy większy niż suma paragonów. Który fragment jest błędny?',
      fragments: [
        'CREATE VIEW daily_store_sales AS\nSELECT r.issued_at::date AS date_key, r.store_id,\n       SUM(r.total_amount) AS revenue,\n       SUM(i.quantity * i.unit_price) AS items_value\n',
        'FROM receipts AS r\nJOIN receipt_items AS i ON i.receipt_id = r.receipt_id\n',
        'GROUP BY 1, 2;',
      ],
      bugIndex: 1,
      fixedSql: '-- paragony i pozycje zagreguj do (dzień, sklep) w osobnych CTE, potem złącz po dniu i sklepie',
      fragmentWhy: { 0: 'Kolumny są dobre; problem w tym, ile razy każdy paragon trafia do sumy.', 2: 'Grupowanie po dniu i sklepie jest właściwe.' },
      explanation: 'Po złączeniu z pozycjami każdy paragon występuje tyle razy, ile ma pozycji, więc `SUM(total_amount)` się mnoży.',
    },
    {
      id: 'q15.3.5',
      kind: 'choice',
      prompt: 'Suma paragonów i suma pozycji różnią się o ok. 245 zł. Co zrobić w warstwie widoków?',
      options: [
        { text: 'Wybrać jedno źródło obrotu dla raportów, opisać je, a rozbieżność pokazać w osobnym raporcie jakości danych.', correct: true, why: 'Raporty mają być spójne, a problem w danych — widoczny i naprawiany.' },
        { text: 'Uśrednić obie sumy.', why: 'Średnia nie jest żadną z prawdziwych wartości.' },
        { text: 'Ukryć różnicę — to tylko 0,05%.', why: 'Mała różnica bez wyjaśnienia podważa zaufanie, gdy ktoś ją zauważy.' },
      ],
      explanation: 'Uzgodnienia (reconciliation) między źródłami to standard przy budowie warstwy raportowej.',
    },
    {
      id: 'q15.3.6',
      kind: 'choice',
      prompt: 'Kiedy w widoku warto od razu agregować dane (np. sklep × dzień), zamiast dawać do Power BI wszystkie pozycje?',
      options: [
        { text: 'Gdy raport nigdy nie schodzi niżej niż sklep i dzień — wtedy ładuje setki razy mniej wierszy.', correct: true, why: 'Mniejszy model, szybsze odświeżanie, prostsze miary.' },
        { text: 'Zawsze — szczegóły są niepotrzebne.', why: 'Bez szczegółów nie zrobisz analizy produktów ani koszyka.' },
        { text: 'Nigdy — Power BI sam agreguje.', why: 'Agreguje, ale wczytanie milionów wierszy kosztuje czas i pamięć.' },
      ],
      explanation: 'Ziarno widoku dobiera się do pytań raportu: tak szczegółowo, jak trzeba, tak ogólnie, jak można.',
    },
  ],
  problems: [
    {
      id: 'p15.3.1',
      title: 'Widok dim_store',
      difficulty: 1,
      story: 'Zespół BI chce czytać sklepy z widoku, z gotową flagą sklepu porównywalnego.',
      task: 'Utwórz widok **dim_store** z kolumnami: `store_id`, `store_name` (nazwa sklepu), `city`, `region`, `opened_at`, `area_m2` i `is_comparable` (sklep otwarty najpóźniej 2025-01-01). Sprawdzimy widok, odczytując te kolumny po nazwach.',
      hints: ["`CREATE VIEW dim_store AS SELECT …, name AS store_name, …, opened_at <= DATE '2025-01-01' AS is_comparable FROM stores;`"],
      solution: DIM_STORE,
      check: DIM_STORE_CHECK,
      ordered: true,
      wrongSolutions: [
        DIM_STORE.replace('name AS store_name', 'name'),
        DIM_STORE.replace('       region,\n', ''),
        DIM_STORE.replace("opened_at <= DATE '2025-01-01' AS is_comparable", "opened_at <= DATE '2026-01-01' AS is_comparable"),
      ],
    },
    {
      id: 'p15.3.2',
      title: 'Widok fact_sales',
      difficulty: 2,
      story: 'Czas na widok faktów dla całego okresu danych.',
      task: 'Utwórz widok **fact_sales** o ziarnie „pozycja paragonu” z kolumnami: `receipt_id`, `line_no`, `date_key` (data paragonu), `store_id`, `product_id`, `customer_id` (klient z karty; NULL bez karty), `quantity`, `sales_value` i `discount_amount`. Wartość sprzedaży ustal w pytaniu o definicję. Sprawdzimy liczbę wierszy, klucze i sumy kontrolne.',
      hints: ['To zapytanie z zadania 15.1.3 bez filtra czerwca, poprzedzone `CREATE VIEW fact_sales AS`.'],
      solution: FACT_VIEW,
      check: FACT_CHECK,
      ordered: false,
      wrongSolutions: [
        FACT_VIEW.replace('LEFT JOIN loyalty_cards AS lc', 'JOIN loyalty_cards AS lc'),
        FACT_VIEW.replace('i.quantity * i.unit_price - i.discount_amount AS sales_value', 'i.quantity * i.unit_price AS sales_value'),
        FACT_VIEW.replace('lc.customer_id,', 'r.card_id AS customer_id,'),
      ],
      definition: {
        id: 'p15.3.2.definition',
        kind: 'choice',
        prompt: 'Jaka wartość sprzedaży powinna być w `fact_sales.sales_value`?',
        options: [
          { text: 'Wartość pozycji po rabacie: `quantity * unit_price - discount_amount`.', correct: true, why: 'To, co klient faktycznie zapłacił za pozycję; rabat zostaje osobną kolumną do analiz promocji.' },
          { text: '`total_amount` paragonu.', why: 'To wartość z wyższego ziarna — powtórzy się na każdej pozycji.' },
          { text: '`quantity * list_price`.', why: 'Cena katalogowa to nie cena transakcji.' },
        ],
        explanation: 'Każda miara w faktach musi być zgodna z ziarnem tabeli i z tym, co raport nazywa „sprzedażą”.',
      },
    },
    {
      id: 'p15.3.3',
      title: 'Widok dzienny i uzgodnienie',
      difficulty: 3,
      story: 'Dashboard zarządu potrzebuje tylko poziomu sklep × dzień. Przy okazji kontroling chce wiedzieć, w ilu dniach suma paragonów nie zgadza się z sumą pozycji.',
      task: 'Utwórz widok **daily_store_sales** o ziarnie „sklep i dzień” (dni z paragonami) z kolumnami: `date_key`, `store_id`, `receipts` (liczba paragonów), `revenue` (suma `total_amount`) i `items_value` (suma wartości pozycji po rabatach tych paragonów; 0, gdy brak pozycji). Sprawdzimy liczbę wierszy, sumy i liczbę dni, w których `revenue` i `items_value` po zaokrągleniu do groszy się różnią.',
      hints: ['Dwa CTE zagregowane do (dzień, sklep): z `receipts` oraz z `receipt_items` złączonych z `receipts` (po datę i sklep).', 'Złącz CTE po dniu i sklepie: paragony po lewej, LEFT JOIN, `COALESCE(items_value, 0)`.'],
      solution: DAILY,
      check: DAILY_CHECK,
      ordered: false,
      wrongSolutions: [
        `CREATE VIEW daily_store_sales AS
SELECT r.issued_at::date AS date_key,
       r.store_id,
       COUNT(DISTINCT r.receipt_id) AS receipts,
       SUM(r.total_amount) AS revenue,
       SUM(i.quantity * i.unit_price - i.discount_amount) AS items_value
FROM receipts AS r
JOIN receipt_items AS i ON i.receipt_id = r.receipt_id
GROUP BY 1, 2;`,
        DAILY.replace('SUM(i.quantity * i.unit_price - i.discount_amount) AS items_value', 'SUM(i.quantity * i.unit_price) AS items_value'),
      ],
      insight: {
        id: 'p15.3.3.insight',
        kind: 'choice',
        prompt: 'W części dni sklepów suma paragonów różni się od sumy pozycji. Które źródło wybrać dla dashboardu zarządu?',
        options: [
          { text: 'Jedno, uzgodnione z finansami — zwykle wartość paragonów (to, co weszło do kasy) — i opisane w dokumentacji; rozbieżności przekazać do naprawy.', correct: true, why: 'Zarząd dostaje spójną liczbę, a problem danych nie znika z pola widzenia.' },
          { text: 'Większą z dwóch sum.', why: 'Wybór „lepszej” liczby to manipulacja, nie analiza.' },
          { text: 'Obie, w dwóch kolumnach dashboardu.', why: 'Zarząd potrzebuje jednej liczby; uzgodnienie to zadanie dla raportu jakości danych.' },
        ],
        explanation: 'Raport produktowy (z pozycji) i finansowy (z paragonów) mogą się różnić — ważne, żeby każdy mówił, z czego liczy, i żeby różnica była wyjaśniona.',
      },
    },
  ],
};
