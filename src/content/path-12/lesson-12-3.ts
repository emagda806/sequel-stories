import type { Lesson } from '../types';

const STATUS_CASE = `CASE
           WHEN days <= 30 THEN 'aktywny'
           WHEN days <= 90 THEN 'uśpiony'
           ELSE 'utracony'
         END`;

const STATUS_NOW = `WITH last AS (
  SELECT lc.customer_id,
         DATE '2026-06-30' - MAX(r.issued_at)::date AS days
  FROM receipts AS r
  JOIN loyalty_cards AS lc ON lc.card_id = r.card_id
  GROUP BY lc.customer_id
)
SELECT ${STATUS_CASE} AS status,
       COUNT(*) AS customers
FROM last
GROUP BY 1
ORDER BY MIN(days);`;

const STATUS_AS_OF = `WITH d(as_of) AS (
  VALUES (DATE '2025-06-30'), (DATE '2025-12-31'), (DATE '2026-06-30')
),
last AS (
  SELECT d.as_of,
         lc.customer_id,
         d.as_of - MAX(r.issued_at)::date AS days
  FROM d
  JOIN receipts AS r ON r.issued_at < d.as_of + 1
  JOIN loyalty_cards AS lc ON lc.card_id = r.card_id
  GROUP BY d.as_of, lc.customer_id
)
SELECT as_of,
       ${STATUS_CASE} AS status,
       COUNT(*) AS customers
FROM last
GROUP BY 1, 2
ORDER BY as_of, MIN(days);`;

const TRANSITIONS = `WITH dec AS (
  SELECT lc.customer_id,
         DATE '2025-12-31' - MAX(r.issued_at)::date AS days
  FROM receipts AS r
  JOIN loyalty_cards AS lc ON lc.card_id = r.card_id
  WHERE r.issued_at < '2026-01-01'
  GROUP BY lc.customer_id
),
jun AS (
  SELECT lc.customer_id,
         DATE '2026-06-30' - MAX(r.issued_at)::date AS days
  FROM receipts AS r
  JOIN loyalty_cards AS lc ON lc.card_id = r.card_id
  GROUP BY lc.customer_id
)
SELECT COALESCE(CASE
                  WHEN dec.days <= 30 THEN 'aktywny'
                  WHEN dec.days <= 90 THEN 'uśpiony'
                  WHEN dec.days > 90 THEN 'utracony'
                END, 'nowy') AS status_dec,
       CASE
         WHEN jun.days <= 30 THEN 'aktywny'
         WHEN jun.days <= 90 THEN 'uśpiony'
         ELSE 'utracony'
       END AS status_jun,
       COUNT(*) AS customers
FROM jun
LEFT JOIN dec ON dec.customer_id = jun.customer_id
GROUP BY 1, 2
ORDER BY 1, 2;`;

const COMEBACKS = `WITH p AS (
  SELECT lc.customer_id,
         r.issued_at::date
           - LAG(r.issued_at::date) OVER (PARTITION BY lc.customer_id ORDER BY r.issued_at) AS gap_days
  FROM receipts AS r
  JOIN loyalty_cards AS lc ON lc.card_id = r.card_id
)
SELECT COUNT(DISTINCT customer_id) FILTER (WHERE gap_days > 90) AS returned_customers,
       COUNT(*) FILTER (WHERE gap_days > 90) AS comebacks,
       COUNT(DISTINCT customer_id) FILTER (WHERE gap_days IS NOT NULL) AS repeat_customers,
       ROUND(100.0 * COUNT(DISTINCT customer_id) FILTER (WHERE gap_days > 90)
             / COUNT(DISTINCT customer_id) FILTER (WHERE gap_days IS NOT NULL), 1) AS returned_pct
FROM p;`;

