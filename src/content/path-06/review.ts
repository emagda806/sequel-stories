import type { PathReview } from '../types';

/** Powtórki ścieżki 6: fiszki składniowe i pytania quizu wybrane do powtórek. */
export const review06: PathReview = {
  pathId: 6,
  quiz: ['q6.1.2', 'q6.1.3', 'q6.2.2', 'q6.2.3', 'q6.3.1', 'q6.3.3', 'q6.4.2', 'q6.4.3', 'q6.5.2', 'q6.5.4'],
  flashcards: [
    // 6.1 OVER i PARTITION BY
    {
      id: 'f6.1.1',
      lessonId: '6.1',
      front: 'Każdy produkt ze średnią ceną (`avg_in_category`) swojej kategorii, bez zwijania wierszy.',
      answer: 'SELECT product_id, list_price,\n       AVG(list_price) OVER (PARTITION BY category_id) AS avg_in_category\nFROM products;',
      why: 'Funkcja okna dokleja wynik grupy do każdego wiersza.',
      runnable: true,
    },
    {
      id: 'f6.1.2',
      lessonId: '6.1',
      front: 'Obrót sklepów (`revenue`) i ich udział w całości w % (`share_pct`, bez zaokrąglania) — bez podzapytania.',
      answer: 'SELECT store_id,\n       SUM(total_amount) AS revenue,\n       100 * SUM(total_amount) / SUM(SUM(total_amount)) OVER () AS share_pct\nFROM receipts\nGROUP BY store_id;',
      why: 'Okno działa na wyniku GROUP BY: zewnętrzny SUM sumuje obroty sklepów.',
      runnable: true,
    },
    {
      id: 'f6.1.3',
      lessonId: '6.1',
      front: 'Produkty droższe od średniej swojej kategorii — przy użyciu funkcji okna.',
      answer: 'SELECT product_id, name\nFROM (\n  SELECT product_id, name, list_price,\n         AVG(list_price) OVER (PARTITION BY category_id) AS avg_cat\n  FROM products\n) AS t\nWHERE list_price > avg_cat;',
      why: 'Okno liczy się po WHERE, więc filtruje się je piętro wyżej.',
      runnable: true,
    },
    // 6.2 Rankingi
    {
      id: 'f6.2.1',
      lessonId: '6.2',
      front: 'Ranking sklepów po obrocie (`place`), z dzieleniem miejsc przy remisie.',
      answer: 'SELECT store_id,\n       SUM(total_amount) AS revenue,\n       RANK() OVER (ORDER BY SUM(total_amount) DESC) AS place\nFROM receipts\nGROUP BY store_id;',
      why: 'RANK: remis dzieli miejsce, następne przeskakuje (1, 1, 3).',
      runnable: true,
    },
    {
      id: 'f6.2.2',
      lessonId: '6.2',
      front: 'Najnowsza karta każdego klienta (po `issued_at`; przy tej samej dacie wyższy `card_id`) — dokładnie jeden wiersz na klienta.',
      answer: 'WITH r AS (\n  SELECT customer_id, card_id,\n         ROW_NUMBER() OVER (PARTITION BY customer_id ORDER BY issued_at DESC, card_id DESC) AS rn\n  FROM loyalty_cards\n)\nSELECT customer_id, card_id FROM r WHERE rn = 1;',
      why: 'ROW_NUMBER z rozstrzygnięciem remisu; filtr rn = 1 piętro wyżej.',
      runnable: true,
    },
    {
      id: 'f6.2.3',
      lessonId: '6.2',
      front: 'Druga najwyższa **różna** cena w każdej kategorii.',
      answer: 'WITH r AS (\n  SELECT category_id, list_price,\n         DENSE_RANK() OVER (PARTITION BY category_id ORDER BY list_price DESC) AS dr\n  FROM products\n)\nSELECT DISTINCT category_id, list_price FROM r WHERE dr = 2;',
      why: 'DENSE_RANK nie zostawia dziur po remisach.',
      runnable: true,
    },
    {
      id: 'f6.2.4',
      lessonId: '6.2',
      front: 'BigQuery: top 3 produkty w każdym sklepie bez CTE (tabela `store_sales`).',
      answer: 'SELECT *\nFROM store_sales\nQUALIFY ROW_NUMBER() OVER (PARTITION BY store_id ORDER BY revenue DESC) <= 3;',
      why: 'QUALIFY filtruje po funkcjach okna; w Postgresie go nie ma.',
    },
    // 6.3 LAG / LEAD
    {
      id: 'f6.3.1',
      lessonId: '6.3',
      front: 'Obrót miesiąca i obrót miesiąca poprzedniego (`prev_revenue`), z CTE `monthly(month, revenue)`.',
      answer: 'SELECT month, revenue,\n       LAG(revenue) OVER (ORDER BY month) AS prev_revenue\nFROM monthly;',
      why: 'LAG sięga do poprzedniego wiersza w kolejności ORDER BY.',
    },
    {
      id: 'f6.3.2',
      lessonId: '6.3',
      front: 'Cena poprzedniej umowy (`prev_price`) tego samego dostawcy na ten sam produkt.',
      answer: 'SELECT supplier_id, product_id, valid_from, unit_price,\n       LAG(unit_price) OVER (PARTITION BY supplier_id, product_id ORDER BY valid_from) AS prev_price\nFROM contracts;',
      why: 'PARTITION BY pilnuje, żeby nie sięgać do cudzej pary.',
      runnable: true,
    },
    {
      id: 'f6.3.3',
      lessonId: '6.3',
      front: 'Dla każdego zakupu kartą: liczba dni (`gap`) od daty zakupu do daty następnego zakupu tą samą kartą; dla ostatniego zakupu — do 2026-06-30.',
      answer: "SELECT card_id, issued_at,\n       LEAD(issued_at::date, 1, DATE '2026-06-30') OVER (PARTITION BY card_id ORDER BY issued_at)\n         - issued_at::date AS gap\nFROM receipts\nWHERE card_id IS NOT NULL;",
      why: 'Trzeci argument LEAD to wartość, gdy następnego wiersza nie ma.',
      runnable: true,
    },
    // 6.4 Sumy narastające i ramki
    {
      id: 'f6.4.1',
      lessonId: '6.4',
      front: "Saldo punktów karty {card} po każdej transakcji (`balance`), odporne na transakcje z tym samym czasem.",
      answer: "SELECT txn_id, created_at, points,\n       SUM(points) OVER (ORDER BY created_at, txn_id) AS balance\nFROM points_transactions\nWHERE card_id = {card};",
      why: 'Kolumna rozstrzygająca w ORDER BY nie pozwala zsumować remisów razem.',
      runnable: true,
      variants: [
        { card: "289" },
        { card: "383" },
        { card: "238" },
        { card: "97" },
      ],
    },
    {
      id: 'f6.4.2',
      lessonId: '6.4',
      front: 'Ramka: bieżący wiersz i 6 poprzednich.',
      answer: 'AVG(x) OVER (ORDER BY day ROWS BETWEEN 6 PRECEDING AND CURRENT ROW)',
      why: 'ROWS liczy wiersze; 6 PRECEDING + CURRENT ROW = 7.',
    },
    {
      id: 'f6.4.3',
      lessonId: '6.4',
      front: 'Obrót narastająco od stycznia osobno dla każdego sklepu (`ytd`), z CTE `sm(store_id, month, revenue)`.',
      answer: 'SELECT store_id, month, revenue,\n       SUM(revenue) OVER (PARTITION BY store_id ORDER BY month) AS ytd\nFROM sm;',
      why: 'PARTITION BY = osobno dla sklepu, ORDER BY = narastająco po miesiącu.',
    },
    // 6.5 FIRST_VALUE, NTILE, udziały
    {
      id: 'f6.5.1',
      lessonId: '6.5',
      front: 'Przy każdym produkcie nazwa najtańszego produktu w jego kategorii (`cheapest`); przy równej cenie wygrywa niższy `product_id`.',
      answer: 'SELECT product_id, name,\n       FIRST_VALUE(name) OVER (PARTITION BY category_id ORDER BY list_price, product_id) AS cheapest\nFROM products;',
      why: 'FIRST_VALUE bierze kolumnę z pierwszego wiersza okna.',
      runnable: true,
    },
    {
      id: 'f6.5.2',
      lessonId: '6.5',
      front: 'LAST_VALUE, które naprawdę zwraca ostatni wiersz okna.',
      answer: 'LAST_VALUE(x) OVER (\n  PARTITION BY g ORDER BY y\n  ROWS BETWEEN UNBOUNDED PRECEDING AND UNBOUNDED FOLLOWING\n)',
      why: 'Domyślna ramka kończy się na bieżącym wierszu.',
    },
    {
      id: 'f6.5.3',
      lessonId: '6.5',
      front: "Podział produktów na {n} równoliczne grupy po cenie, od najdroższych (`bucket`); przy równej cenie po `product_id`.",
      answer: "SELECT product_id, list_price,\n       NTILE({n}) OVER (ORDER BY list_price DESC, product_id) AS bucket\nFROM products;",
      why: 'NTILE dzieli liczbę wierszy, nie zakres wartości.',
      runnable: true,
      variants: [
        { n: "4" },
        { n: "3" },
        { n: "5" },
      ],
    },
  ],
};
