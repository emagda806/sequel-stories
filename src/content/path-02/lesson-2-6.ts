import type { Lesson } from '../types';

/** Wspólne kawałki rozwiązań — data urodzenia wyczytana z PESEL-u. */
const BIRTH_DATE = `MAKE_DATE(
         CASE WHEN SUBSTRING(pesel FROM 3 FOR 2)::int > 20 THEN 2000 ELSE 1900 END
           + SUBSTRING(pesel FROM 1 FOR 2)::int,
         SUBSTRING(pesel FROM 3 FOR 2)::int % 20,
         SUBSTRING(pesel FROM 5 FOR 2)::int)`;
const BIRTH_DATE_1LINE = BIRTH_DATE.replace(/\s+/g, ' ');

export const lesson26: Lesson = {
  id: '2.6',
  title: 'PESEL: data urodzenia, płeć i wiek',
  summary: 'Wyciąganie daty urodzenia, płci i wieku z numeru PESEL: SUBSTRING, CASE, MAKE_DATE, AGE.',
  sprite: 'card',
  card: {
    intro:
      'W polskich systemach kadrowych i medycznych często **nie ma** kolumny z datą urodzenia — jest tylko PESEL. Ta lekcja łączy wszystko z tej ścieżki: wycinanie tekstu, CASE, rzutowanie i daty. W tabeli `employees` (pracownicy sklepów) datę urodzenia i płeć zapisuje wyłącznie PESEL.',
    blocks: [
      {
        kind: 'table',
        headers: ['Pozycje', 'Znaczenie', 'Przykład: 05270312345'],
        rows: [
          ['1–2', 'rok (dwie ostatnie cyfry)', '05'],
          ['3–4', 'miesiąc + poprawka na stulecie', '27 → lipiec, lata 2000'],
          ['5–6', 'dzień', '03'],
          ['7–9', 'numer serii', '123'],
          ['10', 'płeć: parzysta = kobieta, nieparzysta = mężczyzna', '4 → kobieta'],
          ['11', 'cyfra kontrolna', '5'],
        ],
      },
      {
        kind: 'table',
        headers: ['Lata urodzenia', 'Do miesiąca dodaje się', 'Miesiące w PESEL-u'],
        rows: [
          ['1900–1999', '0', '01–12'],
          ['2000–2099', '20', '21–32'],
          ['1800–1899', '80', '81–92'],
          ['2100–2199 / 2200–2299', '40 / 60', '41–52 / 61–72'],
        ],
      },
      {
        kind: 'example',
        title: 'Kawałki PESEL-u',
        sql: "SELECT pesel,\n       SUBSTRING(pesel FROM 1 FOR 2)  AS rr,\n       SUBSTRING(pesel FROM 3 FOR 2)  AS mm,\n       SUBSTRING(pesel FROM 5 FOR 2)  AS dd,\n       SUBSTRING(pesel FROM 10 FOR 1) AS plec\nFROM employees\nLIMIT 10;",
        note: 'Wszystkie kawałki to wciąż **tekst**. Do liczenia rzutujesz je na liczbę: `SUBSTRING(pesel FROM 3 FOR 2)::int`.',
      },
      {
        kind: 'syntax',
        code: "-- rok: stulecie z miesiąca (dla żyjących osób wystarczą lata 1900 i 2000)\nCASE WHEN mm > 20 THEN 2000 ELSE 1900 END + rr\n-- miesiąc: reszta z dzielenia przez 20 zdejmuje poprawkę (27 % 20 = 7, 7 % 20 = 7)\nmm % 20\n-- data z trzech liczb\nMAKE_DATE(rok, miesiąc, dzień)",
      },
      {
        kind: 'example',
        title: 'Data urodzenia i wiek',
        sql: `SELECT pesel,\n       ${BIRTH_DATE} AS birth_date\nFROM employees\nLIMIT 10;`,
        note: "Wiek w pełnych latach liczysz jak w lekcji 2.4: `EXTRACT(YEAR FROM AGE(DATE '2026-06-30', birth_date))::int`. Datę wyczytaną z PESEL-u wstawiasz w miejsce `birth_date`.",
      },
      {
        kind: 'pitfall',
        text: "PESEL trzymamy jako **tekst**, nigdy jako liczbę. Osoby urodzone w latach 2000–2009 mają PESEL zaczynający się od zera (`05270312345`). Po `pesel::bigint` zero znika, numer ma 10 cyfr i wszystkie pozycje w `SUBSTRING` przesuwają się o jedną.",
      },
      {
        kind: 'pitfall',
        text: "Wiek to nie `2026 − rok urodzenia`. Osoba urodzona 1 lipca 1999 roku 30 czerwca 2026 ma jeszcze **26** lat, a nie 27. `AGE` uwzględnia, czy urodziny w tym roku już były.",
      },
      {
        kind: 'why',
        title: 'Płeć z parzystości',
        text: "Dziesiąta cyfra jest parzysta u kobiet i nieparzysta u mężczyzn. Parzystość sprawdza reszta z dzielenia: `SUBSTRING(pesel FROM 10 FOR 1)::int % 2 = 0` → kobieta. Cyfra kontrolna (11.) pozwala wykryć literówki — jej sprawdzanie poznasz w ścieżce „Jakość danych”.",
      },
      {
        kind: 'why',
        title: 'PESEL w BigQuery',
        text: "Te same kroki, inne nazwy: `SUBSTR(pesel, 3, 2)` zamiast `SUBSTRING(… FROM 3 FOR 2)`, `CAST(… AS INT64)`, `MOD(mm, 20)` i `DATE(rok, miesiąc, dzień)`. Uwaga na `DATE_DIFF(dzisiaj, ur, YEAR)` — liczy przejścia przez granicę roku, więc ma tę samą wadę co odejmowanie roczników.",
      },
    ],
  },
  quiz: [
    {
      id: 'q2.6.1',
      kind: 'choice',
      prompt: 'Jaka data urodzenia jest zapisana w PESEL-u `05270312345`?',
      options: [
        { text: '3 lipca 2005', correct: true, why: 'Miesiąc 27 = 7 + 20, czyli lipiec w latach 2000–2099. Rok 05 → 2005, dzień 03.' },
        { text: '3 maja 1927', why: 'Pierwsze dwie cyfry to rok, a nie dzień czy miesiąc.' },
        { text: '27 maja 2003', why: 'Kolejność to RR-MM-DD: rok, miesiąc, dzień.' },
        { text: 'Data niepoprawna — nie ma 27. miesiąca.', why: 'Miesiące 21–32 oznaczają urodzonych w latach 2000–2099.' },
      ],
      explanation: 'Gdy miesiąc w PESEL-u jest większy od 20, odejmij 20 i dodaj rok do 2000, a nie do 1900.',
    },
    {
      id: 'q2.6.2',
      kind: 'choice',
      prompt: 'PESEL `92051512357`. Kto to jest?',
      options: [
        { text: 'Mężczyzna urodzony 15 maja 1992', correct: true, why: 'Dziesiąta cyfra to 5 — nieparzysta, więc mężczyzna. Miesiąc 05 → lata 1900.' },
        { text: 'Kobieta urodzona 15 maja 1992', why: 'Płeć zapisuje 10. cyfra (5), a nie ostatnia (7). 5 jest nieparzyste → mężczyzna.' },
        { text: 'Mężczyzna urodzony 15 maja 2092', why: 'Miesiąc 05 (nie 25) oznacza lata 1900–1999.' },
        { text: 'Nie da się określić płci z PESEL-u.', why: 'Da się — parzystość 10. cyfry.' },
      ],
      explanation: 'Płeć: `SUBSTRING(pesel FROM 10 FOR 1)::int % 2` — 0 to kobieta, 1 to mężczyzna.',
    },
    {
      id: 'q2.6.3',
      kind: 'choice',
      prompt: 'Dlaczego kolumna `pesel` ma typ `text`, a nie `bigint`?',
      options: [
        { text: 'Bo PESEL może zaczynać się od zera, a liczba je zgubi.', correct: true, why: '`05270312345::bigint` to 5270312345 — 10 cyfr, a pozycje w SUBSTRING się przesuwają.' },
        { text: 'Bo bigint jest za mały na 11 cyfr.', why: 'Bigint mieści 19 cyfr — rozmiar nie jest problemem.' },
        { text: 'Bo tekst zajmuje mniej miejsca.', why: 'Nie chodzi o miejsce, tylko o zachowanie zer i stałych pozycji.' },
        { text: 'Bez powodu — oba typy działają tak samo.', why: 'Dla osób z rocznika 2000–2009 wyniki będą błędne.' },
      ],
      explanation: 'Identyfikatory złożone z cyfr (PESEL, NIP, kod pocztowy, numer konta) to **teksty** — nie liczysz na nich, tylko je wycinasz i porównujesz.',
    },
    {
      id: 'q2.6.4',
      kind: 'choice',
      prompt: "Ile wynosi `SUBSTRING('05270312345' FROM 3 FOR 2)::int % 20`?",
      options: [
        { text: '7', correct: true, why: '27 dzielone przez 20 daje resztę 7 — to numer miesiąca.' },
        { text: '27', why: 'To surowy kod miesiąca. `% 20` zdejmuje z niego poprawkę.' },
        { text: '1', why: '`%` to reszta z dzielenia, a nie wynik dzielenia (27 / 20 = 1).' },
        { text: '5', why: 'Pozycje 3–4 to `27`, nie `05`.' },
      ],
      explanation: 'Reszta z dzielenia przez 20 działa dla każdego stulecia: 7 % 20 = 7, 27 % 20 = 7, 87 % 20 = 7.',
    },
    {
      id: 'q2.6.5',
      kind: 'gap',
      prompt: 'Uzupełnij: wiek pracownika w pełnych latach, gdy `birth_date` jest już wyczytane z PESEL-u.',
      template: "SELECT employee_id,\n       EXTRACT(YEAR FROM {{0}}(DATE '2026-06-30', birth_date))::int AS age\nFROM …;\n-- dzień urodzenia: SUBSTRING(pesel FROM {{1}} FOR 2)",
      gaps: [
        {
          options: ['AGE', 'MAKE_DATE', 'DATE_TRUNC'],
          answer: 'AGE',
          why: { MAKE_DATE: 'MAKE_DATE buduje datę z liczb — nie liczy różnicy.', DATE_TRUNC: 'DATE_TRUNC przycina datę do początku okresu — nie liczy różnicy.' },
        },
        {
          options: ['5', '3', '1'],
          answer: '5',
          why: { '3': 'Pozycje 3–4 to miesiąc.', '1': 'Pozycje 1–2 to rok.' },
        },
      ],
      explanation: 'AGE(późniejsza, wcześniejsza) zwraca interwał, a EXTRACT(YEAR …) — pełne lata. Dzień to pozycje 5–6.',
    },
    {
      id: 'q2.6.6',
      kind: 'choice',
      prompt: 'Pracownik urodził się 1 lipca 1999. Ile lat ma w świecie danych, czyli 30 czerwca 2026?',
      options: [
        { text: '26', correct: true, why: 'Urodziny wypadają dzień później, 1 lipca. AGE to uwzględnia.' },
        { text: '27', why: 'Tyle da `2026 − 1999` — odejmowanie roczników pomija to, czy urodziny już były.' },
        { text: '28', why: 'To o dwa lata za dużo.' },
      ],
      explanation: "Dlatego wiek liczymy przez `AGE`, a nie przez odejmowanie roczników: `EXTRACT(YEAR FROM AGE(DATE '2026-06-30', birth_date))`.",
    },
    {
      id: 'q2.6.7',
      kind: 'bug',
      prompt: 'Zapytanie ma wyczytać datę urodzenia z PESEL-u. Który fragment jest błędny?',
      fragments: [
        'SELECT pesel,',
        '\n       MAKE_DATE(CASE WHEN SUBSTRING(pesel FROM 3 FOR 2)::int > 20 THEN 1900 ELSE 2000 END',
        '\n                 + SUBSTRING(pesel FROM 1 FOR 2)::int,',
        '\n                 SUBSTRING(pesel FROM 3 FOR 2)::int % 20,',
        '\n                 SUBSTRING(pesel FROM 5 FOR 2)::int) AS birth_date',
        '\nFROM employees;',
      ],
      bugIndex: 1,
      fragmentWhy: {
        3: '`% 20` jest w porządku — zdejmuje poprawkę z miesiąca.',
        4: 'Pozycje 5–6 to dzień — dobrze.',
      },
      fixedSql: `SELECT pesel,\n       ${BIRTH_DATE} AS birth_date\nFROM employees;`,
      explanation: 'Stulecia są zamienione: miesiąc większy niż 20 oznacza lata **2000**. Tu urodzonych w 2005 roku przypisano do 1905.',
    },
    {
      id: 'q2.6.8',
      kind: 'order',
      prompt: 'Ułóż kroki wyczytania wieku z PESEL-u w kolejności wykonywania.',
      items: [
        'Wytnij rok, miesiąc i dzień (SUBSTRING) i zamień na liczby (::int)',
        'Ustal stulecie z miesiąca (CASE: > 20 → 2000, inaczej 1900)',
        'Zdejmij poprawkę z miesiąca (% 20)',
        'Zbuduj datę (MAKE_DATE)',
        "Policz pełne lata do 2026-06-30 (AGE + EXTRACT)",
      ],
      explanation: 'Każdy krok to funkcja z tej ścieżki: teksty (2.3), CASE (2.1), rzutowanie (2.5) i daty (2.4).',
    },
  ],
  problems: [
    {
      id: 'p2.6.1',
      title: 'Płeć w grafiku',
      difficulty: 1,
      story: 'Kierowniczki układają grafik szatni i potrzebują wiedzieć, ile kobiet i mężczyzn pracuje na zmianach. W kartotece pracowników nie ma kolumny z płcią — jest tylko PESEL.',
      task: "Dla każdego pracownika zwróć **employee_id**, **first_name**, **last_name** i `sex`: `K`, gdy 10. cyfra PESEL-u (`pesel`) jest parzysta, w przeciwnym razie `M`.",
      hints: ['Dziesiąta cyfra: `SUBSTRING(pesel FROM 10 FOR 1)`. Zamień ją na liczbę.', "`CASE WHEN SUBSTRING(pesel FROM 10 FOR 1)::int % 2 = 0 THEN 'K' ELSE 'M' END`"],
      solution: "SELECT employee_id, first_name, last_name,\n       CASE WHEN SUBSTRING(pesel FROM 10 FOR 1)::int % 2 = 0 THEN 'K' ELSE 'M' END AS sex\nFROM employees;",
      ordered: false,
      wrongSolutions: [
        "SELECT employee_id, first_name, last_name, CASE WHEN SUBSTRING(pesel FROM 11 FOR 1)::int % 2 = 0 THEN 'K' ELSE 'M' END FROM employees;",
        "SELECT employee_id, first_name, last_name, CASE WHEN SUBSTRING(pesel FROM 10 FOR 1)::int % 2 = 1 THEN 'K' ELSE 'M' END FROM employees;",
      ],
    },
    {
      id: 'p2.6.2',
      title: 'Rocznik 2000 i młodsi',
      difficulty: 2,
      story: 'Dział kadr przygotowuje program stażowy dla młodych pracowników i prosi o listę osób urodzonych w 2000 roku lub później, z rokiem urodzenia.',
      task: 'Zwróć **employee_id**, **first_name**, **last_name**, **pesel** i `birth_year` (liczba całkowita) pracowników urodzonych w **2000 roku lub później**.',
      hints: [
        'Kto urodził się w 2000 roku lub później? Ten, u kogo miesiąc w PESEL-u (pozycje 3–4) jest większy niż 20.',
        'Rok: `2000 + SUBSTRING(pesel FROM 1 FOR 2)::int`.',
      ],
      solution: "SELECT employee_id, first_name, last_name, pesel,\n       2000 + SUBSTRING(pesel FROM 1 FOR 2)::int AS birth_year\nFROM employees\nWHERE SUBSTRING(pesel FROM 3 FOR 2)::int > 20;",
      ordered: false,
      solutionNote: "Wszystkie te PESEL-e zaczynają się od zera — dlatego kolumna jest tekstowa. Po `pesel::bigint` zero by zniknęło, a pozycje w SUBSTRING przesunęłyby się o jedną.",
      wrongSolutions: [
        "SELECT employee_id, first_name, last_name, pesel, 1900 + SUBSTRING(pesel FROM 1 FOR 2)::int FROM employees WHERE SUBSTRING(pesel FROM 3 FOR 2)::int > 20;",
        "SELECT employee_id, first_name, last_name, pesel, 2000 + SUBSTRING(pesel::bigint::text FROM 1 FOR 2)::int FROM employees WHERE SUBSTRING(pesel::bigint::text FROM 3 FOR 2)::int > 20;",
        "SELECT employee_id, first_name, last_name, pesel, 2000 + SUBSTRING(pesel FROM 1 FOR 2)::int FROM employees;",
      ],
    },
    {
      id: 'p2.6.3',
      title: 'Data urodzenia z PESEL-u',
      difficulty: 2,
      story: 'Nowy system kadrowy ma osobne pole na datę urodzenia. Trzeba je wypełnić danymi z PESEL-i wszystkich pracowników.',
      task: 'Dla każdego pracownika zwróć **employee_id**, **pesel** i `birth_date` — datę urodzenia (typ `date`) wyczytaną z PESEL-u. Pamiętaj o osobach urodzonych w latach 2000–2099.',
      hints: [
        'Rok: `CASE WHEN SUBSTRING(pesel FROM 3 FOR 2)::int > 20 THEN 2000 ELSE 1900 END + SUBSTRING(pesel FROM 1 FOR 2)::int`.',
        'Miesiąc: `SUBSTRING(pesel FROM 3 FOR 2)::int % 20`. Dzień: pozycje 5–6. Wszystko razem: `MAKE_DATE(rok, miesiąc, dzień)`.',
      ],
      solution: `SELECT employee_id, pesel,\n       ${BIRTH_DATE} AS birth_date\nFROM employees;`,
      ordered: false,
      solutionNote: "Zamiast `% 20` można odjąć 20 w CASE: `CASE WHEN mm > 20 THEN mm - 20 ELSE mm END`. Albo zbudować tekst i rzutować: `('19' || …)::date` — ale MAKE_DATE jest czytelniejsze.",
      wrongSolutions: [
        `SELECT employee_id, pesel, MAKE_DATE(1900 + SUBSTRING(pesel FROM 1 FOR 2)::int, SUBSTRING(pesel FROM 3 FOR 2)::int % 20, SUBSTRING(pesel FROM 5 FOR 2)::int) FROM employees;`,
        `SELECT employee_id, pesel, MAKE_DATE(CASE WHEN SUBSTRING(pesel FROM 3 FOR 2)::int > 20 THEN 2000 ELSE 1900 END + SUBSTRING(pesel FROM 1 FOR 2)::int, SUBSTRING(pesel FROM 3 FOR 2)::int, SUBSTRING(pesel FROM 5 FOR 2)::int) FROM employees;`,
      ],
    },
    {
      id: 'p2.6.4',
      title: 'Wiek załogi',
      difficulty: 3,
      story: 'Kadry przygotowują raport demograficzny dla zarządu: wiek każdego pracownika na dzień zamknięcia półrocza.',
      task: "Zwróć **employee_id**, **first_name**, **last_name**, **position** i `age` — wiek w **pełnych latach** na `2026-06-30`, wyczytany z PESEL-u, jako liczbę całkowitą. Posortuj od najstarszych, a przy równym wieku po `employee_id`.",
      hints: [
        'Zacznij od daty urodzenia z poprzedniego zadania — to cały `MAKE_DATE(…)`.',
        "Wiek: `EXTRACT(YEAR FROM AGE(DATE '2026-06-30', <data urodzenia>))::int`. Sortowanie: `ORDER BY age DESC, employee_id`.",
      ],
      solution: `SELECT employee_id, first_name, last_name, position,\n       EXTRACT(YEAR FROM AGE(DATE '2026-06-30',\n         ${BIRTH_DATE.replace(/\n/g, '\n  ')}))::int AS age\nFROM employees\nORDER BY age DESC, employee_id;`,
      ordered: true,
      solutionNote: 'Długie wyrażenie można schować w podzapytaniu albo CTE (`WITH`) — poznasz je w ścieżce 5. Wtedy datę urodzenia liczysz raz i nadajesz jej nazwę.',
      wrongSolutions: [
        `SELECT employee_id, first_name, last_name, position, (2026 - EXTRACT(YEAR FROM ${BIRTH_DATE_1LINE}))::int AS age FROM employees ORDER BY age DESC, employee_id;`,
        `SELECT employee_id, first_name, last_name, position, EXTRACT(YEAR FROM AGE(DATE '2026-06-30', ${BIRTH_DATE_1LINE}))::int AS age FROM employees ORDER BY age, employee_id;`,
      ],
    },
    {
      id: 'p2.6.5',
      title: 'Młodociani pracownicy',
      difficulty: 3,
      story: 'Inspekcja pracy zapowiedziała kontrolę. Osoby, które w dniu zatrudnienia nie miały 18 lat, wymagają osobnej dokumentacji (zgoda rodziców, badania, skrócony czas pracy) — kadry muszą sprawdzić, czy ją mają.',
      task: 'Zwróć **employee_id**, **first_name**, **last_name**, **hired_at** i `age_at_hire` — wiek w pełnych latach **w dniu zatrudnienia** (`hired_at`) — tylko dla pracowników, którzy mieli wtedy **mniej niż 18 lat**.',
      hints: [
        "Zamiast `DATE '2026-06-30'` w AGE wstaw `hired_at`.",
        'To samo wyrażenie z wiekiem musisz powtórzyć w WHERE — aliasu z SELECT nie da się tam użyć.',
      ],
      solution: `SELECT employee_id, first_name, last_name, hired_at,\n       EXTRACT(YEAR FROM AGE(hired_at, ${BIRTH_DATE_1LINE}))::int AS age_at_hire\nFROM employees\nWHERE EXTRACT(YEAR FROM AGE(hired_at, ${BIRTH_DATE_1LINE})) < 18;`,
      ordered: false,
      solutionNote: 'Powtarzanie długiego wyrażenia w SELECT i WHERE jest uciążliwe — w ścieżce 5 zrobisz to czyściej przez CTE.',
      wrongSolutions: [
        `SELECT employee_id, first_name, last_name, hired_at, EXTRACT(YEAR FROM AGE(DATE '2026-06-30', ${BIRTH_DATE_1LINE}))::int FROM employees WHERE EXTRACT(YEAR FROM AGE(DATE '2026-06-30', ${BIRTH_DATE_1LINE})) < 18;`,
        `SELECT employee_id, first_name, last_name, hired_at, (EXTRACT(YEAR FROM hired_at) - EXTRACT(YEAR FROM ${BIRTH_DATE_1LINE}))::int FROM employees WHERE EXTRACT(YEAR FROM hired_at) - EXTRACT(YEAR FROM ${BIRTH_DATE_1LINE}) < 18;`,
      ],
    },
  ],
};
