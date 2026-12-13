import type { Lesson } from '../types';

/** Obrót produktów z pozycji paragonów za ostatnie 12 miesięcy (brutto, po rabatach). */
export const PRODUCT_REVENUE_CTE = `pr AS (
  SELECT i.product_id,
         SUM(i.quantity * i.unit_price - i.discount_amount) AS revenue
  FROM receipt_items AS i
  JOIN receipts AS r ON r.receipt_id = i.receipt_id
  WHERE r.issued_at >= '2025-07-01'
  GROUP BY i.product_id
)`;

const REVENUE = `SELECT p.product_id,
       p.name,
       ROUND(SUM(i.quantity * i.unit_price - i.discount_amount), 2) AS revenue
FROM receipt_items AS i
JOIN receipts AS r ON r.receipt_id = i.receipt_id
JOIN products AS p ON p.product_id = i.product_id
WHERE r.issued_at >= '2025-07-01'
GROUP BY p.product_id, p.name
ORDER BY revenue DESC, p.product_id;`;

const CUMULATIVE = `WITH ${PRODUCT_REVENUE_CTE}
SELECT product_id,
       ROUND(revenue, 2) AS revenue,
       ROUND(100 * SUM(revenue) OVER (ORDER BY revenue DESC, product_id)
             / SUM(revenue) OVER (), 1) AS cum_share_pct
FROM pr
ORDER BY revenue DESC, product_id;`;

export const ABC_CTE = `${PRODUCT_REVENUE_CTE},
cum AS (
  SELECT product_id,
         revenue,
         100 * SUM(revenue) OVER (ORDER BY revenue DESC, product_id) / SUM(revenue) OVER () AS cum_share
  FROM pr
),
abc AS (
  SELECT product_id,
         revenue,
         CASE WHEN cum_share <= 80 THEN 'A' WHEN cum_share <= 95 THEN 'B' ELSE 'C' END AS abc_class
  FROM cum
)`;

const CLASSES = `WITH ${ABC_CTE}
SELECT abc_class,
       COUNT(*) AS products,
       ROUND(100 * SUM(revenue) / SUM(SUM(revenue)) OVER (), 1) AS revenue_share_pct
FROM abc
GROUP BY abc_class
ORDER BY abc_class;`;

