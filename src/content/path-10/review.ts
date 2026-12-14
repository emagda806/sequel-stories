import type { PathReview } from '../types';

/** Powtórki ścieżki 10: fiszki składniowe i pytania quizu wybrane do powtórek. */
export const review10: PathReview = {
  pathId: 10,
  quiz: ['q10.1.1', 'q10.1.4', 'q10.2.1', 'q10.2.2', 'q10.3.1', 'q10.3.3', 'q10.4.1', 'q10.4.3'],
  flashcards: [
    // 10.1 Indeksy
    {
      id: 'f10.1.1',
      lessonId: '10.1',
      front: 'Indeks pod `WHERE store_id = 3 AND issued_at >= …`.',
      answer: 'CREATE INDEX ON receipts (store_id, issued_at);',
      why: 'Najpierw kolumny z `=`, na końcu kolumna z zakresem.',
    },
    {
      id: 'f10.1.2',
      lessonId: '10.1',
      front: 'Indeks, którego użyje `WHERE LOWER(email) = …`.',
      answer: 'CREATE INDEX ON customers (LOWER(email));',
      why: 'Indeks musi zawierać dokładnie to wyrażenie, które stoi w warunku.',
    },
    {
      id: 'f10.1.3',
      lessonId: '10.1',
      front: 'Indeks tylko na niewykorzystanych kuponach, po kliencie.',
      answer: 'CREATE INDEX ON coupons (customer_id)\nWHERE used_receipt_id IS NULL;',
      why: 'Indeks częściowy jest mniejszy, ale działa tylko dla zapytań z tym samym warunkiem.',
    },
    {
      id: 'f10.1.4',
      lessonId: '10.1',
      front: 'Lista indeksów w schemacie `public`.',
      answer: "SELECT tablename, indexname, indexdef\nFROM pg_indexes\nWHERE schemaname = 'public';",
      why: 'Klucze główne i UNIQUE mają indeksy automatycznie, klucze obce — nie.',
      runnable: true,
    },
    // 10.2 EXPLAIN
    {
      id: 'f10.2.1',
      lessonId: '10.2',
      front: 'Plan zapytania o paragony sklepu 3 — bez wykonywania.',
      answer: 'EXPLAIN\nSELECT * FROM receipts WHERE store_id = 3;',
      why: '`EXPLAIN ANALYZE` wykonałby zapytanie i pokazał rzeczywiste czasy.',
      runnable: true,
    },
    {
      id: 'f10.2.2',
      lessonId: '10.2',
      front: 'Paragony z 2026 roku — warunek, który może użyć indeksu na `issued_at`.',
      answer: "WHERE issued_at >= '2026-01-01'\n  AND issued_at < '2027-01-01'",
      why: '`EXTRACT(YEAR FROM issued_at)` ukrywa kolumnę przed indeksem.',
    },
    {
      id: 'f10.2.3',
      lessonId: '10.2',
      front: 'Paragony powyżej 200 zł netto — goła kolumna po lewej.',
      answer: 'WHERE total_amount > 200 * 1.23',
      why: 'Działania przenosi się na stronę stałej, nie kolumny.',
    },
    // 10.3 Partycjonowanie
    {
      id: 'f10.3.1',
      lessonId: '10.3',
      front: 'Tabela jak `receipts`, partycjonowana zakresami po `issued_at`.',
      answer: 'CREATE TABLE receipts_by_year (LIKE receipts)\n  PARTITION BY RANGE (issued_at);',
      why: 'Sama tabela główna nie przechowuje wierszy — potrzebne są partycje.',
    },
    {
      id: 'f10.3.2',
      lessonId: '10.3',
      front: 'Partycja na cały 2026 rok.',
      answer: "CREATE TABLE receipts_2026 PARTITION OF receipts_by_year\n  FOR VALUES FROM ('2026-01-01') TO ('2027-01-01');",
      why: 'FROM włącznie, TO wyłącznie — sąsiednie partycje mają te same granice.',
    },
    {
      id: 'f10.3.3',
      lessonId: '10.3',
      front: 'Partycja na wszystko, co nie pasuje do pozostałych.',
      answer: 'CREATE TABLE receipts_other PARTITION OF receipts_by_year DEFAULT;',
      why: 'Bez niej wiersz spoza zakresów kończy INSERT błędem.',
    },
    {
      id: 'f10.3.4',
      lessonId: '10.3',
      front: 'W której partycji leży każdy wiersz?',
      answer: 'SELECT tableoid::regclass AS partycja, COUNT(*)\nFROM receipts_by_year\nGROUP BY 1;',
      why: '`tableoid` to ukryta kolumna z identyfikatorem tabeli fizycznej.',
    },
    // 10.4 BigQuery
    {
      id: 'f10.4.1',
      lessonId: '10.4',
      front: 'BigQuery: tabela paragonów z partycjami dziennymi i klastrem po sklepie.',
      answer: 'CREATE TABLE sklep.receipts\nPARTITION BY DATE(issued_at)\nCLUSTER BY store_id\nAS SELECT * FROM sklep.receipts_raw;',
      why: 'Partycja po dacie, klaster po kolumnach z wieloma wartościami.',
    },
    {
      id: 'f10.4.2',
      lessonId: '10.4',
      front: 'BigQuery: wszystkie kolumny poza `card_id`.',
      answer: 'SELECT * EXCEPT (card_id)\nFROM sklep.receipts;',
      why: 'Mniej kolumn = mniej przeczytanych bajtów = niższy koszt.',
    },
    {
      id: 'f10.4.3',
      lessonId: '10.4',
      front: 'Rozmiar wartości STRING w BigQuery dla każdej metody płatności (`payment_method`, każda raz): 2 bajty + długość tekstu w bajtach UTF-8.',
      answer: 'SELECT payment_method,\n       2 + OCTET_LENGTH(payment_method) AS bajty\nFROM receipts\nGROUP BY payment_method;',
      why: 'STRING = 2 B + bajty UTF-8; polskie litery zajmują po 2.',
      runnable: true,
    },
    {
      id: 'f10.4.4',
      lessonId: '10.4',
      front: 'Dopisz do podsumowania tylko dni późniejsze niż ostatni w tabeli — warunek.',
      answer: 'WHERE issued_at >= (SELECT MAX(sale_date) + 1 FROM daily_store_sales)',
      why: '`> MAX(sale_date)` porównuje z północą ostatniego dnia i dubluje go.',
    },
  ],
};
