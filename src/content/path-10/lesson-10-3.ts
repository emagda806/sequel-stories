import type { Lesson } from '../types';
import { planCheck } from './checks';

/** Tabela z zadania 10.3.1 — punkt wyjścia zadania 10.3.3. */
export const RECEIPTS_BY_YEAR = `CREATE TABLE receipts_by_year (LIKE receipts)
  PARTITION BY RANGE (issued_at);
CREATE TABLE receipts_2025 PARTITION OF receipts_by_year
  FOR VALUES FROM ('2025-01-01') TO ('2026-01-01');
CREATE TABLE receipts_2026 PARTITION OF receipts_by_year
  FOR VALUES FROM ('2026-01-01') TO ('2027-01-01');
INSERT INTO receipts_by_year SELECT * FROM receipts;`;

const PARTITION_COUNTS = (table: string, sumCol: string) =>
  `SELECT tableoid::regclass::text AS partycja, COUNT(*) AS wiersze, SUM(${sumCol}) AS suma\nFROM ${table}\nGROUP BY 1\nORDER BY 1;`;

const view = (where: string, from = 'receipts_by_year') =>
  `${RECEIPTS_BY_YEAR}\n\nCREATE VIEW v_h1_2026 AS SELECT * FROM ${from} WHERE ${where};`;

