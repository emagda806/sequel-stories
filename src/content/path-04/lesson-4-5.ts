import type { Lesson } from '../types';

export const lesson45: Lesson = {
  id: '4.5',
  title: 'Pułapka mnożenia wierszy',
  summary: 'Fan-out: gdy JOIN z relacją jeden-do-wielu zawyża sumy i liczniki.',
  sprite: 'receipt',
  card: {
    intro:
      'Złączenie z tabelą po stronie „wiele” **powiela** wiersz strony „jeden” — paragon z 5 liniami pojawi się 5 razy. Dopóki tylko wyświetlasz wiersze, to oczekiwane. Kłopot zaczyna się, gdy po takim złączeniu **sumujesz albo liczysz** kolumny strony „jeden”: `SUM(r.total_amount)` policzy paragon pięć razy. To tzw. **fan-out** — jeden z najczęstszych cichych błędów w raportach.',
    blocks: [
      {
        kind: 'example',
        title: 'Ten sam paragon, wiele wierszy',
        sql: 'SELECT r.receipt_id, r.total_amount, ri.line_no, ri.product_id\nFROM receipts AS r\nJOIN receipt_items AS ri ON ri.receipt_id = r.receipt_id\nWHERE r.receipt_id = 100001;',
        note: '`total_amount` powtarza się w każdej linii. Suma tej kolumny po złączeniu = wartość paragonu × liczba linii.',
      },
      {
        kind: 'example',
        title: 'Liczenie po złączeniu: COUNT(DISTINCT)',
        sql: "SELECT r.store_id,\n       COUNT(DISTINCT r.receipt_id) AS receipts,\n       COUNT(*)                     AS lines\nFROM receipts AS r\nJOIN receipt_items AS ri ON ri.receipt_id = r.receipt_id\nWHERE r.issued_at >= '2026-06-01'\nGROUP BY r.store_id\nORDER BY r.store_id;",
        note: 'Po złączeniu `COUNT(*)` liczy linie. Paragony policzysz przez `COUNT(DISTINCT r.receipt_id)`.',
      },
      {
        kind: 'table',
        headers: ['Sytuacja', 'Co robić'],
        rows: [
          ['liczysz obiekty strony „jeden”', '`COUNT(DISTINCT klucz)`'],
          ['sumujesz kolumnę strony „wiele”', 'bez zmian — każdy wiersz liczy się raz'],
          ['sumujesz kolumnę strony „jeden”', 'nie dołączaj strony „wiele” albo zagreguj ją najpierw osobno (podzapytanie/CTE, ścieżka 5)'],
          ['dwie niezależne tabele „wiele” (karty i kupony klienta)', 'COUNT(DISTINCT) dla liczników; sumy osobno, w podzapytaniach'],
        ],
      },
      {
        kind: 'why',
        title: 'Dwie gałęzie „wiele” mnożą się nawzajem',
        text: 'Klient z 2 kartami i 3 kuponami po `JOIN loyalty_cards JOIN coupons` daje 2 × 3 = 6 wierszy. `COUNT(*)` pokaże 6, `COUNT(l.card_id)` też 6. Prawdziwe liczby dadzą dopiero `COUNT(DISTINCT l.card_id)` = 2 i `COUNT(DISTINCT cp.coupon_id)` = 3.',
      },
      {
        kind: 'pitfall',
        text: '`SUM(DISTINCT total_amount)` **nie** naprawia fan-outu: dwa różne paragony na tę samą kwotę zsumują się wtedy raz. DISTINCT działa na wartościach, nie na wierszach.',
      },
      {
        kind: 'pitfall',
        text: 'Fan-out zdarza się też przy łączeniu **złym kluczem**. `receipt_items` z `promotions` po `product_id` zamiast po `promotion_id` doklei linię do każdej promocji tego produktu — w danych daje to 611 wierszy zamiast 536.',
      },
      {
        kind: 'text',
        text: 'Szybki test na rozmowie: przed złączeniem policz `COUNT(*)` lewej tabeli, po złączeniu — jeszcze raz. Jeśli liczba wzrosła, a nie powinna, masz fan-out.',
      },
    ],
  },
  quiz: [
    {
      id: 'q4.5.1',
      kind: 'choice',
      prompt: 'Paragon za 50 zł ma 4 linie. Ile wyniesie dla niego `SUM(r.total_amount)` po `receipts r JOIN receipt_items ri ON ri.receipt_id = r.receipt_id`?',
      options: [
        { text: '200 zł', correct: true, why: 'Złączenie daje 4 wiersze, w każdym `total_amount = 50`.' },
        { text: '50 zł', why: 'Tak byłoby bez złączenia z liniami.' },
        { text: '12,50 zł', why: 'SQL niczego nie rozdziela proporcjonalnie — po prostu powiela wiersz.' },
      ],
      explanation: 'Kolumny strony „jeden” po złączeniu z „wiele” sumują się tyle razy, ile jest dopasowań.',
    },
    {
      id: 'q4.5.2',
      kind: 'gap',
      prompt: 'Uzupełnij: liczba paragonów i liczba linii w każdym sklepie.',
      template: 'SELECT r.store_id,\n       {{0}} AS receipts,\n       {{1}} AS lines\nFROM receipts r\nJOIN receipt_items ri ON ri.receipt_id = r.receipt_id\nGROUP BY r.store_id;',
      gaps: [
        { options: ['COUNT(DISTINCT r.receipt_id)', 'COUNT(r.receipt_id)', 'COUNT(*)'], answer: 'COUNT(DISTINCT r.receipt_id)', why: { 'COUNT(r.receipt_id)': '`receipt_id` jest w każdej linii — policzysz linie, nie paragony.', 'COUNT(*)': 'COUNT(*) po złączeniu liczy linie.' } },
        { options: ['COUNT(*)', 'COUNT(DISTINCT ri.product_id)', 'SUM(ri.line_no)'], answer: 'COUNT(*)', why: { 'COUNT(DISTINCT ri.product_id)': 'To liczba różnych produktów, nie linii.', 'SUM(ri.line_no)': 'Suma numerów linii nie ma sensu biznesowego.' } },
      ],
      explanation: 'Po złączeniu jeden wiersz = jedna linia paragonu. Obiekty wyższego poziomu licz przez DISTINCT.',
    },
    {
      id: 'q4.5.3',
      kind: 'choice',
      prompt: 'Klient ma 2 karty i 3 kupony. Co zwróci `COUNT(l.card_id)` po `customers c JOIN loyalty_cards l … JOIN coupons cp …` dla tego klienta?',
      options: [
        { text: '6', correct: true, why: 'Każda karta łączy się z każdym kuponem: 2 × 3 wiersze, w każdym jest `card_id`.' },
        { text: '2', why: 'Tyle da `COUNT(DISTINCT l.card_id)`.' },
        { text: '5', why: 'Złączenia mnożą, nie dodają.' },
      ],
      explanation: 'Dwie niezależne relacje „jeden-do-wielu” od tej samej tabeli tworzą mini iloczyn kartezjański.',
    },
    {
      id: 'q4.5.4',
      kind: 'choice',
      prompt: 'Dlaczego `SUM(DISTINCT r.total_amount)` nie jest poprawką na fan-out?',
      options: [
        { text: 'Bo dwa różne paragony z tą samą kwotą zostaną zsumowane raz.', correct: true, why: 'DISTINCT usuwa powtórzone wartości, nie powtórzone paragony.' },
        { text: 'Bo SUM nie przyjmuje DISTINCT.', why: 'Przyjmuje — tylko robi co innego, niż potrzebujesz.' },
        { text: 'Jest poprawką — działa zawsze.', why: 'Przy kwotach typu 9,99 zł powtórzenia są bardzo częste.' },
      ],
      explanation: 'Poprawka na sumy: agregacja strony „wiele” osobno (podzapytanie/CTE) albo w ogóle bez złączenia.',
    },
    {
      id: 'q4.5.5',
      kind: 'bug',
      prompt: 'Raport kwoty rabatów na promocję zawyża wyniki produktów, które miały dwie promocje. Który fragment jest winny?',
      fragments: ['SELECT pr.promotion_id, SUM(ri.discount_amount)', '\nFROM promotions pr', '\nJOIN receipt_items ri ON ri.product_id = pr.product_id', '\nWHERE ri.promotion_id IS NOT NULL', '\nGROUP BY pr.promotion_id;'],
      bugIndex: 2,
      fixedSql: 'SELECT pr.promotion_id, SUM(ri.discount_amount)\nFROM promotions pr\nJOIN receipt_items ri ON ri.promotion_id = pr.promotion_id\nGROUP BY pr.promotion_id;',
      explanation: 'Linia paragonu wskazuje swoją promocję w `promotion_id`. Łączenie po produkcie dokleja ją do wszystkich promocji tego produktu.',
    },
    {
      id: 'q4.5.6',
      kind: 'choice',
      prompt: 'Zamówienie na 100 szt. dostarczono w dwóch dostawach (60 + 40). Co da `SUM(po.qty_ordered)` po `purchase_orders po JOIN deliveries d ON d.po_id = po.po_id` dla tego zamówienia?',
      options: [
        { text: '200', correct: true, why: 'Zamówienie pojawia się dwa razy — raz na każdą dostawę.' },
        { text: '100', why: 'Tak będzie, gdy `qty_ordered` weźmiesz do GROUP BY (jest stała dla zamówienia) zamiast ją sumować.' },
        { text: '40', why: 'SUM nie bierze ostatniej wartości.' },
      ],
      explanation: 'Grupując po kluczu strony „jeden”, jej kolumny możesz dopisać do GROUP BY — wtedy nie sumują się wielokrotnie.',
    },
    {
      id: 'q4.5.7',
      kind: 'choice',
      prompt: 'Które złączenie **nie może** zwiększyć liczby wierszy tabeli `receipts`?',
      options: [
        { text: '`receipts r JOIN stores s ON s.store_id = r.store_id`', correct: true, why: '`stores.store_id` jest kluczem głównym — każdemu paragonowi odpowiada najwyżej jeden sklep.' },
        { text: '`receipts r JOIN receipt_items ri ON ri.receipt_id = r.receipt_id`', why: 'Paragon ma wiele linii.' },
        { text: '`receipts r JOIN points_transactions pt ON pt.card_id = r.card_id`', why: 'Karta ma wiele transakcji punktowych — każdy paragon tej karty dostanie je wszystkie.' },
      ],
      explanation: 'Złączenie z tabelą po jej kluczu głównym (relacja wiele-do-jednego) nie mnoży wierszy. Każde inne — może.',
    },
    {
      id: 'q4.5.8',
      kind: 'choice',
      prompt: 'Jak najszybciej sprawdzić, czy JOIN nie zrobił fan-outu?',
      options: [
        { text: 'Porównać `COUNT(*)` przed złączeniem i po nim (albo `COUNT(*)` z `COUNT(DISTINCT klucz)` po złączeniu).', correct: true, why: 'Jeśli liczba wierszy wzrosła, a klucz lewej tabeli się powtarza — masz fan-out.' },
        { text: 'Dopisać DISTINCT do SELECT.', why: 'DISTINCT ukrywa objaw w wyświetlaniu, ale nie poprawia sum w agregatach.' },
        { text: 'Zmienić JOIN na LEFT JOIN.', why: 'LEFT JOIN nie zmniejsza powielania — co najwyżej dodaje wiersze bez pary.' },
      ],
      explanation: 'To dobra praktyka przy każdym nowym złączeniu w raporcie — i dobra odpowiedź na pytanie „jak weryfikujesz swoje zapytania?”.',
    },
  ],
  problems: [
    {
      id: 'p4.5.1',
      title: 'Paragony i linie',
      difficulty: 1,
      story: 'Kierownik operacyjny chce wiedzieć, ile paragonów i ile linii paragonów obsłużył każdy sklep w czerwcu 2026.',
      task: 'Dla paragonów z **czerwca 2026** (`issued_at`) zwróć **store_id**, `receipts` — liczbę paragonów i `lines` — liczbę linii. Tabele: `receipts`, `receipt_items`.',
      hints: ['Po złączeniu jeden wiersz to jedna linia.', 'Paragony: `COUNT(DISTINCT r.receipt_id)`, linie: `COUNT(*)`.'],
      solution: "SELECT r.store_id,\n       COUNT(DISTINCT r.receipt_id) AS receipts,\n       COUNT(*) AS lines\nFROM receipts AS r\nJOIN receipt_items AS ri ON ri.receipt_id = r.receipt_id\nWHERE r.issued_at >= '2026-06-01'\n  AND r.issued_at < '2026-07-01'\nGROUP BY r.store_id;",
      ordered: false,
      wrongSolutions: [
        "SELECT r.store_id, COUNT(*), COUNT(*) FROM receipts r JOIN receipt_items ri ON ri.receipt_id = r.receipt_id WHERE r.issued_at >= '2026-06-01' GROUP BY r.store_id;",
        "SELECT r.store_id, COUNT(r.receipt_id), COUNT(*) FROM receipts r JOIN receipt_items ri ON ri.receipt_id = r.receipt_id WHERE r.issued_at >= '2026-06-01' GROUP BY r.store_id;",
      ],
    },
    {
      id: 'p4.5.2',
      title: 'Karty i kupony',
      difficulty: 2,
      story: 'Zespół CRM przygotowuje profil klienta: ile ma kart i ile kuponów dostał. Interesują go tylko klienci, którzy mają i kartę, i co najmniej jeden kupon.',
      task: 'Dla klientów mających co najmniej jedną kartę i co najmniej jeden kupon zwróć **customer_id**, `cards` — liczbę ich kart i `coupons` — liczbę ich kuponów. Tabele: `customers`, `loyalty_cards`, `coupons`.',
      hints: ['Dwa INNER JOIN-y od `customers`: do kart i do kuponów.', 'Karty i kupony mnożą się nawzajem — licz `COUNT(DISTINCT l.card_id)` i `COUNT(DISTINCT cp.coupon_id)`.'],
      solution: 'SELECT c.customer_id,\n       COUNT(DISTINCT l.card_id)    AS cards,\n       COUNT(DISTINCT cp.coupon_id) AS coupons\nFROM customers AS c\nJOIN loyalty_cards AS l ON l.customer_id = c.customer_id\nJOIN coupons AS cp      ON cp.customer_id = c.customer_id\nGROUP BY c.customer_id;',
      ordered: false,
      wrongSolutions: [
        'SELECT c.customer_id, COUNT(l.card_id), COUNT(cp.coupon_id) FROM customers c JOIN loyalty_cards l ON l.customer_id = c.customer_id JOIN coupons cp ON cp.customer_id = c.customer_id GROUP BY c.customer_id;',
        'SELECT c.customer_id, COUNT(DISTINCT l.card_id), COUNT(cp.coupon_id) FROM customers c JOIN loyalty_cards l ON l.customer_id = c.customer_id JOIN coupons cp ON cp.customer_id = c.customer_id GROUP BY c.customer_id;',
      ],
    },
    {
      id: 'p4.5.3',
      title: 'Wielkość koszyka',
      difficulty: 2,
      story: 'Dział analiz sprawdza, czy klienci płacący kartą robią większe zakupy — mierzy to średnią liczbą linii na paragon.',
      task: 'Dla paragonów z **2026** roku (`issued_at`) zwróć **payment_method**, `receipts` — liczbę paragonów i `avg_lines` — średnią liczbę linii na paragon (linie ÷ paragony), zaokrągloną do 2 miejsc.',
      hints: ['Linie to `COUNT(*)` po złączeniu z `receipt_items`, paragony to `COUNT(DISTINCT r.receipt_id)`.', 'Obie liczby są całkowite: `ROUND(COUNT(*)::numeric / COUNT(DISTINCT r.receipt_id), 2)`.'],
      solution: "SELECT r.payment_method,\n       COUNT(DISTINCT r.receipt_id) AS receipts,\n       ROUND(COUNT(*)::numeric / COUNT(DISTINCT r.receipt_id), 2) AS avg_lines\nFROM receipts AS r\nJOIN receipt_items AS ri ON ri.receipt_id = r.receipt_id\nWHERE r.issued_at >= '2026-01-01'\nGROUP BY r.payment_method;",
      ordered: false,
      wrongSolutions: [
        "SELECT r.payment_method, COUNT(DISTINCT r.receipt_id), COUNT(*) / COUNT(DISTINCT r.receipt_id) FROM receipts r JOIN receipt_items ri ON ri.receipt_id = r.receipt_id WHERE r.issued_at >= '2026-01-01' GROUP BY r.payment_method;",
        "SELECT r.payment_method, COUNT(*), ROUND(COUNT(*)::numeric / COUNT(DISTINCT r.receipt_id), 2) FROM receipts r JOIN receipt_items ri ON ri.receipt_id = r.receipt_id WHERE r.issued_at >= '2026-01-01' GROUP BY r.payment_method;",
      ],
    },
    {
      id: 'p4.5.4',
      title: 'Niedostarczone w całości',
      difficulty: 3,
      story: 'Część zamówień przychodzi w kilku dostawach. Dział zakupów chce listę zamówień z 2026 roku, w których suma wszystkich dostaw (także tych w drodze) jest mniejsza niż zamówiona ilość.',
      task: 'Dla zamówień złożonych w **2026** roku (`ordered_at`), które mają co najmniej jedną dostawę, zwróć **po_id**, **qty_ordered** i `qty_delivered` — sumę `qty_delivered` ze wszystkich dostaw zamówienia. Pokaż tylko zamówienia, w których `qty_delivered` < `qty_ordered`. Tabele: `purchase_orders`, `deliveries`.',
      hints: [
        'Złącz `purchase_orders` z `deliveries` i grupuj po zamówieniu.',
        '`qty_ordered` jest stała dla zamówienia — dopisz ją do GROUP BY, nie sumuj (zamówienie z dwiema dostawami policzyłabyś podwójnie).',
        '`HAVING SUM(d.qty_delivered) < po.qty_ordered`',
      ],
      solution: "SELECT po.po_id, po.qty_ordered, SUM(d.qty_delivered) AS qty_delivered\nFROM purchase_orders AS po\nJOIN deliveries AS d ON d.po_id = po.po_id\nWHERE po.ordered_at >= '2026-01-01'\nGROUP BY po.po_id, po.qty_ordered\nHAVING SUM(d.qty_delivered) < po.qty_ordered;",
      ordered: false,
      wrongSolutions: [
        "SELECT po.po_id, SUM(po.qty_ordered), SUM(d.qty_delivered) FROM purchase_orders po JOIN deliveries d ON d.po_id = po.po_id WHERE po.ordered_at >= '2026-01-01' GROUP BY po.po_id HAVING SUM(d.qty_delivered) < SUM(po.qty_ordered);",
        "SELECT po.po_id, po.qty_ordered, d.qty_delivered FROM purchase_orders po JOIN deliveries d ON d.po_id = po.po_id WHERE po.ordered_at >= '2026-01-01' AND d.qty_delivered < po.qty_ordered;",
      ],
    },
  ],
};
