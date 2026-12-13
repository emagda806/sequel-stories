import type { Lesson } from '../types';
import { LFL_FILTER } from './lesson-11-3';

const H1 = `((issued_at >= '2025-01-01' AND issued_at < '2025-07-01')
    OR (issued_at >= '2026-01-01' AND issued_at < '2026-07-01'))`;

const DRIVERS = `WITH y AS (
  SELECT EXTRACT(YEAR FROM issued_at) AS yr,
         COUNT(*) AS receipts,
         AVG(total_amount) AS basket,
         SUM(total_amount) AS revenue
  FROM receipts
  WHERE ${H1}
    AND ${LFL_FILTER}
  GROUP BY 1
)
SELECT ROUND(100 * (c.receipts::numeric / p.receipts - 1), 2) AS receipts_growth_pct,
       ROUND(100 * (c.basket / p.basket - 1), 2) AS basket_growth_pct,
       ROUND(100 * (c.revenue / p.revenue - 1), 2) AS revenue_growth_pct
FROM y AS c
JOIN y AS p ON p.yr = c.yr - 1;`;

const CONTRIB = `WITH s AS (
  SELECT store_id,
         COALESCE(SUM(total_amount) FILTER (WHERE issued_at < '2026-01-01'), 0) AS h1_2025,
         COALESCE(SUM(total_amount) FILTER (WHERE issued_at >= '2026-01-01'), 0) AS h1_2026
  FROM receipts
  WHERE ${H1}
  GROUP BY store_id
)
SELECT store_id,
       h1_2026 - h1_2025 AS delta,
       ROUND(100 * (h1_2026 - h1_2025) / SUM(h1_2025) OVER (), 2) AS contribution_pp
FROM s
ORDER BY delta DESC;`;

const BRIDGE = `WITH r AS (
  SELECT EXTRACT(YEAR FROM issued_at) AS yr,
         CASE
           WHEN store_id = 8 THEN 'nowe sklepy'
           WHEN store_id = 5 AND EXTRACT(MONTH FROM issued_at) = 2 THEN 'remont sklepu 5'
           ELSE 'sklepy porównywalne'
         END AS grp,
         total_amount
  FROM receipts
  WHERE ${H1}
),
g AS (
  SELECT grp,
         COALESCE(SUM(total_amount) FILTER (WHERE yr = 2026), 0)
       - COALESCE(SUM(total_amount) FILTER (WHERE yr = 2025), 0) AS amount
  FROM r
  GROUP BY grp
)
SELECT 1 AS step, 'I półrocze 2025' AS item, SUM(total_amount) AS amount FROM r WHERE yr = 2025
UNION ALL
SELECT CASE grp WHEN 'sklepy porównywalne' THEN 2 WHEN 'nowe sklepy' THEN 3 ELSE 4 END, grp, amount FROM g
UNION ALL
SELECT 5, 'I półrocze 2026', SUM(total_amount) FROM r WHERE yr = 2026
ORDER BY step;`;

