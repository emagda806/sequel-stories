import type { PathReview } from '../types';

/** Powtórki ścieżki 15: fiszki i pytania quizu wybrane do powtórek. */
export const review15: PathReview = {
  pathId: 15,
  quiz: ['q15.1.1', 'q15.1.2', 'q15.2.1', 'q15.2.2', 'q15.3.1', 'q15.3.2', 'q15.4.2', 'q15.4.3'],
  flashcards: [
    // 15.1 Model gwiazdy i ziarno
    {
      id: 'f15.1.1',
      lessonId: '15.1',
      front: 'Co to jest ziarno (grain) tabeli faktów?',
      answer: 'To, czemu odpowiada jeden wiersz, np. „jedna pozycja paragonu”.',
      why: 'Bez ustalonego ziarna nie wiadomo, co wolno sumować ani jak łączyć tabelę z wymiarami.',
    },
    {
      id: 'f15.1.2',
      lessonId: '15.1',
      front: 'Ziarno pozycji paragonu: policz wiersze `receipt_items`, różne pary (`receipt_id`, `line_no`) i różne pary (`receipt_id`, `product_id`).',
      answer: 'SELECT COUNT(*) AS row_count,\n       COUNT(DISTINCT (receipt_id, line_no)) AS by_line,\n       COUNT(DISTINCT (receipt_id, product_id)) AS by_product\nFROM receipt_items;',
      why: 'Mniej par niż wierszy = ten sam produkt bywa na paragonie dwa razy; kluczem jest line_no.',
      runnable: true,
    },
    {
      id: 'f15.1.3',
      lessonId: '15.1',
      front: 'Fakty a wymiary w modelu gwiazdy.',
      answer: 'fakty: zdarzenia i liczby (sprzedaż, ilość), klucze do wymiarów\nwymiary: opisy (produkt, sklep, data, klient), po których się filtruje i grupuje',
      why: 'Power BI filtruje z wymiarów do faktów — relacja jeden do wielu.',
    },
    // 15.2 Tabela kalendarza
    {
      id: 'f15.2.1',
      lessonId: '15.2',
      front: "Kalendarz dzień po dniu {label} z numerem dnia tygodnia ISODOW jako liczbą całkowitą.",
      answer: "SELECT g::date AS date,\n       EXTRACT(ISODOW FROM g)::int AS isodow\nFROM generate_series(DATE '{d1}', DATE '{d2}', INTERVAL '1 day') AS g;",
      why: 'Kalendarz ma też dni bez sprzedaży — dzięki niemu luki są widoczne.',
      runnable: true,
      variants: [
        { label: "od 2025-01-01 do 2026-06-30 (cały okres paragonów)", d1: "2025-01-01", d2: "2026-06-30" },
        { label: "od 2025-09-01 do 2026-06-30 (okres aplikacji)", d1: "2025-09-01", d2: "2026-06-30" },
        { label: "grudnia 2025", d1: "2025-12-01", d2: "2025-12-31" },
      ],
    },
    {
      id: 'f15.2.2',
      lessonId: '15.2',
      front: 'DOW a ISODOW.',
      answer: 'DOW: niedziela = 0, sobota = 6\nISODOW: poniedziałek = 1, niedziela = 7',
      why: 'Weekend to ISODOW IN (6, 7); z DOW łatwo pomylić niedzielę.',
    },
    {
      id: 'f15.2.3',
      lessonId: '15.2',
      front: 'Flaga dnia handlowego w kalendarzu.',
      answer: 'EXISTS (SELECT 1 FROM receipts AS r WHERE r.issued_at::date = g::date) AS is_trading_day',
      why: 'Obrót na dzień handlowy porównuje miesiące o różnej liczbie dni otwarcia.',
    },
    // 15.3 Widoki pod raport
    {
      id: 'f15.3.1',
      lessonId: '15.3',
      front: 'Po co raportowi widoki zamiast surowych tabel?',
      answer: 'Jedna definicja kolumn i miar w bazie, czytelne nazwy, mniej logiki w Power BI.',
      why: 'Każda zmiana definicji trafia do wszystkich raportów naraz.',
    },
    {
      id: 'f15.3.2',
      lessonId: '15.3',
      front: 'Klient w widoku faktów: jak dołączyć kartę?',
      answer: 'LEFT JOIN loyalty_cards AS lc ON lc.card_id = r.card_id\n-- lc.customer_id; NULL dla paragonów bez karty',
      why: 'Zwykły JOIN wyrzuci sprzedaż bez karty, a card_id to nie klient (klient może mieć dwie karty).',
    },
    {
      id: 'f15.3.3',
      lessonId: '15.3',
      front: 'Dwie tabele o różnym ziarnie w jednym widoku dziennym.',
      answer: 'Każdą zagreguj osobno do (dzień, sklep) w CTE, potem złącz gotowe wyniki.',
      why: 'Złączenie przed agregacją powiela paragony przez liczbę pozycji.',
    },
    // 15.4 SQL a DAX
    {
      id: 'f15.4.1',
      lessonId: '15.4',
      front: 'Kontekst filtra komórki w Power BI — po SQL-owemu.',
      answer: 'fragmentatory i filtry → WHERE\nwiersze i kolumny wizualizacji → GROUP BY',
      why: 'Miara nie ma własnego GROUP BY — dostaje go z raportu.',
    },
    {
      id: 'f15.4.2',
      lessonId: '15.4',
      front: 'CALCULATE([Obrót], ALL(stores[city])) w SQL.',
      answer: 'SUM(SUM(total_amount)) OVER ()\n-- po WHERE (fragmentatory zostają) i GROUP BY city',
      why: 'ALL zdejmuje filtr tylko z podanej kolumny.',
    },
    {
      id: 'f15.4.3',
      lessonId: '15.4',
      front: 'CALCULATE(…, kol = "x") a CALCULATE(…, KEEPFILTERS(kol = "x")).',
      answer: 'bez KEEPFILTERS: filtr x zastępuje filtr wiersza na tej kolumnie\nz KEEPFILTERS: oba filtry naraz, jak SUM(…) FILTER (WHERE kol = \'x\') w grupie',
      why: 'Stąd „BLIK” w wierszu „gotówka”.',
    },
    {
      id: 'f15.4.4',
      lessonId: '15.4',
      front: 'Kolumna wyliczana a miara.',
      answer: 'kolumna: liczona dla wiersza przy odświeżeniu (jak kolumna w SELECT widoku)\nmiara: agregat liczony w każdej komórce od nowa',
      why: 'Wiersz sumy to miara bez filtra wiersza, a nie suma komórek.',
    },
  ],
};
