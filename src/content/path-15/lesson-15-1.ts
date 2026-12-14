import type { Lesson } from '../types';

const GRAIN = `SELECT COUNT(*) AS row_count,
       COUNT(DISTINCT (receipt_id, line_no)) AS distinct_lines,
       COUNT(DISTINCT (receipt_id, product_id)) AS distinct_receipt_products
FROM receipt_items;`;

export const DIM_PRODUCT = `SELECT p.product_id,
       p.name AS product_name,
       COALESCE(p.brand, 'bez marki') AS brand,
       COALESCE(c.name, 'bez kategorii') AS subcategory,
       COALESCE(ppc.name, pc.name, c.name, 'bez kategorii') AS category,
       p.brand = 'Marka Truskaweczka' AND p.brand IS NOT NULL AS is_private_label,
       p.is_active
FROM products AS p
LEFT JOIN categories AS c ON c.category_id = p.category_id
LEFT JOIN categories AS pc ON pc.category_id = c.parent_category_id
LEFT JOIN categories AS ppc ON ppc.category_id = pc.parent_category_id`;

const DIM_PRODUCT_Q = `${DIM_PRODUCT}
ORDER BY p.product_id;`;

export const FACT_SALES = `SELECT i.receipt_id,
       i.line_no,
       r.issued_at::date AS date_key,
       r.store_id,
       i.product_id,
       lc.customer_id,
       i.quantity,
       i.quantity * i.unit_price - i.discount_amount AS sales_value,
       i.discount_amount
FROM receipt_items AS i
JOIN receipts AS r ON r.receipt_id = i.receipt_id
LEFT JOIN loyalty_cards AS lc ON lc.card_id = r.card_id`;

const FACT_JUNE = `${FACT_SALES}
WHERE r.issued_at >= '2026-06-01'
ORDER BY i.receipt_id, i.line_no;`;

