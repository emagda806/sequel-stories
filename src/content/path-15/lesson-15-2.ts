import type { Lesson } from '../types';

const CALENDAR = `SELECT g::date AS date,
       EXTRACT(YEAR FROM g)::int AS year,
       EXTRACT(QUARTER FROM g)::int AS quarter,
       EXTRACT(MONTH FROM g)::int AS month,
       EXTRACT(ISODOW FROM g)::int AS isodow,
       EXTRACT(ISODOW FROM g) IN (6, 7) AS is_weekend
FROM generate_series(DATE '2025-01-01', DATE '2026-06-30', INTERVAL '1 day') AS g
ORDER BY date;`;

export const DIM_DATE = `SELECT g::date AS date,
       EXTRACT(YEAR FROM g)::int AS year,
       EXTRACT(QUARTER FROM g)::int AS quarter,
       EXTRACT(MONTH FROM g)::int AS month,
       TO_CHAR(g, 'YYYY-MM') AS month_label,
       DATE_TRUNC('week', g)::date AS week_start,
       EXTRACT(ISODOW FROM g)::int AS isodow,
       EXISTS (SELECT 1 FROM receipts AS r WHERE r.issued_at::date = g::date) AS is_trading_day
FROM generate_series(DATE '2025-01-01', DATE '2026-06-30', INTERVAL '1 day') AS g`;

const CALENDAR_PLUS = `SELECT g::date AS date,
       TO_CHAR(g, 'YYYY-MM') AS month_label,
       DATE_TRUNC('week', g)::date AS week_start,
       EXISTS (SELECT 1 FROM receipts AS r WHERE r.issued_at::date = g::date) AS is_trading_day
FROM generate_series(DATE '2026-01-01', DATE '2026-06-30', INTERVAL '1 day') AS g
ORDER BY date;`;

const PER_TRADING_DAY = `WITH cal AS (
  SELECT g::date AS day
  FROM generate_series(DATE '2026-01-01', DATE '2026-06-30', INTERVAL '1 day') AS g
),
daily AS (
  SELECT issued_at::date AS day, SUM(total_amount) AS revenue
  FROM receipts
  GROUP BY issued_at::date
)
SELECT DATE_TRUNC('month', cal.day)::date AS month,
       COUNT(*) AS calendar_days,
       COUNT(daily.day) AS trading_days,
       SUM(daily.revenue) AS revenue,
       ROUND(SUM(daily.revenue) / COUNT(daily.day), 2) AS revenue_per_trading_day
FROM cal
LEFT JOIN daily ON daily.day = cal.day
GROUP BY 1
ORDER BY month;`;

