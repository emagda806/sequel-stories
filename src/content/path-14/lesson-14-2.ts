import type { Lesson } from '../types';

const STOCK_HEALTH = `SELECT store_id,
       COUNT(*) AS items,
       COUNT(*) FILTER (WHERE qty_on_hand = 0) AS out_of_stock,
       COUNT(*) FILTER (WHERE qty_on_hand < 0) AS negative_stock
FROM inventory_snapshots
WHERE snapshot_date = '2026-06-30'
GROUP BY store_id
ORDER BY store_id;`;

const DAYS_OF_SUPPLY = `WITH sales AS (
  SELECT r.store_id,
         i.product_id,
         SUM(i.quantity) / 91 AS daily_units
  FROM receipt_items AS i
  JOIN receipts AS r ON r.receipt_id = i.receipt_id
  WHERE r.issued_at >= '2026-04-01'
    AND r.issued_at < '2026-07-01'
  GROUP BY r.store_id, i.product_id
),
dos AS (
  SELECT st.qty_on_hand / s.daily_units AS days
  FROM inventory_snapshots AS st
  LEFT JOIN sales AS s ON s.store_id = st.store_id
                      AND s.product_id = st.product_id
  WHERE st.snapshot_date = '2026-06-30'
    AND st.qty_on_hand > 0
)
SELECT CASE
         WHEN days IS NULL THEN 'brak sprzedaży'
         WHEN days <= 30 THEN 'do 30 dni'
         WHEN days <= 90 THEN '31–90 dni'
         ELSE 'ponad 90 dni'
       END AS bucket,
       COUNT(*) AS items
FROM dos
GROUP BY 1
ORDER BY MIN(COALESCE(days, 1e9));`;

const DEAD_STOCK = `WITH sold AS (
  SELECT DISTINCT r.store_id, i.product_id
  FROM receipt_items AS i
  JOIN receipts AS r ON r.receipt_id = i.receipt_id
  WHERE r.issued_at >= '2026-01-01'
),
cost AS (
  SELECT product_id, MIN(unit_price) AS unit_cost
  FROM contracts
  WHERE DATE '2026-06-30' BETWEEN valid_from AND valid_to
  GROUP BY product_id
)
SELECT st.store_id,
       COUNT(*) AS items,
       SUM(st.qty_on_hand) AS units,
       ROUND(SUM(st.qty_on_hand * cost.unit_cost), 2) AS value_at_cost
FROM inventory_snapshots AS st
LEFT JOIN cost ON cost.product_id = st.product_id
WHERE st.snapshot_date = '2026-06-30'
  AND st.qty_on_hand > 0
  AND NOT EXISTS (
    SELECT 1
    FROM sold
    WHERE sold.store_id = st.store_id
      AND sold.product_id = st.product_id
  )
GROUP BY st.store_id
ORDER BY value_at_cost DESC, st.store_id;`;

