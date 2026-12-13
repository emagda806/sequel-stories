import type { Lesson } from '../types';

export const lesson42: Lesson = {
  id: '4.2',
  title: 'LEFT, RIGHT i FULL JOIN',
  summary: 'Zachowanie wierszy bez pary, zera w raportach i pułapka warunku w WHERE.',
  sprite: 'crate',
  card: {
    intro:
      '**LEFT JOIN** zostawia **wszystkie** wiersze lewej tabeli (tej z FROM). Jeśli wiersz nie ma pary po prawej, i tak trafia do wyniku — a kolumny prawej tabeli dostają NULL. Dzięki temu w raporcie pojawią się sklepy bez sprzedaży, klienci bez kart, promocje bez zakupów.',
    blocks: [
      { kind: 'syntax', code: 'FROM a LEFT JOIN b ON …   -- wszystkie z a, pasujące z b\nFROM a RIGHT JOIN b ON …  -- wszystkie z b, pasujące z a\nFROM a FULL JOIN b ON …   -- wszystkie z obu stron' },
      {
        kind: 'example',
        title: 'Produkty z nazwą kategorii — także bez kategorii',
        sql: 'SELECT p.product_id, p.name, c.name AS category\nFROM products AS p\nLEFT JOIN categories AS c ON c.category_id = p.category_id\nWHERE p.category_id IS NULL OR p.product_id <= 5;',
      },
      {
        kind: 'example',
        title: 'Zera w raporcie: sklepy w I kwartale 2025',
        sql: "SELECT s.store_id, s.name, COUNT(r.receipt_id) AS receipts\nFROM stores AS s\nLEFT JOIN receipts AS r\n  ON r.store_id = s.store_id\n AND r.issued_at < '2025-04-01'\nGROUP BY s.store_id, s.name\nORDER BY s.store_id;",
        note: 'Sklep 8 otwarto we wrześniu 2025 — ma 0. Warunek na datę stoi w **ON**, a liczymy `COUNT(r.receipt_id)`, nie `COUNT(*)`.',
      },
      {
        kind: 'example',
        title: 'FULL JOIN: braki po obu stronach',
        sql: 'SELECT p.product_id, p.name, c.category_id, c.name AS category\nFROM products AS p\nFULL JOIN categories AS c ON c.category_id = p.category_id\nWHERE p.product_id IS NULL OR c.category_id IS NULL;',
        note: 'Produkty bez kategorii **i** kategorie bez produktów (to kategorie nadrzędne, np. „Nabiał”) w jednym wyniku.',
      },
      {
        kind: 'why',
        title: 'ON kontra WHERE przy LEFT JOIN',
        text: 'Warunek w **ON** decyduje, które wiersze prawej tabeli się dopasują — lewa tabela zostaje cała. Warunek w **WHERE** działa po złączeniu, na gotowych wierszach. `WHERE r.issued_at < …` wyrzuci wiersz sklepu 8, bo jego `issued_at` to NULL, a `NULL < data` nie jest prawdą. LEFT JOIN po cichu zamienia się wtedy w INNER JOIN.',
      },
      {
        kind: 'pitfall',
        text: '`COUNT(*)` po LEFT JOIN liczy też wiersz z NULL-ami — sklep bez paragonów dostanie **1**, nie 0. Licz kolumnę z prawej tabeli, najlepiej jej klucz: `COUNT(r.receipt_id)`.',
      },
      {
        kind: 'pitfall',
        text: '`SUM` z prawej tabeli dla wiersza bez pary to NULL, nie 0. W raporcie zamień: `COALESCE(SUM(ri.discount_amount), 0)`.',
      },
      {
        kind: 'text',
        text: '`a RIGHT JOIN b` = `b LEFT JOIN a`. W praktyce prawie zawsze pisze się LEFT JOIN, ustawiając „główną” tabelę w FROM — tak łatwiej czytać.',
      },
    ],
  },
  quiz: [
    {
      id: 'q4.2.1',
      kind: 'choice',
      prompt: '`stores` ma 8 wierszy. Sklep 8 nie ma paragonów z 2025-03. Ile wierszy da `stores s LEFT JOIN receipts r ON r.store_id = s.store_id AND r.issued_at < \'2025-04-01\'` dla sklepu 8?',
      options: [
        { text: 'Jeden — z NULL-ami w kolumnach paragonu.', correct: true, why: 'LEFT JOIN zachowuje wiersz lewej tabeli, nawet gdy nie ma pary.' },
        { text: 'Zero.', why: 'Zero dałby INNER JOIN.' },
        { text: 'Tyle, ile sklep 8 ma paragonów w ogóle.', why: 'Warunek na datę jest w ON — późniejsze paragony nie pasują.' },
      ],
      explanation: 'Wiersz lewej tabeli bez pary = jeden wiersz z NULL-ami po prawej.',
    },
    {
      id: 'q4.2.2',
      kind: 'bug',
      prompt: 'Raport „paragony każdego sklepu w I kwartale 2025” nie pokazuje sklepu 8. Który fragment jest winny?',
      fragments: ['SELECT s.store_id, COUNT(r.receipt_id)', '\nFROM stores s', '\nLEFT JOIN receipts r ON r.store_id = s.store_id', "\nWHERE r.issued_at < '2025-04-01'", '\nGROUP BY s.store_id;'],
      bugIndex: 3,
      fixedSql: "SELECT s.store_id, COUNT(r.receipt_id)\nFROM stores s\nLEFT JOIN receipts r ON r.store_id = s.store_id AND r.issued_at < '2025-04-01'\nGROUP BY s.store_id;",
      explanation: 'Dla sklepu 8 `r.issued_at` jest NULL, a `NULL < data` nie jest prawdą — WHERE go wyrzuca. Warunek na prawą tabelę przenieś do ON.',
    },
    {
      id: 'q4.2.3',
      kind: 'choice',
      prompt: 'Po `stores LEFT JOIN receipts` z grupowaniem po sklepie: co da `COUNT(*)` dla sklepu bez paragonów?',
      options: [
        { text: '1', correct: true, why: 'COUNT(*) liczy wiersze, a sklep bez pary ma jeden wiersz (z NULL-ami).' },
        { text: '0', why: '0 da `COUNT(r.receipt_id)` — NULL się nie liczy.' },
        { text: 'NULL', why: 'COUNT nigdy nie zwraca NULL.' },
      ],
      explanation: 'Po LEFT JOIN zawsze licz kolumnę z prawej tabeli.',
    },
    {
      id: 'q4.2.4',
      kind: 'gap',
      prompt: 'Uzupełnij: wszyscy klienci i liczba ich kart (0, gdy brak).',
      template: 'SELECT c.customer_id, {{0}} AS cards\nFROM customers c\n{{1}} loyalty_cards l ON l.customer_id = c.customer_id\nGROUP BY c.customer_id;',
      gaps: [
        { options: ['COUNT(l.card_id)', 'COUNT(*)', 'SUM(l.card_id)'], answer: 'COUNT(l.card_id)', why: { 'COUNT(*)': 'Klient bez karty dostałby 1.', 'SUM(l.card_id)': 'Suma numerów kart nie ma sensu, a dla braku kart dałaby NULL.' } },
        { options: ['LEFT JOIN', 'JOIN', 'RIGHT JOIN'], answer: 'LEFT JOIN', why: { JOIN: 'INNER JOIN wyrzuci klientów bez kart — nie zobaczysz zer.', 'RIGHT JOIN': 'Zachowałby wszystkie karty, a nie wszystkich klientów.' } },
      ],
      explanation: 'Tabela, z której chcesz „wszystkie”, stoi w FROM; reszta przez LEFT JOIN; liczysz kolumnę z dołączonej tabeli.',
    },
    {
      id: 'q4.2.5',
      kind: 'choice',
      prompt: 'Które zapytanie jest równoważne `FROM stores s LEFT JOIN receipts r ON r.store_id = s.store_id`?',
      options: [
        { text: '`FROM receipts r RIGHT JOIN stores s ON r.store_id = s.store_id`', correct: true, why: 'RIGHT JOIN zachowuje prawą tabelę — tu `stores`.' },
        { text: '`FROM receipts r LEFT JOIN stores s ON r.store_id = s.store_id`', why: 'To zachowa wszystkie paragony, a sklepy bez paragonów znikną.' },
        { text: '`FROM stores s FULL JOIN receipts r ON r.store_id = s.store_id`', why: 'FULL zachowa też paragony bez sklepu — tu takich nie ma, ale ogólnie to inne zapytanie.' },
      ],
      explanation: '`a LEFT JOIN b` ≡ `b RIGHT JOIN a`.',
    },
    {
      id: 'q4.2.6',
      kind: 'choice',
      prompt: 'Co zwróci `FULL JOIN` produktów z kategoriami?',
      options: [
        { text: 'Pary produkt–kategoria oraz produkty bez kategorii i kategorie bez produktów (z NULL-ami po drugiej stronie).', correct: true, why: 'FULL = LEFT + RIGHT: zachowuje wiersze bez pary z obu stron.' },
        { text: 'Tylko produkty bez kategorii.', why: 'To fragment wyniku — wyfiltrujesz go `WHERE c.category_id IS NULL`.' },
        { text: 'Iloczyn kartezjański.', why: 'Iloczyn daje CROSS JOIN; FULL JOIN ma warunek ON.' },
      ],
      explanation: 'FULL JOIN przydaje się przy porównywaniu dwóch źródeł: co jest tylko tu, co tylko tam, co w obu.',
    },
    {
      id: 'q4.2.7',
      kind: 'choice',
      prompt: 'Promocja 3 nie ma żadnych linii paragonów. Co zwróci dla niej `SUM(ri.discount_amount)` po `promotions LEFT JOIN receipt_items`?',
      options: [
        { text: 'NULL', correct: true, why: 'Jedyny wiersz ma `ri.discount_amount = NULL`, a SUM z samych NULL-i to NULL.' },
        { text: '0', why: 'Zero dostaniesz dopiero z `COALESCE(SUM(…), 0)`.' },
        { text: 'Promocja zniknie z wyniku', why: 'LEFT JOIN ją zachowa.' },
      ],
      explanation: 'COUNT daje 0, ale SUM/AVG/MAX dają NULL — przy raportach z LEFT JOIN zwykle dopisuje się COALESCE.',
    },
    {
      id: 'q4.2.8',
      kind: 'choice',
      prompt: 'Chcesz wszystkich klientów i **tylko aktywne** karty (klient bez aktywnej karty ma zostać z NULL-ami). Gdzie wpisać `l.status = \'aktywna\'`?',
      options: [
        { text: "W ON: `LEFT JOIN loyalty_cards l ON l.customer_id = c.customer_id AND l.status = 'aktywna'`", correct: true, why: 'Filtrujesz prawą tabelę przed dopasowaniem; klienci zostają wszyscy.' },
        { text: "W WHERE: `WHERE l.status = 'aktywna'`", why: 'Wyrzuci klientów bez kart i z samymi zablokowanymi kartami — LEFT JOIN zamieni się w INNER.' },
        { text: 'Obojętnie.', why: 'Przy INNER JOIN obojętnie, przy LEFT JOIN — nie.' },
      ],
      explanation: 'Reguła: warunek na **prawą** tabelę LEFT JOIN-a → ON. Warunek na **lewą** tabelę → WHERE.',
    },
  ],
  problems: [
    {
      id: 'p4.2.1',
      title: 'Katalog z kategoriami',
      difficulty: 1,
      story: 'Dział cen eksportuje katalog do arkusza. Każdy produkt ma się w nim znaleźć — także te, którym ktoś zapomniał przypisać kategorię.',
      task: 'Zwróć **product_id**, **name** i `category` — nazwę kategorii (NULL, gdy produkt jej nie ma) — dla **wszystkich** produktów.',
      hints: ['INNER JOIN zgubi 5 produktów bez kategorii.', '`FROM products p LEFT JOIN categories c ON c.category_id = p.category_id`'],
      solution: 'SELECT p.product_id, p.name, c.name AS category\nFROM products AS p\nLEFT JOIN categories AS c ON c.category_id = p.category_id;',
      ordered: false,
      wrongSolutions: ['SELECT p.product_id, p.name, c.name FROM products p JOIN categories c ON c.category_id = p.category_id;'],
    },
    {
      id: 'p4.2.2',
      title: 'Start programu',
      difficulty: 2,
      story: 'Raport z pierwszego kwartału programu (styczeń–marzec 2025) ma pokazać **każdy** sklep sieci — także te, które jeszcze nie działały. Tam ma stać 0.',
      task: 'Zwróć **store_id**, **name** sklepu i `receipts` — liczbę paragonów sklepu z **I kwartału 2025** (`issued_at`), a 0, gdy nie było. Tabele: `stores`, `receipts`.',
      hints: ['`stores` w FROM, `receipts` przez LEFT JOIN.', "Warunek na datę w ON, nie w WHERE: `ON r.store_id = s.store_id AND r.issued_at < '2025-04-01'`.", '`COUNT(r.receipt_id)`, nie `COUNT(*)`.'],
      solution: "SELECT s.store_id, s.name, COUNT(r.receipt_id) AS receipts\nFROM stores AS s\nLEFT JOIN receipts AS r\n  ON r.store_id = s.store_id\n AND r.issued_at >= '2025-01-01'\n AND r.issued_at < '2025-04-01'\nGROUP BY s.store_id, s.name;",
      ordered: false,
      solutionNote: 'Sklep w Rzeszowie otwarto 1 września 2025 — w I kwartale 2025 ma 0 paragonów.',
      wrongSolutions: [
        "SELECT s.store_id, s.name, COUNT(r.receipt_id) FROM stores s LEFT JOIN receipts r ON r.store_id = s.store_id WHERE r.issued_at < '2025-04-01' GROUP BY s.store_id, s.name;",
        "SELECT s.store_id, s.name, COUNT(*) FROM stores s LEFT JOIN receipts r ON r.store_id = s.store_id AND r.issued_at < '2025-04-01' GROUP BY s.store_id, s.name;",
        "SELECT s.store_id, s.name, COUNT(r.receipt_id) FROM stores s JOIN receipts r ON r.store_id = s.store_id AND r.issued_at < '2025-04-01' GROUP BY s.store_id, s.name;",
      ],
    },
    {
      id: 'p4.2.3',
      title: 'Lublinianie i ich karty',
      difficulty: 2,
      story: 'Przed otwarciem punktu obsługi w Lublinie zespół CRM chce wiedzieć, którzy lubelscy klienci nie mają jeszcze karty.',
      task: "Dla klientów z miastem (`city`) `Lublin` zwróć **customer_id**, **last_name** i `cards` — liczbę ich kart lojalnościowych (0, gdy nie mają żadnej).",
      hints: ['`customers` w FROM, `loyalty_cards` przez LEFT JOIN.', 'Warunek na miasto dotyczy lewej tabeli — może stać w WHERE.', '`COUNT(l.card_id)`'],
      solution: "SELECT c.customer_id, c.last_name, COUNT(l.card_id) AS cards\nFROM customers AS c\nLEFT JOIN loyalty_cards AS l ON l.customer_id = c.customer_id\nWHERE c.city = 'Lublin'\nGROUP BY c.customer_id, c.last_name;",
      ordered: false,
      wrongSolutions: [
        "SELECT c.customer_id, c.last_name, COUNT(l.card_id) FROM customers c JOIN loyalty_cards l ON l.customer_id = c.customer_id WHERE c.city = 'Lublin' GROUP BY c.customer_id, c.last_name;",
        "SELECT c.customer_id, c.last_name, COUNT(*) FROM customers c LEFT JOIN loyalty_cards l ON l.customer_id = c.customer_id WHERE c.city = 'Lublin' GROUP BY c.customer_id, c.last_name;",
      ],
    },
    {
      id: 'p4.2.4',
      title: 'Promocje, które nie zadziałały',
      difficulty: 3,
      story: 'Marketing rozlicza promocje. Chce przy każdej — także tej, z której nikt nie skorzystał — liczbę linii paragonów objętych promocją i łączną kwotę rabatów. Puste promocje mają mieć zera, nie puste pola.',
      task: 'Dla **każdej** promocji zwróć **promotion_id**, **name**, `lines` — liczbę linii paragonów z tą promocją (`receipt_items.promotion_id`) i `discount_total` — sumę `discount_amount` (0, gdy brak).',
      hints: [
        '`promotions` w FROM, `receipt_items` przez LEFT JOIN.',
        'Łącz po `ri.promotion_id = pr.promotion_id`. Łączenie po `product_id` doklei też zakupy tego produktu z innej promocji.',
        '`COUNT(ri.receipt_id)` i `COALESCE(SUM(ri.discount_amount), 0)`.',
      ],
      solution: 'SELECT pr.promotion_id, pr.name,\n       COUNT(ri.receipt_id) AS lines,\n       COALESCE(SUM(ri.discount_amount), 0) AS discount_total\nFROM promotions AS pr\nLEFT JOIN receipt_items AS ri ON ri.promotion_id = pr.promotion_id\nGROUP BY pr.promotion_id, pr.name;',
      ordered: false,
      wrongSolutions: [
        'SELECT pr.promotion_id, pr.name, COUNT(ri.receipt_id), SUM(ri.discount_amount) FROM promotions pr LEFT JOIN receipt_items ri ON ri.promotion_id = pr.promotion_id GROUP BY pr.promotion_id, pr.name;',
        'SELECT pr.promotion_id, pr.name, COUNT(ri.receipt_id), COALESCE(SUM(ri.discount_amount), 0) FROM promotions pr JOIN receipt_items ri ON ri.promotion_id = pr.promotion_id GROUP BY pr.promotion_id, pr.name;',
        'SELECT pr.promotion_id, pr.name, COUNT(ri.receipt_id), COALESCE(SUM(ri.discount_amount), 0) FROM promotions pr LEFT JOIN receipt_items ri ON ri.product_id = pr.product_id AND ri.promotion_id IS NOT NULL GROUP BY pr.promotion_id, pr.name;',
      ],
    },
  ],
};
