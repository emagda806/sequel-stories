import type { PathReview } from '../types';

/** Powtórki ścieżki 9: fiszki składniowe i pytania quizu wybrane do powtórek. */
export const review09: PathReview = {
  pathId: 9,
  quiz: ['q9.1.1', 'q9.1.4', 'q9.2.1', 'q9.2.2', 'q9.3.2', 'q9.3.3'],
  flashcards: [
    // 9.1 CREATE TABLE i klucze
    {
      id: 'f9.1.1',
      lessonId: '9.1',
      front: 'Tabela `shelves`: `shelf_id` (klucz główny), `store_id` (klucz obcy do `stores`, wymagany), `label` (tekst, wymagany).',
      answer: 'CREATE TABLE shelves (\n  shelf_id integer PRIMARY KEY,\n  store_id integer NOT NULL REFERENCES stores (store_id),\n  label    text NOT NULL\n);',
      why: 'PRIMARY KEY = unikalny i NOT NULL; REFERENCES pilnuje, żeby sklep istniał.',
    },
    {
      id: 'f9.1.2',
      lessonId: '9.1',
      front: 'Klucz główny złożony z dwóch kolumn: `product_id` i `changed_on`.',
      answer: 'PRIMARY KEY (product_id, changed_on)',
      why: 'Klucz z kilku kolumn zapisuje się jako osobną linię na końcu definicji tabeli.',
    },
    {
      id: 'f9.1.3',
      lessonId: '9.1',
      front: 'Dodaj do istniejącej tabeli `coupons` regułę: `code` bez powtórzeń.',
      answer: 'ALTER TABLE coupons\n  ADD CONSTRAINT coupons_code_key UNIQUE (code);',
      why: 'Na tabeli z duplikatami to się nie uda — najpierw trzeba je usunąć.',
    },
    {
      id: 'f9.1.4',
      lessonId: '9.1',
      front: 'Nowa tabela z wynikiem zapytania: przychód sklepów (`store_id`, `revenue`).',
      answer: 'CREATE TABLE store_revenue AS\nSELECT store_id, SUM(total_amount) AS revenue\nFROM receipts\nGROUP BY store_id;',
      why: 'CREATE TABLE … AS kopiuje dane i typy kolumn, ale nie klucze ani reguły.',
    },
    // 9.2 INSERT / UPDATE / DELETE
    {
      id: 'f9.2.1',
      lessonId: '9.2',
      front: 'Dodaj kategorię 99 `Sezonowe` (bez rodzica) i pokaż wstawiony wiersz.',
      answer: "INSERT INTO categories (category_id, name, parent_category_id)\nVALUES (99, 'Sezonowe', NULL)\nRETURNING *;",
      why: 'RETURNING zwraca wiersze, które właśnie zmieniła instrukcja.',
      runnable: true,
    },
    {
      id: 'f9.2.2',
      lessonId: '9.2',
      front: 'Podnieś o 5% ceny produktów marki `Tęczowa Krówka` (zaokrąglij do groszy).',
      answer: "UPDATE products\nSET list_price = ROUND(list_price * 1.05, 2)\nWHERE brand = 'Tęczowa Krówka';",
      why: 'Bez WHERE UPDATE zmienia każdy wiersz tabeli.',
    },
    {
      id: 'f9.2.3',
      lessonId: '9.2',
      front: 'Popraw kwotę kary (`late_penalties`) na `days_late * penalty_per_day` z umowy — UPDATE z innymi tabelami.',
      answer: 'UPDATE late_penalties AS lp\nSET amount = lp.days_late * c.penalty_per_day\nFROM deliveries AS d\nJOIN purchase_orders AS po ON po.po_id = d.po_id\nJOIN contracts AS c ON c.contract_id = po.contract_id\nWHERE d.delivery_id = lp.delivery_id;',
      why: 'UPDATE … FROM łączy tabele w WHERE, jak JOIN.',
    },
    {
      id: 'f9.2.4',
      lessonId: '9.2',
      front: 'Usuń niewykorzystane kupony, które wygasły przed 2026 rokiem, i pokaż ich kody.',
      answer: "DELETE FROM coupons\nWHERE valid_until < '2026-01-01'\n  AND used_receipt_id IS NULL\nRETURNING code;",
      why: 'Przed DELETE warto uruchomić ten sam WHERE w SELECT i policzyć wiersze.',
      runnable: true,
    },
    // 9.3 Transakcje i upsert
    {
      id: 'f9.3.1',
      lessonId: '9.3',
      front: 'Wstaw kategorię, a jeśli `category_id` już istnieje — nic nie rób.',
      answer: "INSERT INTO categories (category_id, name)\nVALUES (55, 'Przyprawy')\nON CONFLICT (category_id) DO NOTHING;",
      why: 'ON CONFLICT potrzebuje klucza lub reguły UNIQUE na wskazanych kolumnach.',
    },
    {
      id: 'f9.3.2',
      lessonId: '9.3',
      front: 'Upsert: przy konflikcie nadpisz nazwę wartością, którą próbowano wstawić.',
      answer: "INSERT INTO categories (category_id, name)\nVALUES (55, 'Przyprawy')\nON CONFLICT (category_id)\nDO UPDATE SET name = EXCLUDED.name;",
      why: '`EXCLUDED` = wiersz odrzucony przez konflikt, czyli nowe wartości.',
    },
    {
      id: 'f9.3.3',
      lessonId: '9.3',
      front: 'Szkielet transakcji, w której przelew punktów idzie w całości albo wcale.',
      answer: 'BEGIN;\n-- UPDATE … odejmij punkty\n-- UPDATE … dodaj punkty\nCOMMIT;  -- albo ROLLBACK;',
      why: 'Do COMMIT nikt inny nie widzi zmian; ROLLBACK cofa wszystko od BEGIN.',
    },
    {
      id: 'f9.3.4',
      lessonId: '9.3',
      front: 'Cofnij tylko część transakcji — od punktu kontrolnego `po_cenach`.',
      answer: 'SAVEPOINT po_cenach;\n-- …\nROLLBACK TO SAVEPOINT po_cenach;',
      why: 'Zmiany sprzed SAVEPOINT zostają, transakcja trwa dalej.',
    },
  ],
};
