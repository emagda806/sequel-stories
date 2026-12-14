import type { PathReview } from '../types';

/** Powtórki ścieżki 4: fiszki składniowe i pytania quizu wybrane do powtórek. */
export const review04: PathReview = {
  pathId: 4,
  quiz: ['q4.1.2', 'q4.1.3', 'q4.2.4', 'q4.2.2', 'q4.3.2', 'q4.3.5', 'q4.4.1', 'q4.4.3', 'q4.5.2', 'q4.5.5'],
  flashcards: [
    // 4.1 INNER JOIN
    {
      id: 'f4.1.1',
      lessonId: '4.1',
      front: 'Paragony (`receipt_id`, `issued_at`) z nazwą (`store_name`) i miastem sklepu.',
      answer: 'SELECT r.receipt_id, r.issued_at, s.name AS store_name, s.city\nFROM receipts AS r\nJOIN stores AS s ON s.store_id = r.store_id;',
      why: '`JOIN … ON` dokleja wiersz sklepu do każdego paragonu o tym samym `store_id`.',
      runnable: true,
    },
    {
      id: 'f4.1.2',
      lessonId: '4.1',
      front: 'Numer karty (`card_number`) i nazwisko jej właściciela (`last_name`).',
      answer: 'SELECT l.card_number, c.last_name\nFROM loyalty_cards AS l\nJOIN customers AS c ON c.customer_id = l.customer_id;',
      why: 'Klucz obcy `loyalty_cards.customer_id` wskazuje klienta.',
      runnable: true,
    },
    {
      id: 'f4.1.3',
      lessonId: '4.1',
      front: "Obrót {label} według nazwy poziomu karty (`loyalty_tiers.name` jako `tier`): paragon → karta → poziom.",
      answer: "SELECT t.name AS tier, SUM(r.total_amount) AS revenue\nFROM receipts AS r\nJOIN loyalty_cards AS l ON l.card_id = r.card_id\nJOIN loyalty_tiers AS t ON t.tier_id = l.tier_id\nWHERE r.issued_at >= '{d1}'\n  AND r.issued_at < '{d2}'\nGROUP BY t.name;",
      why: 'Każdy kolejny `JOIN` dokleja następną tabelę po jej kluczu.',
      runnable: true,
      variants: [
        { label: "2026 roku", d1: "2026-01-01", d2: "2027-01-01" },
        { label: "2025 roku", d1: "2025-01-01", d2: "2026-01-01" },
        { label: "z czerwca 2026", d1: "2026-06-01", d2: "2026-07-01" },
      ],
    },
    {
      id: 'f4.1.4',
      lessonId: '4.1',
      front: 'Paragony z nazwą sklepu, łącząc po wspólnej kolumnie `store_id` najkrótszym zapisem.',
      answer: 'SELECT receipt_id, store_id, name\nFROM receipts\nJOIN stores USING (store_id);',
      why: '`USING` działa, gdy kolumna klucza ma tę samą nazwę w obu tabelach; w wyniku jest raz.',
      runnable: true,
    },

    // 4.2 LEFT, RIGHT, FULL
    {
      id: 'f4.2.1',
      lessonId: '4.2',
      front: 'Wszystkie produkty z nazwą kategorii (`category`), także produkty bez kategorii.',
      answer: 'SELECT p.product_id, p.name, c.name AS category\nFROM products AS p\nLEFT JOIN categories AS c ON c.category_id = p.category_id;',
      why: '`LEFT JOIN` zostawia wszystkie wiersze lewej tabeli, brakujące dopasowania dostają NULL.',
      runnable: true,
    },
    {
      id: 'f4.2.2',
      lessonId: '4.2',
      front: "Każdy sklep z liczbą paragonów z {label} — sklep bez paragonów ma mieć 0.",
      answer: "SELECT s.store_id, COUNT(r.receipt_id) AS receipts\nFROM stores AS s\nLEFT JOIN receipts AS r\n  ON r.store_id = s.store_id\n AND r.issued_at >= '{d1}'\n AND r.issued_at < '{d2}'\nGROUP BY s.store_id;",
      why: 'Warunek na prawą tabelę w `ON` (nie w WHERE), a `COUNT(r.kolumna)` daje 0 tam, gdzie brak dopasowań.',
      runnable: true,
      variants: [
        { label: "I kwartału 2025", d1: "2025-01-01", d2: "2025-04-01" },
        { label: "lutego 2026", d1: "2026-02-01", d2: "2026-03-01" },
        { label: "sierpnia 2025", d1: "2025-08-01", d2: "2025-09-01" },
      ],
    },
    {
      id: 'f4.2.3',
      lessonId: '4.2',
      front: 'Wszyscy klienci i liczba ich kart (`cards`), z zerem dla klientów bez karty.',
      answer: 'SELECT c.customer_id, COUNT(l.card_id) AS cards\nFROM customers AS c\nLEFT JOIN loyalty_cards AS l ON l.customer_id = c.customer_id\nGROUP BY c.customer_id;',
      why: '`COUNT(*)` dałoby 1 dla klienta bez karty, bo wiersz z NULL-ami też jest wierszem.',
      runnable: true,
    },
    {
      id: 'f4.2.4',
      lessonId: '4.2',
      front: "Wszyscy klienci (`customer_id`) i **tylko** karty o statusie „{status}” (`card_id`); klient bez takiej karty zostaje z NULL-em.",
      answer: "SELECT c.customer_id, l.card_id\nFROM customers AS c\nLEFT JOIN loyalty_cards AS l\n  ON l.customer_id = c.customer_id\n AND l.status = '{status}';",
      why: 'Ten sam warunek w WHERE zamieniłby LEFT JOIN w INNER JOIN.',
      runnable: true,
      variants: [
        { status: "aktywna" },
        { status: "zablokowana" },
      ],
    },
    {
      id: 'f4.2.5',
      lessonId: '4.2',
      front: 'Braki po obu stronach: produkty bez kategorii i kategorie bez produktów, w jednym wyniku.',
      answer: 'SELECT p.product_id, c.category_id\nFROM products AS p\nFULL JOIN categories AS c ON c.category_id = p.category_id\nWHERE p.product_id IS NULL OR c.category_id IS NULL;',
      why: '`FULL JOIN` zostawia niedopasowane wiersze z obu tabel.',
      runnable: true,
    },

    // 4.3 CROSS JOIN i self join
    {
      id: 'f4.3.1',
      lessonId: '4.3',
      front: 'Każda kategoria (`category_id`, `name`) z nazwą kategorii nadrzędnej (`parent_name`, przez `parent_category_id`).',
      answer: 'SELECT c.category_id, c.name, parent.name AS parent_name\nFROM categories AS c\nLEFT JOIN categories AS parent ON parent.category_id = c.parent_category_id;',
      why: 'Self join: ta sama tabela pod dwoma aliasami; LEFT, bo kategorie główne nie mają rodzica.',
      runnable: true,
    },
    {
      id: 'f4.3.2',
      lessonId: '4.3',
      front: 'Siatka: każdy sklep × każdy miesiąc od stycznia do czerwca 2026.',
      answer: "SELECT s.store_id, m.month::date AS month\nFROM stores AS s\nCROSS JOIN generate_series(DATE '2026-01-01', DATE '2026-06-01', INTERVAL '1 month') AS m(month);",
      why: '`CROSS JOIN` daje wszystkie kombinacje, więc miesiące bez sprzedaży też mają wiersz.',
      runnable: true,
    },
    {
      id: 'f4.3.3',
      lessonId: '4.3',
      front: 'Pary klientów z tym samym e-mailem (po `LOWER(TRIM(email))`), każda para raz.',
      answer: 'SELECT a.customer_id AS id_a, b.customer_id AS id_b\nFROM customers AS a\nJOIN customers AS b\n  ON LOWER(TRIM(a.email)) = LOWER(TRIM(b.email))\n AND a.customer_id < b.customer_id;',
      why: '`<` zamiast `<>` odrzuca parę z samym sobą i drugą kolejność tej samej pary.',
      runnable: true,
    },
    {
      id: 'f4.3.4',
      lessonId: '4.3',
      front: 'Zamówienie (`purchase_orders`) z umową (`contracts`), która obowiązywała w dniu zamówienia (`ordered_at` między `valid_from` a `valid_to`).',
      answer: 'SELECT po.po_id, c.contract_id\nFROM purchase_orders AS po\nJOIN contracts AS c\n  ON c.supplier_id = po.supplier_id\n AND c.product_id  = po.product_id\n AND po.ordered_at BETWEEN c.valid_from AND c.valid_to;',
      why: 'Non-equi join: dopasowanie po kluczach i po przedziale dat.',
      runnable: true,
    },

    // 4.4 Anti join
    {
      id: 'f4.4.1',
      lessonId: '4.4',
      front: 'Produkty, których nikt nie kupił (brak w `receipt_items`) — przez LEFT JOIN.',
      answer: 'SELECT p.product_id, p.name\nFROM products AS p\nLEFT JOIN receipt_items AS ri ON ri.product_id = p.product_id\nWHERE ri.product_id IS NULL;',
      why: 'Po LEFT JOIN brak dopasowania to NULL w kolumnie z prawej tabeli.',
      runnable: true,
    },
    {
      id: 'f4.4.2',
      lessonId: '4.4',
      front: 'Produkty, których nikt nie kupił — przez NOT EXISTS.',
      answer: 'SELECT p.product_id, p.name\nFROM products AS p\nWHERE NOT EXISTS (\n  SELECT 1 FROM receipt_items AS ri\n  WHERE ri.product_id = p.product_id\n);',
      why: '`NOT EXISTS` jest odporny na NULL-e, w przeciwieństwie do `NOT IN`.',
      runnable: true,
    },
    {
      id: 'f4.4.3',
      lessonId: '4.4',
      front: "Karty (`card_id`), którymi od {d} nie zapłacono ani razu.",
      answer: "SELECT l.card_id\nFROM loyalty_cards AS l\nLEFT JOIN receipts AS r\n  ON r.card_id = l.card_id\n AND r.issued_at >= '{d}'\nWHERE r.receipt_id IS NULL;",
      why: "Warunek na datę w `ON`: w WHERE odrzuciłby karty, które płaciły tylko wcześniej.",
      runnable: true,
      variants: [
        { d: "2026-01-01" },
        { d: "2026-04-01" },
        { d: "2025-10-01" },
      ],
    },
    {
      id: 'f4.4.4',
      lessonId: '4.4',
      front: 'Klienci, którzy mają co najmniej jedną kartę — każdy klient raz, bez DISTINCT.',
      answer: 'SELECT c.customer_id\nFROM customers AS c\nWHERE EXISTS (\n  SELECT 1 FROM loyalty_cards AS l\n  WHERE l.customer_id = c.customer_id\n);',
      why: 'Semi join przez `EXISTS` nie powiela wierszy, nawet gdy klient ma kilka kart.',
      runnable: true,
    },

    // 4.5 Fan-out
    {
      id: 'f4.5.1',
      lessonId: '4.5',
      front: 'Dla każdego sklepu po złączeniu paragonów z liniami: liczba paragonów (`receipts`) i linii (`lines`).',
      answer: 'SELECT r.store_id,\n       COUNT(DISTINCT r.receipt_id) AS receipts,\n       COUNT(*)                     AS lines\nFROM receipts AS r\nJOIN receipt_items AS ri ON ri.receipt_id = r.receipt_id\nGROUP BY r.store_id;',
      why: 'Po złączeniu paragon powtarza się w każdej linii, więc paragony liczysz przez `COUNT(DISTINCT)`.',
      runnable: true,
    },
    {
      id: 'f4.5.2',
      lessonId: '4.5',
      front: 'Jak sprawdzić, czy złączenie paragonów z inną tabelą nie zrobiło fan-outu?',
      answer: 'SELECT COUNT(*), COUNT(DISTINCT r.receipt_id)\nFROM receipts AS r\nJOIN … ;',
      why: 'Jeśli `COUNT(*)` jest większe niż liczba różnych kluczy, wiersze się pomnożyły.',
    },
    {
      id: 'f4.5.3',
      lessonId: '4.5',
      front: 'Dlaczego `SUM(DISTINCT r.total_amount)` nie naprawia fan-outu? Zapisz, co zamiast tego.',
      answer: '-- sumuj kwoty paragonów bez złączenia z liniami:\nSELECT store_id, SUM(total_amount)\nFROM receipts\nGROUP BY store_id;',
      why: 'DISTINCT działa na wartościach: dwa różne paragony na tę samą kwotę zsumują się raz.',
    },
  ],
};
