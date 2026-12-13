import type { Lesson } from '../types';

const MA3 = `WITH m AS (
  SELECT DATE_TRUNC('month', issued_at)::date AS month,
         SUM(total_amount) AS revenue
  FROM receipts
  GROUP BY 1
),
w AS (
  SELECT month,
         revenue,
         AVG(revenue) OVER (ORDER BY month ROWS BETWEEN 2 PRECEDING AND CURRENT ROW) AS ma3,
         COUNT(*) OVER (ORDER BY month ROWS BETWEEN 2 PRECEDING AND CURRENT ROW) AS n
  FROM m
)
SELECT month, revenue, ROUND(ma3, 2) AS ma3
FROM w
WHERE n = 3
ORDER BY month;`;

const DOW = `WITH d AS (
  SELECT issued_at::date AS day,
         COUNT(*) AS receipts
  FROM receipts
  GROUP BY 1
)
SELECT EXTRACT(ISODOW FROM day) AS isodow,
       SUM(receipts) AS receipts,
       COUNT(*) AS open_days,
       ROUND(SUM(receipts)::numeric / COUNT(*), 1) AS per_day
FROM d
GROUP BY 1
ORDER BY 1;`;

const HOURS = `SELECT EXTRACT(HOUR FROM issued_at) AS hour,
       ROUND(100.0 * COUNT(*) FILTER (WHERE EXTRACT(ISODOW FROM issued_at) <= 5)
             / SUM(COUNT(*) FILTER (WHERE EXTRACT(ISODOW FROM issued_at) <= 5)) OVER (), 1) AS weekday_pct,
       ROUND(100.0 * COUNT(*) FILTER (WHERE EXTRACT(ISODOW FROM issued_at) = 6)
             / SUM(COUNT(*) FILTER (WHERE EXTRACT(ISODOW FROM issued_at) = 6)) OVER (), 1) AS saturday_pct
FROM receipts
GROUP BY 1
ORDER BY 1;`;

const SEASON = `WITH m AS (
  SELECT DATE_TRUNC('month', issued_at)::date AS month,
         SUM(total_amount) AS revenue
  FROM receipts
  WHERE issued_at >= '2025-01-01' AND issued_at < '2026-01-01'
  GROUP BY 1
)
SELECT month,
       revenue,
       ROUND(revenue / AVG(revenue) OVER (), 2) AS season_index
FROM m
ORDER BY month;`;

