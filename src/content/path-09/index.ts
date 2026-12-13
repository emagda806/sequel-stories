import type { Path } from '../types';
import { lesson91 } from './lesson-9-1';
import { lesson92 } from './lesson-9-2';
import { lesson93 } from './lesson-9-3';

const BOSS_SOLUTION = `CREATE TABLE price_history (
  product_id integer NOT NULL REFERENCES products (product_id),
  old_price  numeric(10,2) NOT NULL,
  new_price  numeric(10,2) NOT NULL CHECK (new_price > 0),
  changed_on date NOT NULL DEFAULT DATE '2026-07-01',
  PRIMARY KEY (product_id, changed_on)
);

INSERT INTO price_history (product_id, old_price, new_price)
SELECT product_id, list_price, ROUND(list_price * 1.08, 2)
FROM products
WHERE brand = 'Marka Truskaweczka' AND is_active;

UPDATE products AS p
SET list_price = h.new_price
FROM price_history AS h
WHERE h.product_id = p.product_id;

UPDATE products AS p
SET is_active = false
WHERE p.is_active
  AND NOT EXISTS (
    SELECT 1
    FROM receipt_items AS ri
    JOIN receipts AS r ON r.receipt_id = ri.receipt_id
    WHERE ri.product_id = p.product_id
      AND r.issued_at >= '2026-05-01'
  );`;

const BOSS_CHECK = `SELECT p.product_id, p.list_price, p.is_active, h.old_price, h.new_price, h.changed_on
FROM products AS p
LEFT JOIN price_history AS h ON h.product_id = p.product_id
ORDER BY p.product_id;`;

/** Wariant rozwiązania z podmienionym fragmentem — do testów pułapek. */
const wrong = (from: string, to: string) => {
  if (!BOSS_SOLUTION.includes(from)) throw new Error(`Brak fragmentu w rozwiązaniu bossa: ${from}`);
  return BOSS_SOLUTION.replace(from, to);
};

const INSERT_STEP = `INSERT INTO price_history (product_id, old_price, new_price)
SELECT product_id, list_price, ROUND(list_price * 1.08, 2)
FROM products
WHERE brand = 'Marka Truskaweczka' AND is_active;

`;
const PRICE_STEP = `UPDATE products AS p
SET list_price = h.new_price
FROM price_history AS h
WHERE h.product_id = p.product_id;

`;

export const path09: Path = {
  id: 9,
  title: 'DDL i DML',
  subtitle: 'CREATE TABLE, klucze, INSERT/UPDATE/DELETE, transakcje',
  sprite: 'carrot',
  badge: { name: 'Budowniczy Tabel', description: 'Ukończona ścieżka 9: DDL i DML.' },
  lessons: [lesson91, lesson92, lesson93],
  plannedLessons: [],
  boss: {
    id: 'boss-9',
    boss: true,
    title: 'Nowy cennik od lipca',
    difficulty: 3,
    story:
      'Golem Inflacji dobija się do drzwi: od 1 lipca 2026 marka własna Marka Truskaweczka drożeje o 8%. Zarząd chce przy okazji wyłączyć produkty, które od maja nikt nie kupił, i — tym razem — mieć ślad każdej zmiany ceny. Wszystko ma się wydarzyć w jednym skrypcie, krok po kroku.',
    task:
      'Napisz skrypt, który po kolei:\n\n' +
      '1. Tworzy tabelę **price_history**: `product_id` (integer, wymagany, klucz obcy do `products`), `old_price` i `new_price` (numeric(10,2), wymagane; `new_price` z regułą CHECK > 0), `changed_on` (date, wymagana, domyślnie `2026-07-01`). Klucz główny: para (`product_id`, `changed_on`).\n' +
      '2. Zapisuje w niej zmianę ceny każdego **aktywnego** produktu marki `Marka Truskaweczka`: stara cena = obecna `list_price`, nowa = `ROUND(list_price * 1.08, 2)`. Data — z wartości domyślnej.\n' +
      '3. Ustawia tym produktom w `products` nową cenę z `price_history`.\n' +
      '4. Wyłącza (`is_active = false`) aktywne produkty, które od 1 maja 2026 (`issued_at` od `2026-05-01`) nie pojawiły się na żadnym paragonie.\n\n' +
      'Sprawdzimy produkty razem z historią cen: `SELECT p.product_id, p.list_price, p.is_active, h.old_price, h.new_price, h.changed_on FROM products p LEFT JOIN price_history h ON h.product_id = p.product_id ORDER BY p.product_id`.',
    hints: [
      'Klucz główny z dwóch kolumn zapisuje się na końcu definicji tabeli: `PRIMARY KEY (product_id, changed_on)`. Domyślna data: `DEFAULT DATE \'2026-07-01\'`.',
      'Kolejność ma znaczenie: historię zapisz **przed** zmianą ceny, inaczej stara cena będzie już nowa. Krok 2 to `INSERT … SELECT`, krok 3 — `UPDATE … FROM price_history`.',
      'Krok 4: `UPDATE products p SET is_active = false WHERE p.is_active AND NOT EXISTS (…paragony od 1 maja 2026 z tym produktem…)`.',
    ],
    solution: BOSS_SOLUTION,
    check: BOSS_CHECK,
    ordered: true,
    solutionNote:
      'Wyłączenie produktu to UPDATE, nie DELETE: produkt jest na starych paragonach i w umowach, więc klucze obce i tak nie pozwoliłyby go usunąć — a historia sprzedaży musi zostać. W prawdziwej firmie cały skrypt poszedłby w jednej transakcji (BEGIN … COMMIT), żeby nie dało się zostawić cennika w połowie zmiany.',
    wrongSolutions: [
      wrong(INSERT_STEP + PRICE_STEP, PRICE_STEP + INSERT_STEP.replace('ROUND(list_price * 1.08, 2)', 'list_price')),
      wrong("WHERE brand = 'Marka Truskaweczka' AND is_active;", "WHERE brand = 'Marka Truskaweczka';"),
      wrong('ROUND(list_price * 1.08, 2)', 'ROUND(list_price * 0.08, 2)'),
      wrong("      AND r.issued_at >= '2026-05-01'\n", ''),
      wrong("r.issued_at >= '2026-05-01'", "r.issued_at >= '2026-06-01'"),
      wrong("DEFAULT DATE '2026-07-01'", 'DEFAULT CURRENT_DATE'),
      wrong('WHERE h.product_id = p.product_id;', 'WHERE true;'),
    ],
  },
};
