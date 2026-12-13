import type { Lesson } from '../types';

export const lesson44: Lesson = {
  id: '4.4',
  title: 'Anti join',
  summary: 'Czego brakuje: produkty bez sprzedaży, klienci bez kart, zamówienia bez dostawy.',
  sprite: 'magnifier',
  card: {
    intro:
      '**Anti join** odpowiada na pytanie „które wiersze A **nie mają** pary w B?”. To jedno z najczęstszych zadań na rozmowach: klienci bez zakupów, produkty, których nikt nie kupił, zamówienia bez dostawy. Najprostszy zapis: LEFT JOIN, a potem zostaw tylko wiersze, w których po prawej stronie nic się nie dopasowało.',
    blocks: [
      { kind: 'syntax', code: 'SELECT a.*\nFROM a\nLEFT JOIN b ON b.klucz = a.klucz\nWHERE b.klucz IS NULL;   -- kolumna z ON albo klucz główny b' },
      {
        kind: 'example',
        title: 'Produkty, których nikt nie kupił',
        sql: 'SELECT p.product_id, p.name\nFROM products AS p\nLEFT JOIN receipt_items AS ri ON ri.product_id = p.product_id\nWHERE ri.product_id IS NULL;',
      },
      {
        kind: 'example',
        title: 'To samo przez NOT EXISTS',
        sql: 'SELECT p.product_id, p.name\nFROM products AS p\nWHERE NOT EXISTS (\n  SELECT 1 FROM receipt_items AS ri WHERE ri.product_id = p.product_id\n);',
        note: 'NOT EXISTS czyta się wprost: „nie istnieje linia paragonu z tym produktem”. Podzapytania poznasz w ścieżce 5 — tu wystarczy wiedzieć, że to równoważny i bezpieczny zapis.',
      },
      {
        kind: 'why',
        title: 'Którą kolumnę sprawdzać na NULL',
        text: 'Po LEFT JOIN wiersz bez pary ma NULL we **wszystkich** kolumnach prawej tabeli. Ale wiersz z parą też może mieć NULL w kolumnie, która bywa pusta (np. `deliveries.delivered_at` dla dostawy w drodze). Sprawdzaj więc kolumnę, która **nigdy** nie jest NULL w prawdziwym wierszu: klucz główny albo kolumnę z warunku ON.',
      },
      {
        kind: 'pitfall',
        text: '`NOT IN (SELECT card_id FROM receipts)` zwraca **zero wierszy**, jeśli w podzapytaniu jest choć jeden NULL — a `receipts.card_id` ma ich tysiące (zakupy bez karty). `x NOT IN (1, 2, NULL)` daje NULL, nie TRUE. Do anti join używaj LEFT JOIN … IS NULL albo NOT EXISTS.',
      },
      {
        kind: 'pitfall',
        text: 'Warunek na prawą tabelę znowu należy do **ON**. „Karty bez zakupów w 2026”: `LEFT JOIN receipts r ON r.card_id = l.card_id AND r.issued_at >= \'2026-01-01\' WHERE r.receipt_id IS NULL`. Ten sam warunek w WHERE wyzerowałby wynik.',
      },
    ],
  },
  quiz: [
    {
      id: 'q4.4.1',
      kind: 'gap',
      prompt: 'Uzupełnij: klienci bez żadnej karty lojalnościowej.',
      template: 'SELECT c.customer_id\nFROM customers c\n{{0}} loyalty_cards l ON l.customer_id = c.customer_id\nWHERE {{1}} IS NULL;',
      gaps: [
        { options: ['LEFT JOIN', 'JOIN', 'CROSS JOIN'], answer: 'LEFT JOIN', why: { JOIN: 'INNER JOIN zostawi tylko klientów z kartą — brakujących już nie znajdziesz.', 'CROSS JOIN': 'CROSS JOIN nie ma ON i łączy każdego z każdym.' } },
        { options: ['l.card_id', 'l.blocked_at', 'c.customer_id'], answer: 'l.card_id', why: { 'l.blocked_at': '`blocked_at` jest NULL także dla każdej aktywnej karty — dostaniesz klientów z kartami.', 'c.customer_id': 'Klucz klienta nigdy nie jest NULL — wynik będzie pusty.' } },
      ],
      explanation: 'Sprawdzaj klucz główny dołączonej tabeli — jest NULL tylko wtedy, gdy pary nie było.',
    },
    {
      id: 'q4.4.2',
      kind: 'choice',
      prompt: 'Co zwróci `SELECT card_id FROM loyalty_cards WHERE card_id NOT IN (SELECT card_id FROM receipts);`, jeśli część paragonów ma `card_id = NULL`?',
      options: [
        { text: 'Zero wierszy.', correct: true, why: 'Dla karty spoza listy porównanie z NULL daje NULL, a nie TRUE — warunek nigdy nie jest spełniony.' },
        { text: 'Karty, których nie użyto na żadnym paragonie.', why: 'Tak byłoby bez NULL-i w podzapytaniu albo z NOT EXISTS.' },
        { text: 'Błąd składni.', why: 'Składnia jest poprawna — to cichy błąd logiczny.' },
      ],
      explanation: 'Klasyczne pytanie z rozmów. Bezpieczne zapisy: `NOT EXISTS` albo `LEFT JOIN … WHERE … IS NULL`. Ewentualnie `NOT IN (SELECT card_id FROM receipts WHERE card_id IS NOT NULL)`.',
    },
    {
      id: 'q4.4.3',
      kind: 'bug',
      prompt: 'Szukamy zrealizowanych zamówień bez żadnej dostawy, ale wynik zawiera też zamówienie, które ma dostawę w drodze. Który fragment jest winny?',
      fragments: ['SELECT po.po_id', '\nFROM purchase_orders po', '\nLEFT JOIN deliveries d ON d.po_id = po.po_id', "\nWHERE po.status = 'zrealizowane'", '\n  AND d.delivered_at IS NULL;'],
      bugIndex: 4,
      fixedSql: "SELECT po.po_id\nFROM purchase_orders po\nLEFT JOIN deliveries d ON d.po_id = po.po_id\nWHERE po.status = 'zrealizowane'\n  AND d.delivery_id IS NULL;",
      explanation: '`delivered_at` bywa NULL w prawdziwej dostawie (w drodze). Sprawdzaj klucz `d.delivery_id` albo kolumnę z ON `d.po_id`.',
    },
    {
      id: 'q4.4.4',
      kind: 'choice',
      prompt: 'Karty, którymi **w 2026** nie zapłacono ani razu. Gdzie warunek na datę?',
      sql: "SELECT l.card_id\nFROM loyalty_cards l\nLEFT JOIN receipts r ON r.card_id = l.card_id /* A */\nWHERE r.receipt_id IS NULL /* B */;",
      options: [
        { text: "W miejscu A: `AND r.issued_at >= '2026-01-01'` w ON.", correct: true, why: 'Dopasowujemy tylko tegoroczne paragony; karta bez nich zostaje z NULL-ami.' },
        { text: 'W miejscu B, w WHERE.', why: 'Wiersze bez pary mają `issued_at = NULL` — warunek na datę je wyrzuci i wynik będzie pusty.' },
        { text: 'Obojętnie.', why: 'Przy LEFT JOIN miejsce warunku zmienia wynik.' },
      ],
      explanation: 'Anti join z ograniczeniem czasu: warunek czasu w ON, test na NULL w WHERE.',
    },
    {
      id: 'q4.4.5',
      kind: 'choice',
      multiple: true,
      prompt: 'Które zapytania poprawnie znajdą produkty, których nikt nie kupił? Zaznacz wszystkie.',
      options: [
        { text: '`… LEFT JOIN receipt_items ri ON ri.product_id = p.product_id WHERE ri.product_id IS NULL`', correct: true, why: 'Klasyczny anti join.' },
        { text: '`… WHERE NOT EXISTS (SELECT 1 FROM receipt_items ri WHERE ri.product_id = p.product_id)`', correct: true, why: 'Równoważny, często najczytelniejszy zapis.' },
        { text: '`… WHERE p.product_id NOT IN (SELECT product_id FROM receipt_items)`', correct: true, why: 'Tu zadziała, bo `receipt_items.product_id` jest NOT NULL. Ale nawyk NOT IN jest ryzykowny.' },
        { text: '`… JOIN receipt_items ri ON ri.product_id <> p.product_id`', why: 'To łączy każdy produkt z liniami **innych** produktów — miliony wierszy, nie braki.' },
      ],
      explanation: 'NOT IN jest bezpieczny tylko wtedy, gdy kolumna w podzapytaniu nie może zawierać NULL.',
    },
    {
      id: 'q4.4.6',
      kind: 'choice',
      prompt: 'Odwrotność anti join to **semi join**: „wiersze A, które **mają** parę w B” — bez powielania. Który zapis daje każdego klienta z kartą **dokładnie raz**?',
      options: [
        { text: '`SELECT c.* FROM customers c WHERE EXISTS (SELECT 1 FROM loyalty_cards l WHERE l.customer_id = c.customer_id)`', correct: true, why: 'EXISTS sprawdza tylko istnienie — klient z dwiema kartami pojawi się raz.' },
        { text: '`SELECT c.* FROM customers c JOIN loyalty_cards l ON l.customer_id = c.customer_id`', why: 'Klient z dwiema kartami pojawi się dwa razy.' },
        { text: '`SELECT c.* FROM customers c LEFT JOIN loyalty_cards l ON l.customer_id = c.customer_id`', why: 'Zwróci też klientów bez kart.' },
      ],
      explanation: 'JOIN mnoży wiersze, gdy po prawej jest kilka dopasowań (lekcja 4.5). EXISTS nie mnoży.',
    },
    {
      id: 'q4.4.7',
      kind: 'choice',
      prompt: 'Ile wierszy da anti join `stores s LEFT JOIN receipts r ON … WHERE r.receipt_id IS NULL`, jeśli każdy sklep ma paragony?',
      options: [
        { text: '0', correct: true, why: 'Każdy sklep ma parę, więc żaden wiersz nie ma NULL w `r.receipt_id`.' },
        { text: '8', why: 'Wszystkie sklepy dałby LEFT JOIN bez warunku IS NULL… i to z powielonymi wierszami.' },
        { text: '1', why: 'Anti join nie dodaje sztucznych wierszy.' },
      ],
      explanation: 'Pusty wynik anti join to dobra wiadomość: „niczego nie brakuje”.',
    },
    {
      id: 'q4.4.8',
      kind: 'choice',
      prompt: 'W BigQuery i Postgresie: który zapis anti join jest **najbezpieczniejszy** niezależnie od NULL-i w danych?',
      options: [
        { text: '`NOT EXISTS (…)`', correct: true, why: 'Nie ma pułapki z NULL i zwykle ma dobry plan wykonania.' },
        { text: '`NOT IN (…)`', why: 'Jeden NULL w podzapytaniu i wynik jest pusty.' },
        { text: '`<> ANY (…)`', why: 'To znaczy „różny od któregokolwiek” — prawie zawsze prawda.' },
      ],
      explanation: 'Na rozmowie warto powiedzieć wprost, dlaczego wybierasz NOT EXISTS zamiast NOT IN.',
    },
  ],
  problems: [
    {
      id: 'p4.4.1',
      title: 'Półkowniki',
      difficulty: 1,
      story: 'Kierownik sklepu podejrzewa, że niektóre produkty tylko zajmują miejsce na półce — nikt ich nigdy nie kupił.',
      task: 'Zwróć **product_id** i **name** produktów, które **nie wystąpiły** na żadnej linii paragonu. Tabele: `products`, `receipt_items`.',
      hints: ['`LEFT JOIN receipt_items ri ON ri.product_id = p.product_id`', 'Zostaw wiersze bez pary: `WHERE ri.product_id IS NULL` (nie kolumnę, która bywa pusta, np. `promotion_id`).'],
      solution: 'SELECT p.product_id, p.name\nFROM products AS p\nLEFT JOIN receipt_items AS ri ON ri.product_id = p.product_id\nWHERE ri.product_id IS NULL;',
      ordered: false,
      wrongSolutions: [
        'SELECT DISTINCT p.product_id, p.name FROM products p LEFT JOIN receipt_items ri ON ri.product_id = p.product_id WHERE ri.promotion_id IS NULL;',
        'SELECT p.product_id, p.name FROM products p WHERE NOT p.is_active;',
      ],
    },
    {
      id: 'p4.4.2',
      title: 'Bez karty',
      difficulty: 2,
      story: 'Akcja „Załóż kartę, dostaniesz 100 punktów” — trzeba wysłać ją klientom, którzy są w bazie, ale karty jeszcze nie mają.',
      task: 'Zwróć **customer_id**, **first_name**, **last_name** i **email** klientów, którzy **nie mają żadnej** karty lojalnościowej. Tabele: `customers`, `loyalty_cards`.',
      hints: ['Anti join: `LEFT JOIN loyalty_cards l ON l.customer_id = c.customer_id WHERE l.card_id IS NULL`.', 'Nie sprawdzaj `blocked_at` — jest NULL także w każdej aktywnej karcie.'],
      solution: 'SELECT c.customer_id, c.first_name, c.last_name, c.email\nFROM customers AS c\nLEFT JOIN loyalty_cards AS l ON l.customer_id = c.customer_id\nWHERE l.card_id IS NULL;',
      ordered: false,
      wrongSolutions: [
        'SELECT DISTINCT c.customer_id, c.first_name, c.last_name, c.email FROM customers c LEFT JOIN loyalty_cards l ON l.customer_id = c.customer_id WHERE l.blocked_at IS NULL;',
        'SELECT c.customer_id, c.first_name, c.last_name, c.email FROM customers c JOIN loyalty_cards l ON l.customer_id = c.customer_id WHERE l.card_id IS NULL;',
      ],
    },
    {
      id: 'p4.4.3',
      title: 'Uśpione karty',
      difficulty: 2,
      story: 'Część wydanych kart nigdy nie pojawiła się przy kasie. Program lojalnościowy chce przypomnieć o nich klientom.',
      task: 'Zwróć **card_id**, **card_number** i **issued_at** kart, których **nie użyto na żadnym paragonie**. Tabele: `loyalty_cards`, `receipts`.',
      hints: ['`LEFT JOIN receipts r ON r.card_id = l.card_id WHERE r.receipt_id IS NULL`', 'Uwaga na `NOT IN (SELECT card_id FROM receipts)` — `receipts.card_id` zawiera NULL-e i wynik będzie pusty.'],
      solution: 'SELECT l.card_id, l.card_number, l.issued_at\nFROM loyalty_cards AS l\nLEFT JOIN receipts AS r ON r.card_id = l.card_id\nWHERE r.receipt_id IS NULL;',
      ordered: false,
      wrongSolutions: [
        'SELECT card_id, card_number, issued_at FROM loyalty_cards WHERE card_id NOT IN (SELECT card_id FROM receipts);',
        "SELECT l.card_id, l.card_number, l.issued_at FROM loyalty_cards l WHERE l.status = 'zablokowana';",
      ],
    },
    {
      id: 'p4.4.4',
      title: 'Zrealizowane, ale czy na pewno?',
      difficulty: 3,
      story: 'Audyt zakupów: w systemie są zamówienia oznaczone jako `zrealizowane`, do których nie zarejestrowano żadnej dostawy. Uwaga — zamówienie z dostawą „w drodze” (bez daty dostarczenia) dostawę **ma**, więc nie należy do listy.',
      task: "Zwróć **po_id**, **supplier_id** i **ordered_at** zamówień o statusie (`status`) `zrealizowane`, które **nie mają żadnego** wiersza w `deliveries`. Tabele: `purchase_orders`, `deliveries`.",
      hints: [
        'Anti join z `deliveries` po `po_id`.',
        'Sprawdzaj `d.delivery_id IS NULL` (albo `d.po_id`). `d.delivered_at IS NULL` złapie też dostawy w drodze.',
      ],
      solution: "SELECT po.po_id, po.supplier_id, po.ordered_at\nFROM purchase_orders AS po\nLEFT JOIN deliveries AS d ON d.po_id = po.po_id\nWHERE po.status = 'zrealizowane'\n  AND d.delivery_id IS NULL;",
      ordered: false,
      solutionNote: 'To jeden z zaplanowanych „brudnych” przypadków w danych: 14 zamówień zrealizowanych bez dostawy. W ścieżce 8 zbierzemy wszystkie takie niespójności w jeden raport jakości.',
      wrongSolutions: [
        "SELECT po.po_id, po.supplier_id, po.ordered_at FROM purchase_orders po LEFT JOIN deliveries d ON d.po_id = po.po_id WHERE po.status = 'zrealizowane' AND d.delivered_at IS NULL;",
        "SELECT po.po_id, po.supplier_id, po.ordered_at FROM purchase_orders po LEFT JOIN deliveries d ON d.po_id = po.po_id AND po.status = 'zrealizowane' WHERE d.delivery_id IS NULL;",
      ],
    },
  ],
};
