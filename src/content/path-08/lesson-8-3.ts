import type { Lesson } from '../types';

export const lesson83: Lesson = {
  id: '8.3',
  title: 'Rozbieżności między tabelami',
  summary: 'Uzgadnianie danych: sumy kontrolne, sieroty bez rodzica, brakujące i niezgodne rekordy.',
  sprite: 'receipt',
  card: {
    intro:
      'Ta sama informacja często jest zapisana w dwóch miejscach: suma paragonu i jego pozycje, spóźniona dostawa i kara za nią, transakcja punktowa i paragon, z którego pochodzi. **Uzgadnianie** (ang. reconciliation) sprawdza, czy obie strony mówią to samo. Trzy pytania wystarczają na większość przypadków: czy każdy rekord ma parę? czy para się zgadza? czy liczby się sumują?',
    blocks: [
      {
        kind: 'table',
        headers: ['Pytanie', 'Technika'],
        rows: [
          ['Czy dziecko ma rodzica? (sierota)', 'LEFT JOIN … WHERE rodzic IS NULL albo NOT EXISTS'],
          ['Czy rodzic ma wymagane dziecko?', 'anti join w drugą stronę'],
          ['Czy suma części = całość?', 'agregat w CTE, JOIN, porównanie z tolerancją'],
          ['Czy wartość wynika z reguły?', 'przelicz ją sama i porównaj'],
        ],
      },
      {
        kind: 'example',
        title: 'Suma paragonu kontra suma pozycji',
        sql: 'WITH lines AS (\n  SELECT receipt_id, ROUND(SUM(quantity * unit_price - discount_amount), 2) AS lines_total\n  FROM receipt_items\n  GROUP BY receipt_id\n)\nSELECT r.receipt_id, r.total_amount, l.lines_total,\n       r.total_amount - l.lines_total AS diff\nFROM receipts AS r\nJOIN lines AS l ON l.receipt_id = r.receipt_id\nWHERE ABS(r.total_amount - l.lines_total) > 0.01\nORDER BY ABS(r.total_amount - l.lines_total) DESC;',
        note: 'Agreguj pozycje **przed** złączeniem (lekcja 4.5), inaczej suma paragonu powieli się przez liczbę linii.',
      },
      {
        kind: 'example',
        title: 'Sieroty: transakcje punktowe bez paragonu',
        sql: 'SELECT p.txn_id, p.card_id, p.receipt_id\nFROM points_transactions AS p\nLEFT JOIN receipts AS r ON r.receipt_id = p.receipt_id\nWHERE p.receipt_id IS NOT NULL\n  AND r.receipt_id IS NULL;',
        note: '`points_transactions.receipt_id` nie ma klucza obcego (dane importowane od partnera), więc baza nie broni się przed nieistniejącymi paragonami — trzeba je wyłapać zapytaniem.',
      },
      {
        kind: 'why',
        title: 'Tolerancja przy porównywaniu kwot',
        text: 'Dwa systemy mogą zaokrąglać inaczej: jeden każdą linię, drugi dopiero sumę. Różnica o 1 grosz to zwykle zaokrąglenie, a nie błąd. Dlatego porównuje się `ABS(a - b) > 0.01` zamiast `a <> b`. W tej bazie 4 paragony różnią się od pozycji dokładnie o grosz — bez tolerancji zgłosiłabyś fałszywe alarmy.',
      },
      {
        kind: 'pitfall',
        text: 'JOIN (wewnętrzny) między dwiema stronami ukrywa rekordy **bez pary** — a to często najważniejsze rozbieżności. Do uzgadniania zwykle potrzebujesz LEFT JOIN albo FULL JOIN i osobnego sprawdzenia NULL-i po obu stronach.',
      },
      {
        kind: 'pitfall',
        text: 'Porównanie z NULL nie jest ani prawdą, ani fałszem. `WHERE a <> b` pominie wiersze, w których jedna strona jest NULL. Gdy NULL też jest rozbieżnością, użyj `a IS DISTINCT FROM b`.',
      },
    ],
  },
  quiz: [
    {
      id: 'q8.3.1',
      kind: 'gap',
      prompt: 'Uzupełnij: transakcje punktowe wskazujące paragon, którego nie ma w bazie.',
      template: 'SELECT p.txn_id\nFROM points_transactions p\n{{0}} receipts r ON r.receipt_id = p.receipt_id\nWHERE p.receipt_id IS NOT NULL\n  AND {{1}} IS NULL;',
      gaps: [
        { options: ['LEFT JOIN', 'JOIN', 'RIGHT JOIN'], answer: 'LEFT JOIN', why: { JOIN: 'INNER JOIN zostawi tylko transakcje **z** paragonem — sieroty znikną.', 'RIGHT JOIN': 'Zachowa wszystkie paragony, a nie transakcje.' } },
        { options: ['r.receipt_id', 'p.receipt_id', 'p.card_id'], answer: 'r.receipt_id', why: { 'p.receipt_id': 'Ta kolumna jest wypełniona (warunek wyżej) — wynik będzie pusty.', 'p.card_id': 'Karta zawsze jest podana; nie mówi nic o paragonie.' } },
      ],
      explanation: 'Sierota: po LEFT JOIN klucz rodzica jest NULL, choć dziecko na niego wskazuje.',
    },
    {
      id: 'q8.3.2',
      kind: 'bug',
      prompt: 'Zapytanie porównuje sumę paragonu z pozycjami, ale prawie każdy paragon wychodzi jako rozbieżny. Gdzie błąd?',
      fragments: [
        'SELECT r.receipt_id, SUM(r.total_amount) AS total, SUM(i.quantity * i.unit_price - i.discount_amount) AS lines_total',
        '\nFROM receipts r\nJOIN receipt_items i ON i.receipt_id = r.receipt_id',
        '\nGROUP BY r.receipt_id',
        '\nHAVING ABS(SUM(r.total_amount) - SUM(i.quantity * i.unit_price - i.discount_amount)) > 0.01;',
      ],
      bugIndex: 0,
      fixedSql: 'SELECT r.receipt_id, r.total_amount AS total, SUM(i.quantity * i.unit_price - i.discount_amount) AS lines_total\nFROM receipts r\nJOIN receipt_items i ON i.receipt_id = r.receipt_id\nGROUP BY r.receipt_id, r.total_amount\nHAVING ABS(r.total_amount - SUM(i.quantity * i.unit_price - i.discount_amount)) > 0.01;',
      explanation: 'Po JOIN-ie paragon z 5 pozycjami ma 5 wierszy, więc `SUM(r.total_amount)` to pięciokrotność kwoty. Sumę paragonu bierz raz (do GROUP BY), a sumuj tylko pozycje.',
    },
    {
      id: 'q8.3.3',
      kind: 'choice',
      prompt: 'Paragon ma `total_amount = 45.13`, a suma pozycji wynosi `45.1349`. Jak go traktować?',
      options: [
        { text: 'Jako zgodny — różnica jest mniejsza niż grosz i wynika z zaokrąglenia.', correct: true, why: 'Porównanie z tolerancją 0.01 go przepuści.' },
        { text: 'Jako rozbieżny, bo `45.13 <> 45.1349`.', why: 'Formalnie tak, ale to fałszywy alarm.' },
        { text: 'Nie da się porównać kwot o różnej liczbie miejsc po przecinku.', why: 'Da się — liczby to liczby.' },
      ],
      explanation: 'Przy pieniądzach porównuj zaokrąglone wartości albo z tolerancją.',
    },
    {
      id: 'q8.3.4',
      kind: 'choice',
      prompt: 'Szukasz spóźnionych dostaw **bez** kary. Która konstrukcja?',
      options: [
        { text: '`deliveries` + JOIN zamówień (dla terminu) + `NOT EXISTS (SELECT 1 FROM late_penalties lp WHERE lp.delivery_id = d.delivery_id)`', correct: true, why: 'Dostawa jest spóźniona, a pary w karach brak.' },
        { text: '`late_penalties JOIN deliveries` i warunek spóźnienia', why: 'INNER JOIN z karami zostawi tylko dostawy, które karę **mają**.' },
        { text: '`deliveries WHERE delivered_at IS NULL`', why: 'To dostawy w drodze, nie dostawy bez kary.' },
      ],
      explanation: 'Brakujący rekord = anti join (lekcja 4.4) od strony, która **powinna** mieć parę.',
    },
    {
      id: 'q8.3.5',
      kind: 'choice',
      prompt: 'Co zwróci `WHERE a <> b`, jeśli `a = 10`, a `b` jest NULL?',
      options: [
        { text: 'Wiersz zostanie pominięty.', correct: true, why: '`10 <> NULL` daje NULL, a WHERE przepuszcza tylko TRUE.' },
        { text: 'Wiersz trafi do wyniku jako rozbieżność.', why: 'Tak działałoby `a IS DISTINCT FROM b`.' },
        { text: 'Błąd.', why: 'To poprawne SQL, tylko z niespodziewanym wynikiem.' },
      ],
      explanation: '`IS DISTINCT FROM` traktuje NULL jak zwykłą wartość: 10 i NULL są różne, NULL i NULL — równe.',
    },
    {
      id: 'q8.3.6',
      kind: 'choice',
      multiple: true,
      prompt: 'Które sprawdzenia to uzgadnianie **między tabelami**? Zaznacz wszystkie.',
      options: [
        { text: 'Suma `total_amount` paragonu = suma jego pozycji.', correct: true, why: 'Porównanie `receipts` z `receipt_items`.' },
        { text: 'Każda spóźniona dostawa ma karę.', correct: true, why: 'Porównanie `deliveries` z `late_penalties`.' },
        { text: 'Kwota kary = dni spóźnienia × stawka z umowy.', correct: true, why: 'Porównanie `late_penalties` z `contracts`.' },
        { text: 'Telefon ma 9 cyfr.', why: 'To sprawdzenie formatu w jednej kolumnie (lekcja 8.1).' },
      ],
      explanation: 'Uzgadnianie zawsze ma dwie strony: rekord i to, co powinno mu odpowiadać.',
    },
    {
      id: 'q8.3.7',
      kind: 'order',
      prompt: 'Ułóż kroki uzgodnienia sum paragonów z pozycjami.',
      items: [
        'CTE: suma pozycji na paragon (GROUP BY receipt_id)',
        'JOIN paragonów z CTE po receipt_id',
        'Różnica total_amount − suma pozycji',
        'Filtr ABS(różnica) > 0.01',
        'Sortowanie od największej różnicy',
      ],
      explanation: 'Najpierw agregacja, potem złączenie — wtedy nic się nie mnoży.',
    },
  ],
  problems: [
    {
      id: 'p8.3.1',
      title: 'Punkty znikąd',
      difficulty: 1,
      story: 'Transakcje punktowe przychodzą z systemu partnera, bez klucza obcego. Część z nich wskazuje paragony, których w sklepie nigdy nie wystawiono.',
      task: 'Zwróć **txn_id**, **card_id**, **receipt_id** i **points** transakcji punktowych, które mają `receipt_id`, ale takiego paragonu **nie ma** w tabeli `receipts`. Tabele: `points_transactions`, `receipts`.',
      hints: ['`LEFT JOIN receipts r ON r.receipt_id = p.receipt_id`', 'Zostaw `p.receipt_id IS NOT NULL AND r.receipt_id IS NULL`.'],
      solution: 'SELECT p.txn_id, p.card_id, p.receipt_id, p.points\nFROM points_transactions AS p\nLEFT JOIN receipts AS r ON r.receipt_id = p.receipt_id\nWHERE p.receipt_id IS NOT NULL\n  AND r.receipt_id IS NULL;',
      ordered: false,
      wrongSolutions: [
        'SELECT p.txn_id, p.card_id, p.receipt_id, p.points FROM points_transactions p WHERE p.receipt_id IS NULL;',
        'SELECT p.txn_id, p.card_id, p.receipt_id, p.points FROM points_transactions p JOIN receipts r ON r.receipt_id = p.receipt_id WHERE r.card_id IS NULL;',
      ],
      solutionNote: 'Wszystkie sieroty mają numery 99xxxx — daleko poza zakresem paragonów sklepu (100001–108893). To wskazówka, że partner wysłał dane z innego systemu numeracji.',
    },
    {
      id: 'p8.3.2',
      title: 'Paragon się nie sumuje',
      difficulty: 2,
      story: 'Audytorka sprawdza, czy kwota na paragonie zgadza się z jego pozycjami. Różnice o 1 grosz wynikają z zaokrągleń i nie są błędem.',
      task: 'Zwróć **receipt_id**, **total_amount**, `lines_total` (suma `quantity * unit_price - discount_amount` pozycji paragonu, zaokrąglona do 2 miejsc) i `diff` = `total_amount - lines_total` dla paragonów, w których **wartość bezwzględna** `diff` jest **większa niż 0.01**. Posortuj po `receipt_id`. Tabele: `receipts`, `receipt_items`.',
      hints: [
        'CTE z sumą pozycji na `receipt_id`, zaokrągloną: `ROUND(SUM(…), 2)`.',
        'JOIN z `receipts` i `WHERE ABS(r.total_amount - l.lines_total) > 0.01`.',
      ],
      solution: 'WITH lines AS (\n  SELECT receipt_id, ROUND(SUM(quantity * unit_price - discount_amount), 2) AS lines_total\n  FROM receipt_items\n  GROUP BY receipt_id\n)\nSELECT r.receipt_id, r.total_amount, l.lines_total,\n       r.total_amount - l.lines_total AS diff\nFROM receipts AS r\nJOIN lines AS l ON l.receipt_id = r.receipt_id\nWHERE ABS(r.total_amount - l.lines_total) > 0.01\nORDER BY r.receipt_id;',
      ordered: true,
      wrongSolutions: [
        'WITH lines AS (SELECT receipt_id, ROUND(SUM(quantity * unit_price - discount_amount), 2) AS lines_total FROM receipt_items GROUP BY receipt_id) SELECT r.receipt_id, r.total_amount, l.lines_total, r.total_amount - l.lines_total AS diff FROM receipts r JOIN lines l ON l.receipt_id = r.receipt_id WHERE r.total_amount <> l.lines_total ORDER BY r.receipt_id;',
        'WITH lines AS (SELECT receipt_id, ROUND(SUM(quantity * unit_price - discount_amount), 2) AS lines_total FROM receipt_items GROUP BY receipt_id) SELECT r.receipt_id, r.total_amount, l.lines_total, r.total_amount - l.lines_total AS diff FROM receipts r JOIN lines l ON l.receipt_id = r.receipt_id WHERE r.total_amount - l.lines_total > 0.01 ORDER BY r.receipt_id;',
      ],
      solutionNote: 'Ujemne różnice to głównie podwójnie zeskanowane linie z lekcji 8.2 (pozycja jest, ale nie weszła do kwoty). Dodatnie i okrągłe (2, 5, 9.99) wyglądają na ręczne korekty kwoty. Bez ABS zgubisz połowę przypadków.',
    },
    {
      id: 'p8.3.3',
      title: 'Spóźnienie bez kary',
      difficulty: 2,
      story: 'Umowy przewidują karę za każdy dzień spóźnienia. Dział zakupów podejrzewa, że część kar nigdy nie została naliczona.',
      task: 'Zwróć **delivery_id**, **po_id**, **expected_date**, **delivered_at** i `days_late` (`delivered_at - expected_date`) dostaw dostarczonych **po** terminie z zamówienia, dla których w `late_penalties` **nie ma żadnej** kary. Posortuj po `delivery_id`. Tabele: `deliveries`, `purchase_orders`, `late_penalties`.',
      hints: [
        'Termin jest w zamówieniu: `JOIN purchase_orders po ON po.po_id = d.po_id`, warunek `d.delivered_at > po.expected_date`.',
        'Brak kary: `NOT EXISTS (SELECT 1 FROM late_penalties lp WHERE lp.delivery_id = d.delivery_id)`.',
      ],
      solution: 'SELECT d.delivery_id, d.po_id, po.expected_date, d.delivered_at,\n       d.delivered_at - po.expected_date AS days_late\nFROM deliveries AS d\nJOIN purchase_orders AS po ON po.po_id = d.po_id\nWHERE d.delivered_at > po.expected_date\n  AND NOT EXISTS (\n    SELECT 1 FROM late_penalties AS lp WHERE lp.delivery_id = d.delivery_id\n  )\nORDER BY d.delivery_id;',
      ordered: true,
      wrongSolutions: [
        "SELECT d.delivery_id, d.po_id, po.expected_date, d.delivered_at, d.delivered_at - po.expected_date AS days_late FROM deliveries d JOIN purchase_orders po ON po.po_id = d.po_id WHERE d.delivered_at > po.expected_date AND NOT EXISTS (SELECT 1 FROM late_penalties lp WHERE lp.delivery_id = d.delivery_id AND lp.status <> 'anulowana') ORDER BY d.delivery_id;",
        'SELECT d.delivery_id, d.po_id, po.expected_date, d.delivered_at, d.delivered_at - po.expected_date AS days_late FROM deliveries d JOIN purchase_orders po ON po.po_id = d.po_id WHERE d.delivered_at >= po.expected_date AND NOT EXISTS (SELECT 1 FROM late_penalties lp WHERE lp.delivery_id = d.delivery_id) ORDER BY d.delivery_id;',
      ],
      solutionNote: 'Kara anulowana to też decyzja — ktoś ją rozpatrzył. Czy liczyć ją jako „jest kara”, to pytanie do biznesu; tu liczymy każdy rekord kary.',
    },
    {
      id: 'p8.3.4',
      title: 'Kara nie z tej umowy',
      difficulty: 3,
      story: 'Kwota kary powinna wynosić: dni spóźnienia × `penalty_per_day` z umowy zamówienia. Kontrola wewnętrzna sprawdza, czy tak jest.',
      task: 'Dla kar, których zamówienie ma umowę (`purchase_orders.contract_id` nie jest NULL), zwróć **penalty_id**, **delivery_id**, **days_late**, **amount** i `expected_amount` = `days_late * penalty_per_day` z tej umowy — tylko gdy `amount` **różni się** od `expected_amount`. Posortuj po `penalty_id`. Tabele: `late_penalties`, `deliveries`, `purchase_orders`, `contracts`.',
      hints: [
        'Łańcuch: `late_penalties` → `deliveries` (delivery_id) → `purchase_orders` (po_id) → `contracts` (contract_id).',
        'INNER JOIN z `contracts` sam odrzuci zamówienia bez umowy.',
        'Warunek: `lp.amount <> lp.days_late * c.penalty_per_day`.',
      ],
      solution: 'SELECT lp.penalty_id, lp.delivery_id, lp.days_late, lp.amount,\n       lp.days_late * c.penalty_per_day AS expected_amount\nFROM late_penalties AS lp\nJOIN deliveries AS d ON d.delivery_id = lp.delivery_id\nJOIN purchase_orders AS po ON po.po_id = d.po_id\nJOIN contracts AS c ON c.contract_id = po.contract_id\nWHERE lp.amount <> lp.days_late * c.penalty_per_day\nORDER BY lp.penalty_id;',
      ordered: true,
      wrongSolutions: [
        'SELECT lp.penalty_id, lp.delivery_id, lp.days_late, lp.amount, lp.days_late * c.penalty_per_day AS expected_amount FROM late_penalties lp JOIN deliveries d ON d.delivery_id = lp.delivery_id JOIN purchase_orders po ON po.po_id = d.po_id JOIN contracts c ON c.supplier_id = po.supplier_id AND c.product_id = po.product_id WHERE lp.amount <> lp.days_late * c.penalty_per_day ORDER BY lp.penalty_id;',
        'SELECT lp.penalty_id, lp.delivery_id, lp.days_late, lp.amount, lp.days_late * c.penalty_per_day AS expected_amount FROM late_penalties lp JOIN deliveries d ON d.delivery_id = lp.delivery_id JOIN purchase_orders po ON po.po_id = d.po_id JOIN contracts c ON c.contract_id = po.contract_id WHERE lp.amount > lp.days_late * c.penalty_per_day ORDER BY lp.penalty_id;',
      ],
      solutionNote: 'Łączenie umowy po parze (dostawca, produkt) zamiast po `contract_id` trafia czasem w dwie umowy naraz (stara i nowa cena) — wiersze się mnożą. Znalezione kwoty to dokładnie połowa, dwukrotność albo dziesięciokrotność właściwej — typowe pomyłki przy ręcznym wpisywaniu (zero za dużo).',
    },
  ],
};
