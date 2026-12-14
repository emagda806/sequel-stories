import type { PathReview } from '../types';

/** Powtórki ścieżki 14: fiszki i pytania quizu wybrane do powtórek. */
export const review14: PathReview = {
  pathId: 14,
  quiz: ['q14.1.1', 'q14.1.3', 'q14.2.1', 'q14.2.3', 'q14.3.1', 'q14.3.2'],
  flashcards: [
    // 14.1 Dostawcy: OTIF
    {
      id: 'f14.1.1',
      lessonId: '14.1',
      front: "Zamówienia o statusie {label}: ilość i termin, ostatnia dostawa i przyjęte sztuki (dostarczone − odrzucone; 0, gdy nie było dostaw).",
      answer: "SELECT o.po_id, o.qty_ordered, o.expected_date,\n       MAX(d.delivered_at) AS last_delivery,\n       COALESCE(SUM(d.qty_delivered - d.qty_rejected), 0) AS qty_good\nFROM purchase_orders AS o\nLEFT JOIN deliveries AS d ON d.po_id = o.po_id\nWHERE o.status IN ({statuses})\nGROUP BY o.po_id, o.qty_ordered, o.expected_date;",
      why: 'Najpierw ziarno „zamówienie”, dopiero potem odsetki.',
      runnable: true,
      variants: [
        { label: "„zrealizowane” albo „częściowo”", statuses: "'zrealizowane', 'częściowo'" },
        { label: "„częściowo”", statuses: "'częściowo'" },
        { label: "„w drodze”", statuses: "'w drodze'" },
        { label: "„anulowane”", statuses: "'anulowane'" },
      ],
    },
    {
      id: 'f14.1.2',
      lessonId: '14.1',
      front: 'Definicja OTIF dla zamówienia.',
      answer: 'na czas: ostatnia dostawa ≤ expected_date\nw całości: dostarczone − odrzucone ≥ zamówione\nOTIF: oba warunki naraz',
      why: 'Zamówienie bez dostawy nie jest na czas: `COALESCE(… , false)`.',
    },
    {
      id: 'f14.1.3',
      lessonId: '14.1',
      front: 'Scalanie dostawców zapisanych z różnym formatem NIP-u.',
      answer: "REGEXP_REPLACE(tax_id, '[^0-9]', '', 'g') AS nip",
      why: 'Grupowanie po `supplier_id` rozbiłoby wyniki jednej firmy na dwie.',
    },
    // 14.2 Zapasy i rotacja
    {
      id: 'f14.2.1',
      lessonId: '14.2',
      front: 'Dni zapasu na koniec czerwca.',
      answer: 'qty_on_hand / (sprzedane sztuki z II kwartału / 91)',
      why: 'Okno sprzedaży i dzielnik muszą do siebie pasować; brak sprzedaży to osobna kategoria.',
    },
    {
      id: 'f14.2.2',
      lessonId: '14.2',
      front: "Średni stan produktu w sieci ze zdjęć stanu {label}: najpierw suma `qty_on_hand` ze wszystkich sklepów dla każdej daty zdjęcia, potem średnia z tych sum (bez zaokrąglania).",
      answer: "SELECT product_id, AVG(units) AS avg_stock\nFROM (SELECT product_id, snapshot_date, SUM(qty_on_hand) AS units\n      FROM inventory_snapshots\n      WHERE snapshot_date BETWEEN '{d1}' AND '{d2}'\n      GROUP BY 1, 2) AS s\nGROUP BY product_id;",
      why: 'Stany sumuje się po sklepach w jednym dniu, ale nie po dniach — po dniach się je uśrednia.',
      runnable: true,
      variants: [
        { label: "od stycznia do czerwca 2026", d1: "2026-01-31", d2: "2026-06-30" },
        { label: "z I kwartału 2026", d1: "2026-01-31", d2: "2026-03-31" },
        { label: "z II kwartału 2026", d1: "2026-04-30", d2: "2026-06-30" },
      ],
    },
    {
      id: 'f14.2.3',
      lessonId: '14.2',
      front: 'Rotacja zapasu.',
      answer: 'sprzedaż w okresie / średni stan w okresie',
      why: 'Rotacja 0,46 na pół roku = zapas starcza na ponad rok.',
    },
    {
      id: 'f14.2.4',
      lessonId: '14.2',
      front: 'Jak wycenić towar, który leży bez sprzedaży?',
      answer: 'Po koszcie zakupu netto z umowy ważnej w dniu stanu.',
      why: 'To zamrożone pieniądze sieci; cena półkowa zawiera marżę i VAT.',
    },
    // 14.3 Sklepy i anomalie
    {
      id: 'f14.3.1',
      lessonId: '14.3',
      front: 'Złączenie sklepu z paragonami i pracownikami bez mnożenia wierszy.',
      answer: 'Każdą tabelę „wiele” zagreguj do poziomu sklepu w osobnym CTE (SUM obrotu, COUNT pracowników), dopiero potem złącz ze `stores`.',
      why: 'Dwa złączenia „jeden do wielu” mnożą się: każdy paragon × każdy pracownik.',
    },
    {
      id: 'f14.3.2',
      lessonId: '14.3',
      front: 'Dni otwarcia sieci, w które sklep nie miał sprzedaży.',
      answer: 'sklepy CROSS JOIN dni sieci (DISTINCT issued_at::date)\nWHERE NOT EXISTS (sprzedaż tego sklepu w tym dniu)',
      why: 'Brakującego dnia nie ma w danych sklepu — GROUP BY go nie pokaże.',
    },
    {
      id: 'f14.3.3',
      lessonId: '14.3',
      front: 'Z-score dziennego obrotu w grupie sklep + dzień tygodnia.',
      answer: '(revenue - AVG(revenue) OVER w) / STDDEV_SAMP(revenue) OVER w\n...\nWINDOW w AS (PARTITION BY store_id, EXTRACT(ISODOW FROM day))',
      why: 'Filtr |z| ≥ 3 w zapytaniu zewnętrznym — funkcji okna nie ma w WHERE.',
    },
    {
      id: 'f14.3.4',
      lessonId: '14.3',
      front: "Kalendarz dni (`day`) {label}.",
      answer: "SELECT g::date AS day\nFROM generate_series(DATE '{d1}', DATE '{d2}', INTERVAL '1 day') AS g;",
      why: 'Pokazuje też dni bez sprzedaży — tych nie ma w paragonach.',
      runnable: true,
      variants: [
        { label: "od 1 stycznia do 30 czerwca 2026", d1: "2026-01-01", d2: "2026-06-30" },
        { label: "lutego 2026", d1: "2026-02-01", d2: "2026-02-28" },
        { label: "IV kwartału 2025", d1: "2025-10-01", d2: "2025-12-31" },
      ],
    },
  ],
};
