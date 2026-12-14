import type { PathReview } from '../types';

/** Powtórki ścieżki 3: fiszki składniowe i pytania quizu wybrane do powtórek. */
export const review03: PathReview = {
  pathId: 3,
  quiz: ['q3.1.3', 'q3.1.4', 'q3.2.4', 'q3.2.2', 'q3.3.4', 'q3.3.2', 'q3.4.2', 'q3.4.5'],
  flashcards: [
    // 3.1 Funkcje agregujące
    {
      id: 'f3.1.1',
      lessonId: '3.1',
      front: 'Jeden wiersz o wszystkich paragonach: liczba (`receipts`), suma (`revenue`) i średnia kwota (`avg_receipt`, 2 miejsca) z `total_amount`, pierwsza i ostatnia sprzedaż (`issued_at`).',
      answer: 'SELECT COUNT(*)                    AS receipts,\n       SUM(total_amount)           AS revenue,\n       ROUND(AVG(total_amount), 2) AS avg_receipt,\n       MIN(issued_at)              AS first_sale,\n       MAX(issued_at)              AS last_sale\nFROM receipts;',
      why: 'Agregat bez GROUP BY zwija całą tabelę do jednego wiersza.',
      runnable: true,
    },
    {
      id: 'f3.1.2',
      lessonId: '3.1',
      front: 'W jednym wierszu: wszystkie paragony, paragony z kartą (`card_id`) i liczba różnych kart.',
      answer: 'SELECT COUNT(*)                AS all_receipts,\n       COUNT(card_id)          AS with_card,\n       COUNT(DISTINCT card_id) AS distinct_cards\nFROM receipts;',
      why: '`COUNT(*)` liczy wiersze, `COUNT(kolumna)` pomija NULL-e, `COUNT(DISTINCT)` liczy różne wartości.',
      runnable: true,
    },
    {
      id: 'f3.1.3',
      lessonId: '3.1',
      front: 'Ilu klientów nie podało e-maila (`email`)?',
      answer: 'SELECT COUNT(*) AS without_email\nFROM customers\nWHERE email IS NULL;',
      why: '`COUNT(email)` liczyłby tylko wypełnione adresy, więc najpierw filtr, potem `COUNT(*)`.',
      runnable: true,
    },
    {
      id: 'f3.1.4',
      lessonId: '3.1',
      front: 'Ilu **różnych** klientów (`customer_id`) ma karty lojalnościowe?',
      answer: 'SELECT COUNT(DISTINCT customer_id) AS customers\nFROM loyalty_cards;',
      why: 'Klient może mieć kilka kart, więc liczysz różne `customer_id`.',
      runnable: true,
    },

    // 3.2 GROUP BY
    {
      id: 'f3.2.1',
      lessonId: '3.2',
      front: 'Dla każdego sklepu (`store_id`): liczba paragonów (`receipts`) i obrót (`revenue`).',
      answer: 'SELECT store_id,\n       COUNT(*)          AS receipts,\n       SUM(total_amount) AS revenue\nFROM receipts\nGROUP BY store_id;',
      why: 'Każda kolumna w SELECT poza agregatami musi być w `GROUP BY`.',
      runnable: true,
    },
    {
      id: 'f3.2.2',
      lessonId: '3.2',
      front: "Liczba paragonów w każdym {label} (`period` — data początku), chronologicznie.",
      answer: "SELECT DATE_TRUNC('{unit}', issued_at)::date AS period,\n       COUNT(*) AS receipts\nFROM receipts\nGROUP BY DATE_TRUNC('{unit}', issued_at)::date\nORDER BY period;",
      why: "Grupujesz po wyrażeniu z pełną datą, a nie po `EXTRACT(…)` — inaczej zlejesz te same okresy z różnych lat.",
      runnable: true,
      variants: [
        { label: "miesiącu", unit: "month" },
        { label: "kwartale", unit: "quarter" },
        { label: "tygodniu", unit: "week" },
        { label: "roku", unit: "year" },
      ],
    },
    {
      id: 'f3.2.3',
      lessonId: '3.2',
      front: 'Liczba paragonów dla każdej kombinacji sklepu (`store_id`) i metody płatności (`payment_method`).',
      answer: 'SELECT store_id, payment_method, COUNT(*) AS receipts\nFROM receipts\nGROUP BY store_id, payment_method;',
      why: 'Kilka kolumn w `GROUP BY` = jedna grupa na każdą istniejącą kombinację.',
      runnable: true,
    },
    {
      id: 'f3.2.4',
      lessonId: '3.2',
      front: "Obrót (`revenue`) każdego sklepu w {label}, od największego.",
      answer: "SELECT store_id, SUM(total_amount) AS revenue\nFROM receipts\nWHERE issued_at >= '{d1}'\n  AND issued_at < '{d2}'\nGROUP BY store_id\nORDER BY revenue DESC;",
      why: '`WHERE` filtruje wiersze przed grupowaniem, a `ORDER BY` może użyć aliasu z SELECT.',
      runnable: true,
      variants: [
        { label: "2026 roku", d1: "2026-01-01", d2: "2027-01-01" },
        { label: "2025 roku", d1: "2025-01-01", d2: "2026-01-01" },
        { label: "I kwartale 2026", d1: "2026-01-01", d2: "2026-04-01" },
        { label: "grudniu 2025", d1: "2025-12-01", d2: "2026-01-01" },
      ],
    },

    // 3.3 HAVING
    {
      id: 'f3.3.1',
      lessonId: '3.3',
      front: "Kategorie (`category_id`) z ponad {n} produktami i liczba produktów.",
      answer: "SELECT category_id, COUNT(*) AS products\nFROM products\nGROUP BY category_id\nHAVING COUNT(*) > {n};",
      why: '`HAVING` filtruje grupy po agregacji; agregatu nie wolno użyć w `WHERE`.',
      runnable: true,
      variants: [
        { n: "10" },
        { n: "12" },
        { n: "8" },
      ],
    },
    {
      id: 'f3.3.2',
      lessonId: '3.3',
      front: "Karty (`card_id`), którymi w 2026 zapłacono co najmniej {n} razy, z liczbą paragonów.",
      answer: "SELECT card_id, COUNT(*) AS receipts\nFROM receipts\nWHERE issued_at >= '2026-01-01'\n  AND card_id IS NOT NULL\nGROUP BY card_id\nHAVING COUNT(*) >= {n};",
      why: 'Warunki na wiersze idą do `WHERE`, warunek na liczbę w grupie do `HAVING`.',
      runnable: true,
      variants: [
        { n: "15" },
        { n: "12" },
        { n: "17" },
      ],
    },
    {
      id: 'f3.3.3',
      lessonId: '3.3',
      front: 'Nazwy produktów (`name`), które występują więcej niż raz.',
      answer: 'SELECT name, COUNT(*) AS copies\nFROM products\nGROUP BY name\nHAVING COUNT(*) > 1;',
      why: 'Klasyczne szukanie duplikatów: grupa po kluczu i `HAVING COUNT(*) > 1`.',
      runnable: true,
    },
    {
      id: 'f3.3.4',
      lessonId: '3.3',
      front: 'Napisz kolejność, w jakiej baza **wykonuje** klauzule zapytania z GROUP BY i HAVING.',
      answer: 'FROM → WHERE → GROUP BY → HAVING → SELECT → ORDER BY → LIMIT',
      why: 'Dlatego alias z SELECT nie działa w `WHERE`, a w `ORDER BY` już tak.',
    },

    // 3.4 Agregacja warunkowa
    {
      id: 'f3.4.1',
      lessonId: '3.4',
      front: "Dla każdego sklepu: wszystkie paragony, paragony metodą „{m1}” (`{c1}`) i „{m2}” (`{c2}`) — w jednym zapytaniu, zapisem Postgresa.",
      answer: "SELECT store_id,\n       COUNT(*) AS all_receipts,\n       COUNT(*) FILTER (WHERE payment_method = '{m1}') AS {c1},\n       COUNT(*) FILTER (WHERE payment_method = '{m2}') AS {c2}\nFROM receipts\nGROUP BY store_id;",
      why: '`FILTER (WHERE …)` zawęża jeden agregat, nie całe zapytanie.',
      runnable: true,
      variants: [
        { m1: "gotówka", c1: "cash", m2: "BLIK", c2: "blik" },
        { m1: "karta", c1: "card", m2: "BLIK", c2: "blik" },
        { m1: "karta", c1: "card", m2: "gotówka", c2: "cash" },
      ],
    },
    {
      id: 'f3.4.2',
      lessonId: '3.4',
      front: 'Liczba paragonów BLIK w każdym sklepie zapisem, który działa w każdej bazie (bez FILTER).',
      answer: "SELECT store_id,\n       SUM(CASE WHEN payment_method = 'BLIK' THEN 1 ELSE 0 END) AS blik\nFROM receipts\nGROUP BY store_id;",
      why: 'CASE zamienia pasujący wiersz na 1, a resztę na 0, więc suma jest liczbą pasujących.',
      runnable: true,
    },
    {
      id: 'f3.4.3',
      lessonId: '3.4',
      front: 'Odsetek paragonów z kartą (`card_id`) w każdym sklepie, z 1 miejscem po przecinku (`card_share_pct`).',
      answer: 'SELECT store_id,\n       ROUND(100.0 * COUNT(card_id) / COUNT(*), 1) AS card_share_pct\nFROM receipts\nGROUP BY store_id;',
      why: '`100.0` wymusza dzielenie dziesiętne; `100 *` dałoby dzielenie całkowite.',
      runnable: true,
    },
    {
      id: 'f3.4.4',
      lessonId: '3.4',
      front: 'Liczba anulowanych zamówień (`status = \'anulowane\'`) każdego dostawcy (`supplier_id`), z zerem, gdy nie było.',
      answer: "SELECT supplier_id,\n       COUNT(*) FILTER (WHERE status = 'anulowane') AS cancelled\nFROM purchase_orders\nGROUP BY supplier_id;",
      why: '`WHERE status = …` wyrzuciłoby dostawców bez anulowań; FILTER zostawia ich z zerem.',
      runnable: true,
    },
    {
      id: 'f3.4.5',
      lessonId: '3.4',
      front: 'Liczba paragonów z kartą w grupie — zapis z **BigQuery**.',
      answer: 'COUNTIF(card_id IS NOT NULL)',
      why: '`COUNTIF(warunek)` to w BigQuery odpowiednik `COUNT(*) FILTER (WHERE …)`.',
    },
  ],
};