export const lesson123: Lesson = {
  id: '12.3',
  title: 'Aktywni, uśpieni, utraceni',
  summary: 'Status klienta na dzień, stan na kilka dat naraz, przepływy między statusami i sprawdzenie, czy „utracony” naprawdę odszedł.',
  sprite: 'flower',
  card: {
    intro:
      'W handlu klient nie wypowiada umowy — po prostu przestaje przychodzić. Dlatego **odejście (churn)** definiuje się progiem: ile dni bez zakupu oznacza, że klienta tracimy. W tej sieci:\n\n- **aktywny** — kupił w ciągu ostatnich 30 dni,\n- **uśpiony** — 31–90 dni bez zakupu,\n- **utracony** — ponad 90 dni.\n\nStatus zawsze liczymy **na dzień** (*as of*): na dzień X liczą się tylko zakupy do X włącznie. Dzięki temu można porównać stan bazy w różnych momentach i śledzić, kto przeszedł z którego statusu do którego.',
    blocks: [
      { kind: 'syntax', code: "-- stan na kilka dat naraz: tabela dat + złączenie z warunkiem nierówności\nWITH d(as_of) AS (VALUES (DATE '2025-12-31'), (DATE '2026-06-30'))\nSELECT d.as_of, lc.customer_id,\n       d.as_of - MAX(r.issued_at)::date AS days\nFROM d\nJOIN receipts AS r ON r.issued_at < d.as_of + 1   -- tylko zakupy do dnia as_of włącznie\nJOIN loyalty_cards AS lc ON lc.card_id = r.card_id\nGROUP BY d.as_of, lc.customer_id" },
      {
        kind: 'example',
        title: 'Status klientów dziś',
        sql: "WITH last AS (\n  SELECT lc.customer_id,\n         DATE '2026-06-30' - MAX(r.issued_at)::date AS days\n  FROM receipts AS r\n  JOIN loyalty_cards AS lc ON lc.card_id = r.card_id\n  GROUP BY lc.customer_id\n)\nSELECT CASE WHEN days <= 30 THEN 'aktywny' WHEN days <= 90 THEN 'uśpiony' ELSE 'utracony' END AS status,\n       COUNT(*) AS customers\nFROM last\nGROUP BY 1\nORDER BY MIN(days);",
        note: '`ORDER BY MIN(days)` ustawia statusy od najświeższego, bez osobnej kolumny porządkowej.',
      },
      {
        kind: 'why',
        title: 'Dlaczego `issued_at < as_of + 1`?',
        text: '`issued_at` to znacznik czasu. `issued_at <= DATE \'2026-06-30\'` zgubi zakupy z 30 czerwca po północy (np. 19:36). `< as_of + 1` bierze cały dzień as_of. To ta sama zasada, co półotwarte przedziały dat z lekcji 2.4.',
      },
      {
        kind: 'pitfall',
        text: 'Bez warunku `r.issued_at < as_of + 1` stan na grudzień policzy też zakupy ze stycznia — klient „kupi w przyszłości” i dostanie ujemną liczbę dni.',
      },
      {
        kind: 'pitfall',
        text: 'Porównuj stany z tych samych pór roku. Po Świętach dużo osób jest aktywnych, więc stan na 31 grudnia zawsze wygląda lepiej niż na 30 czerwca.',
      },
    ],
  },
  quiz: [
    {
      id: 'q12.3.1',
      kind: 'gap',
      prompt: 'Uzupełnij status klienta według progów z karty.',
      template: "CASE\n  WHEN days {{0}} 30 THEN 'aktywny'\n  WHEN days <= {{1}} THEN 'uśpiony'\n  ELSE 'utracony'\nEND",
      gaps: [
        { options: ['<=', '<', '>='], answer: '<=', why: { '<': 'Klient sprzed dokładnie 30 dni trafiłby do uśpionych.', '>=': 'Aktywni byliby ci, których dawno nie było.' } },
        { options: ['90', '60', '365'], answer: '90', why: { 60: 'Próg uśpienia w tej sieci to 90 dni.', 365: 'Rok bez zakupu to za długo jak na sklep spożywczy.' } },
      ],
      explanation: 'CASE sprawdza warunki po kolei, więc drugi WHEN dotyczy już tylko klientów z ponad 30 dniami.',
    },
    {
      id: 'q12.3.2',
      kind: 'bug',
      prompt: 'Stan bazy na 31 grudnia 2025 pokazuje klientów z ujemną liczbą dni. Który fragment jest błędny?',
      fragments: [
        "WITH d(as_of) AS (VALUES (DATE '2025-12-31'))\nSELECT lc.customer_id, d.as_of - MAX(r.issued_at)::date AS days\n",
        'FROM d\nCROSS JOIN receipts AS r\n',
        'JOIN loyalty_cards AS lc ON lc.card_id = r.card_id\nGROUP BY d.as_of, lc.customer_id;',
      ],
      bugIndex: 1,
      fixedSql: 'FROM d\nJOIN receipts AS r ON r.issued_at < d.as_of + 1',
      fragmentWhy: { 0: 'Liczba dni jest liczona dobrze — tylko z niewłaściwych paragonów.', 2: 'Złączenie z kartą i grupowanie są właściwe.' },
      explanation: 'CROSS JOIN bierze wszystkie paragony, także te po dacie as_of. Stan na dzień = tylko zakupy do tego dnia.',
    },
    {
      id: 'q12.3.3',
      kind: 'choice',
      prompt: 'Klient ostatnio kupił 2026-03-20. Jaki ma status na 2026-06-30?',
      options: [
        { text: 'utracony', correct: true, why: 'Od 20 marca do 30 czerwca jest 102 dni, czyli ponad 90.' },
        { text: 'uśpiony', why: 'Uśpiony to 31–90 dni; tu jest 102.' },
        { text: 'aktywny', why: 'Aktywny to najwyżej 30 dni.' },
      ],
      explanation: '11 dni marca + 30 kwietnia + 31 maja + 30 czerwca = 102.',
    },
    {
      id: 'q12.3.4',
      kind: 'choice',
      prompt: 'Do tabeli przepływów „status w grudniu → status w czerwcu” trafia klient, który pierwszy raz kupił w marcu 2026. Jaki ma status grudniowy?',
      options: [
        { text: '`nowy` — w grudniu nie miał jeszcze zakupów, więc `LEFT JOIN` daje NULL, który zamieniamy przez COALESCE.', correct: true, why: 'Brak historii to osobna kategoria, nie „utracony”.' },
        { text: '`utracony` — nie kupił nic w ciągu 90 dni przed grudniem.', why: 'Utracony to ktoś, kto kupował i przestał. Tego klienta jeszcze nie było.' },
        { text: 'Nie trafi do tabeli.', why: 'Trafi, jeśli tabela czerwcowa jest po lewej stronie LEFT JOIN.' },
      ],
      explanation: 'Macierz przepływów zawsze potrzebuje wiersza „nowi” — inaczej suma czerwcowa nie zgodzi się z liczbą klientów.',
    },
    {
      id: 'q12.3.5',
      kind: 'choice',
      prompt: 'Na 31 grudnia 2025 aktywnych było 232 klientów, na 30 czerwca 2026 — 195. Czy baza się kurczy?',
      options: [
        { text: 'Nie wiadomo bez porównania z tą samą porą roku: trzeba sprawdzić stan na 30 czerwca 2025.', correct: true, why: 'Grudzień jest sezonowo wysoki. W danych na 30 czerwca 2025 aktywnych było 144, więc rok do roku aktywnych przybyło.' },
        { text: 'Tak, o 16%.', why: 'To porównanie szczytu świątecznego ze zwykłym miesiącem.' },
        { text: 'Nie, bo klientów z kartą jest coraz więcej.', why: 'Liczba kart nie mówi, ilu klientów kupuje.' },
      ],
      explanation: 'Ta sama zasada co w ścieżce 11: sezonowość porównuje się rok do roku.',
    },
    {
      id: 'q12.3.6',
      kind: 'gap',
      prompt: 'Uzupełnij przerwę (w dniach) między kolejnymi zakupami klienta.',
      template: 'SELECT lc.customer_id,\n       r.issued_at::date\n         - {{0}}(r.issued_at::date) OVER (PARTITION BY {{1}} ORDER BY r.issued_at) AS gap_days\nFROM receipts AS r\nJOIN loyalty_cards AS lc ON lc.card_id = r.card_id;',
      gaps: [
        { options: ['LAG', 'LEAD', 'FIRST_VALUE'], answer: 'LAG', why: { LEAD: 'LEAD bierze następny zakup — różnica byłaby ujemna.', FIRST_VALUE: 'To odległość od pierwszego zakupu, nie od poprzedniego.' } },
        { options: ['lc.customer_id', 'r.card_id', 'r.store_id'], answer: 'lc.customer_id', why: { 'r.card_id': 'Wymiana karty przerwałaby historię klienta.', 'r.store_id': 'Liczyłabyś przerwy między zakupami różnych osób w sklepie.' } },
      ],
      explanation: 'Pierwszy zakup klienta ma `gap_days` = NULL — nie ma poprzedniego.',
    },
  ],
  problems: [
    {
      id: 'p12.3.1',
      title: 'Stan bazy klientów',
      difficulty: 1,
      story: 'Dyrektorka marketingu chce na start wiedzieć, ilu klientów ma dziś (2026-06-30) w każdym statusie.',
      task: 'Zwróć `status` i `customers` dla wszystkich klientów, którzy kiedykolwiek kupili z kartą. Status wyznacz progami ustalonymi w pytaniu o definicję. Kolejność: aktywny, uśpiony, utracony.',
      hints: ["CTE: dla każdego klienta `DATE '2026-06-30' - MAX(r.issued_at)::date AS days`.", '`CASE` z trzema statusami, potem `GROUP BY 1`.'],
      solution: STATUS_NOW,
      ordered: false,
      wrongSolutions: [
        STATUS_NOW.replace('WHEN days <= 90', 'WHEN days <= 60'),
        STATUS_NOW.replace("DATE '2026-06-30' - MAX", 'CURRENT_DATE - MAX'),
        STATUS_NOW.replace('WHEN days <= 90', 'WHEN days < 90'),
      ],
      definition: {
        id: 'p12.3.1.definition',
        kind: 'choice',
        prompt: 'Jakie progi przyjąć dla sklepu spożywczego, w którym typowy klient wraca co 3–4 tygodnie?',
        options: [
          { text: 'Aktywny ≤ 30 dni, uśpiony 31–90, utracony > 90.', correct: true, why: 'Miesiąc to naturalny cykl zakupów; trzy opuszczone cykle to silny sygnał odejścia.' },
          { text: 'Aktywny ≤ 7 dni, uśpiony 8–30, utracony > 30.', why: 'Przy powrotach co 3–4 tygodnie połowa lojalnych klientów byłaby „uśpiona”.' },
          { text: 'Aktywny ≤ 365 dni, utracony > 365.', why: 'Za późno: zanim kogoś uznasz za utraconego, dawno robi zakupy gdzie indziej.' },
        ],
        explanation: 'Progi zależą od rytmu zakupów: inne w sklepie spożywczym, inne w sklepie z meblami. Mediana przerwy między zakupami wyjdzie w lekcji 12.4.',
      },
    },
    {
      id: 'p12.3.2',
      title: 'Stan na trzy daty',
      difficulty: 2,
      story: 'Dyrektorka chce zobaczyć, jak zmieniała się baza: na koniec czerwca 2025, grudnia 2025 i czerwca 2026.',
      task: 'Dla dat 2025-06-30, 2025-12-31 i 2026-06-30 zwróć `as_of` (typ date), `status` i `customers` — status liczony tylko z zakupów do dnia `as_of` włącznie. Te same progi. Sortuj po `as_of`, a w niej: aktywny, uśpiony, utracony.',
      hints: ['Tabela dat: `WITH d(as_of) AS (VALUES (DATE …), …)`.', 'Złącz paragony warunkiem `r.issued_at < d.as_of + 1` i grupuj po `d.as_of, lc.customer_id`.'],
      solution: STATUS_AS_OF,
      ordered: false,
      wrongSolutions: [
        STATUS_AS_OF.replace('JOIN receipts AS r ON r.issued_at < d.as_of + 1', 'CROSS JOIN receipts AS r'),
        STATUS_AS_OF.replace('JOIN receipts AS r ON r.issued_at < d.as_of + 1', 'JOIN receipts AS r ON r.issued_at < d.as_of'),
      ],
      insight: {
        id: 'p12.3.2.insight',
        kind: 'choice',
        prompt: 'Aktywni: 144 → 232 → 195. Utraceni: 37 → 60 → 93. Jak opisać zmianę rok do roku (czerwiec do czerwca)?',
        options: [
          { text: 'Aktywnych przybyło (144 → 195), ale utraconych szybciej (37 → 93). Część tego wzrostu wynika ze startu danych w 2025, więc trzeba śledzić odpływ w kolejnych okresach.', correct: true, why: 'Obie liczby i zastrzeżenie: w czerwcu 2025 historia miała tylko pół roku, więc mało kto mógł być „utracony”.' },
          { text: 'Baza się kurczy: z 232 do 195 aktywnych.', why: 'To porównanie z grudniowym szczytem, nie rok do roku.' },
          { text: 'Same dobre wieści: aktywnych +35%.', why: 'Pomija potrojenie liczby utraconych.' },
        ],
        explanation: 'Status na dzień zależy od długości historii. Na początku danych „utraconych” zawsze jest mało, bo nikt nie zdążył zniknąć na 90 dni.',
      },
    },
    {
      id: 'p12.3.3',
      title: 'Kto dokąd przeszedł',
      difficulty: 3,
      story: 'Marketing chce zrozumieć przepływy: ilu grudniowych aktywnych zasnęło, ilu uśpionych wróciło i skąd przyszli dzisiejsi aktywni.',
      task: 'Dla każdego klienta, który ma zakupy do 2026-06-30, wyznacz `status_dec` (stan na 2025-12-31; `nowy`, jeśli wtedy nie miał jeszcze zakupów) i `status_jun` (stan na 2026-06-30). Zwróć `status_dec`, `status_jun` i `customers`. Sortuj po obu statusach.',
      hints: ['Dwa CTE: `dec` (tylko zakupy przed 2026-01-01) i `jun` (wszystkie).', '`jun LEFT JOIN dec` — nowi mają w `dec` NULL; `COALESCE(CASE … END, \'nowy\')`.', 'W CASE grudniowym ostatni warunek napisz jawnie (`WHEN dec.days > 90`), żeby NULL nie wpadł do ELSE.'],
      solution: TRANSITIONS,
      ordered: true,
      wrongSolutions: [
        TRANSITIONS.replace("                  WHEN dec.days > 90 THEN 'utracony'", "                  ELSE 'utracony'"),
        TRANSITIONS.replace('FROM jun\nLEFT JOIN dec', 'FROM jun\nJOIN dec'),
        TRANSITIONS.replace("  WHERE r.issued_at < '2026-01-01'\n", ''),
      ],
      insight: {
        id: 'p12.3.3.insight',
        kind: 'choice',
        prompt: 'Z 232 aktywnych w grudniu w czerwcu aktywnych jest 129, uśpionych 58, utraconych 45. Z 60 utraconych w grudniu 10 jest znów aktywnych, a 21 uśpionych. Co z tego wynika?',
        options: [
          { text: 'Co piąty grudniowy aktywny odszedł w pół roku, ale „utracony” nie znaczy „na zawsze” — co drugi grudniowy utracony znów kupuje.', correct: true, why: '45 / 232 ≈ 19%; (10 + 21) / 60 ≈ 52% wróciło.' },
          { text: 'Utraceni nie wracają — szkoda na nich budżetu.', why: 'Dane mówią coś odwrotnego: 31 z 60 wróciło.' },
          { text: 'Przepływy są stabilne; nic się nie dzieje.', why: '45 aktywnych przeszło prosto do utraconych — to duży odpływ.' },
        ],
        explanation: 'Skoro tylu „utraconych” wraca, warto sprawdzić, czy 90 dni to dobry próg. Zrobisz to w następnym zadaniu.',
      },
    },
    {
      id: 'p12.3.4',
      title: 'Czy utracony naprawdę odszedł',
      difficulty: 3,
      story: 'Dyrektorka pyta wprost: „skoro tylu utraconych wraca, to może źle liczymy utraconych?”. Sprawdź, jak często klienci robią przerwę dłuższą niż 90 dni i wracają.',
      task: 'Zwróć jeden wiersz: `returned_customers` (ilu klientów miało choć raz przerwę między kolejnymi zakupami dłuższą niż 90 dni), `comebacks` (ile takich przerw było łącznie), `repeat_customers` (ilu klientów kupiło co najmniej dwa razy) i `returned_pct` (`returned_customers` jako procent `repeat_customers`, 1 miejsce).',
      hints: ['Przerwa: `r.issued_at::date - LAG(r.issued_at::date) OVER (PARTITION BY lc.customer_id ORDER BY r.issued_at)`.', 'W zapytaniu zewnętrznym: `COUNT(DISTINCT customer_id) FILTER (WHERE gap_days > 90)` i podobnie dla pozostałych kolumn.', 'Klient z co najmniej dwoma zakupami ma choć jedną przerwę, która nie jest NULL.'],
      solution: COMEBACKS,
      ordered: false,
      wrongSolutions: [
        COMEBACKS.replace('PARTITION BY lc.customer_id', 'PARTITION BY r.card_id'),
        COMEBACKS.replace(/COUNT\(DISTINCT customer_id\) FILTER \(WHERE gap_days > 90\) AS returned_customers/, 'COUNT(*) FILTER (WHERE gap_days > 90) AS returned_customers'),
        COMEBACKS.replace(/\/ COUNT\(DISTINCT customer_id\) FILTER \(WHERE gap_days IS NOT NULL\), 1\)/, '/ COUNT(DISTINCT customer_id), 1)'),
      ],
      insight: {
        id: 'p12.3.4.insight',
        kind: 'choice',
        prompt: '201 z 376 klientów z powtórnymi zakupami (53,5%) miało przerwę ponad 90 dni i wróciło — łącznie 294 razy. Co zrobić z definicją „utraconego”?',
        options: [
          { text: 'Uznać, że 90 dni to raczej „długa przerwa” niż odejście; do churnu wydłużyć próg albo nazywać tę grupę „zagrożoną”.', correct: true, why: 'Definicja, którą łamie połowa klientów, nie opisuje odejścia.' },
          { text: 'Zostawić 90 dni — definicje się nie zmienia.', why: 'Definicje sprawdza się na danych; ta jest wyraźnie za krótka.' },
          { text: 'Skrócić próg do 60 dni, żeby szybciej reagować.', why: 'Jeszcze więcej klientów fałszywie trafi do utraconych.' },
        ],
        explanation: 'Próg churnu dobiera się tak, żeby mało „utraconych” wracało. Typowe podejście: sprawdzić odsetek powrotów dla 90, 120, 180 dni i wybrać próg, przy którym spada poniżej np. 10–20%.',
      },
    },
  ],
};