export const lesson112: Lesson = {
  id: '11.2',
  title: 'Trend i sezonowość',
  summary: 'Średnia krocząca, wzorzec tygodnia i dnia, indeks sezonowości, właściwy mianownik.',
  sprite: 'coin',
  card: {
    intro:
      'Każdy szereg czasowy w handlu to suma trzech rzeczy: **trendu** (sieć rośnie albo maleje), **sezonowości** (grudzień, soboty, godzina 17) i **szumu**. Analityczka oddziela je, zanim cokolwiek powie: średnia krocząca wygładza szum i pokazuje trend, a profile dni i godzin pokazują sezonowość.\n\nPrzy każdej średniej najważniejsze pytanie brzmi: **przez co dzielę?** W Polsce sklepy są zamknięte w większość niedziel i w święta, więc „średnio w niedzielę” musi znaczyć „średnio w niedzielę, w którą sklep był otwarty”.',
    blocks: [
      { kind: 'syntax', code: "AVG(x) OVER (ORDER BY month ROWS BETWEEN 2 PRECEDING AND CURRENT ROW)  -- średnia z 3 ostatnich\nCOUNT(*) OVER (ORDER BY month ROWS BETWEEN 2 PRECEDING AND CURRENT ROW) -- ile wierszy w oknie\n\nx / AVG(x) OVER ()                                     -- indeks: 1 = przeciętnie\nCOUNT(*) FILTER (WHERE warunek)                        -- przestawienie w kolumny\nSUM(COUNT(*)) OVER ()                                  -- suma wszystkich grup" },
      {
        kind: 'example',
        title: 'Średnia krocząca z 3 miesięcy',
        sql: MA3,
        note: 'Pierwsze dwa miesiące nie mają pełnego okna — średnia z 1 lub 2 wartości wyglądałaby jak normalna. `COUNT(*) OVER (…)` pozwala je odfiltrować.',
      },
      {
        kind: 'example',
        title: 'Dni otwarcia w tygodniu',
        sql: "SELECT EXTRACT(ISODOW FROM day) AS isodow,\n       COUNT(*) AS open_days\nFROM (SELECT DISTINCT issued_at::date AS day FROM receipts) AS d\nGROUP BY 1\nORDER BY 1;",
        note: 'W 18 miesiącach danych jest 78 niedziel, ale paragony są tylko w **11** — to niedziele handlowe. Poniedziałków z paragonami jest 75 z 78: reszta to święta.',
      },
      {
        kind: 'why',
        title: 'Indeks sezonowości',
        text: 'Indeks = obrót miesiąca / przeciętny obrót miesiąca w roku. 1,00 to przeciętny miesiąc, 1,52 — o 52% więcej niż zwykle (grudzień), 0,83 — o 17% mniej (luty: krótki miesiąc). Indeks pozwala planować zapasy i grafik, a także porównać „czy ten kwiecień był dobry jak na kwiecień”.',
      },
      {
        kind: 'pitfall',
        text: 'Suma niedzielnych paragonów (327) jest pięć razy mniejsza niż sobotnich (1769). Wniosek „w niedziele nikt nie kupuje” jest fałszywy: na **jeden dzień otwarcia** niedziela handlowa ma więcej paragonów niż sobota. Zły mianownik odwraca wniosek.',
      },
      {
        kind: 'pitfall',
        text: '`ROWS BETWEEN 6 PRECEDING` to 7 **wierszy**, nie 7 dni. Jeśli w danych brakuje dni (niedziele, święta), średnia „z tygodnia” obejmie więcej niż tydzień. Średnią dzienną licz na kalendarzu (`generate_series`) albo świadomie: „7 dni otwarcia”.',
      },
    ],
  },
  quiz: [
    {
      id: 'q11.2.1',
      kind: 'gap',
      prompt: 'Uzupełnij średnią kroczącą z bieżącego i dwóch poprzednich miesięcy.',
      template: 'AVG(revenue) OVER (ORDER BY month {{0}} BETWEEN {{1}} PRECEDING AND CURRENT ROW)',
      gaps: [
        { options: ['ROWS', 'GROUPS BY', 'PARTITION'], answer: 'ROWS', why: { 'GROUPS BY': 'Nie ma takiej ramki okna.', PARTITION: 'PARTITION BY dzieli na grupy, nie definiuje ramki.' } },
        { options: ['2', '3', '1'], answer: '2', why: { '3': 'Wtedy okno ma 4 miesiące: 3 poprzednie i bieżący.', '1': 'Wtedy okno ma tylko 2 miesiące.' } },
      ],
      explanation: '`ROWS BETWEEN 2 PRECEDING AND CURRENT ROW` = 3 wiersze.',
    },
    {
      id: 'q11.2.2',
      kind: 'bug',
      prompt: 'Średnia krocząca dla stycznia 2025 wygląda normalnie, choć wcześniejszych danych nie ma. Którego fragmentu brakuje, żeby ukryć niepełne okna?',
      fragments: ['SELECT month, ROUND(ma3, 2) AS ma3', '\nFROM w', '\nWHERE true', '\nORDER BY month;'],
      bugIndex: 2,
      fixedSql: 'SELECT month, ROUND(ma3, 2) AS ma3\nFROM w\nWHERE n = 3   -- n = COUNT(*) OVER (tej samej ramki)\nORDER BY month;',
      fragmentWhy: { 0: 'Kolumny są właściwe.', 1: 'Źródło jest właściwe.', 3: 'Sortowanie jest właściwe.' },
      explanation: 'Na początku szeregu okno ma 1 i 2 wiersze. Policz je tą samą ramką i zostaw tylko pełne.',
    },
    {
      id: 'q11.2.3',
      kind: 'choice',
      prompt: 'Chcesz porównać, w które dni tygodnia jest największy ruch. Co liczysz?',
      options: [
        { text: 'Średnią liczbę paragonów na dzień, w którym sklep był otwarty.', correct: true, why: 'Każdy dzień tygodnia ma inną liczbę dni otwarcia (niedziele handlowe, święta).' },
        { text: 'Sumę paragonów dla każdego dnia tygodnia.', why: 'Suma zależy od tego, ile takich dni było otwartych — niedziel jest tylko 11.' },
        { text: 'Sumę paragonów podzieloną przez 78 (liczbę tygodni).', why: 'To średnia na każdą niedzielę, także zamkniętą — zaniża dni z zamknięciami.' },
      ],
      explanation: 'Mianownik = liczba dni, w które coś się mogło wydarzyć.',
    },
    {
      id: 'q11.2.4',
      kind: 'choice',
      prompt: 'Indeks sezonowości grudnia 2025 wynosi 1,52. Co to znaczy?',
      options: [
        { text: 'Grudzień przyniósł o 52% więcej niż przeciętny miesiąc 2025.', correct: true, why: 'Indeks = obrót miesiąca / średni obrót miesiąca.' },
        { text: 'Grudzień był o 52% lepszy niż listopad.', why: 'Indeks porównuje ze średnią roku, nie z poprzednim miesiącem.' },
        { text: 'Grudzień 2025 był o 52% lepszy niż grudzień 2024.', why: 'To byłaby zmiana r/r, a indeks liczy się w obrębie jednego roku.' },
      ],
      explanation: 'Indeks sezonowości to „ile razy więcej niż zwykle”.',
    },
    {
      id: 'q11.2.5',
      kind: 'choice',
      prompt: 'Po co średnia krocząca w raporcie miesięcznym?',
      options: [
        { text: 'Żeby wygładzić pojedyncze skoki i pokazać kierunek trendu.', correct: true, why: 'Jeden słaby miesiąc mniej waży w średniej z trzech.' },
        { text: 'Żeby usunąć sezonowość roczną.', why: 'Średnia z 3 miesięcy nie usunie grudnia — do tego służy r/r albo średnia z 12.' },
        { text: 'Żeby zwiększyć obroty w raporcie.', why: 'Średnia nie zmienia sumy w długim okresie.' },
      ],
      explanation: 'Okno 3 miesięcy wygładza szum; okno 12 miesięcy usuwa też sezonowość roczną.',
    },
    {
      id: 'q11.2.6',
      kind: 'choice',
      prompt: 'Udział godzin 17–18 w paragonach dnia roboczego to ok. 23%. Do czego najlepiej użyć tej informacji?',
      options: [
        { text: 'Do grafiku: więcej otwartych kas w szczycie.', correct: true, why: 'Profil godzinowy to podstawa planowania obsady.' },
        { text: 'Do skrócenia godzin otwarcia do 17–18.', why: 'Pozostałe godziny to wciąż ok. 77% paragonów.' },
        { text: 'Do obniżenia cen o 17:00.', why: 'Z profilu ruchu nie wynika nic o cenach — to inna analiza (promocje, lekcja 13).' },
      ],
      explanation: 'Sezonowość dnia i tygodnia służy planowaniu: obsada, dostawy, wykładanie towaru.',
    },
  ],
  problems: [
    {
      id: 'p11.2.1',
      title: 'Wygładzony trend',
      difficulty: 1,
      story: 'Na wykresie miesięcznym w zarządzie widać tylko grudniowy szczyt. Prezes prosi o linię trendu.',
      task: 'Dla każdego miesiąca zwróć `month`, `revenue` i `ma3` — średnią obrotu z tego i dwóch poprzednich miesięcy (2 miejsca po przecinku). Pomiń miesiące, dla których okno nie ma jeszcze 3 miesięcy. Sortuj po miesiącu.',
      hints: ['`AVG(revenue) OVER (ORDER BY month ROWS BETWEEN 2 PRECEDING AND CURRENT ROW)`', 'Licz też `COUNT(*)` tą samą ramką i zostaw wiersze z 3. Filtr na wyniku okna wymaga drugiego CTE.'],
      solution: MA3,
      ordered: true,
      wrongSolutions: [
        MA3.replace('WHERE n = 3\n', ''),
        MA3.replace(/2 PRECEDING/g, '3 PRECEDING').replace('WHERE n = 3', 'WHERE n = 4'),
        MA3.replace('AVG(revenue) OVER (ORDER BY month ROWS BETWEEN 2 PRECEDING AND CURRENT ROW)', 'AVG(revenue) OVER (ORDER BY month ROWS BETWEEN 1 PRECEDING AND 1 FOLLOWING)'),
      ],
      solutionNote: 'Okno wyśrodkowane (1 przed, 1 po) też wygładza, ale dla ostatniego miesiąca używa danych z przyszłości — w raporcie bieżącym ich nie ma.',
    },
    {
      id: 'p11.2.2',
      title: 'Tydzień w sklepie',
      difficulty: 2,
      story: 'Kierownik operacyjny chce wiedzieć, które dni tygodnia są najmocniejsze, żeby ułożyć dostawy.',
      task: 'Dla każdego dnia tygodnia (`isodow`: 1 = poniedziałek … 7 = niedziela) zwróć `receipts` (liczba paragonów), `open_days` (liczba dni tego typu, w które był choć jeden paragon) i `per_day` — paragony na dzień otwarcia (1 miejsce). Sortuj po `isodow`.',
      hints: ['Najpierw CTE z ziarnem dzień: `issued_at::date`, `COUNT(*)`.', 'Potem grupuj dni po `EXTRACT(ISODOW FROM day)`; `COUNT(*)` liczy dni, `SUM(receipts)` — paragony.', 'Uwaga na dzielenie liczb całkowitych: `SUM(receipts)::numeric / COUNT(*)`.'],
      solution: DOW,
      ordered: true,
      wrongSolutions: [
        DOW.replace('ROUND(SUM(receipts)::numeric / COUNT(*), 1)', 'ROUND(SUM(receipts)::numeric / 78, 1)'),
        DOW.replace('EXTRACT(ISODOW FROM day)', 'EXTRACT(DOW FROM day)'),
      ],
      definition: {
        id: 'p11.2.2.definition',
        kind: 'choice',
        prompt: 'Jak zdefiniować „średnią liczbę paragonów w niedzielę” w sieci, która handluje tylko w niedziele handlowe?',
        options: [
          { text: 'Paragony z niedziel / liczba niedziel, w które były paragony.', correct: true, why: 'Mianownik to dni, w które sklep był otwarty — tylko wtedy średnia mówi o ruchu.' },
          { text: 'Paragony z niedziel / liczba wszystkich niedziel w okresie.', why: 'Wliczasz 67 zamkniętych niedziel — średnia mówi wtedy o kalendarzu, nie o ruchu.' },
          { text: 'Paragony z niedziel / liczba wszystkich dni w okresie.', why: 'To udział niedziel w całym okresie, nie średnia na niedzielę.' },
        ],
        explanation: 'W zadaniu dzielimy przez liczbę dni otwarcia: dni danego typu, w które jest choć jeden paragon.',
      },
      insight: {
        id: 'p11.2.2.insight',
        kind: 'choice',
        prompt: 'Niedziela: 327 paragonów w 11 dni (29,7 na dzień), sobota: 1769 w 76 dni (23,3 na dzień). Co rekomendujesz?',
        options: [
          { text: 'Niedziele handlowe są najmocniejszymi dniami — warto planować na nie pełną obsadę i zatowarowanie.', correct: true, why: 'Na dzień otwarcia niedziela handlowa przebija nawet sobotę.' },
          { text: 'Niedziele są słabe, więc można w nie nie otwierać sklepów.', why: 'To wniosek z sumy, nie ze średniej — odwrotny do prawdy.' },
          { text: 'Soboty i niedziele są podobne, nic nie trzeba zmieniać.', why: 'Różnica to ponad 25% więcej paragonów na dzień.' },
        ],
        explanation: 'Ten sam zbiór danych daje przeciwne wnioski zależnie od mianownika. Zawsze sprawdzaj, przez co dzielisz.',
      },
    },
    {
      id: 'p11.2.3',
      title: 'Szczyt przy kasach',
      difficulty: 2,
      story: 'Grafik kasjerów układa się osobno dla dni roboczych i sobót. Kierowniczka chce profil godzinowy jako procent dnia.',
      task: 'Dla każdej godziny (`hour` z `issued_at`) zwróć `weekday_pct` — udział tej godziny we wszystkich paragonach z dni od poniedziałku do piątku (ISODOW 1–5), oraz `saturday_pct` — to samo dla sobót. Oba w procentach, 1 miejsce po przecinku. Sortuj po godzinie.',
      hints: ['`COUNT(*) FILTER (WHERE EXTRACT(ISODOW FROM issued_at) <= 5)` — paragony z dni roboczych w danej godzinie.', 'Mianownik: suma tych liczników po wszystkich godzinach — `SUM(COUNT(*) FILTER (…)) OVER ()`.'],
      solution: HOURS,
      ordered: true,
      wrongSolutions: [
        HOURS.replace(/SUM\(COUNT\(\*\) FILTER \(WHERE EXTRACT\(ISODOW FROM issued_at\) <= 5\)\) OVER \(\)/, 'SUM(COUNT(*)) OVER ()'),
        HOURS.replace('EXTRACT(ISODOW FROM issued_at) <= 5)\n', 'EXTRACT(ISODOW FROM issued_at) < 5)\n'),
        HOURS.replace(/= 6\)/g, '>= 6)'),
      ],
      insight: {
        id: 'p11.2.3.insight',
        kind: 'choice',
        prompt: 'W dni robocze godziny 17 i 18 to razem 22,6% paragonów, w soboty 20,4%, a godziny 11–12 w sobotę mają więcej niż w tygodniu. Co z tego wynika dla grafiku?',
        options: [
          { text: 'W tygodniu szczyt jest wyraźny po pracy (16–19); w sobotę ruch rozkłada się szerzej, od przedpołudnia.', correct: true, why: 'Sobotni profil jest bardziej płaski — więcej kas od 11, mniej skrajny szczyt wieczorem.' },
          { text: 'Grafik sobotni może być kopią grafiku z dni roboczych.', why: 'Profile się różnią: sobota ma mocniejsze przedpołudnie.' },
          { text: 'Najwięcej kasjerów potrzeba o 7 rano.', why: 'O 7 jest ok. 2–3% paragonów dnia.' },
        ],
        explanation: 'Udziały w procentach pozwalają porównać kształt dnia, mimo że dni roboczych jest pięć razy więcej niż sobót.',
      },
    },
    {
      id: 'p11.2.4',
      title: 'Kalendarz sezonowy',
      difficulty: 3,
      story: 'Dział zakupów planuje zatowarowanie na 2027 rok i prosi o indeks sezonowości każdego miesiąca na podstawie pełnego roku 2025.',
      task: 'Dla każdego miesiąca 2025 zwróć `month`, `revenue` i `season_index` — obrót miesiąca podzielony przez średni miesięczny obrót 2025 (2 miejsca po przecinku). Sortuj po miesiącu.',
      hints: ['CTE z obrotem miesięcznym tylko z 2025 roku.', '`revenue / AVG(revenue) OVER ()` — pusta klauzula OVER to średnia z wszystkich wierszy wyniku.'],
      solution: SEASON,
      ordered: true,
      wrongSolutions: [
        SEASON.replace("  WHERE issued_at >= '2025-01-01' AND issued_at < '2026-01-01'\n", '').replace('ORDER BY month;', 'ORDER BY month\nLIMIT 12;'),
        SEASON.replace('ROUND(revenue / AVG(revenue) OVER (), 2)', 'ROUND(revenue / AVG(revenue) OVER (ORDER BY month), 2)'),
        SEASON.replace('ROUND(revenue / AVG(revenue) OVER (), 2)', 'ROUND(revenue / MAX(revenue) OVER (), 2)'),
      ],
      solutionNote: 'Średnia liczona po całych 18 miesiącach (pierwsza pułapka) zawyża mianownik o mocne półrocze 2026 i dwa razy liczy I półrocze. `OVER (ORDER BY month)` daje średnią narastającą — inny mianownik dla każdego miesiąca.',
      insight: {
        id: 'p11.2.4.insight',
        kind: 'choice',
        prompt: 'Indeksy 2025: luty 0,83, listopad 0,86, grudzień 1,52, kwiecień 1,09. Który wniosek jest najostrożniejszy i poprawny?',
        options: [
          { text: 'Grudzień wymaga ok. półtora raza więcej towaru niż przeciętny miesiąc; kwietniowy indeks zależy od daty Wielkanocy i w 2027 może wypaść inaczej.', correct: true, why: 'Grudzień jest stały, Wielkanoc się przesuwa (2027: 28 marca).' },
          { text: 'Luty jest najsłabszy, bo klienci wtedy oszczędzają.', why: 'Luty ma po prostu najmniej dni — porównaj obrót na dzień, zanim szukasz przyczyn w zachowaniu klientów.' },
          { text: 'Indeksy z jednego roku można przyjąć na kolejne lata bez zmian.', why: 'Jeden rok to jedna obserwacja; ruchome święta i liczba dni zmieniają indeksy.' },
        ],
        explanation: 'Indeks sezonowości z jednego roku to punkt wyjścia. Popraw go o kalendarz: liczbę dni, święta ruchome, niedziele handlowe.',
      },
    },
  ],
};
