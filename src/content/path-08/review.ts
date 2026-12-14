import type { PathReview } from '../types';

/** Powtórki ścieżki 8: fiszki składniowe i pytania quizu wybrane do powtórek. */
export const review08: PathReview = {
  pathId: 8,
  quiz: ['q8.1.4', 'q8.1.7', 'q8.2.1', 'q8.2.3', 'q8.3.1', 'q8.3.2', 'q8.4.1', 'q8.4.3'],
  flashcards: [
    // 8.1 Wyrażenia regularne
    {
      id: 'f8.1.1',
      lessonId: '8.1',
      front: 'Produkty, w których nazwie **nie ma** żadnej cyfry.',
      answer: "SELECT product_id, name\nFROM products\nWHERE name !~ '[0-9]';",
      why: '`!~` = nie pasuje do wzorca; `[0-9]` = jedna cyfra.',
      runnable: true,
    },
    {
      id: 'f8.1.2',
      lessonId: '8.1',
      front: 'Gramatura z nazwy jako liczba (`grams`), np. `Kefir 400 g` → 400 — tylko produkty, które mają w nazwie liczbę z „ g”.',
      answer: "SELECT name, SUBSTRING(name FROM '([0-9]+) g')::int AS grams\nFROM products\nWHERE name ~ '[0-9]+ g';",
      why: 'Nawiasy we wzorcu wskazują fragment, który zwraca SUBSTRING.',
      runnable: true,
    },
    {
      id: 'f8.1.3',
      lessonId: '8.1',
      front: 'Telefon (`phone`) bez `+48` i bez spacji, same cyfry (`phone_9`) — tylko klienci z telefonem.',
      answer: "SELECT phone, REGEXP_REPLACE(phone, '^\\+48|[^0-9]', '', 'g') AS phone_9\nFROM customers\nWHERE phone IS NOT NULL;",
      why: "`^\\+48` = kierunkowy na początku, `[^0-9]` = wszystko poza cyfrą, `'g'` = wszystkie wystąpienia.",
      runnable: true,
    },
    {
      id: 'f8.1.4',
      lessonId: '8.1',
      front: 'Warunek: cały tekst `tax_id` to dokładnie 10 cyfr.',
      answer: "tax_id ~ '^[0-9]{10}$'",
      why: '`^` i `$` przypinają wzorzec do początku i końca tekstu.',
    },
    // 8.2 Duplikaty
    {
      id: 'f8.2.1',
      lessonId: '8.2',
      front: 'Kody kuponów, które występują więcej niż raz.',
      answer: 'SELECT code, COUNT(*) AS n\nFROM coupons\nGROUP BY code\nHAVING COUNT(*) > 1;',
      why: 'Duplikaty = grupy z więcej niż jednym wierszem.',
      runnable: true,
    },
    {
      id: 'f8.2.2',
      lessonId: '8.2',
      front: 'Grupy klientów z tym samym e-mailem po ujednoliceniu zapisu (`LOWER(TRIM(email))`) i liczba klientów w grupie — tylko grupy z więcej niż jednym klientem.',
      answer: 'SELECT LOWER(TRIM(email)) AS email_key, COUNT(*) AS n\nFROM customers\nWHERE email IS NOT NULL\nGROUP BY LOWER(TRIM(email))\nHAVING COUNT(*) > 1;',
      why: 'Najpierw normalizacja klucza, potem grupowanie.',
      runnable: true,
    },
    {
      id: 'f8.2.3',
      lessonId: '8.2',
      front: 'Nadmiarowe kary: wszystkie oprócz pierwszej (`penalty_id`) dla każdej dostawy.',
      answer: 'SELECT penalty_id\nFROM (\n  SELECT penalty_id,\n         ROW_NUMBER() OVER (PARTITION BY delivery_id ORDER BY penalty_id) AS rn\n  FROM late_penalties\n) AS t\nWHERE rn > 1;',
      why: 'rn = 1 zostaje, rn > 1 to kopie do usunięcia.',
      runnable: true,
    },
    // 8.3 Rozbieżności między tabelami
    {
      id: 'f8.3.1',
      lessonId: '8.3',
      front: 'Transakcje punktowe wskazujące nieistniejący paragon (sieroty).',
      answer: 'SELECT p.txn_id, p.receipt_id\nFROM points_transactions AS p\nLEFT JOIN receipts AS r ON r.receipt_id = p.receipt_id\nWHERE p.receipt_id IS NOT NULL\n  AND r.receipt_id IS NULL;',
      why: 'Dziecko wskazuje rodzica, a po LEFT JOIN rodzica brak.',
      runnable: true,
    },
    {
      id: 'f8.3.2',
      lessonId: '8.3',
      front: 'Paragony, w których `total_amount` różni się o więcej niż grosz od sumy pozycji (ilość × cena − rabat, zaokrąglonej do 2 miejsc).',
      answer: 'WITH lines AS (\n  SELECT receipt_id, ROUND(SUM(quantity * unit_price - discount_amount), 2) AS lines_total\n  FROM receipt_items GROUP BY receipt_id\n)\nSELECT r.receipt_id, r.total_amount, l.lines_total\nFROM receipts AS r\nJOIN lines AS l ON l.receipt_id = r.receipt_id\nWHERE ABS(r.total_amount - l.lines_total) > 0.01;',
      why: 'Agregacja przed JOIN-em i tolerancja na zaokrąglenia.',
      runnable: true,
    },
    {
      id: 'f8.3.3',
      lessonId: '8.3',
      front: 'Warunek „a różni się od b”, który traktuje NULL jak zwykłą wartość.',
      answer: 'a IS DISTINCT FROM b',
      why: '`a <> b` daje NULL, gdy jedna strona jest NULL, i wiersz znika z WHERE.',
    },
    // 8.4 Spójność danych
    {
      id: 'f8.4.1',
      lessonId: '8.4',
      front: 'Paragony zapłacone kartą w dniu późniejszym niż dzień jej zablokowania (`blocked_at`).',
      answer: 'SELECT r.receipt_id, r.card_id\nFROM receipts AS r\nJOIN loyalty_cards AS l ON l.card_id = r.card_id\nWHERE r.issued_at::date > l.blocked_at;',
      why: 'Chwilę sprowadź do dnia; zakup w dniu blokady nie jest pewnym naruszeniem.',
      runnable: true,
    },
    {
      id: 'f8.4.2',
      lessonId: '8.4',
      front: 'Linie z rabatem promocyjnym spoza okresu promocji.',
      answer: 'SELECT ri.receipt_id, ri.line_no\nFROM receipt_items AS ri\nJOIN receipts AS r ON r.receipt_id = ri.receipt_id\nJOIN promotions AS p ON p.promotion_id = ri.promotion_id\nWHERE r.issued_at::date NOT BETWEEN p.starts_on AND p.ends_on;',
      why: 'BETWEEN jest włącznie z obu stron, więc ostatni dzień promocji się liczy.',
      runnable: true,
    },
    {
      id: 'f8.4.3',
      lessonId: '8.4',
      front: 'Karty, na których saldo punktów (narastająco po `created_at`, przy remisie po `txn_id`) choć raz spadło poniżej zera, z najniższym saldem.',
      answer: 'WITH running AS (\n  SELECT card_id,\n         SUM(points) OVER (PARTITION BY card_id ORDER BY created_at, txn_id) AS balance\n  FROM points_transactions\n)\nSELECT card_id, MIN(balance) AS min_balance\nFROM running\nGROUP BY card_id\nHAVING MIN(balance) < 0;',
      why: 'Reguła o kolejności zdarzeń wymaga sumy narastającej, nie sumy końcowej.',
      runnable: true,
    },
  ],
};