export const lesson142: Lesson = {
  id: '14.2',
  title: 'Zapasy i rotacja',
  summary: 'Stany na koniec miesiąca, braki i stany ujemne, dni zapasu, rotacja, towar, który leży bez sprzedaży, i zamrożone w nim pieniądze.',
  sprite: 'gear',
  card: {
    intro:
      'Zapas to pieniądze leżące na półce. Za mały — klient nie znajdzie towaru, za duży — pieniądze są zamrożone, a towar się przeterminuje. Podstawowe miary:\n\n- **brak** (*out of stock*): stan 0 przy produkcie, który się sprzedaje,\n- **dni zapasu** (*days of supply*): na ile dni sprzedaży starczy obecny stan: `stan / średnia sprzedaż dzienna`,\n- **rotacja**: ile razy w okresie „obraca się” zapas: `sprzedaż w okresie / średni stan`.\n\n`inventory_snapshots` to **zdjęcia stanu** na koniec każdego miesiąca 2026 (od stycznia do czerwca) dla pary sklep–produkt — nie ruchy magazynowe. Stanów się nie sumuje w czasie: suma stanów z 6 miesięcy nic nie znaczy, ma sens średnia albo ostatni stan.',
    blocks: [
      { kind: 'syntax', code: "-- dni zapasu na koniec czerwca: stan / sprzedaż dzienna z II kwartału\nst.qty_on_hand / (SUM(i.quantity) / 91)\n\n-- rotacja w I półroczu: sprzedane sztuki / średni stan z 6 zdjęć\nSUM(sprzedaż) / AVG(qty_on_hand)\n\n-- towar bez sprzedaży: stan > 0 i NOT EXISTS sprzedaży w tym sklepie" },
      {
        kind: 'example',
        title: 'Zdjęcia stanu w czasie',
        sql: "SELECT snapshot_date,\n       COUNT(*) AS items,\n       COUNT(*) FILTER (WHERE qty_on_hand = 0) AS zero,\n       COUNT(*) FILTER (WHERE qty_on_hand < 0) AS negative,\n       ROUND(SUM(qty_on_hand)) AS units\nFROM inventory_snapshots\nGROUP BY snapshot_date\nORDER BY snapshot_date;",
        note: 'Stan ujemny jest fizycznie niemożliwy — to błąd ewidencji (np. sprzedaż zarejestrowana przed przyjęciem dostawy). Takie wiersze raportuje się osobno, a nie wlicza do średnich.',
      },
      {
        kind: 'example',
        title: 'Rotacja produktów w I półroczu',
        sql: "WITH sales AS (\n  SELECT i.product_id, SUM(i.quantity) AS units\n  FROM receipt_items AS i\n  JOIN receipts AS r ON r.receipt_id = i.receipt_id\n  WHERE r.issued_at >= '2026-01-01'\n  GROUP BY i.product_id\n),\nstock AS (\n  SELECT product_id, AVG(units) AS avg_stock\n  FROM (SELECT product_id, snapshot_date, SUM(qty_on_hand) AS units\n        FROM inventory_snapshots GROUP BY 1, 2) AS s\n  GROUP BY product_id\n)\nSELECT PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY sales.units / stock.avg_stock) AS median_turnover\nFROM sales\nJOIN stock ON stock.product_id = sales.product_id\nWHERE stock.avg_stock > 0;",
        note: 'Mediana rotacji to ok. 0,46: przez pół roku sprzedaje się mniej niż połowę średniego zapasu. W handlu spożywczym zapas obraca się zwykle kilka razy w miesiącu — tu sieć wyraźnie przetrzymuje towar.',
      },
      {
        kind: 'pitfall',
        text: 'Dzielenie przez sprzedaż dzienną wymaga ochrony przed zerem: produkt bez sprzedaży nie ma „nieskończenie wielu dni zapasu”, tylko osobną kategorię. Tu LEFT JOIN ze sprzedażą daje NULL i `stan / NULL` = NULL.',
      },
      {
        kind: 'pitfall',
        text: '`SUM(i.quantity) / 91` daje sprzedaż dzienną tylko wtedy, gdy liczysz sprzedaż z dokładnie 91 dni (kwiecień–czerwiec). Okno i dzielnik muszą do siebie pasować.',
      },
    ],
  },
  quiz: [
    {
      id: 'q14.2.1',
      kind: 'gap',
      prompt: 'Uzupełnij dni zapasu na koniec czerwca (sprzedaż z II kwartału, 91 dni).',
      template: "SELECT st.store_id, st.product_id,\n       st.qty_on_hand / (s.units / {{0}}) AS days_of_supply\nFROM inventory_snapshots AS st\n{{1}} sales AS s ON s.store_id = st.store_id AND s.product_id = st.product_id\nWHERE st.snapshot_date = '2026-06-30';",
      gaps: [
        { options: ['91', '30', '6'], answer: '91', why: { 30: 'Sprzedaż jest z trzech miesięcy, a nie z jednego.', 6: 'To liczba zdjęć stanu, nie dni.' } },
        { options: ['LEFT JOIN', 'JOIN', 'CROSS JOIN'], answer: 'LEFT JOIN', why: { JOIN: 'Zgubisz produkty bez sprzedaży — właśnie te najbardziej podejrzane.', 'CROSS JOIN': 'Połączy każdy stan z każdą sprzedażą.' } },
      ],
      explanation: 'Dzielnik musi odpowiadać oknu sprzedaży; produkty bez sprzedaży dostaną NULL i trafią do osobnej kategorii.',
    },
    {
      id: 'q14.2.2',
      kind: 'choice',
      prompt: 'Na stanie jest 60 sztuk, w ostatnich 30 dniach sprzedano 20. Ile dni zapasu?',
      options: [
        { text: '90', correct: true, why: 'Sprzedaż dzienna 20 / 30 ≈ 0,67; 60 / 0,67 = 90.' },
        { text: '3', why: '60 / 20 to liczba „miesięcy” zapasu, nie dni.' },
        { text: '40', why: '60 − 20 to stan po kolejnym miesiącu, nie dni zapasu.' },
      ],
      explanation: 'Dni zapasu = stan / sprzedaż dzienna.',
    },
    {
      id: 'q14.2.3',
      kind: 'bug',
      prompt: 'Raport „średni stan produktu” pokazuje sześć razy za dużo. Który fragment jest błędny?',
      fragments: [
        'SELECT product_id,\n       SUM(qty_on_hand) AS avg_stock\n',
        'FROM inventory_snapshots\n',
        "WHERE snapshot_date BETWEEN '2026-01-31' AND '2026-06-30'\nGROUP BY product_id;",
      ],
      bugIndex: 0,
      fixedSql: "-- najpierw stan sieci na każdy dzień zdjęcia, potem średnia z tych stanów\nSELECT product_id, AVG(units) AS avg_stock\nFROM (SELECT product_id, snapshot_date, SUM(qty_on_hand) AS units\n      FROM inventory_snapshots GROUP BY 1, 2) AS s\nGROUP BY product_id;",
      fragmentWhy: { 1: 'Tabela jest właściwa.', 2: 'Zakres dat obejmuje wszystkie 6 zdjęć — dobrze.' },
      explanation: 'Stanów z różnych dni się nie dodaje: to ten sam towar „sfotografowany” sześć razy.',
    },
    {
      id: 'q14.2.4',
      kind: 'choice',
      prompt: 'W zdjęciu stanu jest `qty_on_hand = -3`. Co zrobić w analizie zapasów?',
      options: [
        { text: 'Pokazać takie wiersze osobno jako błąd ewidencji i nie wliczać ich do średnich ani wartości.', correct: true, why: 'Ujemny stan to sygnał błędu procesu, a nie towar.' },
        { text: 'Zamienić na 0 i liczyć dalej.', why: 'Ukryjesz problem, który ktoś powinien naprawić.' },
        { text: 'Wziąć wartość bezwzględną: 3 sztuki.', why: 'Wymyślasz towar, którego nie ma.' },
      ],
      explanation: 'Zasada z jakości danych (ścieżka 8): błąd raportujesz, a nie poprawiasz po cichu.',
    },
    {
      id: 'q14.2.5',
      kind: 'choice',
      prompt: 'Mediana rotacji produktów w I półroczu wynosi 0,46. Co to znaczy?',
      options: [
        { text: 'Przez pół roku sprzedano mniej niż połowę średniego zapasu — towar leży bardzo długo.', correct: true, why: 'Rotacja = sprzedaż / średni zapas.' },
        { text: 'Zapas obraca się co 0,46 dnia.', why: 'Rotacja to krotność w okresie, nie czas.' },
        { text: '46% produktów się nie sprzedaje.', why: 'To mediana ilorazu, a nie odsetek produktów.' },
      ],
      explanation: 'Przy rotacji 0,46 na pół roku średni zapas starcza na ponad rok sprzedaży.',
    },
    {
      id: 'q14.2.6',
      kind: 'choice',
      prompt: 'Jak wycenić zapas, który leży bez sprzedaży?',
      options: [
        { text: 'Po koszcie zakupu (netto) — tyle pieniędzy sieć w niego włożyła.', correct: true, why: 'Zamrożony kapitał to koszt, a nie cena półkowa.' },
        { text: 'Po cenie katalogowej brutto.', why: 'Zawiera marżę i VAT, których sieć nie zarobi, dopóki towar się nie sprzeda.' },
        { text: 'Po średniej cenie z paragonów.', why: 'Towar się nie sprzedaje — ceny sprzedaży nie ma.' },
      ],
      explanation: 'Koszt zakupu w tej bazie bierzesz z umowy ważnej w dniu stanu (jak w lekcji 13.4).',
    },
  ],
  problems: [
    {
      id: 'p14.2.1',
      title: 'Zdrowie stanów w sklepach',
      difficulty: 1,
      story: 'Kierowniczka logistyki chce szybkiego przeglądu stanów na koniec czerwca: ile pozycji w każdym sklepie, ile pustych i ile z błędnym, ujemnym stanem.',
      task: 'Dla zdjęcia stanu z 2026-06-30 zwróć dla każdego sklepu `store_id`, `items` (liczba par sklep–produkt), `out_of_stock` (stan równy 0) i `negative_stock` (stan ujemny). Sortuj po `store_id`.',
      hints: ['Jedna tabela: `inventory_snapshots` z filtrem daty.', '`COUNT(*) FILTER (WHERE …)` dla każdej kolumny.'],
      solution: STOCK_HEALTH,
      ordered: true,
      wrongSolutions: [
        STOCK_HEALTH.replace("WHERE snapshot_date = '2026-06-30'\n", ''),
        STOCK_HEALTH.replace('COUNT(*) FILTER (WHERE qty_on_hand = 0) AS out_of_stock', 'COUNT(*) FILTER (WHERE qty_on_hand <= 0) AS out_of_stock'),
      ],
    },
    {
      id: 'p14.2.2',
      title: 'Na ile dni starczy towaru',
      difficulty: 2,
      story: 'Kierowniczka podejrzewa, że sklepy trzymają za dużo towaru. Prosi o rozkład dni zapasu na koniec czerwca.',
      task: 'Dla par sklep–produkt ze stanem dodatnim 2026-06-30 policz dni zapasu: stan / sprzedaż dzienna w tym sklepie, gdzie sprzedaż dzienna to sztuki sprzedane od 2026-04-01 do 2026-06-30 podzielone przez 91. Przypisz koszyk: `brak sprzedaży` (brak sprzedaży w tym okresie), `do 30 dni`, `31–90 dni` (do 90 włącznie), `ponad 90 dni`. Zwróć `bucket` i `items`, od najkrótszego zapasu, `brak sprzedaży` na końcu.',
      hints: ['CTE ze sprzedażą dzienną po sklepie i produkcie.', 'LEFT JOIN do stanu — brak sprzedaży da NULL w dniach zapasu.', 'Kolejność: `ORDER BY MIN(COALESCE(days, 1e9))`.'],
      solution: DAYS_OF_SUPPLY,
      ordered: true,
      wrongSolutions: [
        DAYS_OF_SUPPLY.replace('SUM(i.quantity) / 91 AS daily_units', 'SUM(i.quantity) / 30 AS daily_units'),
        DAYS_OF_SUPPLY.replace('  LEFT JOIN sales AS s ON', '  JOIN sales AS s ON'),
        DAYS_OF_SUPPLY.replace('LEFT JOIN sales AS s ON s.store_id = st.store_id\n                      AND s.product_id = st.product_id', 'LEFT JOIN sales AS s ON s.product_id = st.product_id'),
      ],
      definition: {
        id: 'p14.2.2.definition',
        kind: 'choice',
        prompt: 'Z jakiej sprzedaży liczyć „sprzedaż dzienną” do dni zapasu na koniec czerwca?',
        options: [
          { text: 'Z ostatnich 3 miesięcy (II kwartał) w tym samym sklepie — świeżo, a jednocześnie stabilnie.', correct: true, why: 'Kwartał wygładza przypadkowe tygodnie, a nadal opisuje obecny popyt.' },
          { text: 'Z całego 2025 roku w sieci.', why: 'Stary okres i inne sklepy — zapas leży w konkretnym sklepie.' },
          { text: 'Z czerwca, bo jest najbliżej.', why: 'Przy kilku sztukach miesięcznie jeden miesiąc daje bardzo niestabilny wynik.' },
        ],
        explanation: 'Przy produktach sezonowych lepsza bywa prognoza na kolejne tygodnie, ale prosta średnia z ostatniego kwartału to dobry start.',
      },
      insight: {
        id: 'p14.2.2.insight',
        kind: 'choice',
        prompt: 'Większość pozycji ze sprzedażą ma zapas na ponad 90 dni, a kilkaset pozycji nie sprzedało się w II kwartale wcale. Co z tego wynika?',
        options: [
          { text: 'Sieć wyraźnie przetrzymuje zapas: trzeba ograniczyć zamówienia i przejrzeć pozycje bez sprzedaży (przecenić, przenieść do innego sklepu lub zwrócić).', correct: true, why: 'Wniosek i konkretne działania dla obu grup.' },
          { text: 'Duże zapasy są dobre, bo nie ma braków.', why: 'Kosztują: zamrożone pieniądze, miejsce, ryzyko przeterminowania.' },
          { text: 'Wyniki są niewiarygodne, bo sprzedaż jest mała.', why: 'Mała sprzedaż przy dużych stanach to właśnie problem do pokazania.' },
        ],
        explanation: 'Dni zapasu to miara, którą łatwo zamienić na cel: np. „produkty A ≤ 14 dni, reszta ≤ 45”.',
      },
    },
    {
      id: 'p14.2.3',
      title: 'Zamrożone pieniądze',
      difficulty: 3,
      story: 'Dyrektorka finansowa pyta, ile pieniędzy leży w towarze, który w danym sklepie nie sprzedał się ani razu w 2026 roku.',
      task: 'Weź pary sklep–produkt ze stanem dodatnim 2026-06-30, dla których w tym sklepie nie było sprzedaży tego produktu od 2026-01-01. Dla każdego sklepu zwróć `store_id`, `items`, `units` (suma stanów) i `value_at_cost` — suma (stan × koszt zakupu), gdzie koszt to najtańsza umowa ważna 2026-06-30 (2 miejsca; produkty bez umowy pomiń w wartości, ale licz w `items` i `units`). Sortuj od największej wartości, przy remisie po `store_id`.',
      hints: ['CTE: `DISTINCT store_id, product_id` sprzedane od 2026-01-01; CTE z kosztem jak w lekcji 13.4.', 'Brak sprzedaży: `NOT EXISTS` po sklepie **i** produkcie.', 'Koszt przez LEFT JOIN — `SUM` pominie NULL-e.'],
      solution: DEAD_STOCK,
      ordered: true,
      wrongSolutions: [
        DEAD_STOCK.replace('    WHERE sold.store_id = st.store_id\n      AND sold.product_id = st.product_id', '    WHERE sold.product_id = st.product_id'),
        DEAD_STOCK.replace('LEFT JOIN cost ON', 'JOIN cost ON'),
        DEAD_STOCK.replace('SELECT product_id, MIN(unit_price) AS unit_cost', 'SELECT product_id, MAX(unit_price) AS unit_cost'),
      ],
      insight: {
        id: 'p14.2.3.insight',
        kind: 'choice',
        prompt: 'W każdym sklepie leży kilkadziesiąt pozycji bez sprzedaży od pół roku, w sumie ok. 1,5 tys. sztuk. Co zaproponujesz?',
        options: [
          { text: 'Sprawdzić, czy ten sam produkt sprzedaje się w innych sklepach — przenieść tam zapas; resztę przecenić albo zwrócić dostawcy, i wstrzymać zamówienia tych pozycji.', correct: true, why: 'Najpierw najtańsze rozwiązanie (przesunięcie), potem odzyskanie pieniędzy i zatrzymanie przyczyny.' },
          { text: 'Zutylizować cały towar.', why: 'Tracisz całą wartość, choć część da się sprzedać gdzie indziej.' },
          { text: 'Czekać — może się sprzeda.', why: 'Pół roku bez ani jednej sprzedaży to wystarczający sygnał.' },
        ],
        explanation: 'Warunek „w tym sklepie” jest kluczowy: produkt martwy w Gdańsku może dobrze schodzić w Warszawie.',
      },
    },
  ],
};
