import type { Lesson } from '../types';

const PL_SHARE = `SELECT DATE_TRUNC('quarter', r.issued_at)::date AS quarter,
       ROUND(SUM(i.quantity * i.unit_price - i.discount_amount), 2) AS revenue,
       ROUND(SUM(i.quantity * i.unit_price - i.discount_amount)
               FILTER (WHERE p.brand = 'Marka Truskaweczka'), 2) AS pl_revenue,
       ROUND(100 * SUM(i.quantity * i.unit_price - i.discount_amount)
                     FILTER (WHERE p.brand = 'Marka Truskaweczka')
                 / SUM(i.quantity * i.unit_price - i.discount_amount), 1) AS pl_share_pct
FROM receipt_items AS i
JOIN receipts AS r ON r.receipt_id = i.receipt_id
JOIN products AS p ON p.product_id = i.product_id
GROUP BY 1
ORDER BY quarter;`;

const PRICE_INDEX = `WITH b AS (
  SELECT TRIM(REPLACE(name, brand, '')) AS base_name,
         brand,
         list_price
  FROM products
  WHERE brand IS NOT NULL
),
x AS (
  SELECT base_name,
         MAX(list_price) FILTER (WHERE brand = 'Marka Truskaweczka') AS pl_price,
         AVG(list_price) FILTER (WHERE brand <> 'Marka Truskaweczka') AS others_price
  FROM b
  GROUP BY base_name
)
SELECT COUNT(*) AS compared,
       COUNT(*) FILTER (WHERE pl_price > others_price) AS pl_more_expensive,
       COUNT(*) FILTER (WHERE pl_price < others_price) AS pl_cheaper,
       ROUND(AVG(pl_price / others_price), 2) AS avg_price_index
FROM x
WHERE pl_price IS NOT NULL
  AND others_price IS NOT NULL;`;

/** Aktualny koszt zakupu (netto): najtańsza umowa ważna 2026-06-30. */
export const COST_CTE = `cost AS (
  SELECT product_id, MIN(unit_price) AS unit_cost
  FROM contracts
  WHERE DATE '2026-06-30' BETWEEN valid_from AND valid_to
  GROUP BY product_id
)`;

export const MARGIN_EXPR = `100 * (1 - cost.unit_cost / (p.list_price / (1 + p.vat_rate)))`;

const MARGINS = `WITH ${COST_CTE}
SELECT CASE WHEN p.brand = 'Marka Truskaweczka' THEN 'marka własna' ELSE 'inne marki' END AS brand_type,
       COUNT(*) AS products,
       ROUND(AVG(${MARGIN_EXPR}), 1) AS avg_margin_pct
FROM products AS p
JOIN cost ON cost.product_id = p.product_id
WHERE p.is_active
  AND p.brand IS NOT NULL
GROUP BY 1
ORDER BY 1;`;