export const lesson151: Lesson = {
  id: '15.1',
  title: 'Model gwiazdy i ziarno tabeli',
  summary: 'Fakty i wymiary, ziarno (co znaczy jeden wiersz), sprawdzanie ziarna w SQL, spłaszczanie hierarchii kategorii, tabela faktów sprzedaży na poziomie pozycji.',
  sprite: 'star',
  card: {
    intro:
      'Power BI najlepiej działa na **modelu gwiazdy**: w środku **tabela faktów** (zdarzenia: sprzedaż, dostawy), dookoła **wymiary** (opisy: produkt, sklep, data, klient). Fakty mają klucze do wymiarów i liczby do sumowania; wymiary mają po jednym wierszu na obiekt i kolumny do filtrowania.\n\nNajważniejsza decyzja przy tabeli faktów to **ziarno** (*grain*): co znaczy jeden wiersz. „Jedna pozycja paragonu” to inne ziarno niż „jeden paragon” czy „sklep i dzień”. Ziarno mówi, które miary można bezpiecznie sumować i z którymi wymiarami tabela się łączy.\n\nAnalityk przygotowuje to w SQL: sprawdza ziarno, spłaszcza hierarchie (kategoria → podkategoria) do jednego wymiaru i składa fakty z kluczami.',
    blocks: [
      {
        kind: 'table',
        headers: ['Tabela', 'Rodzaj', 'Ziarno'],
        rows: [
          ['fact_sales', 'fakty', 'jedna pozycja paragonu (`receipt_id`, `line_no`)'],
          ['dim_product', 'wymiar', 'jeden produkt (z kategorią i podkategorią w kolumnach)'],
          ['dim_store', 'wymiar', 'jeden sklep'],
          ['dim_date', 'wymiar', 'jeden dzień (lekcja 15.2)'],
          ['dim_customer', 'wymiar', 'jeden klient (nie karta!)'],
        ],
      },
      { kind: 'syntax', code: "-- sprawdzenie ziarna: czy klucz jest unikalny?\nSELECT COUNT(*), COUNT(DISTINCT (receipt_id, line_no)) FROM receipt_items;\n\n-- spłaszczenie hierarchii: każdy poziom drzewa to jeden LEFT JOIN\nFROM products AS p\nLEFT JOIN categories AS c   ON c.category_id   = p.category_id\nLEFT JOIN categories AS pc  ON pc.category_id  = c.parent_category_id\nLEFT JOIN categories AS ppc ON ppc.category_id = pc.parent_category_id\n-- kategoria główna: pierwsza niepusta od góry\nCOALESCE(ppc.name, pc.name, c.name)" },
      {
        kind: 'why',
        title: 'Miary addytywne, póładdytywne i nieaddytywne',
        text: '**Addytywne** sumują się po wszystkim (wartość sprzedaży, sztuki). **Póładdytywne** sumują się po niektórych wymiarach (stan magazynu: po sklepach tak, po czasie nie — lekcja 14.2). **Nieaddytywne** nie sumują się nigdy (cena, marża %, średni koszyk) — liczy się je z sum w mierze. Kolumna `total_amount` paragonu w tabeli pozycji staje się „nieaddytywna”: powtarza się na każdej pozycji.',
      },
      {
        kind: 'pitfall',
        text: 'Drzewo kategorii ma różną głębokość: zwykle 2 poziomy (Mleko i śmietana → Nabiał), ale sery, kawa i herbata mają 3 (Sery żółte → Sery → Nabiał). `pc.name` dałoby dla nich „Sery”, a nie kategorię główną. Do tego 5 produktów nie ma kategorii wcale — zwykły JOIN je zgubi. Stąd same LEFT JOIN-y i `COALESCE` od najwyższego poziomu.',
      },
      {
        kind: 'pitfall',
        text: 'Klucz klienta w faktach bierz przez kartę (`LEFT JOIN loyalty_cards`). Zwykły JOIN wyrzuci zakupy bez karty — prawie połowę sprzedaży.',
      },
    ],
  },
  quiz: [
    {
      id: 'q15.1.1',
      kind: 'gap',
      prompt: 'Uzupełnij wymiar produktu ze spłaszczoną hierarchią kategorii.',
      template: 'SELECT p.product_id, c.name AS subcategory,\n       COALESCE(pc.name, c.name) AS category\nFROM products AS p\n{{0}} categories AS c ON c.category_id = p.category_id\nLEFT JOIN categories AS pc ON pc.category_id = c.{{1}};',
      gaps: [
        { options: ['LEFT JOIN', 'JOIN', 'CROSS JOIN'], answer: 'LEFT JOIN', why: { JOIN: 'Zgubi 5 produktów bez kategorii (category_id = NULL).', 'CROSS JOIN': 'Połączy każdy produkt z każdą kategorią.' } },
        { options: ['parent_category_id', 'category_id', 'name'], answer: 'parent_category_id', why: { category_id: 'To złączenie kategorii z samą sobą — „nadrzędna” byłaby tą samą kategorią.', name: 'Złączenie po nazwie z identyfikatorem nie ma sensu.' } },
      ],
      explanation: 'Self-join tabeli kategorii: `c` to kategoria produktu, `pc` — jej rodzic. Przy drzewie trzypoziomowym dochodzi trzeci LEFT JOIN (dziadek).',
    },
    {
      id: 'q15.1.2',
      kind: 'choice',
      prompt: 'Co jest ziarnem tabeli `receipt_items`?',
      options: [
        { text: 'Jedna pozycja paragonu: para (`receipt_id`, `line_no`).', correct: true, why: 'Ta para jest kluczem głównym i jest unikalna.' },
        { text: 'Jeden produkt na paragonie: (`receipt_id`, `product_id`).', why: 'Ten sam produkt bywa na paragonie w dwóch pozycjach — 18 takich przypadków.' },
        { text: 'Jeden paragon.', why: 'Paragon ma zwykle kilka pozycji.' },
      ],
      explanation: 'Ziarno sprawdzasz, porównując `COUNT(*)` z `COUNT(DISTINCT klucz)`.',
    },
    {
      id: 'q15.1.3',
      kind: 'choice',
      prompt: 'Do tabeli faktów na poziomie pozycji dołączono kolumnę `total_amount` z paragonu. Co się stanie, gdy Power BI ją zsumuje?',
      options: [
        { text: 'Paragon z 5 pozycjami zostanie policzony 5 razy — obrót będzie zawyżony.', correct: true, why: 'Wartość z wyższego ziarna powtarza się na każdym wierszu niższego.' },
        { text: 'Nic — suma będzie poprawna.', why: 'Poprawna byłaby tylko przy jednej pozycji na paragon.' },
        { text: 'Power BI sam usunie duplikaty.', why: 'Nie usunie — sumuje to, co jest w kolumnie.' },
      ],
      explanation: 'Każda kolumna w faktach musi pasować do ziarna. Wartość paragonu albo licz z pozycji, albo trzymaj w osobnej tabeli paragonów.',
    },
    {
      id: 'q15.1.4',
      kind: 'choice',
      prompt: 'Która miara jest póładdytywna?',
      options: [
        { text: 'Stan magazynu na koniec miesiąca.', correct: true, why: 'Po sklepach się sumuje, po miesiącach — nie.' },
        { text: 'Liczba sprzedanych sztuk.', why: 'Sumuje się po wszystkich wymiarach — addytywna.' },
        { text: 'Marża procentowa.', why: 'Nie sumuje się po żadnym wymiarze — nieaddytywna.' },
      ],
      explanation: 'Typ miary decyduje, jak ją agregować: suma, ostatnia wartość czy iloraz sum.',
    },
    {
      id: 'q15.1.5',
      kind: 'bug',
      prompt: 'Tabela faktów sprzedaży ma 4905 paragonów zamiast 8893. Który fragment jest błędny?',
      fragments: [
        'SELECT i.receipt_id, i.line_no, r.store_id, lc.customer_id,\n       i.quantity * i.unit_price - i.discount_amount AS sales_value\nFROM receipt_items AS i\n',
        'JOIN receipts AS r ON r.receipt_id = i.receipt_id\n',
        'JOIN loyalty_cards AS lc ON lc.card_id = r.card_id;',
      ],
      bugIndex: 2,
      fixedSql: 'LEFT JOIN loyalty_cards AS lc ON lc.card_id = r.card_id;',
      fragmentWhy: { 0: 'Lista kolumn i wartość sprzedaży są dobre.', 1: 'Każda pozycja ma paragon — tu JOIN jest bezpieczny.' },
      explanation: 'Klient jest opcjonalny: zakup bez karty to wciąż sprzedaż. Klucz klienta będzie wtedy pusty.',
    },
    {
      id: 'q15.1.6',
      kind: 'choice',
      prompt: 'Dlaczego w modelu gwiazdy kategoria i podkategoria są kolumnami wymiaru produktu, a nie osobnymi tabelami?',
      options: [
        { text: 'Bo jedna tabela wymiaru upraszcza model i filtry: każdy filtr produktowy idzie jedną relacją do faktów.', correct: true, why: 'Gwiazda zamiast „płatka śniegu” — mniej relacji, szybszy i prostszy model.' },
        { text: 'Bo Power BI nie obsługuje relacji między wymiarami.', why: 'Obsługuje, ale łańcuchy relacji komplikują model i spowalniają go.' },
        { text: 'Bo kategorie się nie zmieniają.', why: 'To nie ma znaczenia dla wyboru struktury.' },
      ],
      explanation: 'Model „płatka śniegu” (wymiary łączone z wymiarami) spłaszcza się w SQL przed wczytaniem do Power BI.',
    },
  ],
  problems: [
    {
      id: 'p15.1.1',
      title: 'Jakie jest ziarno',
      difficulty: 1,
      story: 'Zanim zespół BI zbuduje model, chce mieć pewność, co znaczy jeden wiersz `receipt_items`.',
      task: 'Zwróć jeden wiersz: `row_count` (liczba wierszy `receipt_items`), `distinct_lines` (liczba różnych par `receipt_id`, `line_no`) i `distinct_receipt_products` (liczba różnych par `receipt_id`, `product_id`).',
      hints: ['`COUNT(DISTINCT (a, b))` liczy różne pary.'],
      solution: GRAIN,
      ordered: false,
      wrongSolutions: [GRAIN.replace('COUNT(DISTINCT (receipt_id, product_id))', 'COUNT(DISTINCT product_id)')],
      insight: {
        id: 'p15.1.1.insight',
        kind: 'choice',
        prompt: 'Wiersze: 36 815, różne pozycje: 36 815, różne pary paragon–produkt: 36 797. Jakie ziarno przyjąć dla faktów sprzedaży?',
        options: [
          { text: 'Pozycja paragonu (`receipt_id`, `line_no`) — jest unikalna; para paragon–produkt nie jest.', correct: true, why: '18 par paragon–produkt powtarza się w dwóch pozycjach.' },
          { text: 'Para paragon–produkt — i usunąć duplikaty.', why: 'To nie duplikaty, tylko dwie prawdziwe pozycje; usunięcie zaniżyłoby sprzedaż.' },
          { text: 'Paragon.', why: 'Stracisz informację o produktach.' },
        ],
        explanation: 'Ziarno wybiera się najniższe potrzebne do analiz — z pozycji da się policzyć paragon, odwrotnie nie.',
      },
    },
    {
      id: 'p15.1.2',
      title: 'Wymiar produktu',
      difficulty: 2,
      story: 'Zespół BI potrzebuje płaskiej tabeli produktów z kategorią i podkategorią w kolumnach.',
      task: 'Zwróć dla każdego produktu: `product_id`, `product_name`, `brand` (`bez marki`, gdy brak), `subcategory` (kategoria produktu), `category` (kategoria główna, czyli najwyższy poziom drzewa; drzewo ma 2 albo 3 poziomy); w obu kolumnach `bez kategorii`, gdy produkt jej nie ma, `is_private_label` (true dla `Marka Truskaweczka`, false dla innych i dla produktów bez marki) i `is_active`. Sortuj po `product_id`.',
      hints: ['Self-join `categories` trzy razy, same LEFT JOIN-y: `c` po `p.category_id`, `pc` po `c.parent_category_id`, `ppc` po `pc.parent_category_id`.', "`COALESCE(ppc.name, pc.name, c.name, 'bez kategorii')`.", "Przy `is_private_label` uważaj na NULL: `brand = '…'` dla produktu bez marki daje NULL, nie false."],
      solution: DIM_PRODUCT_Q,
      ordered: true,
      wrongSolutions: [
        DIM_PRODUCT_Q.replace('LEFT JOIN categories AS c ON', 'JOIN categories AS c ON'),
        DIM_PRODUCT_Q.replace("p.brand = 'Marka Truskaweczka' AND p.brand IS NOT NULL AS is_private_label", "p.brand = 'Marka Truskaweczka' AS is_private_label"),
        DIM_PRODUCT_Q.replace("COALESCE(ppc.name, pc.name, c.name, 'bez kategorii') AS category", "COALESCE(pc.name, c.name, 'bez kategorii') AS category"),
      ],
    },
    {
      id: 'p15.1.3',
      title: 'Tabela faktów sprzedaży',
      difficulty: 3,
      story: 'Teraz serce modelu: fakty sprzedaży. Na próbę zespół BI chce czerwiec 2026.',
      task: 'Dla pozycji paragonów z czerwca 2026 zwróć: `receipt_id`, `line_no`, `date_key` (data paragonu), `store_id`, `product_id`, `customer_id` (klient z karty; NULL bez karty), `quantity`, `sales_value` (`quantity * unit_price - discount_amount`) i `discount_amount`. Sortuj po `receipt_id`, `line_no`.',
      hints: ['Pozycje → paragony (JOIN) → karty (LEFT JOIN).', "`r.issued_at::date AS date_key`; filtr `r.issued_at >= '2026-06-01'`."],
      solution: FACT_JUNE,
      ordered: true,
      wrongSolutions: [
        FACT_JUNE.replace('LEFT JOIN loyalty_cards AS lc', 'JOIN loyalty_cards AS lc'),
        FACT_JUNE.replace('i.quantity * i.unit_price - i.discount_amount AS sales_value', 'r.total_amount AS sales_value'),
      ],
      insight: {
        id: 'p15.1.3.insight',
        kind: 'choice',
        prompt: 'Fakty nie mają kolumny z wartością paragonu ani nazwy produktu. Gdzie Power BI je weźmie?',
        options: [
          { text: 'Wartość paragonu policzy miara `SUM(sales_value)` w kontekście paragonu; nazwa produktu przyjdzie z wymiaru przez relację po `product_id`.', correct: true, why: 'Fakty trzymają klucze i liczby, wymiary — opisy.' },
          { text: 'Trzeba je dopisać do faktów, inaczej raport nie zadziała.', why: 'Dopisanie opisów do faktów puchnie model i dubluje dane.' },
          { text: 'Nie da się ich pokazać.', why: 'Właśnie po to są relacje i miary.' },
        ],
        explanation: 'Wąskie fakty + szerokie wymiary = model, który jest mały, szybki i łatwy do zrozumienia.',
      },
    },
  ],
};