export const lesson103: Lesson = {
  id: '10.3',
  title: 'Partycjonowanie w Postgresie',
  summary: 'PARTITION BY RANGE i LIST, partycja DEFAULT, przycinanie partycji, odpinanie starych danych.',
  sprite: 'crate',
  card: {
    intro:
      'Tabela partycjonowana to jedna tabela **logicznie**, ale kilka **fizycznie**: każda partycja trzyma swój kawałek danych, np. jeden rok paragonów. Zapytania piszesz do tabeli głównej, a baza sama rozkłada wiersze do partycji.\n\nZyski: **przycinanie partycji** (partition pruning) — zapytanie z filtrem po kluczu czyta tylko pasujące partycje; **tanie usuwanie** starych danych — odpinasz i usuwasz całą partycję zamiast `DELETE` milionów wierszy. Przy 9 tys. paragonów to przesada; ma sens przy tabelach liczonych w milionach, z filtrem po tym samym kluczu w większości zapytań.',
    blocks: [
      { kind: 'syntax', code: "CREATE TABLE t (…) PARTITION BY RANGE (kolumna);\nCREATE TABLE t_2026 PARTITION OF t\n  FOR VALUES FROM ('2026-01-01') TO ('2027-01-01');\nCREATE TABLE t_inne PARTITION OF t DEFAULT;\n\nCREATE TABLE t (…) PARTITION BY LIST (kolumna);\nCREATE TABLE t_a PARTITION OF t FOR VALUES IN ('A', 'B');\n\nALTER TABLE t DETACH PARTITION t_2025;\nDROP TABLE t_2025;\n\nCREATE TABLE kopia (LIKE receipts) …   -- te same kolumny co receipts" },
      {
        kind: 'table',
        headers: ['Rodzaj', 'Dzieli po', 'Przykład'],
        rows: [
          ['RANGE', 'przedziałach wartości', 'paragony po miesiącach lub latach'],
          ['LIST', 'konkretnych wartościach', 'transakcje punktowe po `txn_type`'],
          ['HASH', 'reszcie z dzielenia skrótu', 'równy podział klientów na 4 części'],
        ],
      },
      {
        kind: 'example',
        title: 'Paragony po latach',
        sql: "CREATE TABLE receipts_by_year (LIKE receipts) PARTITION BY RANGE (issued_at);\nCREATE TABLE receipts_2025 PARTITION OF receipts_by_year FOR VALUES FROM ('2025-01-01') TO ('2026-01-01');\nCREATE TABLE receipts_2026 PARTITION OF receipts_by_year FOR VALUES FROM ('2026-01-01') TO ('2027-01-01');\nINSERT INTO receipts_by_year SELECT * FROM receipts;\n\nSELECT tableoid::regclass AS partycja, COUNT(*)\nFROM receipts_by_year\nGROUP BY 1;",
        note: '`tableoid::regclass` mówi, w której partycji fizycznie leży wiersz.',
      },
      {
        kind: 'example',
        title: 'Przycinanie partycji',
        sql: "CREATE TABLE receipts_by_year (LIKE receipts) PARTITION BY RANGE (issued_at);\nCREATE TABLE receipts_2025 PARTITION OF receipts_by_year FOR VALUES FROM ('2025-01-01') TO ('2026-01-01');\nCREATE TABLE receipts_2026 PARTITION OF receipts_by_year FOR VALUES FROM ('2026-01-01') TO ('2027-01-01');\n\nEXPLAIN\nSELECT COUNT(*) FROM receipts_by_year\nWHERE issued_at >= '2026-06-01';",
        note: 'W planie jest tylko `receipts_2026`. Zamień warunek na `EXTRACT(YEAR FROM issued_at) = 2026` — wrócą obie partycje.',
      },
      {
        kind: 'why',
        title: 'Granice: FROM włącznie, TO wyłącznie',
        text: "Przedział `FROM ('2025-01-01') TO ('2026-01-01')` obejmuje cały 2025 rok, łącznie z 31 grudnia 23:59, a paragon z `2026-01-01 00:00` trafia już do następnej partycji. Dlatego granice sąsiednich partycji są **takie same**: TO jednej = FROM następnej. Bez dziur i bez zakładek.",
      },
      {
        kind: 'pitfall',
        text: "Wiersz, który nie pasuje do żadnej partycji, kończy `INSERT` błędem `no partition of relation … found for row`. Albo pokryj wszystkie wartości, albo dodaj partycję `DEFAULT`.",
      },
      {
        kind: 'pitfall',
        text: 'Przycinanie działa jak indeks: tylko gdy filtr dotyczy **gołej** kolumny klucza. `EXTRACT(YEAR FROM issued_at) = 2026` czyta wszystkie partycje. Klucz główny tabeli partycjonowanej musi zawierać kolumnę klucza partycji.',
      },
    ],
  },
  quiz: [
    {
      id: 'q10.3.1',
      kind: 'gap',
      prompt: 'Dodaj partycję na rok 2026.',
      template: "CREATE TABLE receipts_2026 {{0}} receipts_by_year\n  FOR VALUES {{1}} ('2026-01-01') TO ('2027-01-01');",
      gaps: [
        { options: ['PARTITION OF', 'INHERITS', 'LIKE'], answer: 'PARTITION OF', why: { INHERITS: 'Dziedziczenie to stary mechanizm sprzed partycjonowania deklaratywnego.', LIKE: 'LIKE kopiuje kolumny, ale nie podpina tabeli jako partycji.' } },
        { options: ['FROM', 'IN', 'WITH'], answer: 'FROM', why: { IN: '`IN (…)` to lista wartości — dla partycji LIST.', WITH: '`WITH (MODULUS …)` jest dla partycji HASH.' } },
      ],
      explanation: 'RANGE: `FOR VALUES FROM (…) TO (…)`, LIST: `FOR VALUES IN (…)`.',
    },
    {
      id: 'q10.3.2',
      kind: 'choice',
      prompt: "Partycje: `FROM ('2025-01-01') TO ('2026-01-01')` i `FROM ('2026-01-01') TO ('2027-01-01')`. Gdzie trafi paragon z `2026-01-01 00:00:00`?",
      options: [
        { text: 'Do partycji 2026.', correct: true, why: 'TO jest wyłącznie, FROM włącznie.' },
        { text: 'Do partycji 2025.', why: 'Górna granica TO nie należy do przedziału.' },
        { text: 'Do obu.', why: 'Każdy wiersz leży w dokładnie jednej partycji.' },
      ],
      explanation: 'Dzięki temu sąsiednie partycje mają te same granice i nie ma dziur.',
    },
    {
      id: 'q10.3.3',
      kind: 'bug',
      prompt: '`INSERT` kończy się błędem „no partition of relation found for row”. Który fragment jest błędny?',
      fragments: [
        'CREATE TABLE receipts_by_year (LIKE receipts) PARTITION BY RANGE (issued_at);',
        "\nCREATE TABLE receipts_2025 PARTITION OF receipts_by_year FOR VALUES FROM ('2025-01-01') TO ('2025-12-31');",
        "\nCREATE TABLE receipts_2026 PARTITION OF receipts_by_year FOR VALUES FROM ('2026-01-01') TO ('2027-01-01');",
        '\nINSERT INTO receipts_by_year SELECT * FROM receipts;',
      ],
      bugIndex: 1,
      fixedSql: "CREATE TABLE receipts_by_year (LIKE receipts) PARTITION BY RANGE (issued_at);\nCREATE TABLE receipts_2025 PARTITION OF receipts_by_year FOR VALUES FROM ('2025-01-01') TO ('2026-01-01');\nCREATE TABLE receipts_2026 PARTITION OF receipts_by_year FOR VALUES FROM ('2026-01-01') TO ('2027-01-01');\nINSERT INTO receipts_by_year SELECT * FROM receipts;",
      fragmentWhy: { 0: 'Tabela główna jest poprawna.', 2: 'Partycja 2026 jest poprawna.', 3: 'INSERT do tabeli głównej to właściwy sposób — baza rozłoży wiersze sama.' },
      explanation: "`TO ('2025-12-31')` zostawia dziurę: cały 31 grudnia nie należy do żadnej partycji. W danych to 26 paragonów.",
    },
    {
      id: 'q10.3.4',
      kind: 'choice',
      prompt: 'Tabela `receipts_by_year` ma partycje 2025 i 2026. Które zapytanie przeczyta **tylko** partycję 2026?',
      options: [
        { text: "`WHERE issued_at >= '2026-04-01'`", correct: true, why: 'Filtr na gołej kolumnie klucza — baza wie, że 2025 nie pasuje.' },
        { text: '`WHERE EXTRACT(YEAR FROM issued_at) = 2026`', why: 'Funkcja na kolumnie — baza nie zna wyniku przed odczytem, czyta obie partycje.' },
        { text: '`WHERE store_id = 3`', why: 'To nie jest kolumna klucza partycji.' },
      ],
      explanation: 'Przycinanie partycji działa tylko z filtrem po kluczu partycji.',
    },
    {
      id: 'q10.3.5',
      kind: 'choice',
      prompt: 'Tabela logów kas rośnie o miliony wierszy miesięcznie, a dane starsze niż 2 lata trzeba kasować. Co daje partycjonowanie po miesiącu?',
      options: [
        { text: 'Stary miesiąc usuwa się jednym `DETACH` + `DROP TABLE`, bez wielkiego DELETE.', correct: true, why: 'Usunięcie całej partycji to operacja na pliku, a nie na milionach wierszy.' },
        { text: 'Dane starsze niż 2 lata usuną się same.', why: 'Postgres nie ma wygasania partycji — trzeba to zaplanować (np. zadaniem cyklicznym).' },
        { text: 'Każde zapytanie do logów będzie szybsze.', why: 'Tylko zapytania filtrujące po dacie; reszta czyta wszystkie partycje.' },
      ],
      explanation: 'Archiwizacja i przycinanie — dwa główne powody partycjonowania.',
    },
    {
      id: 'q10.3.6',
      kind: 'choice',
      prompt: 'Kiedy partycjonowanie **nie** ma sensu?',
      options: [
        { text: 'Tabela ma kilka tysięcy wierszy i większość zapytań nie filtruje po kluczu partycji.', correct: true, why: 'Więcej tabel do planowania, zero zysku z przycinania.' },
        { text: 'Tabela ma miliardy wierszy, a raporty filtrują po dacie.', why: 'To podręcznikowy przypadek dla partycji po dacie.' },
        { text: 'Stare dane trzeba regularnie usuwać.', why: 'Tu partycje pomagają najbardziej.' },
      ],
      explanation: 'Partycje to narzędzie dla dużych tabel z jednym dominującym filtrem.',
    },
    {
      id: 'q10.3.7',
      kind: 'choice',
      prompt: 'Transakcje punktowe mają `txn_type` z wartościami EARN, REDEEM i EXPIRE. Jaki rodzaj partycjonowania pasuje do podziału po typie?',
      options: [
        { text: 'LIST', correct: true, why: 'Kilka konkretnych wartości — każda partycja dostaje swoją listę.' },
        { text: 'RANGE', why: 'Przedziały mają sens dla dat i liczb, nie dla etykiet.' },
        { text: 'HASH', why: 'HASH rozkłada równo, ale nie pozwala wskazać, gdzie trafia które EARN.' },
      ],
      explanation: '`PARTITION BY LIST (txn_type)` + `FOR VALUES IN (\'EARN\')`.',
    },
  ],
  problems: [
    {
      id: 'p10.3.1',
      title: 'Paragony po latach',
      difficulty: 2,
      story: 'Dział IT planuje archiwizację: paragony mają leżeć w osobnych partycjach dla każdego roku, żeby stary rok dało się kiedyś odpiąć jednym poleceniem.',
      task: "Utwórz tabelę **receipts_by_year** z kolumnami jak `receipts`, partycjonowaną zakresami po `issued_at`. Dodaj partycje **receipts_2025** (cały 2025 rok) i **receipts_2026** (cały 2026 rok) i wstaw do tabeli wszystkie paragony. Sprawdzimy: `" + PARTITION_COUNTS('receipts_by_year', 'total_amount').replace(/\n/g, ' ') + '`',
      hints: ['`CREATE TABLE receipts_by_year (LIKE receipts) PARTITION BY RANGE (issued_at);`', "Granica TO jest wyłącznie: rok 2025 to `FROM ('2025-01-01') TO ('2026-01-01')`."],
      solution: RECEIPTS_BY_YEAR,
      check: PARTITION_COUNTS('receipts_by_year', 'total_amount'),
      ordered: true,
      wrongSolutions: [
        RECEIPTS_BY_YEAR.replace("TO ('2026-01-01')", "TO ('2025-12-31')"),
        RECEIPTS_BY_YEAR.replace("TO ('2027-01-01')", "TO ('2026-06-30')"),
        'CREATE TABLE receipts_by_year AS SELECT * FROM receipts;',
      ],
      solutionNote: '`INSERT` idzie do tabeli głównej — Postgres sam kieruje każdy wiersz do właściwej partycji. Do partycji można też pisać bezpośrednio, ale wtedy baza odrzuci wiersz spoza jej zakresu.',
    },
    {
      id: 'p10.3.2',
      title: 'Punkty po typie',
      difficulty: 2,
      story: 'Raporty programu lojalnościowego prawie zawsze dotyczą jednego typu transakcji. Najwięcej jest naliczeń, mniej wymian punktów, a inne typy pojawiają się rzadko i mogą dojść nowe.',
      task: "Utwórz tabelę **points_by_type** z kolumnami jak `points_transactions`, partycjonowaną listą po `txn_type`: **points_earn** dla `'EARN'`, **points_redeem** dla `'REDEEM'` i **points_other** jako partycja domyślna. Wstaw wszystkie transakcje. Sprawdzimy: `" + PARTITION_COUNTS('points_by_type', 'points').replace(/\n/g, ' ') + '`',
      hints: ["`PARTITION BY LIST (txn_type)`, a partycje: `FOR VALUES IN ('EARN')`.", 'Partycja domyślna: `CREATE TABLE points_other PARTITION OF points_by_type DEFAULT;`'],
      solution: "CREATE TABLE points_by_type (LIKE points_transactions)\n  PARTITION BY LIST (txn_type);\nCREATE TABLE points_earn PARTITION OF points_by_type FOR VALUES IN ('EARN');\nCREATE TABLE points_redeem PARTITION OF points_by_type FOR VALUES IN ('REDEEM');\nCREATE TABLE points_other PARTITION OF points_by_type DEFAULT;\nINSERT INTO points_by_type SELECT * FROM points_transactions;",
      check: PARTITION_COUNTS('points_by_type', 'points'),
      ordered: true,
      wrongSolutions: [
        "CREATE TABLE points_by_type (LIKE points_transactions) PARTITION BY LIST (txn_type);\nCREATE TABLE points_earn PARTITION OF points_by_type FOR VALUES IN ('EARN');\nCREATE TABLE points_redeem PARTITION OF points_by_type FOR VALUES IN ('REDEEM');\nINSERT INTO points_by_type SELECT * FROM points_transactions;",
        "CREATE TABLE points_by_type (LIKE points_transactions) PARTITION BY LIST (txn_type);\nCREATE TABLE points_earn PARTITION OF points_by_type FOR VALUES IN ('EARN');\nCREATE TABLE points_redeem PARTITION OF points_by_type FOR VALUES IN ('REDEEM', 'EXPIRE');\nCREATE TABLE points_other PARTITION OF points_by_type DEFAULT;\nINSERT INTO points_by_type SELECT * FROM points_transactions;",
        "CREATE TABLE points_by_type (LIKE points_transactions) PARTITION BY LIST (txn_type);\nCREATE TABLE points_earn PARTITION OF points_by_type FOR VALUES IN ('earn');\nCREATE TABLE points_redeem PARTITION OF points_by_type FOR VALUES IN ('redeem');\nCREATE TABLE points_other PARTITION OF points_by_type DEFAULT;\nINSERT INTO points_by_type SELECT * FROM points_transactions;",
      ],
      solutionNote: 'Bez partycji DEFAULT 24 transakcje EXPIRE nie miałyby dokąd trafić i cały INSERT by się wycofał. Wartości w `IN (…)` porównywane są dokładnie — `earn` to nie `EARN`.',
    },
    {
      id: 'p10.3.3',
      title: 'Tylko tegoroczne',
      difficulty: 3,
      story: 'Na tabeli z zadania „Paragony po latach” analityczka chce widoku z I półrocza 2026. Jej pierwsza wersja z `EXTRACT(YEAR …)` czyta też cały 2025 rok.',
      task: 'Skrypt startowy tworzy `receipts_by_year` z partycjami 2025 i 2026. Dopisz widok **v_h1_2026**: wszystkie kolumny paragonów z `receipts_by_year` od 1 stycznia do 30 czerwca 2026 (włącznie z całym 30 czerwca), z warunkiem, który pozwoli przyciąć partycję 2025. Sprawdzimy, które partycje czyta widok, oraz liczbę i sumę `total_amount` jego wierszy.',
      hints: ['Filtr na gołej kolumnie `issued_at`.', "`WHERE issued_at >= '2026-01-01' AND issued_at < '2026-07-01'`"],
      starter: RECEIPTS_BY_YEAR + '\n\n-- Twój widok:\n',
      solution: view("issued_at >= '2026-01-01' AND issued_at < '2026-07-01'"),
      check: planCheck('v_h1_2026', 'total_amount'),
      ordered: true,
      wrongSolutions: [
        view('EXTRACT(YEAR FROM issued_at) = 2026 AND EXTRACT(MONTH FROM issued_at) <= 6'),
        view("issued_at::date BETWEEN '2026-01-01' AND '2026-06-30'"),
        view("issued_at >= '2026-01-01' AND issued_at <= '2026-06-30'"),
        view("issued_at >= '2026-01-01' AND issued_at < '2026-07-01'", 'receipts'),
      ],
      solutionNote: 'Widok na zwykłej tabeli `receipts` da ten sam wynik, ale nie skorzysta z partycji. `<= \'2026-06-30\'` gubi paragony z ostatniego dnia po północy.',
    },
  ],
};
