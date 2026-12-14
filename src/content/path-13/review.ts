import type { PathReview } from '../types';

/** Powtórki ścieżki 13: fiszki i pytania quizu wybrane do powtórek. */
export const review13: PathReview = {
  pathId: 13,
  quiz: ['q13.1.1', 'q13.1.3', 'q13.2.1', 'q13.2.4', 'q13.3.1', 'q13.3.3', 'q13.4.1', 'q13.4.3'],
  flashcards: [
    // 13.1 Pareto i klasy ABC
    {
      id: 'f13.1.1',
      lessonId: '13.1',
      front: "Obrót produktów od {d} z pozycji paragonów (ilość × cena − rabat), tylko produkty sprzedane.",
      answer: "SELECT i.product_id,\n       SUM(i.quantity * i.unit_price - i.discount_amount) AS revenue\nFROM receipt_items AS i\nJOIN receipts AS r ON r.receipt_id = i.receipt_id\nWHERE r.issued_at >= '{d}'\nGROUP BY i.product_id\nORDER BY revenue DESC;",
      why: 'Cena z paragonu i rabat z `discount_amount` — nie cena katalogowa.',
      runnable: true,
      variants: [
        { d: "2025-07-01" },
        { d: "2026-01-01" },
        { d: "2026-06-01" },
      ],
    },
    {
      id: 'f13.1.2',
      lessonId: '13.1',
      front: 'Udział skumulowany produktu w obrocie (Pareto).',
      answer: '100 * SUM(revenue) OVER (ORDER BY revenue DESC, product_id)\n    / SUM(revenue) OVER ()',
      why: 'Drugi klucz sortowania usuwa remisy ramki RANGE.',
    },
    {
      id: 'f13.1.3',
      lessonId: '13.1',
      front: 'Klasy ABC z udziału skumulowanego.',
      answer: "CASE WHEN cum_share <= 80 THEN 'A' WHEN cum_share <= 95 THEN 'B' ELSE 'C' END",
      why: 'A — pierwsze 80% obrotu, B — do 95%, C — reszta.',
    },
    {
      id: 'f13.1.4',
      lessonId: '13.1',
      front: 'Czy klasa C oznacza produkt do wycofania?',
      answer: 'Nie. To kandydat do przeglądu: sprawdź marżę, rolę w koszyku, sezonowość i to, czy produkt nie jest nowy.',
      why: 'ABC mierzy tylko obrót.',
    },
    // 13.2 Co kupuje się razem
    {
      id: 'f13.2.1',
      lessonId: '13.2',
      front: 'Pary produktów z jednego paragonu i liczba paragonów z parą (`together`): każda para raz (mniejszy `product_id` pierwszy), produkt liczony raz na paragon.',
      answer: 'WITH rp AS (SELECT DISTINCT receipt_id, product_id FROM receipt_items)\nSELECT a.product_id, b.product_id, COUNT(*) AS together\nFROM rp AS a\nJOIN rp AS b ON b.receipt_id = a.receipt_id\n            AND b.product_id > a.product_id\nGROUP BY 1, 2;',
      why: 'DISTINCT usuwa zdublowane pozycje, `>` — odwrócone pary i pary (X, X).',
      runnable: true,
    },
    {
      id: 'f13.2.2',
      lessonId: '13.2',
      front: 'Wsparcie, ufność A → B i lift.',
      answer: 'wsparcie = razem / wszystkie paragony\nufność = razem / paragony z A\nlift = razem · wszystkie / (paragony z A · paragony z B)',
      why: 'Lift 1 = brak związku; powyżej 1 — przyciąganie.',
    },
    {
      id: 'f13.2.3',
      lessonId: '13.2',
      front: 'Dlaczego para z liftem 2,7 z 20 paragonów to słaba rekomendacja?',
      answer: 'Przy małej liczności lift jest niestabilny i może być przypadkiem; dotyczy też niewielu klientów.',
      why: 'Ustal minimalną liczbę wspólnych paragonów i czytaj lift razem z nią.',
    },
    // 13.3 Efekt promocji
    {
      id: 'f13.3.1',
      lessonId: '13.3',
      front: 'Sprzedaż w promocji i 28 dni przed nią — jedno złączenie.',
      answer: 'LEFT JOIN s ON s.product_id = p.product_id\n           AND s.issued_at >= p.starts_on - 28\n           AND s.issued_at < p.ends_on + 1\n...\nSUM(s.quantity) FILTER (WHERE s.issued_at >= p.starts_on) AS units_promo,\nSUM(s.quantity) FILTER (WHERE s.issued_at < p.starts_on) AS units_before',
      why: 'Półotwarty koniec `< ends_on + 1` nie gubi ostatniego dnia promocji.',
    },
    {
      id: 'f13.3.2',
      lessonId: '13.3',
      front: 'Uplift promocji.',
      answer: '(units_promo / days) / NULLIF(units_before / 28, 0)',
      why: 'Sprzedaż dzienna, bo okresy mają różne długości; NULLIF chroni przed dzieleniem przez zero.',
    },
    {
      id: 'f13.3.3',
      lessonId: '13.3',
      front: 'Uplift wielu promocji razem.',
      answer: 'SUM(units_promo / days) / SUM(units_before / 28)',
      why: 'Iloraz sum zamiast średniej upliftów — promocje z bazą bliską zera nie dominują.',
    },
    {
      id: 'f13.3.4',
      lessonId: '13.3',
      front: 'Co to jest dołek po promocji?',
      answer: 'Spadek sprzedaży poniżej bazy tuż po promocji, bo klienci zrobili zapasy. Mierzysz go, porównując 28 dni po z 28 dniami przed.',
      why: 'Efekt netto promocji = wzrost w promocji − dołek po niej.',
    },
    // 13.4 Marki własne
    {
      id: 'f13.4.1',
      lessonId: '13.4',
      front: 'Marża procentowa: koszt netto z umowy, cena katalogowa brutto.',
      answer: '100 * (1 - unit_cost / (list_price / (1 + vat_rate)))',
      why: 'Najpierw zdejmij VAT z ceny sprzedaży.',
    },
    {
      id: 'f13.4.2',
      lessonId: '13.4',
      front: 'Koszt produktu (`unit_cost`) z umów ważnych 2026-06-30; gdy ważnych umów jest kilka — najniższa cena. Jeden wiersz na produkt.',
      answer: "SELECT product_id, MIN(unit_price) AS unit_cost\nFROM contracts\nWHERE DATE '2026-06-30' BETWEEN valid_from AND valid_to\nGROUP BY product_id;",
      why: 'Kilka umów naraz zdublowałoby produkty w złączeniu.',
      runnable: true,
    },
    {
      id: 'f13.4.3',
      lessonId: '13.4',
      front: 'Nazwa produktu bez marki (do dopasowania odpowiedników).',
      answer: "TRIM(REPLACE(name, brand, ''))",
      why: 'Działa, gdy nazwa zawsze kończy się marką; inaczej potrzebny jest słownik odpowiedników.',
    },
    {
      id: 'f13.4.4',
      lessonId: '13.4',
      front: 'Marża a narzut.',
      answer: 'marża = 1 − koszt / cena (netto)\nnarzut = cena / koszt − 1',
      why: 'Koszt 4 zł, cena netto 5 zł: marża 20%, narzut 25%.',
    },
  ],
};