export const lesson134: Lesson = {
  id: '13.4',
  title: 'Marki własne',
  summary: 'Udział marki własnej w obrocie, porównanie cen z odpowiednikami przez dopasowanie nazw, marża z ceny netto i kosztu z umowy.',
  sprite: 'shop',
  card: {
    intro:
      '**Marka własna** (tu: Marka Truskaweczka) to produkty sprzedawane pod szyldem sieci. Zwykle mają dwa zadania: dać klientowi **tańszą** alternatywę dla marek producentów i dać sieci **wyższą marżę**. Analityk sprawdza, czy tak jest:\n\n- **udział** marki własnej w obrocie i jego trend,\n- **indeks cenowy**: cena marki własnej / średnia cena odpowiedników innych marek (poniżej 1 = taniej),\n- **marża**: `1 − koszt zakupu / cena sprzedaży netto`.\n\nUwaga na VAT: `list_price` to cena **brutto**, a ceny w umowach z dostawcami (`contracts.unit_price`) — **netto**. Przed porównaniem trzeba zdjąć VAT: `list_price / (1 + vat_rate)`.',
    blocks: [
      { kind: 'syntax', code: "-- odpowiednik: ta sama nazwa bez marki\nTRIM(REPLACE(name, brand, '')) AS base_name     -- 'Mleko 3,2% 1 l Kraina Śmietanki' → 'Mleko 3,2% 1 l'\n\n-- marża w %\n100 * (1 - unit_cost / (list_price / (1 + vat_rate)))\n\n-- umowa ważna w dniu raportu\nWHERE DATE '2026-06-30' BETWEEN valid_from AND valid_to" },
      {
        kind: 'example',
        title: 'Marka własna i jej odpowiedniki',
        sql: "SELECT TRIM(REPLACE(name, brand, '')) AS base_name,\n       brand,\n       list_price\nFROM products\nWHERE TRIM(REPLACE(name, brand, '')) IN ('Mleko 3,2% 1 l', 'Kefir 400 g', 'Jogurt grecki 400 g')\nORDER BY base_name, list_price;",
        note: 'Kefir Marki Truskaweczka jest wyraźnie tańszy, ale mleko 3,2% i jogurt grecki — droższe od obu odpowiedników.',
      },
      {
        kind: 'why',
        title: 'Dlaczego `BETWEEN` jest tu bezpieczny?',
        text: '`valid_from` i `valid_to` to kolumny typu date, a porównujesz z datą — bez godzin. Pułapka z `BETWEEN` dotyczy znaczników czasu (`issued_at`), nie dat.',
      },
      {
        kind: 'pitfall',
        text: 'Marża liczona od ceny brutto (`1 − koszt / list_price`) jest zawyżona: przy VAT 23% o kilka punktów procentowych. Koszt netto porównuj z ceną netto.',
      },
      {
        kind: 'pitfall',
        text: 'Produkt może mieć kilka umów ważnych jednocześnie (różni dostawcy). Zdecyduj, którą bierzesz — tu najtańszą (`MIN`) — inaczej złączenie zdubluje produkty.',
      },
    ],
  },
  quiz: [
    {
      id: 'q13.4.1',
      kind: 'gap',
      prompt: 'Uzupełnij marżę produktu w procentach (koszt z umowy jest netto, cena katalogowa brutto).',
      template: '100 * (1 - cost.unit_cost / (p.list_price {{0}} (1 + p.vat_rate)))',
      gaps: [
        { options: ['/', '*', '-'], answer: '/', why: { '*': 'Mnożenie doliczyłoby VAT drugi raz.', '-': 'Odjęcie stawki (np. 0,23 zł) nie zdejmuje VAT-u.' } },
      ],
      explanation: 'Cena netto = brutto / (1 + stawka). Dopiero ją porównujesz z kosztem netto.',
    },
    {
      id: 'q13.4.2',
      kind: 'choice',
      prompt: 'Produkt kosztuje w zakupie 4,00 zł netto, sprzedaje się za 6,15 zł brutto przy VAT 23%. Jaka jest marża?',
      options: [
        { text: '20%', correct: true, why: '6,15 / 1,23 = 5,00 zł netto; 1 − 4,00 / 5,00 = 0,20.' },
        { text: '35%', why: 'To marża liczona od ceny brutto: 1 − 4,00 / 6,15.' },
        { text: '25%', why: 'To narzut (5,00 / 4,00 − 1), nie marża.' },
      ],
      explanation: 'Marża liczy się od ceny sprzedaży, narzut — od kosztu. Obie netto.',
    },
    {
      id: 'q13.4.3',
      kind: 'bug',
      prompt: 'Lista marż ma niektóre produkty dwa razy. Który fragment jest błędny?',
      fragments: [
        'SELECT p.product_id, 100 * (1 - c.unit_price / (p.list_price / (1 + p.vat_rate))) AS margin_pct\nFROM products AS p\n',
        "JOIN contracts AS c ON c.product_id = p.product_id\n                    AND DATE '2026-06-30' BETWEEN c.valid_from AND c.valid_to\n",
        'WHERE p.is_active;',
      ],
      bugIndex: 1,
      fixedSql: "JOIN (SELECT product_id, MIN(unit_price) AS unit_price\n      FROM contracts\n      WHERE DATE '2026-06-30' BETWEEN valid_from AND valid_to\n      GROUP BY product_id) AS c ON c.product_id = p.product_id",
      fragmentWhy: { 0: 'Wzór marży jest dobry.', 2: 'Filtr aktywnych produktów jest dobry.' },
      explanation: 'Część produktów ma dwie umowy ważne jednocześnie. Najpierw sprowadź umowy do jednego wiersza na produkt.',
    },
    {
      id: 'q13.4.4',
      kind: 'choice',
      prompt: "Co zwróci `TRIM(REPLACE('Kefir 400 g Mleczna Chmurka', 'Mleczna Chmurka', ''))`?",
      options: [
        { text: "'Kefir 400 g'", correct: true, why: 'REPLACE usuwa nazwę marki, TRIM — spację na końcu.' },
        { text: "'Kefir 400 g ' (ze spacją)", why: 'TRIM usuwa spacje z obu końców.' },
        { text: "'Mleczna Chmurka'", why: 'REPLACE zamienia markę na pusty tekst, a nie wycina resztę.' },
      ],
      explanation: 'Dopasowanie po „nazwie bez marki” działa, bo w tej bazie każda nazwa kończy się marką. W prawdziwych danych często potrzeba słownika odpowiedników.',
    },
    {
      id: 'q13.4.5',
      kind: 'choice',
      prompt: 'Indeks cenowy marki własnej wynosi 1,02. Co to znaczy?',
      options: [
        { text: 'Marka własna jest średnio o ok. 2% droższa od odpowiedników innych marek.', correct: true, why: 'Indeks = cena marki własnej / cena odpowiedników.' },
        { text: 'Marka własna jest o 2% tańsza.', why: 'Tańsza byłaby przy indeksie poniżej 1.' },
        { text: 'Marka własna ma 2% udziału w obrocie.', why: 'Indeks cenowy nie mówi nic o udziale.' },
      ],
      explanation: 'Typowy cel sieci to indeks wyraźnie poniżej 1 (np. 0,8): marka własna ma być tańszą alternatywą.',
    },
    {
      id: 'q13.4.6',
      kind: 'choice',
      prompt: 'Dlaczego udział marki własnej liczyć z `SUM(...) FILTER (WHERE brand = …)`, a nie z `COUNT` pozycji?',
      options: [
        { text: 'Bo pytanie dotyczy obrotu: tania pozycja i droga pozycja ważą inaczej.', correct: true, why: 'Udział w obrocie liczy złotówki, a nie linie paragonu.' },
        { text: 'Bo `COUNT` nie działa z FILTER.', why: '`COUNT(*) FILTER (WHERE …)` jest poprawne — tylko liczy co innego.' },
        { text: 'To bez różnicy.', why: 'Udział w pozycjach i w obrocie mogą się mocno różnić.' },
      ],
      explanation: 'Zawsze nazwij, w czym jest udział: w obrocie, w sztukach, w paragonach.',
    },
  ],
  problems: [
    {
      id: 'p13.4.1',
      title: 'Udział marki własnej',
      difficulty: 1,
      story: 'Zarząd chce wiedzieć, jaką część obrotu robi Marka Truskaweczka i czy jej udział rośnie.',
      task: 'Dla każdego kwartału zwróć `quarter` (typ date), `revenue` (obrót z pozycji paragonów po rabatach), `pl_revenue` (to samo dla produktów marki `Marka Truskaweczka`) — oba 2 miejsca — i `pl_share_pct` (1 miejsce). Sortuj po kwartale.',
      hints: ["`SUM(...) FILTER (WHERE p.brand = 'Marka Truskaweczka')`.", 'Udział licz z niezaokrąglonych sum.'],
      solution: PL_SHARE,
      ordered: true,
      wrongSolutions: [
        PL_SHARE.replace(/SUM\(i\.quantity \* i\.unit_price - i\.discount_amount\)\n\s+FILTER \(WHERE p\.brand = 'Marka Truskaweczka'\)\n\s+\/ SUM\(i\.quantity \* i\.unit_price - i\.discount_amount\), 1\)/, "COUNT(*) FILTER (WHERE p.brand = 'Marka Truskaweczka') / COUNT(*)::numeric, 1)"),
        PL_SHARE.replace(/i\.quantity \* i\.unit_price - i\.discount_amount/g, 'i.quantity * i.unit_price'),
      ],
      insight: {
        id: 'p13.4.1.insight',
        kind: 'choice',
        prompt: 'Udział marki własnej: 33,1%, 33,4%, 33,0%, 31,5%, 33,2%, 31,9% w kolejnych kwartałach. Co powiesz zarządowi?',
        options: [
          { text: 'Marka własna robi stabilnie ok. 1/3 obrotu — nie rośnie ani nie spada. Dalsze pytanie: czy spełnia swoją rolę cenową i marżową.', correct: true, why: 'Opis trendu i naturalny następny krok analizy.' },
          { text: 'Udział spada — z 33,4% do 31,9%.', why: 'Wahania o 1–2 p.p. bez kierunku to nie trend.' },
          { text: 'Marka własna to sukces, bo ma 1/3 obrotu.', why: 'Sam udział nie mówi, czy jest tańsza dla klienta ani bardziej opłacalna dla sieci.' },
        ],
        explanation: 'Udział to dopiero początek. Pytanie biznesowe brzmi: po co nam marka własna i czy to zadanie wykonuje.',
      },
    },
    {
      id: 'p13.4.2',
      title: 'Czy marka własna jest tańsza',
      difficulty: 2,
      story: 'Klienci w ankiecie piszą, że „Truskaweczka wcale nie jest tania”. Dyrektorka handlowa prosi o sprawdzenie cen katalogowych.',
      task: 'Dopasuj produkty marki własnej do odpowiedników innych marek po nazwie bez marki (`TRIM(REPLACE(name, brand, \'\'))`, tylko produkty z marką). Dla każdej nazwy, która ma produkt marki własnej i co najmniej jeden innej marki, porównaj cenę marki własnej ze średnią ceną pozostałych. Zwróć jeden wiersz: `compared` (liczba takich nazw), `pl_more_expensive`, `pl_cheaper` (w ilu marka własna jest droższa / tańsza) i `avg_price_index` (średnia z ilorazów cena marki własnej / średnia cena innych; 2 miejsca).',
      hints: ['CTE z `base_name`, `brand`, `list_price`.', "Drugie CTE grupuje po `base_name`: `MAX(list_price) FILTER (WHERE brand = 'Marka Truskaweczka')` i `AVG(list_price) FILTER (WHERE brand <> 'Marka Truskaweczka')`.", 'Na końcu odfiltruj nazwy, gdzie któraś cena jest NULL.'],
      solution: PRICE_INDEX,
      ordered: false,
      wrongSolutions: [
        PRICE_INDEX.replace("AVG(list_price) FILTER (WHERE brand <> 'Marka Truskaweczka')", "AVG(list_price)"),
        PRICE_INDEX.replace("WHERE pl_price IS NOT NULL\n  AND others_price IS NOT NULL;", 'WHERE pl_price IS NOT NULL;'),
      ],
      insight: {
        id: 'p13.4.2.insight',
        kind: 'choice',
        prompt: 'Porównano 69 produktów: marka własna jest droższa w 35, tańsza w 30, średni indeks 1,02. Co odpowiesz dyrektorce?',
        options: [
          { text: 'Klienci mają rację: marka własna nie jest tańsza — w połowie przypadków kosztuje więcej niż odpowiedniki. To przeczy jej roli „tańszej alternatywy”.', correct: true, why: 'Wynik potwierdza sygnał z ankiety i nazywa problem biznesowy.' },
          { text: 'Ceny są porównywalne, więc wszystko w porządku.', why: 'Marka własna, która nie jest tańsza, traci główny argument dla klienta.' },
          { text: 'Trzeba obniżyć wszystkie ceny marki własnej o 2%.', why: 'Indeks to średnia; różnice dotyczą konkretnych produktów i wymagają decyzji produkt po produkcie.' },
        ],
        explanation: 'Zanim zaproponujesz obniżki, sprawdź marżę — jeśli marka własna ma wyższą marżę, jest miejsce na niższą cenę. To następne zadanie.',
      },
    },
    {
      id: 'p13.4.3',
      title: 'Czy marka własna się opłaca',
      difficulty: 3,
      story: 'Dyrektorka finansowa chce wiedzieć, czy marka własna daje sieci wyższą marżę niż marki producentów.',
      task: 'Dla aktywnych produktów z marką, które mają umowę ważną 2026-06-30 (koszt = najtańsza taka umowa), policz marżę procentową według definicji z pytania. Zwróć `brand_type` (`marka własna` albo `inne marki`), `products` i `avg_margin_pct` (średnia marża produktów, 1 miejsce). Sortuj po `brand_type`.',
      hints: ["CTE z kosztem: `MIN(unit_price)` z umów, gdzie `DATE '2026-06-30' BETWEEN valid_from AND valid_to`, grupowane po produkcie.", 'Marża: `100 * (1 - koszt / (list_price / (1 + vat_rate)))`.'],
      solution: MARGINS,
      ordered: true,
      wrongSolutions: [
        MARGINS.replace(MARGIN_EXPR, '100 * (1 - cost.unit_cost / p.list_price)'),
        MARGINS.replace('SELECT product_id, MIN(unit_price) AS unit_cost', 'SELECT product_id, MAX(unit_price) AS unit_cost'),
        MARGINS.replace('WHERE p.is_active\n  AND p.brand IS NOT NULL', 'WHERE p.brand IS NOT NULL'),
      ],
      definition: {
        id: 'p13.4.3.definition',
        kind: 'choice',
        prompt: 'Koszt zakupu z umowy jest netto, `list_price` — brutto. Jak policzyć marżę?',
        options: [
          { text: '1 − koszt / (list_price / (1 + vat_rate)) — oba netto, marża od ceny sprzedaży.', correct: true, why: 'Porównujesz wielkości z tej samej „strony” VAT-u.' },
          { text: '1 − koszt / list_price', why: 'Cena brutto zawiera VAT, który nie jest przychodem sieci — marża wyjdzie zawyżona.' },
          { text: 'list_price / koszt − 1', why: 'To narzut, i to liczony od ceny brutto.' },
        ],
        explanation: 'VAT sieć oddaje do urzędu skarbowego, więc w analizie marży zawsze zdejmuje się go z ceny sprzedaży.',
      },
      insight: {
        id: 'p13.4.3.insight',
        kind: 'choice',
        prompt: 'Średnia marża: marka własna 27,1% (58 produktów), inne marki 26,3% (164). Połącz to z poprzednimi wynikami (udział ok. 1/3, indeks cenowy 1,02).',
        options: [
          { text: 'Marka własna nie jest ani wyraźnie tańsza dla klienta, ani wyraźnie bardziej opłacalna dla sieci. Warto renegocjować koszty z jej producentami albo obniżyć ceny tam, gdzie jest droższa od odpowiedników.', correct: true, why: 'Łączysz trzy analizy w jedną rekomendację.' },
          { text: 'Marka własna ma wyższą marżę, więc wszystko działa.', why: 'Różnica 0,8 p.p. przy cenach wyższych niż konkurencja to słaby wynik.' },
          { text: 'Trzeba wycofać markę własną.', why: 'Robi 1/3 obrotu i ma przeciętną marżę — problemem jest pozycjonowanie, nie istnienie marki.' },
        ],
        explanation: 'Dobre wnioski często wynikają z połączenia kilku prostych analiz: udział, cena, marża.',
      },
    },
  ],
};