export const lesson131: Lesson = {
  id: '13.1',
  title: 'Pareto i klasy ABC',
  summary: 'Obrót produktu z pozycji paragonu, udział skumulowany, reguła 80/20 na danych, podział asortymentu na klasy A, B i C.',
  sprite: 'crate',
  card: {
    intro:
      '**Zasada Pareto** mówi, że niewielka część przyczyn daje większość skutków — w handlu: kilkanaście procent produktów robi większość obrotu. **Analiza ABC** zamienia to w podział asortymentu:\n\n- **A** — produkty, które razem dają pierwsze 80% obrotu (pilnujemy dostępności i ceny),\n- **B** — kolejne 15% (do 95%),\n- **C** — ostatnie 5% (kandydaci do przeglądu).\n\nKlucz to **udział skumulowany**: sortujesz produkty od największego obrotu i liczysz sumę narastającą jako procent całości. Obrót produktu bierzemy z pozycji paragonu: `quantity * unit_price - discount_amount`.',
    blocks: [
      { kind: 'syntax', code: "SUM(i.quantity * i.unit_price - i.discount_amount) AS revenue   -- obrót pozycji po rabacie\n\n100 * SUM(revenue) OVER (ORDER BY revenue DESC, product_id)    -- suma narastająca\n    / SUM(revenue) OVER ()                                      -- / całość\n\nCASE WHEN cum_share <= 80 THEN 'A' WHEN cum_share <= 95 THEN 'B' ELSE 'C' END" },
      {
        kind: 'example',
        title: 'Ile obrotu robi 20% produktów?',
        sql: "WITH pr AS (\n  SELECT i.product_id,\n         SUM(i.quantity * i.unit_price - i.discount_amount) AS revenue\n  FROM receipt_items AS i\n  JOIN receipts AS r ON r.receipt_id = i.receipt_id\n  WHERE r.issued_at >= '2025-07-01'\n  GROUP BY i.product_id\n)\nSELECT ROUND(100 * SUM(revenue) FILTER (WHERE quintile = 1) / SUM(revenue), 1) AS top20_share_pct\nFROM (SELECT revenue, NTILE(5) OVER (ORDER BY revenue DESC) AS quintile FROM pr) AS q;",
        note: 'W tej sieci 20% produktów robi 63% obrotu — „80/20” to reguła kciuka, nie prawo. Zawsze sprawdź na danych.',
      },
      {
        kind: 'why',
        title: 'Dlaczego `product_id` w ORDER BY okna?',
        text: 'Domyślna ramka okna z ORDER BY to `RANGE`: produkty z **tym samym** obrotem dostają tę samą sumę narastającą. Drugi klucz sortowania sprawia, że każdy produkt ma własny, jednoznaczny udział skumulowany.',
      },
      {
        kind: 'pitfall',
        text: 'Obrót produktu to nie `list_price` razy liczba sztuk: cena na paragonie bywa inna niż katalogowa, a rabat jest w `discount_amount`. Licz z pozycji paragonu.',
      },
      {
        kind: 'pitfall',
        text: 'Klasa C to nie wyrok. Nowy produkt, sezonowy albo taki, po który klient przychodzi i przy okazji kupuje więcej (lekcja 13.2), może mieć mały obrót, a ważną rolę.',
      },
    ],
  },
  quiz: [
    {
      id: 'q13.1.1',
      kind: 'gap',
      prompt: 'Uzupełnij skumulowany udział produktu w obrocie.',
      template: 'SELECT product_id,\n       100 * SUM(revenue) OVER (ORDER BY revenue {{0}}, product_id)\n           / SUM(revenue) OVER ({{1}}) AS cum_share\nFROM pr;',
      gaps: [
        { options: ['DESC', 'ASC', 'NULLS FIRST'], answer: 'DESC', why: { ASC: 'Od najmniejszego obrotu — pierwsze 80% zrobiłyby najsłabsze produkty.', 'NULLS FIRST': 'Brakuje kierunku malejącego; NULL nie jest tu problemem.' } },
        { options: ['', 'ORDER BY revenue', 'PARTITION BY product_id'], answer: '', why: { 'ORDER BY revenue': 'To też byłaby suma narastająca, a mianownik ma być całością.', 'PARTITION BY product_id': 'Każdy produkt byłby swoją całością — wyszłoby 100%.' } },
      ],
      explanation: 'Licznik: suma narastająca od największego. Mianownik: `OVER ()` — suma wszystkiego.',
    },
    {
      id: 'q13.1.2',
      kind: 'choice',
      prompt: 'Produkt ma udział skumulowany 83,4%. Do której klasy trafi według progów 80 / 95?',
      options: [
        { text: 'B', correct: true, why: '83,4 > 80 i ≤ 95.' },
        { text: 'A', why: 'A kończy się na 80% skumulowanego obrotu.' },
        { text: 'C', why: 'C zaczyna się powyżej 95%.' },
      ],
      explanation: 'Klasę wyznacza udział skumulowany, a nie udział samego produktu.',
    },
    {
      id: 'q13.1.3',
      kind: 'bug',
      prompt: 'Obrót produktów wychodzi wyższy niż w raporcie finansowym. Który fragment jest błędny?',
      fragments: [
        'SELECT i.product_id,\n       SUM(i.quantity * i.unit_price) AS revenue\n',
        'FROM receipt_items AS i\nJOIN receipts AS r ON r.receipt_id = i.receipt_id\n',
        "WHERE r.issued_at >= '2025-07-01'\nGROUP BY i.product_id;",
      ],
      bugIndex: 0,
      fixedSql: 'SELECT i.product_id,\n       SUM(i.quantity * i.unit_price - i.discount_amount) AS revenue',
      fragmentWhy: { 1: 'Złączenie z paragonem jest potrzebne do daty.', 2: 'Okno 12 miesięcy i grupowanie są właściwe.' },
      explanation: 'Rabaty promocyjne są w `discount_amount` — bez ich odjęcia obrót jest zawyżony.',
    },
    {
      id: 'q13.1.4',
      kind: 'choice',
      prompt: 'Co się stanie, jeśli w oknie skumulowanym zostawisz tylko `ORDER BY revenue DESC`, a dwa produkty mają identyczny obrót?',
      options: [
        { text: 'Oba dostaną tę samą sumę narastającą — z obrotem obu naraz.', correct: true, why: 'Domyślna ramka RANGE traktuje remisy jako jeden krok.' },
        { text: 'Zapytanie zwróci błąd.', why: 'Remisy w ORDER BY okna są dozwolone.' },
        { text: 'Nic — wynik będzie taki sam.', why: 'Przy remisach ramka RANGE zmienia sumę narastającą.' },
      ],
      explanation: 'Drugi, unikalny klucz sortowania (lub ramka `ROWS`) usuwa niejednoznaczność.',
    },
    {
      id: 'q13.1.5',
      kind: 'choice',
      prompt: 'W tej sieci 90 produktów (34%) robi 80% obrotu, a 20% produktów — 63%. Jak to opisać?',
      options: [
        { text: 'Obrót jest skupiony, ale słabiej niż w „regule 80/20”: na 80% obrotu pracuje co trzeci produkt.', correct: true, why: 'Opisujesz wynik, a nie dopasowujesz go do reguły.' },
        { text: 'Reguła 80/20 się potwierdza.', why: '20% produktów daje 63%, a nie 80%.' },
        { text: 'Obrót jest rozłożony równomiernie.', why: 'Przy równym rozkładzie 34% produktów dawałoby 34% obrotu.' },
      ],
      explanation: 'Mały sklep spożywczy z podstawowym asortymentem zwykle ma słabszą koncentrację niż np. e-commerce z długim ogonem.',
    },
    {
      id: 'q13.1.6',
      kind: 'choice',
      prompt: 'Produkt jest w klasie C. Który argument najmocniej przemawia przeciw jego wycofaniu?',
      options: [
        { text: 'Kupujący go klienci mają wyraźnie większe koszyki i przychodzą po niego specjalnie.', correct: true, why: 'Produkt może „ciągnąć” zakupy innych — jego wartość nie kończy się na własnym obrocie.' },
        { text: 'Jest w sklepie od dawna.', why: 'Staż produktu nie mówi nic o jego wartości.' },
        { text: 'Ma wysoką cenę katalogową.', why: 'Cena katalogowa przy niskim obrocie oznacza po prostu mało sprzedanych sztuk.' },
      ],
      explanation: 'ABC to pierwszy filtr. Decyzja o wycofaniu wymaga też spojrzenia na koszyk, marżę i rolę w kategorii.',
    },
  ],
  problems: [
    {
      id: 'p13.1.1',
      title: 'Obrót produktów',
      difficulty: 1,
      story: 'Kategoria menedżerka przygotowuje przegląd asortymentu i potrzebuje obrotu każdego produktu za ostatnie 12 miesięcy.',
      task: 'Dla każdego produktu sprzedanego od 2025-07-01 zwróć `product_id`, `name` i `revenue` — obrót z pozycji paragonów po rabatach (2 miejsca). Sortuj od największego obrotu, przy remisie po `product_id`.',
      hints: ['Obrót pozycji: `i.quantity * i.unit_price - i.discount_amount`.', 'Data jest w `receipts`, nazwa w `products`.'],
      solution: REVENUE,
      ordered: true,
      wrongSolutions: [
        REVENUE.replace('SUM(i.quantity * i.unit_price - i.discount_amount)', 'SUM(i.quantity * i.unit_price)'),
        REVENUE.replace('SUM(i.quantity * i.unit_price - i.discount_amount)', 'SUM(i.quantity * p.list_price - i.discount_amount)'),
        REVENUE.replace("WHERE r.issued_at >= '2025-07-01'\n", ''),
      ],
    },
    {
      id: 'p13.1.2',
      title: 'Krzywa Pareto',
      difficulty: 2,
      story: 'Do prezentacji potrzebny jest wykres Pareto: produkty od największego obrotu i linia udziału skumulowanego.',
      task: 'Zwróć `product_id`, `revenue` (2 miejsca) i `cum_share_pct` — udział skumulowany w obrocie wszystkich produktów od 2025-07-01, w procentach (1 miejsce). Sortuj od największego obrotu, przy remisie po `product_id` — tak samo w oknie.',
      hints: ['CTE z obrotem produktów, potem dwa okna: `SUM(revenue) OVER (ORDER BY revenue DESC, product_id)` i `SUM(revenue) OVER ()`.', 'Zaokrąglaj dopiero na końcu, nie w CTE.'],
      solution: CUMULATIVE,
      ordered: true,
      wrongSolutions: [
        CUMULATIVE.replace('SUM(revenue) OVER (ORDER BY revenue DESC, product_id)', 'SUM(revenue) OVER (ORDER BY revenue, product_id)'),
        CUMULATIVE.replace('             / SUM(revenue) OVER (), 1)', '             / SUM(revenue) OVER (ORDER BY revenue DESC, product_id), 1)'),
      ],
      insight: {
        id: 'p13.1.2.insight',
        kind: 'choice',
        prompt: 'Krzywa przekracza 80% przy 91. produkcie z 261. Co powiesz na prezentacji?',
        options: [
          { text: 'Na 80% obrotu pracuje co trzeci produkt — to nasz rdzeń asortymentu, którego nie może zabraknąć na półce.', correct: true, why: 'Wniosek prowadzi do działania: dostępność i cena produktów A.' },
          { text: '170 produktów jest zbędnych.', why: 'Klasy B i C to wciąż 20% obrotu i często produkty uzupełniające koszyk.' },
          { text: 'Klasyczne 80/20 — 20% produktów robi 80% obrotu.', why: 'Dane mówią: 34% produktów robi 80%.' },
        ],
        explanation: 'Krzywa Pareto pokazuje koncentrację; decyzje o asortymencie wymagają kolejnych analiz.',
      },
    },
    {
      id: 'p13.1.3',
      title: 'Klasy ABC',
      difficulty: 3,
      story: 'Menedżerka chce podsumowania: ile produktów jest w każdej klasie i jaką częścią obrotu jest każda klasa.',
      task: 'Przypisz produktom klasy według udziału skumulowanego (z poprzedniego zadania, bez zaokrągleń): A do 80% włącznie, B do 95% włącznie, C powyżej. Zwróć `abc_class`, `products` i `revenue_share_pct` (1 miejsce). Sortuj po klasie.',
      hints: ['Trzy CTE: obrót, udział skumulowany, klasa (`CASE`).', 'Udział klasy: `100 * SUM(revenue) / SUM(SUM(revenue)) OVER ()`.'],
      solution: CLASSES,
      ordered: true,
      wrongSolutions: [
        CLASSES.replace("CASE WHEN cum_share <= 80 THEN 'A' WHEN cum_share <= 95 THEN 'B' ELSE 'C' END", "CASE WHEN cum_share <= 95 THEN 'B' WHEN cum_share <= 80 THEN 'A' ELSE 'C' END"),
        CLASSES.replace('SUM(revenue) OVER (ORDER BY revenue DESC, product_id)', 'SUM(revenue) OVER (ORDER BY revenue, product_id)'),
      ],
      definition: {
        id: 'p13.1.3.definition',
        kind: 'choice',
        prompt: 'Do klasy A trafiają produkty, które razem dają 80% obrotu. Na podstawie czego przypisać klasę jednemu produktowi?',
        options: [
          { text: 'Udział skumulowany (od największego obrotu) do 80% — klasa A.', correct: true, why: 'Tak wyznaczasz zbiór produktów, które razem robią 80%.' },
          { text: 'Udział samego produktu w obrocie większy niż 0,8%.', why: 'To inny podział — nie gwarantuje, że klasa A da 80% obrotu.' },
          { text: 'Pierwsze 20% produktów na liście.', why: 'To „20% produktów”, a nie „80% obrotu” — u nas dałoby tylko 63%.' },
        ],
        explanation: 'Progi ABC (80 / 95) to umowa — ważne, żeby liczyć je od skumulowanego udziału i trzymać się ich w kolejnych raportach.',
      },
      insight: {
        id: 'p13.1.3.insight',
        kind: 'choice',
        prompt: 'A: 90 produktów, 79,9% obrotu. B: 72 produkty, 15,1%. C: 99 produktów, 5,0%. Co zaproponujesz?',
        options: [
          { text: 'Przejrzeć 99 produktów C pod kątem marży i roli w koszyku, zanim cokolwiek się wycofa; A pilnować na półce.', correct: true, why: 'C zajmuje 38% półek przy 5% obrotu — warto przejrzeć, ale nie wycinać na ślepo.' },
          { text: 'Wycofać wszystkie produkty C.', why: 'Część z nich może być kluczowa dla koszyka albo mieć wysoką marżę.' },
          { text: 'Nic nie robić — klasy są normalne.', why: '38% asortymentu dające 5% obrotu to wyraźny sygnał do przeglądu.' },
        ],
        explanation: 'Następne kroki: co kupuje się razem (13.2) i marża (13.4). Wszystko złożysz w bossie ścieżki.',
      },
    },
  ],
};