export const lesson114: Lesson = {
  id: '11.4',
  title: 'Skąd wzrost',
  summary: 'Obrót = paragony × średni koszyk, wkład w zmianę w punktach procentowych, most od zeszłego roku do tego roku.',
  sprite: 'cart',
  card: {
    intro:
      'Gdy obrót się zmienia, zarząd pyta: **dlaczego**? Pierwsza odpowiedź zawsze pochodzi z rozkładu wskaźnika na składniki. W handlu podstawowy rozkład to **obrót = liczba paragonów × średni koszyk**. Więcej paragonów znaczy więcej wizyt, wyższy koszyk — więcej w jednej wizycie. Na każde z tych zjawisk działa się inaczej: na ruch — lokalizacją i marketingiem, na koszyk — asortymentem, cenami, promocjami.\n\nDrugi rozkład dzieli zmianę między **części**: sklepy, kategorie, regiony. Wkład części w zmianę całości liczy się w punktach procentowych: zmiana części / wartość całości w okresie bazowym. Wkłady sumują się do wzrostu całości.',
    blocks: [
      { kind: 'syntax', code: "-- rozkład na składniki\nCOUNT(*)            AS receipts,\nAVG(total_amount)   AS basket,       -- = SUM / COUNT\nSUM(total_amount)   AS revenue       -- = receipts × basket\n\n-- wkład części w zmianę całości (w p.p.)\n100 * (teraz - wcześniej) / SUM(wcześniej) OVER ()" },
      {
        kind: 'table',
        headers: ['Wskaźnik', 'I półr. 2025', 'I półr. 2026', 'Zmiana'],
        rows: [
          ['paragony (cała sieć)', '2770', '3007', '+8,6%'],
          ['średni koszyk (cała sieć)', '53,29 zł', '51,94 zł', '−2,5%'],
          ['obrót (cała sieć)', '147 620 zł', '156 188 zł', '+5,8%'],
        ],
      },
      {
        kind: 'example',
        title: 'Składniki obrotu po latach',
        sql: "SELECT EXTRACT(YEAR FROM issued_at) AS yr,\n       COUNT(*) AS receipts,\n       ROUND(AVG(total_amount), 2) AS basket,\n       SUM(total_amount) AS revenue\nFROM receipts\nWHERE EXTRACT(MONTH FROM issued_at) <= 6\nGROUP BY 1\nORDER BY 1;",
        note: 'Zmiany procentowe składników w przybliżeniu się sumują: +8,6% − 2,5% ≈ +5,8% (dokładnie: 1,086 × 0,975 = 1,058).',
      },
      {
        kind: 'why',
        title: 'Most (wykres wodospadowy)',
        text: 'Zarząd najlepiej rozumie **most**: zaczynasz od zeszłorocznej liczby, dokładasz kolejne „klocki” zmiany (nowe sklepy, sklepy porównywalne, zamknięcia), kończysz na tegorocznej. Klocki muszą się sumować dokładnie do różnicy — to najlepszy test, że niczego nie zgubiłaś ani nie policzyłaś dwa razy. W Power BI to wykres wodospadowy (*waterfall*), a dane pod niego przygotowuje się właśnie w SQL.',
      },
      {
        kind: 'pitfall',
        text: 'Wkładu nie licz jako wzrostu części: sklep 8 nie ma „nieskończonego” wzrostu, tylko wkład +9,41 p.p. (13 898 zł / 147 620 zł). Wkłady dzieli się przez **całość** w okresie bazowym, nie przez wartość części.',
      },
      {
        kind: 'pitfall',
        text: 'Część, której nie było w jednym z okresów, daje NULL w sumie z FILTER. `NULL - 13 898` to NULL i sklep znika z mostu. Zamieniaj brak na zero: `COALESCE(SUM(…) FILTER (…), 0)`.',
      },
    ],
  },
  quiz: [
    {
      id: 'q11.4.1',
      kind: 'gap',
      prompt: 'Uzupełnij wkład sklepu w zmianę obrotu sieci (w p.p.).',
      template: 'ROUND(100 * (h1_2026 - h1_2025) / {{0}}(h1_2025) OVER {{1}}, 2)',
      gaps: [
        { options: ['SUM', 'AVG', 'MAX'], answer: 'SUM', why: { AVG: 'Średnia sklepu to nie całość sieci — wkłady by się nie sumowały.', MAX: 'Największy sklep to nie całość sieci.' } },
        { options: ['()', '(ORDER BY store_id)', '(PARTITION BY store_id)'], answer: '()', why: { '(ORDER BY store_id)': 'To suma narastająca — każdy sklep miałby inny mianownik.', '(PARTITION BY store_id)': 'To suma tylko tego sklepu — wyszedłby wzrost sklepu, nie wkład.' } },
      ],
      explanation: '`SUM(x) OVER ()` = suma ze wszystkich wierszy: obrót całej sieci w okresie bazowym.',
    },
    {
      id: 'q11.4.2',
      kind: 'choice',
      prompt: 'Paragony +8,6%, średni koszyk −2,5%. Ile w przybliżeniu wynosi zmiana obrotu?',
      options: [
        { text: 'ok. +5,8%', correct: true, why: '1,086 × 0,975 ≈ 1,058.' },
        { text: 'ok. +11,1%', why: 'Koszyk spadł, więc trzeba go odjąć, a nie dodać.' },
        { text: 'Nie da się policzyć bez danych o paragonach.', why: 'Obrót = paragony × koszyk, więc zmiany składników wystarczą.' },
      ],
      explanation: 'Zmiany procentowe iloczynu w przybliżeniu się dodają; dokładnie — mnożą: (1 + a)(1 + b) − 1.',
    },
    {
      id: 'q11.4.3',
      kind: 'bug',
      prompt: 'W moście sklep 8 ma pustą zmianę i suma klocków nie zgadza się z różnicą. Który fragment jest winny?',
      fragments: [
        'SELECT store_id,',
        "\n       SUM(total_amount) FILTER (WHERE issued_at >= '2026-01-01')",
        "\n     - SUM(total_amount) FILTER (WHERE issued_at < '2026-01-01') AS delta",
        '\nFROM receipts GROUP BY store_id;',
      ],
      bugIndex: 2,
      fixedSql: "SELECT store_id,\n       SUM(total_amount) FILTER (WHERE issued_at >= '2026-01-01')\n     - COALESCE(SUM(total_amount) FILTER (WHERE issued_at < '2026-01-01'), 0) AS delta\nFROM receipts GROUP BY store_id;",
      fragmentWhy: { 0: 'Grupowanie po sklepie jest właściwe.', 1: 'Sklep 8 ma sprzedaż w 2026 — ta suma nie jest pusta.', 3: 'Źródło jest właściwe.' },
      explanation: 'Sklep 8 nie ma paragonów w 2025, więc suma z FILTER to NULL, a `x - NULL` to NULL. COALESCE zamienia brak na 0.',
    },
    {
      id: 'q11.4.4',
      kind: 'choice',
      prompt: 'W sklepach porównywalnych paragonów jest o 1,1% więcej, a średni koszyk spadł o 2,9%. Gdzie szukać przyczyn?',
      options: [
        { text: 'W tym, co klienci kładą do koszyka: asortyment, ceny, promocje, marki.', correct: true, why: 'Ruch jest stabilny, problem jest w wartości jednej wizyty.' },
        { text: 'W lokalizacji sklepów i marketingu przyciągającym klientów.', why: 'Klientów (paragonów) nie ubyło — to nie problem ruchu.' },
        { text: 'W godzinach otwarcia.', why: 'Godziny wpływają na liczbę wizyt, a ta się nie zmniejszyła.' },
      ],
      explanation: 'Rozkład wskazuje kierunek dalszej analizy: tu — produkty i koszyk (ścieżka 13).',
    },
    {
      id: 'q11.4.5',
      kind: 'choice',
      prompt: 'Po co sprawdzać, że klocki mostu sumują się dokładnie do różnicy między latami?',
      options: [
        { text: 'To test kompletności: nic nie zgubione i nic nie policzone dwa razy.', correct: true, why: 'Każda rozbieżność oznacza błąd w podziale na części.' },
        { text: 'Bo Power BI inaczej nie narysuje wykresu.', why: 'Narysuje — tylko będzie kłamał.' },
        { text: 'Nie trzeba, wystarczy, że klocki mają dobre znaki.', why: 'Znaki nie wykryją podwójnego liczenia ani pominiętej grupy.' },
      ],
      explanation: 'Każdy rozkład (most, wkłady) ma wbudowaną kontrolę: części sumują się do całości.',
    },
    {
      id: 'q11.4.6',
      kind: 'choice',
      prompt: 'Sklep 8: obrót w I półroczu 2025 = 0, w 2026 = 13 898 zł, obrót sieci w 2025 = 147 620 zł. Jaki jest jego wkład we wzrost sieci?',
      options: [
        { text: '+9,41 p.p.', correct: true, why: '13 898 / 147 620 = 9,41%.' },
        { text: 'Nieskończony.', why: 'To byłby wzrost samego sklepu (dzielenie przez 0), nie wkład.' },
        { text: '+100%', why: 'Wkład liczy się względem całej sieci, nie sklepu.' },
      ],
      explanation: 'Wkład = zmiana części / całość w okresie bazowym. Dla nowych części jest zawsze określony.',
    },
  ],
  problems: [
    {
      id: 'p11.4.1',
      title: 'Ruch czy koszyk',
      difficulty: 2,
      story: 'Dyrektorka sprzedaży wie już, że sklepy porównywalne spadają. Teraz pyta: przychodzi mniej klientów, czy kupują za mniej?',
      task: 'Dla sprzedaży porównywalnej (zasady z lekcji 11.3) porównaj I półrocze 2026 z I półroczem 2025 i zwróć jeden wiersz: `receipts_growth_pct` (zmiana liczby paragonów), `basket_growth_pct` (zmiana średniego paragonu) i `revenue_growth_pct` (zmiana obrotu) — w %, 2 miejsca po przecinku.',
      hints: ['CTE z jednym wierszem na rok: `COUNT(*)`, `AVG(total_amount)`, `SUM(total_amount)`.', 'Złącz CTE samo ze sobą: `ON p.yr = c.yr - 1`.', 'Uwaga: `COUNT(*) / COUNT(*)` to dzielenie liczb całkowitych — rzutuj na numeric.'],
      solution: DRIVERS,
      ordered: false,
      wrongSolutions: [
        DRIVERS.replace('c.receipts::numeric / p.receipts', 'c.receipts / p.receipts'),
        DRIVERS.replace(`    AND ${LFL_FILTER}\n`, ''),
        DRIVERS.replace('ROUND(100 * (c.basket / p.basket - 1), 2)', 'ROUND(100 * (c.revenue / c.receipts / p.basket - 1), 0)'),
      ],
      insight: {
        id: 'p11.4.1.insight',
        kind: 'choice',
        prompt: 'LFL: paragony +1,14%, średni koszyk −2,87%, obrót −1,77%. Co mówisz dyrektorce?',
        options: [
          { text: 'Klienci przychodzą tak samo często, ale kupują za mniej — trzeba przyjrzeć się koszykowi: produktom, cenom i promocjom.', correct: true, why: 'Cały spadek pochodzi z koszyka; ruch jest nawet lekko na plusie.' },
          { text: 'Tracimy klientów — potrzebna kampania przyciągająca.', why: 'Paragonów jest więcej, nie mniej.' },
          { text: 'Spadek jest za mały, żeby go analizować.', why: 'Przy rosnącym ruchu spadek koszyka o prawie 3% to wyraźny sygnał.' },
        ],
        explanation: 'Rozkład na ruch i koszyk to pierwsze pytanie przy każdej zmianie obrotu. Ciąg dalszy — w ścieżce o produktach i koszyku.',
      },
    },
    {
      id: 'p11.4.2',
      title: 'Kto dołożył się do wzrostu',
      difficulty: 2,
      story: 'Do prezentacji dla rady nadzorczej potrzebny jest wkład każdego sklepu we wzrost sieci o 5,8%.',
      task: 'Dla każdego sklepu zwróć `store_id`, `delta` (obrót I półrocza 2026 minus I półrocza 2025; brak sprzedaży = 0) i `contribution_pp` — wkład we wzrost sieci w punktach procentowych: `100 * delta / obrót całej sieci w I półroczu 2025` (2 miejsca). Sortuj od największej `delta`.',
      hints: ['CTE z obrotami obu półroczy na sklep; `COALESCE(…, 0)`, bo sklep 8 nie ma 2025.', 'Mianownik: `SUM(h1_2025) OVER ()`.'],
      solution: CONTRIB,
      ordered: true,
      wrongSolutions: [
        CONTRIB.replace(/COALESCE\((SUM\(total_amount\) FILTER \(WHERE issued_at < '2026-01-01'\)), 0\)/, '$1'),
        CONTRIB.replace('/ SUM(h1_2025) OVER ()', '/ NULLIF(h1_2025, 0)'),
        CONTRIB.replace('/ SUM(h1_2025) OVER ()', '/ SUM(h1_2026) OVER ()'),
      ],
      solutionNote: 'Suma kolumny `contribution_pp` to ok. 5,80 (z dokładnością do zaokrągleń) — czyli wzrost sieci. Tak sprawdzasz, że rozkład jest kompletny.',
      insight: {
        id: 'p11.4.2.insight',
        kind: 'choice',
        prompt: 'Sklep 8 daje +9,41 p.p., a sieć rośnie o 5,80%. Co to znaczy dla pozostałych sklepów?',
        options: [
          { text: 'Razem odejmują ok. 3,6 p.p. — bez nowego sklepu sieć by spadała.', correct: true, why: '5,80 − 9,41 = −3,61 p.p.: tyle łącznie wnoszą sklepy 1–7 (z remontem sklepu 5).' },
          { text: 'Rosną średnio o 5,8%.', why: 'Wkłady pozostałych sklepów sumują się do wartości ujemnej.' },
          { text: 'Nic, sklep 8 to osobna sprawa.', why: 'Wkłady pokazują, że wzrost sieci to w całości efekt otwarcia.' },
        ],
        explanation: 'Wkłady pozwalają jednym zdaniem powiedzieć, skąd wzrost: „cały wzrost to Rzeszów”.',
      },
    },
    {
      id: 'p11.4.3',
      title: 'Most od 2025 do 2026',
      difficulty: 3,
      story: 'Na slajd dla zarządu potrzebny jest wykres wodospadowy: od obrotu I półrocza 2025 do obrotu I półrocza 2026.',
      task: "Zwróć 5 wierszy: `step`, `item`, `amount`:\n\n1. `I półrocze 2025` — obrót sieci,\n2. `sklepy porównywalne` — zmiana obrotu sklepów 1–7 bez lutego sklepu 5,\n3. `nowe sklepy` — zmiana obrotu sklepu 8,\n4. `remont sklepu 5` — zmiana obrotu sklepu 5 w lutym,\n5. `I półrocze 2026` — obrót sieci.\n\nZmiana = 2026 − 2025 (brak sprzedaży = 0). Sortuj po `step`.",
      hints: ["CTE z rokiem i grupą: `CASE WHEN store_id = 8 THEN 'nowe sklepy' WHEN store_id = 5 AND EXTRACT(MONTH FROM issued_at) = 2 THEN 'remont sklepu 5' ELSE 'sklepy porównywalne' END`.", 'Zmiana grupy: `COALESCE(SUM(…) FILTER (WHERE yr = 2026), 0) - COALESCE(SUM(…) FILTER (WHERE yr = 2025), 0)`.', 'Wiersze startu i końca dołącz przez UNION ALL.'],
      solution: BRIDGE,
      ordered: true,
      wrongSolutions: [
        BRIDGE.replace("           WHEN store_id = 5 AND EXTRACT(MONTH FROM issued_at) = 2 THEN 'remont sklepu 5'\n", '').replace("ELSE 4 END, grp, amount FROM g", "ELSE 4 END, grp, amount FROM g\nUNION ALL SELECT 4, 'remont sklepu 5', 0"),
        BRIDGE.replace(/COALESCE\((SUM\(total_amount\) FILTER \(WHERE yr = 2025\)), 0\)/, '$1'),
        BRIDGE.replace('FROM receipts\n  WHERE', 'FROM receipts\n  WHERE store_id <> 8 AND'),
      ],
      solutionNote: '147 620,13 − 2 557,13 + 13 897,87 − 2 772,44 = 156 188,43. Klocki sumują się co do grosza — to jest test poprawności mostu.',
      insight: {
        id: 'p11.4.3.insight',
        kind: 'choice',
        prompt: 'Most: sklepy porównywalne −2 557 zł, nowy sklep +13 898 zł, remont sklepu 5 −2 772 zł. Jak opisać półrocze jednym zdaniem?',
        options: [
          { text: 'Wzrost o 8,6 tys. zł zawdzięczamy otwarciu w Rzeszowie; remont w Krakowie i słabszy koszyk w starych sklepach zabrały po ok. 2,5–2,8 tys. zł.', correct: true, why: 'Zdanie wymienia wszystkie klocki mostu w kolejności wielkości.' },
          { text: 'Wszystkie sklepy rosną, najszybciej Rzeszów.', why: 'Sklepy porównywalne razem spadają.' },
          { text: 'Remont sklepu 5 był największym problemem półrocza.', why: 'Był jednorazowy; spadek w sklepach porównywalnych jest podobnej wielkości i może się powtarzać.' },
        ],
        explanation: 'Most zamienia tabelę w historię: skąd przyszło, gdzie uciekło, co jest jednorazowe, a co trwałe.',
      },
    },
  ],
};