export const lesson152: Lesson = {
  id: '15.2',
  title: 'Tabela kalendarza',
  summary: 'Wymiar daty z generate_series: rok, kwartał, miesiąc, tydzień, dzień tygodnia, dni handlowe; zera dla dni bez sprzedaży; porównania na dzień handlowy.',
  sprite: 'scroll',
  card: {
    intro:
      'Każdy model w Power BI potrzebuje **tabeli dat**: jednego wiersza na każdy dzień, bez dziur, z kolumnami do grupowania (rok, kwartał, miesiąc, tydzień) i flagami (weekend, dzień handlowy). Funkcje czasu w DAX (`SAMEPERIODLASTYEAR`, `TOTALYTD`, `DATEADD`) działają **tylko** z ciągłą tabelą dat oznaczoną jako tabela dat.\n\nDaty z paragonów się do tego nie nadają: nie ma w nich dni bez sprzedaży. Kalendarz generuje się w SQL funkcją `generate_series`, a cechy dni wylicza z daty.',
    blocks: [
      { kind: 'syntax', code: "SELECT g::date AS date,\n       EXTRACT(YEAR FROM g)::int    AS year,\n       EXTRACT(QUARTER FROM g)::int AS quarter,\n       TO_CHAR(g, 'YYYY-MM')        AS month_label,   -- etykieta, sortuje się poprawnie\n       DATE_TRUNC('week', g)::date  AS week_start,    -- poniedziałek tygodnia\n       EXTRACT(ISODOW FROM g)::int  AS isodow         -- 1 = poniedziałek … 7 = niedziela\nFROM generate_series(DATE '2025-01-01', DATE '2026-06-30', INTERVAL '1 day') AS g;" },
      {
        kind: 'example',
        title: 'Ile dni handlowych miał każdy miesiąc 2026?',
        sql: "SELECT TO_CHAR(g, 'YYYY-MM') AS month_label,\n       COUNT(*) AS calendar_days,\n       COUNT(*) FILTER (WHERE EXISTS (SELECT 1 FROM receipts AS r WHERE r.issued_at::date = g::date)) AS trading_days\nFROM generate_series(DATE '2026-01-01', DATE '2026-06-30', INTERVAL '1 day') AS g\nGROUP BY 1\nORDER BY 1;",
        note: 'Maj 2026 miał 25 dni handlowych, marzec — 27. Niedziele niehandlowe i święta zmieniają liczbę dni sprzedaży z miesiąca na miesiąc.',
      },
      {
        kind: 'why',
        title: 'Dlaczego etykieta `YYYY-MM`, a nie nazwa miesiąca?',
        text: "Tekst „marzec” sortuje się alfabetycznie, przed „styczeń”. Etykieta `2026-03` sortuje się chronologicznie. W Power BI kolumnę z nazwą miesiąca sortuje się według kolumny z numerem — a w SQL warto mieć obie.",
      },
      {
        kind: 'pitfall',
        text: '`generate_series` na datach zwraca znacznik czasu (`timestamp`), nie datę. Bez `::date` złączenie z `issued_at::date` może nie działać tak, jak się spodziewasz, a w Power BI kolumna dostanie godzinę 00:00.',
      },
      {
        kind: 'pitfall',
        text: 'Kalendarz musi obejmować **cały** zakres faktów — od pierwszego do ostatniego dnia, pełnymi latami lub przynajmniej pełnymi miesiącami. Brak dni na brzegach psuje sumy narastające i porównania rok do roku.',
      },
    ],
  },
  quiz: [
    {
      id: 'q15.2.1',
      kind: 'gap',
      prompt: 'Uzupełnij kalendarz: każdy dzień od 1 stycznia 2025 do 30 czerwca 2026.',
      template: "SELECT g::date AS date,\n       EXTRACT(ISODOW FROM g) IN ({{0}}) AS is_weekend\nFROM {{1}}(DATE '2025-01-01', DATE '2026-06-30', INTERVAL '1 day') AS g;",
      gaps: [
        { options: ['6, 7', '0, 6', '1, 7'], answer: '6, 7', why: { '0, 6': 'To numeracja DOW (0 = niedziela); w ISODOW niedziela to 7.', '1, 7': 'W ISODOW 1 to poniedziałek.' } },
        { options: ['generate_series', 'range', 'sequence'], answer: 'generate_series', why: { range: 'To nie jest funkcja PostgreSQL generująca wiersze.', sequence: 'Sekwencja (SEQUENCE) generuje kolejne liczby dla identyfikatorów, nie wiersze.' } },
      ],
      explanation: '`generate_series(start, koniec, krok)` zwraca po jednym wierszu na każdy krok — także dla dat.',
    },
    {
      id: 'q15.2.2',
      kind: 'choice',
      prompt: "Co zwróci `DATE_TRUNC('week', DATE '2026-03-05')::date` (czwartek)?",
      options: [
        { text: '2026-03-02 — poniedziałek tego tygodnia.', correct: true, why: 'W PostgreSQL tydzień zaczyna się w poniedziałek (ISO).' },
        { text: '2026-03-01 — niedziela.', why: 'Tak zaczyna się tydzień w USA, ale nie w `DATE_TRUNC`.' },
        { text: '2026-03-01 — pierwszy dzień miesiąca.', why: 'To byłoby `DATE_TRUNC(\'month\', …)`.' },
      ],
      explanation: '`week_start` to wygodny klucz do raportów tygodniowych: każdy dzień tygodnia ma tę samą wartość.',
    },
    {
      id: 'q15.2.3',
      kind: 'choice',
      prompt: 'Dlaczego tabeli dat nie buduje się z `SELECT DISTINCT issued_at::date FROM receipts`?',
      options: [
        { text: 'Bo brakuje w niej dni bez sprzedaży, a funkcje czasu w DAX wymagają ciągłych dat.', correct: true, why: 'Niedziele niehandlowe i dni zamknięcia znikną z kalendarza.' },
        { text: 'Bo `DISTINCT` jest wolne.', why: 'Wydajność nie jest tu głównym problemem.' },
        { text: 'Bo `issued_at` to znacznik czasu.', why: 'Rzutowanie na date to rozwiązuje; problemem są brakujące dni.' },
      ],
      explanation: 'Kalendarz opisuje czas, nie sprzedaż. Dzień bez sprzedaży to też informacja (np. zero w raporcie).',
    },
    {
      id: 'q15.2.4',
      kind: 'bug',
      prompt: 'Raport dzienny nie pokazuje niedziel z zerową sprzedażą. Który fragment jest błędny?',
      fragments: [
        "SELECT cal.day, COALESCE(daily.revenue, 0) AS revenue\nFROM (SELECT g::date AS day FROM generate_series(DATE '2026-03-01', DATE '2026-03-31', INTERVAL '1 day') AS g) AS cal\n",
        'JOIN daily ON daily.day = cal.day\n',
        'ORDER BY cal.day;',
      ],
      bugIndex: 1,
      fixedSql: 'LEFT JOIN daily ON daily.day = cal.day',
      fragmentWhy: { 0: 'Kalendarz i COALESCE są dobre — tylko złączenie wycina dni bez sprzedaży.', 2: 'Sortowanie jest dobre.' },
      explanation: 'Kalendarz po lewej, dane po prawej, LEFT JOIN — wtedy każdy dzień zostaje, a brak sprzedaży daje 0 po COALESCE.',
    },
    {
      id: 'q15.2.5',
      kind: 'choice',
      prompt: 'Marzec: 27 800 zł w 27 dniach handlowych. Maj: 25 600 zł w 25 dniach. Jak porównać te miesiące?',
      options: [
        { text: 'Na dzień handlowy: ok. 1030 zł i 1024 zł — sprzedaż dzienna prawie taka sama, różnica wynika z kalendarza.', correct: true, why: 'Maj miał dwa dni handlowe mniej (święta).' },
        { text: 'Maj był o 8% słabszy.', why: 'Porównanie sum ukrywa różną liczbę dni sprzedaży.' },
        { text: 'Nie da się ich porównać.', why: 'Da się — po sprowadzeniu do wspólnej jednostki.' },
      ],
      explanation: 'Efekt kalendarza (dni handlowe, święta, Wielkanoc) to klasyczna przyczyna „spadków”, które nie są spadkami.',
    },
    {
      id: 'q15.2.6',
      kind: 'choice',
      prompt: 'Dlaczego `month_label` w formacie `YYYY-MM`, a nie sam numer miesiąca?',
      options: [
        { text: 'Bo numer miesiąca jest taki sam w różnych latach — `3` to marzec 2025 i marzec 2026.', correct: true, why: 'Etykieta z rokiem jednoznacznie wskazuje miesiąc i sortuje się chronologicznie.' },
        { text: 'Bo numer miesiąca jest tekstem.', why: '`EXTRACT` zwraca liczbę.' },
        { text: 'Bo Power BI nie przyjmuje liczb.', why: 'Przyjmuje; problemem jest niejednoznaczność.' },
      ],
      explanation: 'W kalendarzu trzymaj i części daty (do filtrów jak „wszystkie marce”), i klucze okresów (do osi czasu).',
    },
  ],
  problems: [
    {
      id: 'p15.2.1',
      title: 'Kalendarz',
      difficulty: 1,
      story: 'Zespół BI potrzebuje tabeli dat obejmującej cały okres danych.',
      task: 'Wygeneruj każdy dzień od 2025-01-01 do 2026-06-30 i zwróć `date` (typ date), `year`, `quarter`, `month`, `isodow` (liczby całkowite) oraz `is_weekend` (sobota lub niedziela). Sortuj po dacie.',
      hints: ["`generate_series(DATE '2025-01-01', DATE '2026-06-30', INTERVAL '1 day') AS g`.", '`EXTRACT(… FROM g)::int`; weekend: `EXTRACT(ISODOW FROM g) IN (6, 7)`.'],
      solution: CALENDAR,
      ordered: true,
      wrongSolutions: [
        CALENDAR.replace('EXTRACT(ISODOW FROM g) IN (6, 7) AS is_weekend', 'EXTRACT(DOW FROM g) IN (6, 7) AS is_weekend'),
        CALENDAR.replace("DATE '2026-06-30', INTERVAL", "DATE '2026-06-29', INTERVAL"),
      ],
    },
    {
      id: 'p15.2.2',
      title: 'Dni handlowe',
      difficulty: 2,
      story: 'Do kalendarza trzeba dodać kolumny pod raporty miesięczne i tygodniowe oraz flagę dnia handlowego.',
      task: 'Dla każdego dnia od 2026-01-01 do 2026-06-30 zwróć `date`, `month_label` (tekst `RRRR-MM`), `week_start` (poniedziałek tygodnia, typ date) i `is_trading_day` — czy tego dnia w sieci był choć jeden paragon. Sortuj po dacie.',
      hints: ["`TO_CHAR(g, 'YYYY-MM')`, `DATE_TRUNC('week', g)::date`.", '`EXISTS (SELECT 1 FROM receipts AS r WHERE r.issued_at::date = g::date)`.'],
      solution: CALENDAR_PLUS,
      ordered: true,
      wrongSolutions: [
        CALENDAR_PLUS.replace("DATE_TRUNC('week', g)::date AS week_start", "DATE_TRUNC('month', g)::date AS week_start"),
        CALENDAR_PLUS.replace("TO_CHAR(g, 'YYYY-MM')", "TO_CHAR(g, 'MM')"),
        CALENDAR_PLUS.replace('EXISTS (SELECT 1 FROM receipts AS r WHERE r.issued_at::date = g::date) AS is_trading_day', 'EXTRACT(ISODOW FROM g) < 7 AS is_trading_day'),
      ],
    },
    {
      id: 'p15.2.3',
      title: 'Sprzedaż na dzień handlowy',
      difficulty: 3,
      story: 'Dyrektorka sprzedaży widzi w raporcie, że maj był słabszy od marca, i pyta, czy to prawda.',
      task: 'Dla każdego miesiąca I półrocza 2026 zwróć `month` (pierwszy dzień miesiąca, typ date), `calendar_days`, `trading_days` (dni z co najmniej jednym paragonem w sieci), `revenue` (suma `total_amount`) i `revenue_per_trading_day` (2 miejsca). Wskaźnik porównawczy ustal w pytaniu o definicję. Sortuj po miesiącu.',
      hints: ['Kalendarz z `generate_series` po lewej, dzienny obrót po prawej, LEFT JOIN.', '`COUNT(*)` liczy dni kalendarza, `COUNT(daily.day)` — tylko dni ze sprzedażą.'],
      solution: PER_TRADING_DAY,
      ordered: true,
      wrongSolutions: [
        PER_TRADING_DAY.replace('ROUND(SUM(daily.revenue) / COUNT(daily.day), 2)', 'ROUND(SUM(daily.revenue) / COUNT(*), 2)'),
        PER_TRADING_DAY.replace('LEFT JOIN daily ON', 'JOIN daily ON'),
      ],
      definition: {
        id: 'p15.2.3.definition',
        kind: 'choice',
        prompt: 'Miesiące mają różną liczbę dni handlowych (niedziele, święta). Jak porównać ich sprzedaż?',
        options: [
          { text: 'Obrót podzielony przez liczbę dni handlowych w miesiącu.', correct: true, why: 'Porównujesz to, co sklepy robią w dniu, w którym są otwarte.' },
          { text: 'Obrót podzielony przez liczbę dni kalendarzowych.', why: 'Wliczasz dni, w które sklepy były zamknięte.' },
          { text: 'Sam obrót miesiąca.', why: 'Miesiąc z dwoma dniami handlowymi mniej wyjdzie słabiej bez żadnej zmiany w zachowaniu klientów.' },
        ],
        explanation: 'Dzień handlowy to tu dzień z choćby jednym paragonem w sieci. W prawdziwej firmie flagę bierze się z kalendarza handlowego.',
      },
      insight: {
        id: 'p15.2.3.insight',
        kind: 'choice',
        prompt: 'Maj: 25 604 zł w 25 dniach (1024 zł/dzień). Marzec: 27 800 zł w 27 dniach (1030 zł/dzień). Luty: 928 zł/dzień, czerwiec: 1103 zł/dzień. Co odpowiesz dyrektorce?',
        options: [
          { text: 'Maj nie był słabszy — miał dwa dni handlowe mniej. Na dzień handlowy sprzedaż rosła od lutego (zamknięty sklep 5) do czerwca.', correct: true, why: 'Oddzielasz efekt kalendarza od zmiany sprzedaży.' },
          { text: 'Maj był słabszy o ok. 8%.', why: 'To efekt kalendarza, a nie klientów.' },
          { text: 'Najlepszy był marzec, bo miał najwyższy obrót.', why: 'Miał też najwięcej dni handlowych; na dzień najlepszy był czerwiec.' },
        ],
        explanation: 'W Power BI: miara `Obrót na dzień handlowy := DIVIDE([Obrót], CALCULATE(COUNTROWS(dim_date), dim_date[is_trading_day]))` — dzięki fladze w kalendarzu.',
      },
    },
  ],
};
