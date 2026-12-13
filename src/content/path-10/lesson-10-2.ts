import type { Lesson } from '../types';
import { planCheck } from './checks';

const DATE_IDX = 'CREATE INDEX ON receipts (issued_at);';
const NAME_IDX = 'CREATE INDEX ON products (name);';
const EMAIL_IDX = 'CREATE INDEX ON customers (LOWER(email));';
const AMOUNT_IDX = 'CREATE INDEX ON receipts (total_amount);';

export const lesson102: Lesson = {
  id: '10.2',
  title: 'EXPLAIN',
  summary: 'Plan zapytania, Seq Scan i Index Scan, EXPLAIN ANALYZE, warunki przyjazne indeksom.',
  sprite: 'magnifier',
  card: {
    intro:
      '`EXPLAIN` pokazuje **plan**: jak baza zamierza wykonać zapytanie — które tabele przeczyta, czy całe, czy przez indeks, jak je połączy. Zapytanie się nie wykonuje. `EXPLAIN ANALYZE` wykonuje je naprawdę i dopisuje rzeczywiste czasy i liczby wierszy.\n\nPlan czyta się **od najbardziej wciętej linii w górę**: najpierw odczyt tabel, potem złączenia, sortowanie i grupowanie. Przy każdym kroku stoi `cost=start..koniec` (umowne jednostki, do porównywania wariantów) i `rows` — szacowana liczba wierszy.',
    blocks: [
      { kind: 'syntax', code: 'EXPLAIN SELECT …;                    -- plan, bez wykonania\nEXPLAIN ANALYZE SELECT …;            -- wykonaj i zmierz\nEXPLAIN (ANALYZE, BUFFERS) SELECT …; -- plus odczyty z dysku/pamięci\n\nCREATE VIEW nazwa AS SELECT …;       -- zapisane zapytanie (w zadaniach)' },
      {
        kind: 'table',
        headers: ['Węzeł planu', 'Co znaczy'],
        rows: [
          ['Seq Scan', 'czyta całą tabelę i filtruje (`Filter:`)'],
          ['Index Scan', 'szuka w indeksie (`Index Cond:`), potem pobiera wiersze'],
          ['Index Only Scan', 'wszystko, czego trzeba, jest w samym indeksie'],
          ['Bitmap Index Scan + Bitmap Heap Scan', 'zbiera adresy z indeksu, potem czyta strony tabeli po kolei'],
          ['Hash Join / Nested Loop / Merge Join', 'trzy sposoby złączenia tabel'],
          ['Sort, HashAggregate', 'ORDER BY, GROUP BY'],
        ],
      },
      {
        kind: 'example',
        title: 'Szukanie po kluczu głównym',
        sql: 'EXPLAIN\nSELECT * FROM receipts WHERE receipt_id = 100;',
        note: 'Klucz główny ma indeks, więc: `Index Scan using receipts_pkey`.',
      },
      {
        kind: 'example',
        title: 'Brak indeksu na dacie',
        sql: "EXPLAIN\nSELECT * FROM receipts\nWHERE issued_at >= '2026-06-30';",
        note: '`Seq Scan on receipts` z `Filter:` — baza czyta wszystkie paragony i odrzuca niepasujące.',
      },
      {
        kind: 'example',
        title: 'Z indeksem',
        sql: "CREATE INDEX ON receipts (issued_at);\nANALYZE receipts;\nEXPLAIN\nSELECT * FROM receipts\nWHERE issued_at >= '2026-06-30';",
        note: 'Teraz w planie jest indeks i `Index Cond:`. Zmień datę na `2025-01-01` — baza wróci do Seq Scan, bo przez indeks musiałaby skakać po prawie całej tabeli.',
      },
      {
        kind: 'example',
        title: 'Czy indeksu w ogóle da się użyć?',
        sql: "CREATE INDEX ON receipts (issued_at);\nSET LOCAL enable_seqscan = off;\nEXPLAIN\nSELECT * FROM receipts\nWHERE EXTRACT(YEAR FROM issued_at) = 2026;",
        note: '`enable_seqscan = off` każe unikać pełnego skanu, gdy tylko się da (do nauki, nie do produkcji). Mimo to: `Seq Scan` z `Disabled: true` — przy funkcji na kolumnie indeksu **nie da się** użyć. Tak samo działa sprawdzarka w zadaniach.',
      },
      {
        kind: 'why',
        title: 'Warunek przyjazny indeksowi',
        text: 'Indeks zna wartości kolumny, nie wyniki funkcji. Warunek musi mieć postać **„goła kolumna — operator — stała”**:\n\n`EXTRACT(YEAR FROM issued_at) = 2026` → `issued_at >= \'2026-01-01\' AND issued_at < \'2027-01-01\'`\n`issued_at::date = \'2026-06-30\'` → `issued_at >= \'2026-06-30\' AND issued_at < \'2026-07-01\'`\n`total_amount / 1.23 > 200` → `total_amount > 200 * 1.23`\n`name LIKE \'%Jogurt%\'` → jeśli wystarczy początek: `name LIKE \'Jogurt%\'`',
      },
      {
        kind: 'pitfall',
        text: "Przepisując dzień na zakres, nie używaj `BETWEEN '2026-03-01' AND '2026-03-31'` na kolumnie `timestamp`: `'2026-03-31'` to północ, więc paragony z 31 marca po 00:00 wypadną. Bezpiecznie: `>= początek AND < początek następnego okresu`.",
      },
      {
        kind: 'pitfall',
        text: '`EXPLAIN ANALYZE` naprawdę wykonuje zapytanie — `EXPLAIN ANALYZE DELETE …` usunie wiersze. Plany zapytań zmieniających dane mierz w transakcji zakończonej `ROLLBACK`.',
      },
      {
        kind: 'text',
        text: 'W zadaniach zapisujesz zapytanie jako **widok** (`CREATE VIEW v_… AS SELECT …`). Sprawdzarka tworzy potrzebny indeks, wyłącza pełny skan tam, gdzie da się go uniknąć, i porównuje: wynik widoku oraz to, czy tabela jest czytana przez indeks, czy w całości.',
      },
    ],
  },
  quiz: [
    {
      id: 'q10.2.1',
      kind: 'gap',
      prompt: 'Przepisz „paragony z marca 2026” na warunek, który może użyć indeksu na `issued_at`.',
      template: "WHERE issued_at {{0}} '2026-03-01'\n  AND issued_at {{1}} '2026-04-01'",
      gaps: [
        { options: ['>=', '>'], answer: '>=', why: { '>': 'Paragon wystawiony dokładnie o północy 1 marca by wypadł.' } },
        { options: ['<', '<='], answer: '<', why: { '<=': 'Wpadłby paragon wystawiony o północy 1 kwietnia.' } },
      ],
      explanation: 'Zakres półotwarty: początek włącznie, początek następnego okresu — wyłącznie.',
    },
    {
      id: 'q10.2.2',
      kind: 'bug',
      prompt: 'Na `issued_at` jest indeks, a plan i tak pokazuje `Seq Scan on receipts`. Który fragment blokuje indeks?',
      fragments: ['SELECT receipt_id, total_amount', '\nFROM receipts', '\nWHERE EXTRACT(YEAR FROM issued_at) = 2026', '\n  AND store_id = 3;'],
      bugIndex: 2,
      fixedSql: "SELECT receipt_id, total_amount\nFROM receipts\nWHERE issued_at >= '2026-01-01' AND issued_at < '2027-01-01'\n  AND store_id = 3;",
      fragmentWhy: { 0: 'Lista kolumn nie decyduje o użyciu indeksu na dacie.', 1: 'Tabela jest właściwa.', 3: 'Na `store_id` nie ma indeksu, ale ten warunek nie przeszkadza w użyciu indeksu na dacie.' },
      explanation: 'Funkcja na kolumnie ukrywa ją przed indeksem. Zakres dat na gołej kolumnie — działa.',
    },
    {
      id: 'q10.2.3',
      kind: 'choice',
      prompt: "Plan: `Seq Scan on receipts (cost=0.00..198.16 rows=525 …)` i pod spodem `Filter: (store_id = 3)`. Co to znaczy?",
      options: [
        { text: 'Baza przeczyta całą tabelę i zostawi wiersze sklepu 3; szacuje, że będzie ich ok. 525.', correct: true, why: 'Seq Scan = pełny odczyt, Filter = warunek sprawdzany wiersz po wierszu, rows = szacunek.' },
        { text: 'Baza przeczyta tylko 525 wierszy.', why: 'Przeczyta wszystkie; 525 to szacowana liczba wierszy **po** filtrze.' },
        { text: 'Zapytanie trwa 198 milisekund.', why: 'Koszt to umowne jednostki, nie czas. Czas pokaże EXPLAIN ANALYZE.' },
      ],
      explanation: 'cost służy do porównywania planów, rows — do oceny, czy baza dobrze szacuje dane.',
    },
    {
      id: 'q10.2.4',
      kind: 'choice',
      prompt: "Na `issued_at` jest indeks, a dla `WHERE issued_at >= '2025-01-01'` plan pokazuje Seq Scan. Dlaczego?",
      options: [
        { text: 'Warunek pasuje do prawie wszystkich wierszy — przeczytać całość jest taniej.', correct: true, why: 'Indeks opłaca się dla małego ułamka tabeli; inaczej skakanie po nim kosztuje więcej.' },
        { text: 'Indeks jest uszkodzony.', why: 'Planista świadomie wybiera tańszy plan.' },
        { text: 'Indeksy działają tylko z operatorem `=`.', why: 'B-tree obsługuje też `<`, `>`, `BETWEEN` i `LIKE \'prefiks%\'`.' },
      ],
      explanation: 'Planista porównuje koszty. Seq Scan nie jest błędem sam w sobie.',
    },
    {
      id: 'q10.2.5',
      kind: 'choice',
      multiple: true,
      prompt: 'Jest indeks na `products (name)`. Które warunki mogą go użyć? Zaznacz wszystkie.',
      options: [
        { text: "`name LIKE 'Jogurt%'`", correct: true, why: 'Stały początek tekstu = zakres w posortowanym indeksie.' },
        { text: "`name = 'Kefir 400 g Mleczna Chmurka'`", correct: true, why: 'Równość na gołej kolumnie.' },
        { text: "`name LIKE '%400 g%'`", why: 'Wzorzec zaczyna się od `%` — nie wiadomo, gdzie w indeksie szukać.' },
        { text: "`LOWER(name) = 'kefir'`", why: 'Funkcja na kolumnie — potrzebny byłby indeks na `LOWER(name)`.' },
      ],
      explanation: 'LIKE z prefiksem korzysta z B-tree. W bazie z sortowaniem innym niż C potrzebny jest indeks `(name text_pattern_ops)`.',
    },
    {
      id: 'q10.2.6',
      kind: 'choice',
      prompt: 'Co zrobi `EXPLAIN ANALYZE DELETE FROM coupons WHERE valid_until < \'2025-06-01\';`?',
      options: [
        { text: 'Pokaże plan z czasami **i usunie** kupony.', correct: true, why: 'ANALYZE wykonuje zapytanie naprawdę.' },
        { text: 'Pokaże sam plan, bez usuwania.', why: 'Tak działa EXPLAIN bez ANALYZE.' },
        { text: 'Zgłosi błąd — EXPLAIN działa tylko z SELECT.', why: 'EXPLAIN działa z INSERT, UPDATE, DELETE i MERGE.' },
      ],
      explanation: 'Mierzenie zapisów: `BEGIN; EXPLAIN ANALYZE …; ROLLBACK;`',
    },
    {
      id: 'q10.2.7',
      kind: 'order',
      prompt: 'Ułóż kroki diagnozy wolnego zapytania.',
      items: [
        'EXPLAIN ANALYZE — gdzie idzie czas?',
        'Znajdź Seq Scan dużej tabeli z wybiórczym warunkiem',
        'Sprawdź, czy warunek jest na gołej kolumnie',
        'Przepisz warunek albo dodaj indeks',
        'EXPLAIN ANALYZE jeszcze raz i porównaj',
      ],
      explanation: 'Najpierw pomiar, potem zmiana, potem znowu pomiar.',
    },
  ],
  problems: [
    {
      id: 'p10.2.1',
      title: 'Marzec bez EXTRACT',
      difficulty: 2,
      story: 'Raport marcowy działa na `WHERE EXTRACT(YEAR FROM issued_at) = 2026 AND EXTRACT(MONTH FROM issued_at) = 3` i mieli całą tabelę, choć na `issued_at` jest indeks.',
      task: 'Utwórz widok **v_march_2026**: wszystkie kolumny paragonów z marca 2026, z warunkiem, który może użyć indeksu na `issued_at`. Sprawdzimy plan widoku (z indeksem na `issued_at`) oraz liczbę i sumę `total_amount` jego wierszy.',
      hints: ['`CREATE VIEW v_march_2026 AS SELECT * FROM receipts WHERE …;`', 'Zakres półotwarty: `>= \'2026-03-01\'` i `< \'2026-04-01\'`.'],
      solution: "CREATE VIEW v_march_2026 AS\nSELECT *\nFROM receipts\nWHERE issued_at >= '2026-03-01'\n  AND issued_at < '2026-04-01';",
      check: planCheck('v_march_2026', 'total_amount', DATE_IDX),
      ordered: true,
      wrongSolutions: [
        'CREATE VIEW v_march_2026 AS SELECT * FROM receipts WHERE EXTRACT(YEAR FROM issued_at) = 2026 AND EXTRACT(MONTH FROM issued_at) = 3;',
        "CREATE VIEW v_march_2026 AS SELECT * FROM receipts WHERE issued_at BETWEEN '2026-03-01' AND '2026-03-31';",
        "CREATE VIEW v_march_2026 AS SELECT * FROM receipts WHERE issued_at::date BETWEEN '2026-03-01' AND '2026-03-31';",
        "CREATE VIEW v_march_2026 AS SELECT * FROM receipts WHERE DATE_TRUNC('month', issued_at) = '2026-03-01';",
      ],
      solutionNote: "`BETWEEN … '2026-03-31'` gubi 18 paragonów z 31 marca, a `issued_at::date` i `DATE_TRUNC` dają dobry wynik, ale ukrywają kolumnę przed indeksem.",
    },
    {
      id: 'p10.2.2',
      title: 'Półka z jogurtami',
      difficulty: 2,
      story: 'Wyszukiwarka w aplikacji sklepu podpowiada produkty po początku nazwy. Teraz używa `WHERE name ILIKE \'jogurt%\'` i za każdym razem czyta cały katalog.',
      task: 'Utwórz widok **v_jogurty**: wszystkie kolumny produktów, których nazwa **zaczyna się** od `Jogurt` (wielka litera, jak w katalogu), z warunkiem, który może użyć indeksu na `products (name)`. Sprawdzimy plan (z tym indeksem), liczbę wierszy i sumę `list_price`.',
      hints: ['`LIKE` ze stałym początkiem wzorca korzysta z indeksu.', "`WHERE name LIKE 'Jogurt%'`"],
      solution: "CREATE VIEW v_jogurty AS\nSELECT *\nFROM products\nWHERE name LIKE 'Jogurt%';",
      check: planCheck('v_jogurty', 'list_price', NAME_IDX),
      ordered: true,
      wrongSolutions: [
        "CREATE VIEW v_jogurty AS SELECT * FROM products WHERE name ILIKE 'jogurt%';",
        "CREATE VIEW v_jogurty AS SELECT * FROM products WHERE LEFT(name, 6) = 'Jogurt';",
        "CREATE VIEW v_jogurty AS SELECT * FROM products WHERE name LIKE '%Jogurt%';",
      ],
      solutionNote: '`ILIKE` i `LEFT(…)` dają ten sam wynik, ale baza musi obejrzeć każdą nazwę. Gdyby wielkość liter miała nie mieć znaczenia, potrzebny byłby indeks na `LOWER(name)` i warunek `LOWER(name) LIKE \'jogurt%\'`.',
    },
    {
      id: 'p10.2.3',
      title: 'Logowanie Bartosza',
      difficulty: 3,
      story: 'Bartosz loguje się adresem `Bartosz.Wrobel@example.com`. W bazie ma dwa konta zapisane różnie (lekcja 8.2) i oba mają się znaleźć. Na `customers` jest już indeks `(LOWER(email))`.',
      task: "Utwórz widok **v_login**: wszystkie kolumny klientów, których e-mail — bez względu na wielkość liter — to `Bartosz.Wrobel@example.com`, z warunkiem, który użyje indeksu na `LOWER(email)`. Sprawdzimy plan, liczbę wierszy i sumę `customer_id`.",
      hints: ['Warunek musi mieć dokładnie to wyrażenie, które jest w indeksie: `LOWER(email)`.', "`WHERE LOWER(email) = LOWER('Bartosz.Wrobel@example.com')`"],
      solution: "CREATE VIEW v_login AS\nSELECT *\nFROM customers\nWHERE LOWER(email) = LOWER('Bartosz.Wrobel@example.com');",
      check: planCheck('v_login', 'customer_id', EMAIL_IDX),
      ordered: true,
      wrongSolutions: [
        "CREATE VIEW v_login AS SELECT * FROM customers WHERE email ILIKE 'Bartosz.Wrobel@example.com';",
        "CREATE VIEW v_login AS SELECT * FROM customers WHERE LOWER(TRIM(email)) = 'bartosz.wrobel@example.com';",
        "CREATE VIEW v_login AS SELECT * FROM customers WHERE email = 'bartosz.wrobel@example.com';",
      ],
      solutionNote: '`LOWER(\'…\')` po prawej stronie to stała — liczy się raz. Ważne, że po lewej stoi dokładnie wyrażenie z indeksu.',
    },
    {
      id: 'p10.2.4',
      title: 'Kwota netto',
      difficulty: 3,
      story: 'Dział finansów szuka paragonów powyżej 200 zł **netto** i pisze `WHERE total_amount / 1.23 > 200`. Na `total_amount` jest indeks, ale nie jest używany.',
      task: 'Utwórz widok **v_big_net**: wszystkie kolumny paragonów, których `total_amount / 1.23` przekracza 200 — z warunkiem, w którym `total_amount` stoi sam po lewej stronie. Sprawdzimy plan (z indeksem na `total_amount`), liczbę wierszy i sumę `total_amount`.',
      hints: ['Przenieś dzielenie na drugą stronę nierówności.', '`total_amount > 200 * 1.23`'],
      solution: 'CREATE VIEW v_big_net AS\nSELECT *\nFROM receipts\nWHERE total_amount > 200 * 1.23;',
      check: planCheck('v_big_net', 'total_amount', AMOUNT_IDX),
      ordered: true,
      wrongSolutions: [
        'CREATE VIEW v_big_net AS SELECT * FROM receipts WHERE total_amount / 1.23 > 200;',
        'CREATE VIEW v_big_net AS SELECT * FROM receipts WHERE total_amount > 200;',
        'CREATE VIEW v_big_net AS SELECT * FROM receipts WHERE total_amount * 1.23 > 200;',
      ],
      solutionNote: 'Matematycznie to samo, ale tylko wersja z gołą kolumną pozwala bazie przejść po indeksie od 246 zł w górę.',
    },
  ],
};
