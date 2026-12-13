import type { Lesson } from '../types';

export const lesson84: Lesson = {
  id: '8.4',
  title: 'Spójność danych',
  summary: 'Reguły biznesowe w SQL: daty w złej kolejności, zakazane stany, ujemne salda, luki w danych.',
  sprite: 'lock',
  card: {
    intro:
      'Dane mogą mieć poprawny format, brak duplikatów i zgadzające się sumy — a mimo to opisywać coś niemożliwego: zakup na kartę zablokowaną tydzień wcześniej, rabat z promocji, która już się skończyła, wydanie punktów, których klient nie miał. Takie sprawdzenia to **reguły biznesowe** zapisane jako zapytanie: „pokaż wiersze, które łamią regułę”. Pusty wynik = reguła spełniona.',
    blocks: [
      {
        kind: 'table',
        headers: ['Reguła', 'Zapytanie szuka…'],
        rows: [
          ['Kartą zablokowaną nie można płacić', 'paragonów z datą po `blocked_at` karty'],
          ['Rabat promocyjny tylko w czasie promocji', 'linii z `promotion_id`, gdy dzień paragonu jest poza `starts_on`–`ends_on`'],
          ['Kara tylko za spóźnienie', 'kar do dostaw dostarczonych w terminie'],
          ['Saldo punktów nie spada poniżej zera', 'momentów, w których suma narastająca jest ujemna'],
          ['Sklep działa w każdy dzień handlowy', 'dni bez paragonów, które nie są dniami wolnymi'],
        ],
      },
      {
        kind: 'example',
        title: 'Kara mimo dostawy na czas',
        sql: 'SELECT lp.penalty_id, lp.delivery_id, po.expected_date, d.delivered_at, lp.amount\nFROM late_penalties AS lp\nJOIN deliveries AS d ON d.delivery_id = lp.delivery_id\nJOIN purchase_orders AS po ON po.po_id = d.po_id\nWHERE d.delivered_at <= po.expected_date;',
      },
      {
        kind: 'example',
        title: 'Luka w danych: sklep bez paragonów przez cały miesiąc',
        sql: "SELECT s.store_id,\n       COUNT(r.receipt_id) FILTER (WHERE r.issued_at >= '2026-01-01' AND r.issued_at < '2026-02-01') AS jan,\n       COUNT(r.receipt_id) FILTER (WHERE r.issued_at >= '2026-02-01' AND r.issued_at < '2026-03-01') AS feb,\n       COUNT(r.receipt_id) FILTER (WHERE r.issued_at >= '2026-03-01' AND r.issued_at < '2026-04-01') AS mar\nFROM stores AS s\nLEFT JOIN receipts AS r ON r.store_id = s.store_id\nGROUP BY s.store_id\nORDER BY s.store_id;",
        note: 'Sklep 5 (Kraków) ma w lutym zero. To nie awaria eksportu — sklep był w remoncie. Analityczka sprawdza takie luki, zanim policzy spadek „rok do roku” (ścieżka 5).',
      },
      {
        kind: 'example',
        title: 'Saldo punktów poniżej zera',
        sql: 'WITH running AS (\n  SELECT card_id, txn_id, created_at, points,\n         SUM(points) OVER (PARTITION BY card_id ORDER BY created_at, txn_id) AS balance\n  FROM points_transactions\n)\nSELECT card_id, MIN(balance) AS min_balance\nFROM running\nGROUP BY card_id\nHAVING MIN(balance) < 0;',
        note: 'Reguła dotyczy **kolejności zdarzeń**, więc potrzebna jest suma narastająca (lekcja 6.4), a nie zwykła suma.',
      },
      {
        kind: 'why',
        title: 'Każda reguła = jedno zapytanie',
        text: 'Dobry zestaw testów jakości to lista zapytań, z których każde powinno zwracać **zero wierszy**. Narzędzia takie jak dbt robią dokładnie to: test „not_null”, „unique” czy własna reguła to SELECT szukający wyjątków. Na rozmowie powiedz: „napisałabym zapytanie, które zwraca rekordy łamiące regułę, i pilnowała, żeby było puste”.',
      },
      {
        kind: 'pitfall',
        text: 'Uważaj na granice dat. `blocked_at` to dzień, a `issued_at` to chwila. Zakup tego samego dnia przed blokadą jest poprawny, więc reguła to `issued_at::date > blocked_at`, a nie `>=`. Przy promocjach `ends_on` jest **włącznie** — ostatni dzień promocji się liczy.',
      },
      {
        kind: 'pitfall',
        text: 'Nie każde naruszenie to błąd danych. Kara anulowana, zwrot towaru czy ręczna korekta mogą mieć uzasadnienie. Raport jakości pokazuje kandydatów do sprawdzenia, a nie wyrok.',
      },
    ],
  },
  quiz: [
    {
      id: 'q8.4.1',
      kind: 'gap',
      prompt: 'Uzupełnij: paragony zapłacone kartą **po** dniu jej zablokowania.',
      template: 'SELECT r.receipt_id\nFROM receipts r\nJOIN loyalty_cards l ON l.card_id = r.card_id\nWHERE l.blocked_at IS NOT NULL\n  AND r.issued_at::date {{0}} l.blocked_at;',
      gaps: [
        { options: ['>', '>=', '<'], answer: '>', why: { '>=': 'Zakup w dniu blokady mógł być przed nią — to nie jest pewne naruszenie.', '<': 'To zakupy sprzed blokady — zupełnie poprawne.' } },
      ],
      explanation: 'Przy regułach z datami zawsze zapytaj, czy granica jest włącznie.',
    },
    {
      id: 'q8.4.2',
      kind: 'choice',
      prompt: 'Promocja trwa od 1 do 7 czerwca (`starts_on`, `ends_on`). Który warunek znajdzie linie z rabatem **poza** promocją?',
      options: [
        { text: '`r.issued_at::date NOT BETWEEN p.starts_on AND p.ends_on`', correct: true, why: 'BETWEEN jest włącznie z obu stron, więc 7 czerwca jest jeszcze w promocji.' },
        { text: '`r.issued_at NOT BETWEEN p.starts_on AND p.ends_on`', why: 'Paragon z 7 czerwca o 15:00 jest późniejszy niż `7 czerwca 00:00` — fałszywy alarm.' },
        { text: '`r.issued_at::date > p.starts_on`', why: 'To prawie każdy paragon w czasie promocji.' },
      ],
      explanation: 'Porównując chwilę z datą, sprowadź chwilę do dnia albo użyj `< ends_on + 1`.',
    },
    {
      id: 'q8.4.3',
      kind: 'bug',
      prompt: 'Zapytanie szuka kart z ujemnym saldem punktów, ale zwraca pusty wynik, choć takie karty są. Gdzie błąd?',
      fragments: [
        'SELECT card_id, SUM(points) AS balance',
        '\nFROM points_transactions',
        '\nGROUP BY card_id',
        '\nHAVING SUM(points) < 0;',
      ],
      bugIndex: 0,
      fixedSql: 'WITH running AS (\n  SELECT card_id, SUM(points) OVER (PARTITION BY card_id ORDER BY created_at, txn_id) AS balance\n  FROM points_transactions\n)\nSELECT card_id, MIN(balance) AS min_balance\nFROM running\nGROUP BY card_id\nHAVING MIN(balance) < 0;',
      explanation: 'Zwykła suma to saldo **końcowe** — po kolejnych zakupach znów jest dodatnie. Ujemne saldo „w trakcie” widać tylko w sumie narastającej.',
    },
    {
      id: 'q8.4.4',
      kind: 'choice',
      prompt: 'Raport jakości zwraca zero wierszy dla reguły „kara tylko za spóźnienie”. Co to znaczy?',
      options: [
        { text: 'W danych nie ma kar do dostaw dostarczonych w terminie — reguła jest spełniona.', correct: true, why: 'Zapytanie szuka wyjątków. Brak wyjątków to dobra wiadomość.' },
        { text: 'Zapytanie jest błędne.', why: 'Może być, ale pusty wynik to właśnie oczekiwany stan.' },
        { text: 'Tabela kar jest pusta.', why: 'Nie — pusty jest tylko zbiór naruszeń.' },
      ],
      explanation: 'Dobrze jest raz sprawdzić zapytanie na danych z celowym błędem, żeby mieć pewność, że coś wyłapuje.',
    },
    {
      id: 'q8.4.5',
      kind: 'choice',
      prompt: 'Sklep 5 nie ma paragonów w lutym 2026. Co zrobić przed policzeniem spadku obrotu rok do roku?',
      options: [
        { text: 'Ustalić przyczynę (np. remont) i opisać ją w raporcie albo porównać okresy bez lutego.', correct: true, why: 'Luka zmienia interpretację liczby.' },
        { text: 'Nic — spadek to spadek.', why: 'Bez kontekstu zarząd wyciągnie błędny wniosek o sklepie.' },
        { text: 'Uzupełnić luty średnią z innych miesięcy.', why: 'Zmyślanie danych bez oznaczenia tego to gorszy problem niż luka.' },
      ],
      explanation: 'Kompletność danych sprawdza się przed analizą, a nie po.',
    },
    {
      id: 'q8.4.6',
      kind: 'choice',
      multiple: true,
      prompt: 'Które z tych sprawdzeń wymagają porównania **kolejności zdarzeń** (okna albo dat)? Zaznacz wszystkie.',
      options: [
        { text: 'Saldo punktów nigdy nie spada poniżej zera.', correct: true, why: 'Potrzebna suma narastająca.' },
        { text: 'Zakupy kartą po jej zablokowaniu.', correct: true, why: 'Porównanie daty zakupu z datą blokady.' },
        { text: 'Kod kuponu jest unikalny.', why: 'To zwykłe GROUP BY — kolejność nie ma znaczenia.' },
        { text: 'Kupon użyty po dacie ważności.', correct: true, why: 'Data paragonu kontra `valid_until`.' },
      ],
      explanation: 'Reguły czasowe to najczęstszy typ niespójności w danych transakcyjnych.',
    },
    {
      id: 'q8.4.7',
      kind: 'order',
      prompt: 'Ułóż kroki budowania testu reguły biznesowej.',
      items: [
        'Zapisz regułę zdaniem („kartą zablokowaną nie można płacić”)',
        'Odwróć ją: czego szukasz („paragony po dacie blokady”)',
        'Napisz zapytanie zwracające naruszenia',
        'Sprawdź granice (włącznie / wyłącznie, NULL-e)',
        'Uruchamiaj regularnie i pilnuj, żeby wynik był pusty',
      ],
      explanation: 'Test jakości to zapytanie, które ma nic nie znaleźć.',
    },
  ],
  problems: [
    {
      id: 'p8.4.1',
      title: 'Zablokowana, a płaci',
      difficulty: 1,
      story: 'Karta zgłoszona jako zgubiona zostaje zablokowana. Mimo to system zarejestrował nią kilka zakupów.',
      task: 'Zwróć **receipt_id**, **card_id**, **blocked_at** i **issued_at** paragonów zapłaconych kartą, której dzień blokady (`blocked_at`) jest **wcześniejszy** niż dzień paragonu. Posortuj po `receipt_id`. Tabele: `receipts`, `loyalty_cards`.',
      hints: ['`JOIN loyalty_cards l ON l.card_id = r.card_id`', 'Warunek: `r.issued_at::date > l.blocked_at`. NULL w `blocked_at` sam odpadnie.'],
      solution: 'SELECT r.receipt_id, r.card_id, l.blocked_at, r.issued_at\nFROM receipts AS r\nJOIN loyalty_cards AS l ON l.card_id = r.card_id\nWHERE r.issued_at::date > l.blocked_at\nORDER BY r.receipt_id;',
      ordered: true,
      wrongSolutions: [
        "SELECT r.receipt_id, r.card_id, l.blocked_at, r.issued_at FROM receipts r JOIN loyalty_cards l ON l.card_id = r.card_id WHERE l.status = 'zablokowana' ORDER BY r.receipt_id;",
        'SELECT r.receipt_id, r.card_id, l.blocked_at, r.issued_at FROM receipts r JOIN loyalty_cards l ON l.card_id = r.card_id WHERE r.issued_at::date < l.blocked_at ORDER BY r.receipt_id;',
      ],
      solutionNote: 'Sam status `zablokowana` zwraca wszystkie zakupy tej karty — także te sprzed blokady, zupełnie poprawne.',
    },
    {
      id: 'p8.4.2',
      title: 'Promocja po terminie',
      difficulty: 2,
      story: 'Kasa czasem nalicza rabat z promocji, która już się skończyła. Dział promocji chce listę takich pozycji.',
      task: 'Zwróć **receipt_id**, **line_no**, **promotion_id**, `day` (dzień paragonu), **starts_on** i **ends_on** dla linii paragonów z `promotion_id`, w których dzień paragonu jest **poza** okresem promocji (`starts_on`–`ends_on`, obie daty włącznie). Posortuj po `receipt_id`, potem `line_no`. Tabele: `receipt_items`, `receipts`, `promotions`.',
      hints: ['Dwa JOIN-y: do `receipts` (data) i do `promotions` (okres).', '`r.issued_at::date NOT BETWEEN p.starts_on AND p.ends_on`'],
      solution: 'SELECT ri.receipt_id, ri.line_no, ri.promotion_id, r.issued_at::date AS day, p.starts_on, p.ends_on\nFROM receipt_items AS ri\nJOIN receipts AS r ON r.receipt_id = ri.receipt_id\nJOIN promotions AS p ON p.promotion_id = ri.promotion_id\nWHERE r.issued_at::date NOT BETWEEN p.starts_on AND p.ends_on\nORDER BY ri.receipt_id, ri.line_no;',
      ordered: true,
      wrongSolutions: [
        'SELECT ri.receipt_id, ri.line_no, ri.promotion_id, r.issued_at::date AS day, p.starts_on, p.ends_on FROM receipt_items ri JOIN receipts r ON r.receipt_id = ri.receipt_id JOIN promotions p ON p.promotion_id = ri.promotion_id WHERE r.issued_at NOT BETWEEN p.starts_on AND p.ends_on ORDER BY ri.receipt_id, ri.line_no;',
        'SELECT ri.receipt_id, ri.line_no, ri.promotion_id, r.issued_at::date AS day, p.starts_on, p.ends_on FROM receipt_items ri JOIN receipts r ON r.receipt_id = ri.receipt_id JOIN promotions p ON p.promotion_id = ri.promotion_id WHERE r.issued_at::date > p.ends_on + 1 ORDER BY ri.receipt_id, ri.line_no;',
      ],
      solutionNote: 'Porównanie znacznika czasu z datą bez `::date` uznaje każdy zakup z ostatniego dnia promocji (po północy) za naruszenie — mnóstwo fałszywych alarmów.',
    },
    {
      id: 'p8.4.3',
      title: 'Podejrzane kupony',
      difficulty: 2,
      story: 'Kupon ma termin ważności i należy do konkretnego klienta. Kontrola sprawdza oba warunki naraz i chce jednej listy.',
      task: "Zwróć **coupon_id**, **customer_id** (właściciel kuponu), **used_receipt_id** i **issue**:\n\n• `po terminie` — kupon wykorzystany na paragonie z dnia późniejszego niż `valid_until`,\n• `cudzy paragon` — paragon, na którym go wykorzystano, zapłacono kartą **innego** klienta.\n\nKupon łamiący obie reguły ma dwa wiersze. Posortuj po `coupon_id`, potem `issue`. Tabele: `coupons`, `receipts`, `loyalty_cards`.",
      hints: [
        'Dwa zapytania połączone `UNION ALL` (ścieżka 7), każde z własną etykietą `issue`.',
        'Po terminie: `JOIN receipts r ON r.receipt_id = k.used_receipt_id WHERE r.issued_at::date > k.valid_until`.',
        'Cudzy: dodatkowo `JOIN loyalty_cards l ON l.card_id = r.card_id WHERE l.customer_id <> k.customer_id`.',
      ],
      solution: "SELECT k.coupon_id, k.customer_id, k.used_receipt_id, 'po terminie' AS issue\nFROM coupons AS k\nJOIN receipts AS r ON r.receipt_id = k.used_receipt_id\nWHERE r.issued_at::date > k.valid_until\nUNION ALL\nSELECT k.coupon_id, k.customer_id, k.used_receipt_id, 'cudzy paragon'\nFROM coupons AS k\nJOIN receipts AS r ON r.receipt_id = k.used_receipt_id\nJOIN loyalty_cards AS l ON l.card_id = r.card_id\nWHERE l.customer_id <> k.customer_id\nORDER BY coupon_id, issue;",
      ordered: true,
      wrongSolutions: [
        "SELECT k.coupon_id, k.customer_id, k.used_receipt_id, 'po terminie' AS issue FROM coupons k JOIN receipts r ON r.receipt_id = k.used_receipt_id WHERE r.issued_at::date > k.valid_until UNION ALL SELECT k.coupon_id, k.customer_id, k.used_receipt_id, 'cudzy paragon' FROM coupons k JOIN receipts r ON r.receipt_id = k.used_receipt_id JOIN loyalty_cards l ON l.card_id = r.card_id WHERE l.card_id <> k.customer_id ORDER BY coupon_id, issue;",
        "SELECT k.coupon_id, k.customer_id, k.used_receipt_id, 'po terminie' AS issue FROM coupons k WHERE k.valid_until < DATE '2026-06-30' AND k.used_receipt_id IS NOT NULL ORDER BY coupon_id, issue;",
      ],
      solutionNote: 'Druga pułapka myli „kupon jest dziś przeterminowany” z „kupon użyto po terminie”. Liczy się data **paragonu**, a nie dzisiejsza.',
    },
    {
      id: 'p8.4.4',
      title: 'Punkty na kredyt',
      difficulty: 3,
      story: 'Regulamin mówi, że nie można wydać więcej punktów, niż się ma. Biuro programu chce wiedzieć, na których kartach saldo choć raz spadło poniżej zera i jak nisko.',
      task: 'Dla każdej karty policz saldo punktów po każdej transakcji (suma `points` w kolejności `created_at`, a przy tym samym czasie `txn_id`). Zwróć **card_id** i `min_balance` — najniższe saldo — dla kart, w których było ono **ujemne**. Posortuj rosnąco po `min_balance`, potem po `card_id`. Tabela: `points_transactions`.',
      hints: [
        'CTE: `SUM(points) OVER (PARTITION BY card_id ORDER BY created_at, txn_id) AS balance`.',
        'Na zewnątrz: `GROUP BY card_id HAVING MIN(balance) < 0`.',
      ],
      solution: 'WITH running AS (\n  SELECT card_id,\n         SUM(points) OVER (PARTITION BY card_id ORDER BY created_at, txn_id) AS balance\n  FROM points_transactions\n)\nSELECT card_id, MIN(balance) AS min_balance\nFROM running\nGROUP BY card_id\nHAVING MIN(balance) < 0\nORDER BY min_balance, card_id;',
      ordered: true,
      wrongSolutions: [
        'SELECT card_id, SUM(points) AS min_balance FROM points_transactions GROUP BY card_id HAVING SUM(points) < 0 ORDER BY min_balance, card_id;',
        'WITH running AS (SELECT card_id, SUM(points) OVER (ORDER BY created_at, txn_id) AS balance FROM points_transactions) SELECT card_id, MIN(balance) AS min_balance FROM running GROUP BY card_id HAVING MIN(balance) < 0 ORDER BY min_balance, card_id;',
      ],
      solutionNote: 'Kolejność ma znaczenie: przy zakupie z wydaniem punktów transakcja REDEEM ma tę samą chwilę co EARN, ale mniejszy `txn_id` — punkty wydano, zanim przyszły nowe.',
    },
  ],
};
