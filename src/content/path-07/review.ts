import type { PathReview } from '../types';

/** Powtórki ścieżki 7: fiszki składniowe i pytania quizu wybrane do powtórek. */
export const review07: PathReview = {
  pathId: 7,
  quiz: ['q7.1.2', 'q7.1.3', 'q7.2.2', 'q7.2.3'],
  flashcards: [
    // 7.1 UNION vs UNION ALL
    {
      id: 'f7.1.1',
      lessonId: '7.1',
      front: 'Lista **różnych** miast sklepów i dostawców, alfabetycznie.',
      answer: 'SELECT city FROM stores\nUNION\nSELECT city FROM suppliers\nORDER BY city;',
      why: 'UNION usuwa powtórzenia; ORDER BY raz, na końcu.',
      runnable: true,
    },
    {
      id: 'f7.1.2',
      lessonId: '7.1',
      front: 'Jedna lista e-maili klientów i dostawców z kolumną `source` („klient” albo „dostawca”), bez pustych e-maili i bez gubienia powtórzeń.',
      answer: "SELECT 'klient' AS source, email FROM customers WHERE email IS NOT NULL\nUNION ALL\nSELECT 'dostawca', email FROM suppliers WHERE email IS NOT NULL;",
      why: 'UNION ALL skleja bez porównywania; nazwy kolumn z pierwszego zapytania.',
      runnable: true,
    },
    {
      id: 'f7.1.3',
      lessonId: '7.1',
      front: 'Obrót sklepów i wiersz `RAZEM` w tej samej kolumnie `store`.',
      answer: "SELECT store_id::text AS store, SUM(total_amount) AS revenue\nFROM receipts GROUP BY store_id\nUNION ALL\nSELECT 'RAZEM', SUM(total_amount)\nFROM receipts;",
      why: 'Kolumny muszą mieć zgodne typy, więc `store_id` zamieniamy na tekst.',
      runnable: true,
    },
    {
      id: 'f7.1.4',
      lessonId: '7.1',
      front: 'BigQuery: UNION z usuwaniem duplikatów.',
      answer: 'SELECT city FROM a\nUNION DISTINCT\nSELECT city FROM b',
      why: 'W BigQuery trzeba jawnie wybrać `UNION ALL` albo `UNION DISTINCT`.',
    },
    // 7.2 INTERSECT i EXCEPT
    {
      id: 'f7.2.1',
      lessonId: '7.2',
      front: 'Produkty sprzedane i w styczniu, i w czerwcu 2026 (same `product_id`).',
      answer: "SELECT ri.product_id FROM receipt_items AS ri JOIN receipts AS r ON r.receipt_id = ri.receipt_id\nWHERE r.issued_at >= '2026-01-01' AND r.issued_at < '2026-02-01'\nINTERSECT\nSELECT ri.product_id FROM receipt_items AS ri JOIN receipts AS r ON r.receipt_id = ri.receipt_id\nWHERE r.issued_at >= '2026-06-01' AND r.issued_at < '2026-07-01';",
      why: 'INTERSECT zostawia wiersze obecne w obu wynikach, bez powtórzeń.',
      runnable: true,
    },
    {
      id: 'f7.2.2',
      lessonId: '7.2',
      front: "Miasta {a_label} (znane), w których nie ma {b_label}.",
      answer: "SELECT city FROM {a} WHERE city IS NOT NULL\nEXCEPT\nSELECT city FROM {b};",
      why: 'EXCEPT traktuje NULL jak wartość — trzeba go odfiltrować.',
      runnable: true,
      variants: [
        { a_label: "klientów", a: "customers", b_label: "sklepu", b: "stores" },
        { a_label: "dostawców", a: "suppliers", b_label: "sklepu", b: "stores" },
      ],
    },
    {
      id: 'f7.2.3',
      lessonId: '7.2',
      front: 'Różnica w obie strony między zbiorami `a` i `b` (CTE), z etykietą strony.',
      answer: "SELECT 'tylko w a' AS side, * FROM (SELECT * FROM a EXCEPT SELECT * FROM b) AS x\nUNION ALL\nSELECT 'tylko w b', * FROM (SELECT * FROM b EXCEPT SELECT * FROM a) AS y;",
      why: 'Dwa EXCEPT w przeciwnych kierunkach sklejone przez UNION ALL.',
    },
    {
      id: 'f7.2.4',
      lessonId: '7.2',
      front: 'Jak czyta się `A UNION B INTERSECT C`?',
      answer: 'A UNION (B INTERSECT C)',
      why: 'INTERSECT wiąże mocniej; przy mieszaniu operacji dodawaj nawiasy.',
    },
  ],
};
